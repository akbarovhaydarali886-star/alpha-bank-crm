import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../db/database.js';
import { requireAuth, requireStaff, writeAudit, type AuthenticatedRequest } from '../middleware/auth.js';
import { ACCOUNT_TYPES, CURRENCIES, recordOpening } from '../services/ledger.js';

export const accountsRouter = Router();
accountsRouter.use(requireAuth, requireStaff);

const CURRENCY_CODE: Record<string, string> = { UZS: '000', USD: '840', EUR: '978' };
const DEFAULT_RATE: Record<string, Record<string, number>> = {
  checking: { UZS: 0, USD: 0, EUR: 0 },
  savings: { UZS: 16, USD: 4.5, EUR: 4.5 },
  term_deposit: { UZS: 22, USD: 6.5, EUR: 6.5 },
  loan: { UZS: 24, USD: 12, EUR: 12 },
};

/** Allocates a unique 20-digit account number + IBAN and an account id. */
export function allocateAccountNumber(currency: string): { id: string; accountNumber: string; iban: string } {
  const exists = db.prepare('SELECT 1 FROM client_accounts WHERE account_number = ?');
  for (let i = 0; i < 20; i++) {
    const seq = String(crypto.randomInt(0, 1_000_000_000)).padStart(9, '0');
    // 20 digits: balance account 20208, branch 000, currency code, 9-digit sequence
    const accountNumber = `20208000${CURRENCY_CODE[currency] ?? '000'}${seq}`;
    if (!exists.get(accountNumber)) {
      return { id: `ACC-${crypto.randomBytes(5).toString('hex').toUpperCase()}`, accountNumber, iban: `UZ64ALPH${accountNumber}` };
    }
  }
  throw new Error('Could not allocate a unique account number');
}

accountsRouter.get('/', (req, res) => {
  const {
    search = '',
    currency = 'all',
    accountType = 'all',
    status = 'all',
    page = '1',
    limit = '25',
  } = req.query as Record<string, string>;

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(10, Number(limit) || 25));
  const offset = (pageNum - 1) * limitNum;

  const where: string[] = [];
  const params: (string | number)[] = [];

  if (search.trim()) {
    where.push('(a.account_number LIKE ? OR a.iban LIKE ? OR c.full_name LIKE ? OR c.id LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q, q);
  }
  if (currency !== 'all') {
    where.push('a.currency = ?');
    params.push(currency);
  }
  if (accountType !== 'all') {
    where.push('a.account_type = ?');
    params.push(accountType);
  }
  if (status !== 'all') {
    where.push('a.status = ?');
    params.push(status);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const totalRow = db
    .prepare(`SELECT COUNT(*) as total FROM client_accounts a JOIN clients c ON c.id = a.client_id ${whereSql}`)
    .get(...params) as { total: number };

  const accounts = db
    .prepare(`
      SELECT a.*, c.full_name as client_name, c.category_slug, cat.name_uz as category_name_uz, cat.name as category_name
      FROM client_accounts a
      JOIN clients c ON c.id = a.client_id
      JOIN client_categories cat ON cat.slug = c.category_slug
      ${whereSql}
      ORDER BY a.balance DESC
      LIMIT ? OFFSET ?
    `)
    .all(...params, limitNum, offset);

  const summary = db
    .prepare(
      "SELECT currency, SUM(CASE WHEN account_type <> 'loan' THEN balance ELSE 0 END) as total_balance, SUM(CASE WHEN account_type = 'loan' THEN balance ELSE 0 END) as loan_balance, COUNT(*) as count FROM client_accounts WHERE status <> 'closed' GROUP BY currency ORDER BY currency DESC",
    )
    .all();

  res.json({
    accounts,
    summary,
    pagination: {
      total: totalRow.total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(totalRow.total / limitNum)),
    },
  });
});

accountsRouter.post('/', (req: AuthenticatedRequest, res) => {
  const { clientId, currency = 'UZS', accountType = 'savings', balance = 0, interestRate } = req.body as {
    clientId?: string;
    currency?: string;
    accountType?: string;
    balance?: number;
    interestRate?: number;
  };

  if (!clientId || !db.prepare('SELECT 1 FROM clients WHERE id = ?').get(clientId)) {
    res.status(400).json({ error: 'Mijoz topilmadi' });
    return;
  }
  if (!CURRENCIES.includes(currency as (typeof CURRENCIES)[number])) {
    res.status(400).json({ error: 'Valyuta notoʻgʻri' });
    return;
  }
  if (!ACCOUNT_TYPES.includes(accountType as (typeof ACCOUNT_TYPES)[number])) {
    res.status(400).json({ error: 'Hisob turi notoʻgʻri' });
    return;
  }
  const opening = Number(balance) || 0;
  if (!Number.isFinite(opening) || opening < 0) {
    res.status(400).json({ error: 'Boshlangʻich summa manfiy boʻlishi mumkin emas' });
    return;
  }
  if (accountType === 'loan' && req.user?.role === 'manager' && opening > 0) {
    // Loan disbursement needs a director/HR-level sign-off in this MVP.
    res.status(403).json({ error: 'Kredit ajratish uchun direktor tasdigʻi kerak' });
    return;
  }
  const rate = interestRate === undefined || interestRate === null ? DEFAULT_RATE[accountType][currency] : Number(interestRate);
  if (!Number.isFinite(rate) || rate < 0 || rate > 60) {
    res.status(400).json({ error: 'Foiz stavkasi 0–60% oraligʻida boʻlishi kerak' });
    return;
  }

  const acc = allocateAccountNumber(currency);
  const today = new Date().toISOString().slice(0, 10);

  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO client_accounts (id, client_id, account_number, iban, currency, account_type, balance, interest_rate, status, opened_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
    `).run(acc.id, clientId, acc.accountNumber, acc.iban, currency, accountType, opening, rate, today);
    recordOpening(
      acc.id,
      opening,
      currency,
      { id: req.user!.id, name: req.user!.fullName },
      accountType === 'loan' ? 'Kredit ajratildi — asosiy qarz' : 'Hisob ochildi — boshlangʻich qoldiq',
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  writeAudit(req.user!.fullName, `Opened ${currency} ${accountType} account for ${clientId}`, 'account', acc.id, req.ip);
  res.status(201).json({ id: acc.id, accountNumber: acc.accountNumber, iban: acc.iban });
});

accountsRouter.patch('/:id/status', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const { status } = req.body as { status?: string };
  if (!status || !['active', 'frozen', 'closed'].includes(status)) {
    res.status(400).json({ error: 'Holat notoʻgʻri' });
    return;
  }
  const acc = db.prepare('SELECT status, balance FROM client_accounts WHERE id = ?').get(id) as
    | { status: string; balance: number }
    | undefined;
  if (!acc) {
    res.status(404).json({ error: 'Hisob topilmadi' });
    return;
  }
  if (acc.status === 'closed') {
    res.status(409).json({ error: 'Yopilgan hisobni qayta ochib boʻlmaydi' });
    return;
  }
  if (status === 'closed' && Math.abs(acc.balance) > 0.009) {
    res.status(409).json({ error: 'Hisobni yopishdan oldin qoldiqni nolga tushiring' });
    return;
  }
  db.prepare('UPDATE client_accounts SET status = ? WHERE id = ?').run(status, id);
  writeAudit(req.user!.fullName, `Changed account ${id} status to ${status}`, 'account', id, req.ip);
  res.json({ updated: true, status });
});
