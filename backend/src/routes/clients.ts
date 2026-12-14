import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { db } from '../db/database.js';
import { requireAuth, requireStaff, writeAudit, type AuthenticatedRequest } from '../middleware/auth.js';
import { CURRENCIES, recordOpening } from '../services/ledger.js';
import { allocateAccountNumber } from './accounts.js';
import { generateTempPassword } from './employees.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STAGES = ['lead', 'kyc_review', 'onboarding', 'active', 'vip_retained'];
const RISK = ['low', 'medium', 'high'];
const KYC = ['verified', 'pending'];

/** Next free public bank ID (ALPH-xxxx) for clients. */
export function nextClientBankId(clientNum: number): string {
  let n = 2000 + clientNum;
  const exists = db.prepare('SELECT 1 FROM clients WHERE UPPER(bank_id) = ?');
  const empExists = db.prepare('SELECT 1 FROM employees WHERE UPPER(company_id) = ?');
  while (exists.get(`ALPH-${n}`) || empExists.get(`ALPH-${n}`)) n += 1;
  return `ALPH-${n}`;
}

export const clientsRouter = Router();
clientsRouter.use(requireAuth, requireStaff);

clientsRouter.get('/categories', (_req, res) => {
  const categories = db
    .prepare(`
      SELECT
        cat.*,
        COUNT(DISTINCT c.id) as client_count,
        COUNT(DISTINCT a.id) as account_count,
        COALESCE(SUM(CASE WHEN a.currency = 'UZS' THEN a.balance ELSE 0 END), 0) as uzs_volume,
        COALESCE(SUM(CASE WHEN a.currency = 'USD' THEN a.balance ELSE 0 END), 0) as usd_volume,
        COALESCE(SUM(CASE WHEN a.currency = 'EUR' THEN a.balance ELSE 0 END), 0) as eur_volume
      FROM client_categories cat
      LEFT JOIN clients c ON c.category_slug = cat.slug
      LEFT JOIN client_accounts a ON a.client_id = c.id
      GROUP BY cat.slug
      ORDER BY client_count DESC
    `)
    .all();
  res.json({ categories });
});

clientsRouter.get('/', (req, res) => {
  const {
    search = '',
    category = 'all',
    stage = 'all',
    managerId = 'all',
    city = 'all',
    kyc = 'all',
    page = '1',
    limit = '25',
  } = req.query as Record<string, string>;

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(10, Number(limit) || 25));
  const offset = (pageNum - 1) * limitNum;

  const where: string[] = [];
  const params: (string | number)[] = [];

  if (search.trim()) {
    where.push('(c.full_name LIKE ? OR COALESCE(c.company_name, "") LIKE ? OR c.id LIKE ? OR c.email LIKE ? OR c.phone LIKE ? OR c.document_id LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q, q, q, q);
  }
  if (category && category !== 'all') {
    where.push('c.category_slug = ?');
    params.push(category);
  }
  if (stage && stage !== 'all') {
    where.push('c.crm_stage = ?');
    params.push(stage);
  }
  if (managerId && managerId !== 'all') {
    where.push('c.manager_id = ?');
    params.push(managerId);
  }
  if (city && city !== 'all') {
    where.push('c.city = ?');
    params.push(city);
  }
  if (kyc === 'pending' || kyc === 'verified') {
    where.push('c.kyc_status = ?');
    params.push(kyc);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const totalRow = db.prepare(`SELECT COUNT(*) as total FROM clients c ${whereSql}`).get(...params) as { total: number };

  const clients = db
    .prepare(`
      SELECT c.*,
        cat.name as category_name,
        cat.name_uz as category_name_uz,
        cat.accent_color,
        e.full_name as manager_name,
        e.grade as manager_grade,
        COALESCE((SELECT SUM(balance) FROM client_accounts a WHERE a.client_id = c.id AND a.currency = 'UZS'), 0) as uzs_balance,
        COALESCE((SELECT SUM(balance) FROM client_accounts a WHERE a.client_id = c.id AND a.currency = 'USD'), 0) as usd_balance,
        (SELECT COUNT(*) FROM client_accounts a WHERE a.client_id = c.id) as accounts_count
      FROM clients c
      JOIN client_categories cat ON cat.slug = c.category_slug
      LEFT JOIN employees e ON e.id = c.manager_id
      ${whereSql}
      ORDER BY c.id ASC
      LIMIT ? OFFSET ?
    `)
    .all(...params, limitNum, offset);

  const cities = db.prepare('SELECT DISTINCT city FROM clients ORDER BY city ASC').all();

  res.json({
    clients: (clients as Array<Record<string, unknown>>).map(({ password_hash: _ph, ...rest }) => rest),
    pagination: {
      total: totalRow.total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(totalRow.total / limitNum)),
    },
    cities,
  });
});

clientsRouter.get('/:id', (req, res) => {
  const id = String(req.params.id);
  const client = db
    .prepare(`
      SELECT c.*, cat.name as category_name, cat.name_uz as category_name_uz, cat.accent_color,
             e.full_name as manager_name, e.position as manager_position, e.grade as manager_grade, e.phone as manager_phone
      FROM clients c
      JOIN client_categories cat ON cat.slug = c.category_slug
      LEFT JOIN employees e ON e.id = c.manager_id
      WHERE c.id = ?
    `)
    .get(id);

  if (!client) {
    res.status(404).json({ error: 'Client not found' });
    return;
  }

  const accounts = db.prepare('SELECT * FROM client_accounts WHERE client_id = ? ORDER BY opened_at DESC').all(id);
  const interactions = db
    .prepare(`
      SELECT i.*, e.full_name as employee_name
      FROM crm_interactions i
      LEFT JOIN employees e ON e.id = i.employee_id
      WHERE i.client_id = ?
      ORDER BY i.created_at DESC
    `)
    .all(id);

  const transactions = db
    .prepare(
      `SELECT t.*, a.iban, a.account_type FROM transactions t
       JOIN client_accounts a ON a.id = t.account_id
       WHERE a.client_id = ? ORDER BY t.created_at DESC, t.rowid DESC LIMIT 40`,
    )
    .all(id);
  const { password_hash: _ph, ...safeClient } = client as Record<string, unknown>;
  res.json({ client: safeClient, accounts, interactions, transactions });
});

clientsRouter.post('/', (req: AuthenticatedRequest, res) => {
  const {
    firstName,
    lastName,
    fullName,
    companyName = null,
    clientType = 'individual',
    categorySlug = 'retail_prime',
    phone,
    email,
    city = 'Tashkent',
    documentId,
    managerId,
    initialBalance = 0,
    currency = 'UZS',
  } = req.body as Record<string, string | number | null>;

  const resolvedFull =
    (fullName ? String(fullName).trim() : `${String(firstName || '').trim()} ${String(lastName || '').trim()}`.trim());

  if (!resolvedFull || !email || !documentId) {
    res.status(400).json({ error: 'Full name, email, and document ID are required' });
    return;
  }

  const cleanEmail = String(email).trim().toLowerCase();
  if (!EMAIL_RE.test(cleanEmail)) {
    res.status(400).json({ error: 'Email manzili notoʻgʻri' });
    return;
  }
  if (
    db.prepare('SELECT 1 FROM clients WHERE LOWER(email) = ?').get(cleanEmail) ||
    db.prepare('SELECT 1 FROM employees WHERE LOWER(email) = ?').get(cleanEmail)
  ) {
    res.status(409).json({ error: 'Bu email bilan mijoz allaqachon mavjud' });
    return;
  }
  if (!db.prepare('SELECT 1 FROM client_categories WHERE slug = ?').get(String(categorySlug))) {
    res.status(400).json({ error: 'Kategoriya topilmadi' });
    return;
  }
  if (!CURRENCIES.includes(String(currency) as (typeof CURRENCIES)[number])) {
    res.status(400).json({ error: 'Valyuta notoʻgʻri' });
    return;
  }
  const openingBalance = Number(initialBalance) || 0;
  if (!Number.isFinite(openingBalance) || openingBalance < 0) {
    res.status(400).json({ error: 'Boshlangʻich qoldiq manfiy boʻlishi mumkin emas' });
    return;
  }
  // Default the relationship manager to whoever registers the client.
  const resolvedManager = String(managerId || req.user!.id);
  if (!db.prepare('SELECT 1 FROM employees WHERE id = ?').get(resolvedManager)) {
    res.status(400).json({ error: 'Masʼul menejer topilmadi' });
    return;
  }

  const parts = resolvedFull.split(/\s+/);
  const resolvedFirst = String(firstName || parts[0] || 'Client');
  const resolvedLast = String(lastName || parts.slice(1).join(' ') || 'Alpha');

  const maxRow = db.prepare('SELECT MAX(CAST(SUBSTR(id, 4) AS INTEGER)) as maxNum FROM clients').get() as { maxNum: number | null };
  const nextNum = (maxRow.maxNum || 1000) + 1;
  const id = `CL-${String(nextNum).padStart(4, '0')}`;
  const today = new Date().toISOString().slice(0, 10);
  const bankId = nextClientBankId(nextNum);
  const tempPassword = generateTempPassword();
  const passwordHash = bcrypt.hashSync(tempPassword, 10);

  db.exec('BEGIN TRANSACTION');
  try {
    db.prepare(`
      INSERT INTO clients (id, bank_id, password_hash, first_name, last_name, full_name, company_name, client_type, category_slug, phone, email, city, document_id, manager_id, crm_stage, risk_level, kyc_status, created_at, last_contact_at, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'onboarding', 'low', 'pending', ?, ?, 'Added via Alpha CRM Console')
    `).run(
      id,
      bankId,
      passwordHash,
      resolvedFirst,
      resolvedLast,
      resolvedFull,
      companyName ? String(companyName) : null,
      String(clientType),
      String(categorySlug),
      String(phone || '+998 90 000 00 00'),
      cleanEmail,
      String(city),
      String(documentId),
      resolvedManager,
      today,
      today,
    );

    const acc = allocateAccountNumber(String(currency));
    db.prepare(`
      INSERT INTO client_accounts (id, client_id, account_number, iban, currency, account_type, balance, interest_rate, status, opened_at)
      VALUES (?, ?, ?, ?, ?, 'checking', ?, 0, 'active', ?)
    `).run(acc.id, id, acc.accountNumber, acc.iban, String(currency), openingBalance, today);
    recordOpening(acc.id, openingBalance, String(currency), { id: req.user!.id, name: req.user!.fullName });

    db.exec('COMMIT');
    writeAudit(req.user?.fullName || 'CRM', `Registered new client ${resolvedFull} (${categorySlug})`, 'client', id, req.ip);
    // Login credentials for the client portal; the password is shown once and stored only as a hash.
    res.status(201).json({ id, fullName: resolvedFull, firstName: resolvedFirst, bankId, tempPassword, iban: acc.iban });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: (err as Error).message });
  }
});

clientsRouter.patch('/:id', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const { crmStage, categorySlug, riskLevel, kycStatus, managerId, notes } = req.body as Record<string, string>;
  if (crmStage !== undefined && !STAGES.includes(crmStage)) {
    res.status(400).json({ error: 'CRM bosqichi notoʻgʻri' });
    return;
  }
  if (riskLevel !== undefined && !RISK.includes(riskLevel)) {
    res.status(400).json({ error: 'Risk darajasi notoʻgʻri' });
    return;
  }
  if (kycStatus !== undefined && !KYC.includes(kycStatus)) {
    res.status(400).json({ error: 'KYC holati notoʻgʻri' });
    return;
  }
  if (categorySlug !== undefined && !db.prepare('SELECT 1 FROM client_categories WHERE slug = ?').get(categorySlug)) {
    res.status(400).json({ error: 'Kategoriya topilmadi' });
    return;
  }
  if (managerId !== undefined && !db.prepare('SELECT 1 FROM employees WHERE id = ?').get(managerId)) {
    res.status(400).json({ error: 'Menejer topilmadi' });
    return;
  }
  const current = db.prepare('SELECT * FROM clients WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!current) {
    res.status(404).json({ error: 'Client not found' });
    return;
  }

  db.prepare(`
    UPDATE clients
    SET crm_stage = ?, category_slug = ?, risk_level = ?, kyc_status = ?, manager_id = ?, notes = ?
    WHERE id = ?
  `).run(
    crmStage ?? current.crm_stage,
    categorySlug ?? current.category_slug,
    riskLevel ?? current.risk_level,
    kycStatus ?? current.kyc_status,
    managerId ?? current.manager_id,
    notes ?? current.notes,
    id,
  );

  writeAudit(req.user?.fullName || 'CRM', `Updated CRM metadata for ${id}`, 'client', id, req.ip);
  res.json({ updated: true });
});
