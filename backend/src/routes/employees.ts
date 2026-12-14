import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { db } from '../db/database.js';
import { GRADE_RANK_MAP } from '../db/seed.js';
import { requireAuth, requireRole, requireStaff, writeAudit, type AuthenticatedRequest } from '../middleware/auth.js';
import { computePay, currentPeriod, recomputePendingPayroll } from './payroll.js';

export const employeesRouter = Router();
employeesRouter.use(requireAuth, requireStaff);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMP_STATUSES = ['active', 'on_leave', 'terminated'];

/** Managers see colleagues but not their pay; director and HR see everything. */
function canSeePay(req: AuthenticatedRequest, employeeId?: string): boolean {
  const role = req.user?.role;
  return role === 'director' || role === 'hr' || (employeeId !== undefined && req.user?.id === employeeId);
}

function maskPay<T extends Record<string, unknown>>(row: T): T {
  return { ...row, base_salary: null, bonus_percent: null, password_hash: undefined };
}

function stripSecret<T extends Record<string, unknown>>(row: T): T {
  return { ...row, password_hash: undefined };
}

export function generateTempPassword(): string {
  // 10 chars, no ambiguous characters
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(crypto.randomBytes(10), (b) => alphabet[b % alphabet.length]).join('');
}

employeesRouter.get('/director', (req, res) => {
  const director = db
    .prepare('SELECT * FROM employees WHERE rank_level = 5 ORDER BY id DESC LIMIT 1')
    .get() as Record<string, unknown> | undefined;

  const board = db
    .prepare(`
      SELECT e.*, COUNT(c.id) as assigned_clients_count
      FROM employees e
      LEFT JOIN clients c ON c.manager_id = e.id
      WHERE e.rank_level >= 4
      GROUP BY e.id
      ORDER BY e.rank_level DESC, e.kpi_score DESC
    `)
    .all();

  const hierarchyBreakdown = db
    .prepare(`
      SELECT grade, rank_level, COUNT(*) as staff_count,
             ROUND(AVG(base_salary)) as avg_salary,
             ROUND(AVG(kpi_score), 1) as avg_kpi
      FROM employees
      GROUP BY grade, rank_level
      ORDER BY rank_level ASC
    `)
    .all();

  const directorClients = director
    ? db
        .prepare(`
          SELECT c.*, cat.name as category_name, cat.name_uz as category_name_uz, cat.accent_color,
                 COALESCE((SELECT SUM(balance) FROM client_accounts a WHERE a.client_id = c.id AND a.currency = 'UZS'), 0) as uzs_balance
          FROM clients c
          JOIN client_categories cat ON cat.slug = c.category_slug
          WHERE c.manager_id = ?
          ORDER BY uzs_balance DESC
          LIMIT 25
        `)
        .all(director.id as string)
    : [];

  const pay = canSeePay(req as AuthenticatedRequest);
  const clean = (r: unknown) => (pay ? stripSecret(r as Record<string, unknown>) : maskPay(r as Record<string, unknown>));
  res.json({
    director: director ? clean(director) : null,
    board: (board as Array<Record<string, unknown>>).map(clean),
    hierarchyBreakdown: pay ? hierarchyBreakdown : (hierarchyBreakdown as Array<Record<string, unknown>>).map((h) => ({ ...h, avg_salary: null })),
    directorClients: (directorClients as Array<Record<string, unknown>>).map(({ password_hash: _ph, ...rest }) => rest),
  });
});

employeesRouter.get('/', (req, res) => {
  const { search = '', department = '', grade = '', status = '', sort = 'rank_asc' } = req.query as Record<string, string>;

  const where: string[] = [];
  const params: (string | number)[] = [];

  if (search.trim()) {
    where.push('(e.full_name LIKE ? OR e.position LIKE ? OR e.id LIKE ? OR e.company_id LIKE ? OR e.email LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q, q, q);
  }
  if (department && department !== 'all') {
    where.push('e.department = ?');
    params.push(department);
  }
  if (grade && grade !== 'all') {
    where.push('e.grade = ?');
    params.push(grade);
  }
  if (status && status !== 'all') {
    where.push('e.status = ?');
    params.push(status);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderSql =
    sort === 'rank_desc'
      ? 'e.rank_level DESC, e.base_salary DESC, e.id ASC'
      : sort === 'clients_desc'
      ? 'assigned_clients_count DESC, e.rank_level DESC'
      : 'e.rank_level ASC, e.base_salary ASC, e.id ASC';

  const employees = db
    .prepare(`
      SELECT e.*,
        COUNT(DISTINCT c.id) as assigned_clients_count,
        COALESCE(SUM(CASE WHEN a.currency = 'UZS' THEN a.balance ELSE 0 END), 0) as managed_uzs_volume
      FROM employees e
      LEFT JOIN clients c ON c.manager_id = e.id
      LEFT JOIN client_accounts a ON a.client_id = c.id
      ${whereSql}
      GROUP BY e.id
      ORDER BY ${orderSql}
    `)
    .all(...params);

  const departments = db.prepare('SELECT DISTINCT department FROM employees ORDER BY department ASC').all();
  const pay = canSeePay(req as AuthenticatedRequest);
  res.json({
    employees: (employees as Array<Record<string, unknown>>).map((e) => (pay || e.id === (req as AuthenticatedRequest).user?.id ? stripSecret(e) : maskPay(e))),
    departments,
    canSeePay: pay,
  });
});

employeesRouter.get('/:id', (req, res) => {
  const empId = String(req.params.id);
  const employee = db.prepare('SELECT * FROM employees WHERE id = ?').get(empId);
  if (!employee) {
    res.status(404).json({ error: 'Employee not found' });
    return;
  }

  const clients = db
    .prepare(`
      SELECT c.*, cat.name as category_name, cat.name_uz as category_name_uz, cat.accent_color,
        COALESCE((SELECT SUM(balance) FROM client_accounts a WHERE a.client_id = c.id AND a.currency = 'UZS'), 0) as uzs_balance,
        COALESCE((SELECT SUM(balance) FROM client_accounts a WHERE a.client_id = c.id AND a.currency = 'USD'), 0) as usd_balance,
        (SELECT COUNT(*) FROM client_accounts a WHERE a.client_id = c.id) as accounts_count
      FROM clients c
      JOIN client_categories cat ON cat.slug = c.category_slug
      WHERE c.manager_id = ?
      ORDER BY uzs_balance DESC
    `)
    .all(empId);

  const pay = canSeePay(req as AuthenticatedRequest, empId);
  const payroll = pay
    ? db.prepare('SELECT * FROM payroll_records WHERE employee_id = ? ORDER BY period DESC').all(empId)
    : [];

  res.json({
    employee: pay ? stripSecret(employee as Record<string, unknown>) : maskPay(employee as Record<string, unknown>),
    clients: (clients as Array<Record<string, unknown>>).map(({ password_hash: _ph, ...rest }) => rest),
    payroll,
    canSeePay: pay,
  });
});

employeesRouter.post('/', requireRole('director', 'hr'), (req: AuthenticatedRequest, res) => {
  const {
    firstName,
    lastName,
    email,
    phone,
    department,
    position,
    grade = 'Middle',
    baseSalary = 12_000_000,
    bonusPercent = 10,
    branch = 'Everest Tower HQ',
  } = req.body as Record<string, string | number>;

  if (!firstName || !lastName || !email || !department || !position) {
    res.status(400).json({ error: 'Required employee fields are missing' });
    return;
  }

  const cleanEmail = String(email).trim().toLowerCase();
  if (!EMAIL_RE.test(cleanEmail)) {
    res.status(400).json({ error: 'Email manzili notoʻgʻri' });
    return;
  }
  if (!GRADE_RANK_MAP[String(grade)] || String(grade) === 'Director') {
    res.status(400).json({ error: 'Lavozim darajasi notoʻgʻri' });
    return;
  }
  const salaryNum = Number(baseSalary);
  const bonusNum = Number(bonusPercent);
  if (!Number.isFinite(salaryNum) || salaryNum < 1_000_000 || salaryNum > 500_000_000) {
    res.status(400).json({ error: 'Oylik 1 000 000 – 500 000 000 UZS oraligʻida boʻlishi kerak' });
    return;
  }
  if (!Number.isFinite(bonusNum) || bonusNum < 0 || bonusNum > 100) {
    res.status(400).json({ error: 'Bonus 0–100% oraligʻida boʻlishi kerak' });
    return;
  }
  const taken =
    db.prepare('SELECT 1 FROM employees WHERE LOWER(email) = ?').get(cleanEmail) ||
    db.prepare('SELECT 1 FROM clients WHERE LOWER(email) = ?').get(cleanEmail);
  if (taken) {
    res.status(409).json({ error: 'Bu email allaqachon roʻyxatdan oʻtgan' });
    return;
  }
  const maxRow = db.prepare('SELECT MAX(CAST(SUBSTR(id, 5) AS INTEGER)) as maxNum FROM employees').get() as { maxNum: number | null };
  const nextNum = (maxRow.maxNum || 50) + 1;
  const id = `EMP-${String(nextNum).padStart(3, '0')}`;
  const companyId = `ALPH-${1000 + nextNum}`;
  const fullName = `${String(firstName).trim()} ${String(lastName).trim()}`;
  const rankLevel = GRADE_RANK_MAP[String(grade)] || 2;
  const hiredAt = new Date().toISOString().slice(0, 10);

  try {
    const tempPassword = generateTempPassword();
    const empPassHash = bcrypt.hashSync(tempPassword, 10);
    db.prepare(`
      INSERT INTO employees (id, company_id, first_name, last_name, full_name, email, phone, password_hash, department, position, grade, rank_level, base_salary, bonus_percent, kpi_score, status, branch, hired_at, bio)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 88, 'active', ?, ?, ?)
    `).run(
      id,
      companyId,
      String(firstName).trim(),
      String(lastName).trim(),
      fullName,
      cleanEmail,
      String(phone || '+998 90 100 00 00'),
      empPassHash,
      String(department),
      String(position),
      String(grade),
      rankLevel,
      salaryNum,
      bonusNum,
      String(branch),
      hiredAt,
      `${grade} banking specialist at ${department}.`,
    );

    const period = currentPeriod();
    const p = computePay(salaryNum, bonusNum);
    db.prepare(`
      INSERT INTO payroll_records (id, employee_id, period, base_salary, bonus_amount, tax_deduction, net_salary, status, paid_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', NULL)
    `).run(`PAY-${period.replace('-', '')}-${id}`, id, period, p.base, p.bonus, p.tax, p.net);

    writeAudit(req.user?.fullName || 'Director', `Hired employee ${fullName} (${companyId})`, 'employee', id, req.ip);
    // The temporary password is returned once so HR can hand it over; it is never stored in plain text.
    res.status(201).json({ id, companyId, fullName, firstName: String(firstName).trim(), tempPassword });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

employeesRouter.patch('/:id', requireRole('director', 'hr'), (req: AuthenticatedRequest, res) => {
  const empId = String(req.params.id);
  const { baseSalary, bonusPercent, status, kpiScore, position, grade } = req.body as Record<string, string | number>;
  const current = db.prepare('SELECT * FROM employees WHERE id = ?').get(empId) as Record<string, unknown> | undefined;
  if (!current) {
    res.status(404).json({ error: 'Employee not found' });
    return;
  }

  if (current.rank_level === 5 && req.user?.role !== 'director') {
    res.status(403).json({ error: 'Direktor maʼlumotlarini faqat direktor oʻzgartira oladi' });
    return;
  }
  if (grade !== undefined && !GRADE_RANK_MAP[String(grade)]) {
    res.status(400).json({ error: 'Lavozim darajasi notoʻgʻri' });
    return;
  }
  if (status !== undefined && !EMP_STATUSES.includes(String(status))) {
    res.status(400).json({ error: 'Holat notoʻgʻri' });
    return;
  }
  if (baseSalary !== undefined && (!Number.isFinite(Number(baseSalary)) || Number(baseSalary) < 1_000_000 || Number(baseSalary) > 500_000_000)) {
    res.status(400).json({ error: 'Oylik 1 000 000 – 500 000 000 UZS oraligʻida boʻlishi kerak' });
    return;
  }
  if (bonusPercent !== undefined && (!Number.isFinite(Number(bonusPercent)) || Number(bonusPercent) < 0 || Number(bonusPercent) > 100)) {
    res.status(400).json({ error: 'Bonus 0–100% oraligʻida boʻlishi kerak' });
    return;
  }
  if (kpiScore !== undefined && (!Number.isFinite(Number(kpiScore)) || Number(kpiScore) < 0 || Number(kpiScore) > 100)) {
    res.status(400).json({ error: 'KPI 0–100 oraligʻida boʻlishi kerak' });
    return;
  }

  const nextGrade = grade !== undefined ? String(grade) : String(current.grade);
  const nextRank = GRADE_RANK_MAP[nextGrade] || Number(current.rank_level);
  const nextSalary = baseSalary !== undefined ? Number(baseSalary) : Number(current.base_salary);
  const nextBonus = bonusPercent !== undefined ? Number(bonusPercent) : Number(current.bonus_percent);

  db.prepare(`
    UPDATE employees
    SET base_salary = ?, bonus_percent = ?, status = ?, kpi_score = ?, position = ?, grade = ?, rank_level = ?
    WHERE id = ?
  `).run(
    nextSalary,
    nextBonus,
    status !== undefined ? String(status) : String(current.status),
    kpiScore !== undefined ? Number(kpiScore) : Number(current.kpi_score),
    position !== undefined ? String(position) : String(current.position),
    nextGrade,
    nextRank,
    empId,
  );

  const repriced = recomputePendingPayroll(empId);
  writeAudit(req.user?.fullName || 'Director', `Updated profile & salary for ${empId}`, 'employee', empId, req.ip);
  res.json({ updated: true, repricedPayrollRecords: repriced });
});
