import { Router } from 'express';
import { db } from '../db/database.js';
import { requireAuth, requireRole, requireStaff, writeAudit, type AuthenticatedRequest } from '../middleware/auth.js';

export const payrollRouter = Router();
// Salaries are confidential: only the director and HR can see or move them.
payrollRouter.use(requireAuth, requireStaff, requireRole('director', 'hr'));

/** Uzbekistan personal income tax (JShDS) flat rate. */
export const INCOME_TAX_RATE = 0.12;
const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function currentPeriod(): string {
  return new Date().toISOString().slice(0, 7);
}

export function computePay(baseSalary: number, bonusPercent: number) {
  const base = Math.round(baseSalary);
  const bonus = Math.round((base * bonusPercent) / 100);
  const tax = Math.round((base + bonus) * INCOME_TAX_RATE);
  return { base, bonus, tax, net: base + bonus - tax };
}

/** Keeps not-yet-paid payroll rows in sync after a salary/bonus change. */
export function recomputePendingPayroll(employeeId: string): number {
  const emp = db.prepare('SELECT base_salary, bonus_percent FROM employees WHERE id = ?').get(employeeId) as
    | { base_salary: number; bonus_percent: number }
    | undefined;
  if (!emp) return 0;
  const p = computePay(emp.base_salary, emp.bonus_percent);
  return Number(
    db
      .prepare(
        "UPDATE payroll_records SET base_salary = ?, bonus_amount = ?, tax_deduction = ?, net_salary = ? WHERE employee_id = ? AND status = 'pending'",
      )
      .run(p.base, p.bonus, p.tax, p.net, employeeId).changes,
  );
}

payrollRouter.get('/', (req, res) => {
  const latest = (db.prepare('SELECT MAX(period) as p FROM payroll_records').get() as { p: string | null }).p;
  const { period = latest || currentPeriod(), status = 'all', department = 'all' } = req.query as Record<string, string>;

  const where: string[] = ['p.period = ?'];
  const params: string[] = [period];
  if (status !== 'all') {
    where.push('p.status = ?');
    params.push(status);
  }
  if (department !== 'all') {
    where.push('e.department = ?');
    params.push(department);
  }

  const records = db
    .prepare(`
      SELECT p.*, e.full_name, e.company_id, e.department, e.position, e.grade, e.rank_level, e.bonus_percent, e.kpi_score, e.branch
      FROM payroll_records p
      JOIN employees e ON e.id = p.employee_id
      WHERE ${where.join(' AND ')}
      ORDER BY e.rank_level DESC, p.net_salary DESC
    `)
    .all(...params);

  const summary = db
    .prepare(`
      SELECT
        COUNT(*) as count,
        COALESCE(SUM(base_salary), 0) as total_base,
        COALESCE(SUM(bonus_amount), 0) as total_bonus,
        COALESCE(SUM(tax_deduction), 0) as total_tax,
        COALESCE(SUM(net_salary), 0) as total_net,
        COALESCE(SUM(CASE WHEN status = 'paid' THEN net_salary ELSE 0 END), 0) as paid_net,
        COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) as paid_count,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) as pending_count
      FROM payroll_records
      WHERE period = ?
    `)
    .get(period);

  const periods = db.prepare('SELECT DISTINCT period FROM payroll_records ORDER BY period DESC').all();
  const trend = db
    .prepare(
      'SELECT period, SUM(net_salary) as total_net, SUM(tax_deduction) as total_tax, SUM(bonus_amount) as total_bonus FROM payroll_records GROUP BY period ORDER BY period DESC LIMIT 6',
    )
    .all()
    .reverse();
  const departments = db.prepare('SELECT DISTINCT department FROM employees ORDER BY department').all();

  res.json({ period, records, summary, periods, trend, departments, taxRate: INCOME_TAX_RATE });
});

/** Opens a new payroll period: one pending row per active employee that does not have one yet. */
payrollRouter.post('/generate', (req: AuthenticatedRequest, res) => {
  const { period } = req.body as { period?: string };
  if (!period || !PERIOD_RE.test(period)) {
    res.status(400).json({ error: 'Davr YYYY-MM formatida boʻlishi kerak' });
    return;
  }
  const employees = db
    .prepare(
      `SELECT id, base_salary, bonus_percent FROM employees
       WHERE status = 'active' AND id NOT IN (SELECT employee_id FROM payroll_records WHERE period = ?)`,
    )
    .all(period) as Array<{ id: string; base_salary: number; bonus_percent: number }>;

  const insert = db.prepare(`
    INSERT INTO payroll_records (id, employee_id, period, base_salary, bonus_amount, tax_deduction, net_salary, status, paid_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', NULL)
  `);
  db.exec('BEGIN');
  try {
    for (const e of employees) {
      const p = computePay(e.base_salary, e.bonus_percent);
      insert.run(`PAY-${period.replace('-', '')}-${e.id}`, e.id, period, p.base, p.bonus, p.tax, p.net);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  writeAudit(req.user!.fullName, `Generated payroll for ${period} (${employees.length} employees)`, 'payroll', period, req.ip);
  res.status(201).json({ period, created: employees.length });
});

payrollRouter.post('/pay/:id', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const now = new Date().toISOString();
  const result = db
    .prepare("UPDATE payroll_records SET status = 'paid', paid_at = ? WHERE id = ? AND status = 'pending'")
    .run(now, id);
  if (result.changes === 0) {
    res.status(409).json({ error: 'Bu oylik allaqachon toʻlangan yoki topilmadi' });
    return;
  }
  writeAudit(req.user!.fullName, `Disbursed payroll ${id}`, 'payroll', id, req.ip);
  res.json({ paid: true, paidAt: now });
});

// Batch disbursement is a director decision.
payrollRouter.post('/pay-batch', requireRole('director'), (req: AuthenticatedRequest, res) => {
  const { period } = req.body as { period?: string };
  if (!period || !PERIOD_RE.test(period)) {
    res.status(400).json({ error: 'Davr YYYY-MM formatida boʻlishi kerak' });
    return;
  }
  const now = new Date().toISOString();
  const result = db
    .prepare("UPDATE payroll_records SET status = 'paid', paid_at = ? WHERE period = ? AND status = 'pending'")
    .run(now, period);
  writeAudit(req.user!.fullName, `Batch disbursed ${result.changes} salaries for ${period}`, 'payroll', period, req.ip);
  res.json({ paidCount: result.changes, paidAt: now });
});
