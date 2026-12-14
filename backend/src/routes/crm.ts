import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../db/database.js';
import { requireAuth, requireStaff, writeAudit, type AuthenticatedRequest } from '../middleware/auth.js';

export const crmRouter = Router();
crmRouter.use(requireAuth, requireStaff);

crmRouter.get('/overview', (_req, res) => {
  const stages = ['lead', 'kyc_review', 'onboarding', 'active', 'vip_retained'];
  const columns = stages.map((stage) => {
    const countRow = db.prepare('SELECT COUNT(*) as c FROM clients WHERE crm_stage = ?').get(stage) as { c: number };
    const clients = db
      .prepare(`
        SELECT c.id, c.full_name, c.company_name, c.category_slug, c.city, c.risk_level, c.kyc_status,
               cat.name_uz as category_name_uz, cat.accent_color,
               e.full_name as manager_name,
               COALESCE((SELECT SUM(balance) FROM client_accounts a WHERE a.client_id = c.id AND a.currency = 'UZS'), 0) as uzs_balance
        FROM clients c
        JOIN client_categories cat ON cat.slug = c.category_slug
        LEFT JOIN employees e ON e.id = c.manager_id
        WHERE c.crm_stage = ?
        ORDER BY uzs_balance DESC
        LIMIT 12
      `)
      .all(stage);
    return { stage, count: countRow.c, clients };
  });

  const interactions = db
    .prepare(`
      SELECT i.*, c.full_name as client_name, c.category_slug, e.full_name as employee_name
      FROM crm_interactions i
      JOIN clients c ON c.id = i.client_id
      LEFT JOIN employees e ON e.id = i.employee_id
      ORDER BY i.created_at DESC
      LIMIT 30
    `)
    .all();

  res.json({ columns, interactions });
});

crmRouter.post('/interactions', (req: AuthenticatedRequest, res) => {
  const { clientId, channel = 'Phone Call', summary, outcome = 'Keyingi aloqa rejalashtirildi.' } = req.body as {
    clientId?: string;
    channel?: string;
    summary?: string;
    outcome?: string;
  };

  if (!clientId || !summary?.trim()) {
    res.status(400).json({ error: 'Mijoz va qisqacha mazmun kerak' });
    return;
  }
  if (!db.prepare('SELECT 1 FROM clients WHERE id = ?').get(clientId)) {
    res.status(404).json({ error: 'Mijoz topilmadi' });
    return;
  }
  // The interaction is always attributed to the signed-in employee.
  const employeeId = req.user!.id;

  const now = new Date().toISOString();
  const id = `CRM-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  db.prepare(
    'INSERT INTO crm_interactions (id, client_id, employee_id, channel, summary, outcome, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(id, clientId, employeeId, String(channel).slice(0, 40), summary.trim().slice(0, 1000), String(outcome).slice(0, 500), now);
  db.prepare('UPDATE clients SET last_contact_at = ? WHERE id = ?').run(now.slice(0, 10), clientId);

  writeAudit(req.user?.fullName || 'CRM Desk', `Logged interaction for ${clientId}`, 'crm', id, req.ip);
  res.status(201).json({ id, createdAt: now });
});
