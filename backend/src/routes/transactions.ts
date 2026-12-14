import { Router } from 'express';
import { db } from '../db/database.js';
import { rateLimit, requireAuth, requireStaff, writeAudit, type AuthenticatedRequest } from '../middleware/auth.js';
import { deposit, findAccountByIban, transfer, withdraw } from '../services/ledger.js';

export const transactionsRouter = Router();
transactionsRouter.use(requireAuth, requireStaff);

const TX_TYPES = ['opening', 'deposit', 'withdrawal', 'transfer_in', 'transfer_out', 'interest', 'fee'];

transactionsRouter.get('/', (req, res) => {
  const {
    search = '',
    type = 'all',
    currency = 'all',
    direction = 'all',
    accountId = '',
    clientId = '',
    page = '1',
    limit = '30',
  } = req.query as Record<string, string>;

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(5, Number(limit) || 30));
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (search.trim()) {
    const q = `%${search.trim()}%`;
    where.push('(t.reference LIKE ? OR a.iban LIKE ? OR c.full_name LIKE ? OR t.description LIKE ? OR COALESCE(t.counterparty, \'\') LIKE ?)');
    params.push(q, q, q, q, q);
  }
  if (type !== 'all' && TX_TYPES.includes(type)) {
    where.push('t.type = ?');
    params.push(type);
  }
  if (currency !== 'all') {
    where.push('t.currency = ?');
    params.push(currency);
  }
  if (direction === 'in') where.push('t.amount > 0');
  if (direction === 'out') where.push('t.amount < 0');
  if (accountId) {
    where.push('t.account_id = ?');
    params.push(accountId);
  }
  if (clientId) {
    where.push('a.client_id = ?');
    params.push(clientId);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const base = `FROM transactions t JOIN client_accounts a ON a.id = t.account_id JOIN clients c ON c.id = a.client_id ${whereSql}`;
  const total = (db.prepare(`SELECT COUNT(*) as n ${base}`).get(...params) as { n: number }).n;

  const transactions = db
    .prepare(
      `SELECT t.*, a.iban, a.account_type, a.client_id, c.full_name as client_name ${base}
       ORDER BY t.created_at DESC, t.rowid DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, limitNum, (pageNum - 1) * limitNum);

  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const totals30d = db
    .prepare(
      `SELECT currency,
              COALESCE(SUM(CASE WHEN amount > 0 AND type <> 'opening' THEN amount END), 0) as inflow,
              COALESCE(SUM(CASE WHEN amount < 0 THEN -amount END), 0) as outflow,
              COUNT(*) as count
       FROM transactions WHERE created_at >= ? GROUP BY currency`,
    )
    .all(since);

  res.json({
    transactions,
    totals30d,
    pagination: { total, page: pageNum, limit: limitNum, totalPages: Math.max(1, Math.ceil(total / limitNum)) },
  });
});

const opsLimiter = rateLimit({ windowMs: 60_000, max: 60 });

transactionsRouter.get('/lookup', (req, res) => {
  const acc = findAccountByIban(String(req.query.iban || ''));
  if (!acc) {
    res.status(404).json({ error: 'Hisob topilmadi' });
    return;
  }
  res.json({ iban: acc.iban, currency: acc.currency, recipientName: acc.client_name, status: acc.status, accountType: acc.account_type, own: false });
});

transactionsRouter.post('/deposit', opsLimiter, (req: AuthenticatedRequest, res) => {
  const { accountId, amount, description } = req.body as { accountId?: string; amount?: unknown; description?: string };
  if (!accountId) {
    res.status(400).json({ error: 'accountId kerak' });
    return;
  }
  const actor = { id: req.user!.id, name: req.user!.fullName };
  const result = deposit({ accountId, amount, description, actor });
  writeAudit(actor.name, `Deposit ${result.reference}: +${amount} ${result.currency} → ${accountId}`, 'transaction', result.id, req.ip);
  res.status(201).json(result);
});

transactionsRouter.post('/withdraw', opsLimiter, (req: AuthenticatedRequest, res) => {
  const { accountId, amount, description } = req.body as { accountId?: string; amount?: unknown; description?: string };
  if (!accountId) {
    res.status(400).json({ error: 'accountId kerak' });
    return;
  }
  const actor = { id: req.user!.id, name: req.user!.fullName };
  const result = withdraw({ accountId, amount, description, actor });
  writeAudit(actor.name, `Withdrawal ${result.reference}: -${amount} ${result.currency} ← ${accountId}`, 'transaction', result.id, req.ip);
  res.status(201).json(result);
});

transactionsRouter.post('/transfer', opsLimiter, (req: AuthenticatedRequest, res) => {
  const { fromAccountId, toAccountId, toIban, amount, description } = req.body as {
    fromAccountId?: string;
    toAccountId?: string;
    toIban?: string;
    amount?: unknown;
    description?: string;
  };
  if (!fromAccountId || (!toAccountId && !toIban)) {
    res.status(400).json({ error: 'Joʻnatuvchi va qabul qiluvchi hisob kerak' });
    return;
  }
  const actor = { id: req.user!.id, name: req.user!.fullName };
  const result = transfer({ fromAccountId, toAccountId, toIban, amount, description, actor });
  writeAudit(actor.name, `Transfer ${result.reference}: ${amount} ${result.currency} ${fromAccountId} → ${result.recipient.iban}`, 'transaction', result.id, req.ip);
  res.status(201).json(result);
});
