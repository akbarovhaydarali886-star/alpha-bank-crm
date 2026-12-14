import { Router } from 'express';
import { db } from '../db/database.js';
import { requireAuth, requireRole, requireStaff, type AuthenticatedRequest } from '../middleware/auth.js';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth, requireStaff);

dashboardRouter.get('/', (req: AuthenticatedRequest, res) => {
  const employeeCount = (db.prepare('SELECT COUNT(*) as c FROM employees').get() as { c: number }).c;
  const activeEmployees = (db.prepare("SELECT COUNT(*) as c FROM employees WHERE status = 'active'").get() as { c: number }).c;
  const clientCount = (db.prepare('SELECT COUNT(*) as c FROM clients').get() as { c: number }).c;
  const accountCount = (db.prepare('SELECT COUNT(*) as c FROM client_accounts').get() as { c: number }).c;

  const balancesByCurrency = db
    .prepare(
      "SELECT currency, SUM(CASE WHEN account_type <> 'loan' THEN balance ELSE 0 END) as total_balance, SUM(CASE WHEN account_type = 'loan' THEN balance ELSE 0 END) as loan_balance, COUNT(*) as account_count FROM client_accounts WHERE status <> 'closed' GROUP BY currency",
    )
    .all();

  const payrollSummary = db
    .prepare("SELECT period, SUM(net_salary) as total_net, SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) as paid_count, COUNT(*) as total_count FROM payroll_records GROUP BY period ORDER BY period DESC")
    .all();

  const categories = db
    .prepare(`
      SELECT
        cat.slug, cat.name, cat.name_uz, cat.accent_color, cat.target_tier,
        COUNT(DISTINCT c.id) as client_count,
        COALESCE(SUM(CASE WHEN a.currency = 'UZS' THEN a.balance ELSE 0 END), 0) as uzs_volume,
        COALESCE(SUM(CASE WHEN a.currency = 'USD' THEN a.balance ELSE 0 END), 0) as usd_volume
      FROM client_categories cat
      LEFT JOIN clients c ON c.category_slug = cat.slug
      LEFT JOIN client_accounts a ON a.client_id = c.id
      GROUP BY cat.slug
      ORDER BY client_count DESC
    `)
    .all();

  const pipelineStages = db
    .prepare('SELECT crm_stage as stage, COUNT(*) as count FROM clients GROUP BY crm_stage')
    .all();

  const topEmployees = db
    .prepare(`
      SELECT e.id, e.company_id, e.full_name, e.department, e.position, e.grade, e.rank_level, e.kpi_score, e.base_salary,
             COUNT(DISTINCT c.id) as client_count
      FROM employees e
      LEFT JOIN clients c ON c.manager_id = e.id
      GROUP BY e.id
      ORDER BY e.rank_level DESC, e.kpi_score DESC
      LIMIT 8
    `)
    .all();

  const recentAudit = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 12').all();

  // UZS cash flow for the last 14 days (opening balances excluded: they are not movement)
  const since = new Date(Date.now() - 13 * 86_400_000).toISOString().slice(0, 10);
  const flowRows = db
    .prepare(`
      SELECT substr(created_at, 1, 10) as day,
             COALESCE(SUM(CASE WHEN amount > 0 THEN amount END), 0) as inflow,
             COALESCE(SUM(CASE WHEN amount < 0 THEN -amount END), 0) as outflow,
             COUNT(*) as count
      FROM transactions
      WHERE currency = 'UZS' AND type <> 'opening' AND substr(created_at, 1, 10) >= ?
      GROUP BY day ORDER BY day
    `)
    .all(since) as Array<{ day: string; inflow: number; outflow: number; count: number }>;
  const byDay = new Map(flowRows.map((r) => [r.day, r]));
  const cashflow = Array.from({ length: 14 }, (_, i) => {
    const day = new Date(Date.now() - (13 - i) * 86_400_000).toISOString().slice(0, 10);
    return byDay.get(day) ?? { day, inflow: 0, outflow: 0, count: 0 };
  });

  const recentTransactions = db
    .prepare(`
      SELECT t.id, t.type, t.amount, t.currency, t.description, t.reference, t.created_at, a.client_id, c.full_name as client_name
      FROM transactions t
      JOIN client_accounts a ON a.id = t.account_id
      JOIN clients c ON c.id = a.client_id
      WHERE t.type <> 'opening'
      ORDER BY t.created_at DESC, t.rowid DESC
      LIMIT 8
    `)
    .all();

  const pendingKyc = (db.prepare("SELECT COUNT(*) as c FROM clients WHERE kyc_status = 'pending'").get() as { c: number }).c;
  const frozenAccounts = (db.prepare("SELECT COUNT(*) as c FROM client_accounts WHERE status = 'frozen'").get() as { c: number }).c;

  const canSeePay = req.user?.role === 'director' || req.user?.role === 'hr';
  res.json({
    canSeePay,
    cashflow,
    recentTransactions,
    alerts: { pendingKyc, frozenAccounts },
    metrics: {
      employeeCount,
      activeEmployees,
      clientCount,
      accountCount,
      balancesByCurrency,
      payrollSummary: canSeePay ? payrollSummary : [],
    },
    categories,
    pipelineStages,
    topEmployees: (topEmployees as Array<Record<string, unknown>>).map((e) => (canSeePay ? e : { ...e, base_salary: null })),
    recentAudit,
  });
});

dashboardRouter.get('/audit', requireRole('director', 'hr'), (_req, res) => {
  const logs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100').all();
  res.json({ logs });
});
