import { Router } from 'express';
import { db } from '../db/database.js';
import { rateLimit, requireAuth, requireClient, writeAudit, type AuthenticatedRequest } from '../middleware/auth.js';
import { findAccountByIban, maskName, transfer } from '../services/ledger.js';

/** Client self-service banking: own transactions, recipient lookup, transfers. */
export const meRouter = Router();
meRouter.use(requireAuth, requireClient);

meRouter.get('/transactions', (req: AuthenticatedRequest, res) => {
  const { accountId = '', limit = '50' } = req.query as Record<string, string>;
  const limitNum = Math.min(200, Math.max(5, Number(limit) || 50));
  const params: (string | number)[] = [req.user!.id];
  let extra = '';
  if (accountId) {
    extra = 'AND t.account_id = ?';
    params.push(accountId);
  }
  const transactions = db
    .prepare(
      `SELECT t.*, a.iban, a.account_type FROM transactions t
       JOIN client_accounts a ON a.id = t.account_id
       WHERE a.client_id = ? ${extra}
       ORDER BY t.created_at DESC, t.rowid DESC LIMIT ?`,
    )
    .all(...params, limitNum);
  res.json({ transactions });
});

meRouter.get('/lookup', rateLimit({ windowMs: 60_000, max: 30 }), (req: AuthenticatedRequest, res) => {
  const iban = String(req.query.iban || '');
  if (iban.replace(/\s+/g, '').length < 10) {
    res.status(400).json({ error: 'Toʻliq IBAN yoki hisob raqamini kiriting' });
    return;
  }
  const acc = findAccountByIban(iban);
  if (!acc || acc.status !== 'active' || acc.account_type === 'loan') {
    res.status(404).json({ error: 'Faol hisob topilmadi' });
    return;
  }
  res.json({ iban: acc.iban, currency: acc.currency, recipientName: maskName(acc.client_name), own: acc.client_id === req.user!.id });
});

meRouter.post('/transfer', rateLimit({ windowMs: 60_000, max: 10 }), (req: AuthenticatedRequest, res) => {
  const { fromAccountId, toIban, amount, description } = req.body as {
    fromAccountId?: string;
    toIban?: string;
    amount?: unknown;
    description?: string;
  };
  if (!fromAccountId || !toIban) {
    res.status(400).json({ error: 'Hisob va qabul qiluvchi IBAN kerak' });
    return;
  }
  const actor = { id: req.user!.id, name: req.user!.fullName };
  const result = transfer({ fromAccountId, toIban, amount, description, actor, ownerClientId: req.user!.id });
  writeAudit(actor.name, `Client transfer ${result.reference}: ${amount} ${result.currency} → ${result.recipient.iban}`, 'transaction', result.id, req.ip);
  res.status(201).json({ ...result, recipient: { ...result.recipient, name: maskName(result.recipient.name) } });
});
