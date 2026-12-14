import crypto from 'node:crypto';
import { db } from '../db/database.js';
import { HttpError } from '../middleware/auth.js';

export const CURRENCIES = ['UZS', 'USD', 'EUR'] as const;
export const ACCOUNT_TYPES = ['checking', 'savings', 'term_deposit', 'loan'] as const;
export type TxType = 'opening' | 'deposit' | 'withdrawal' | 'transfer_in' | 'transfer_out' | 'interest' | 'fee';

/** Accounts money can leave from. Term deposits are locked, loans are serviced separately. */
const DEBITABLE = new Set(['checking', 'savings']);
/** Accounts money can arrive into. */
const CREDITABLE = new Set(['checking', 'savings', 'term_deposit']);

/** Per-operation ceilings (MVP guard rails; real limits would come from a limits table). */
const MAX_SINGLE_OPERATION: Record<string, number> = { UZS: 5_000_000_000, USD: 500_000, EUR: 500_000 };

interface AccountRow {
  id: string;
  client_id: string;
  iban: string;
  currency: string;
  account_type: string;
  balance: number;
  status: string;
  client_name?: string;
}

export interface Actor {
  id: string;
  name: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function newReference(): string {
  return `REF-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

function newTxId(): string {
  return `TXN-${crypto.randomUUID()}`;
}

export function getAccountForUpdate(id: string): AccountRow {
  const acc = db
    .prepare(
      `SELECT a.id, a.client_id, a.iban, a.currency, a.account_type, a.balance, a.status, c.full_name as client_name
       FROM client_accounts a JOIN clients c ON c.id = a.client_id WHERE a.id = ?`,
    )
    .get(id) as AccountRow | undefined;
  if (!acc) throw new HttpError(404, 'Hisob topilmadi');
  return acc;
}

export function findAccountByIban(iban: string): AccountRow | undefined {
  const clean = iban.replace(/\s+/g, '').toUpperCase();
  return db
    .prepare(
      `SELECT a.id, a.client_id, a.iban, a.currency, a.account_type, a.balance, a.status, c.full_name as client_name
       FROM client_accounts a JOIN clients c ON c.id = a.client_id WHERE UPPER(a.iban) = ? OR a.account_number = ?`,
    )
    .get(clean, clean) as AccountRow | undefined;
}

export function parseAmount(raw: unknown, currency: string): number {
  const n = typeof raw === 'string' ? Number(raw.replace(/[\s,]/g, '')) : Number(raw);
  if (!Number.isFinite(n) || n <= 0) throw new HttpError(400, 'Summa musbat son boʻlishi kerak');
  const amount = round2(n);
  if (amount <= 0) throw new HttpError(400, 'Summa juda kichik');
  const ceiling = MAX_SINGLE_OPERATION[currency] ?? MAX_SINGLE_OPERATION.UZS;
  if (amount > ceiling) throw new HttpError(400, `Bitta operatsiya limiti: ${ceiling.toLocaleString('en-US')} ${currency}`);
  return amount;
}

function assertActive(acc: AccountRow) {
  if (acc.status !== 'active') throw new HttpError(409, `Hisob ${acc.status === 'frozen' ? 'muzlatilgan' : 'yopilgan'} — operatsiya mumkin emas`);
}

function insertLeg(params: {
  accountId: string;
  type: TxType;
  signedAmount: number;
  balanceAfter: number;
  currency: string;
  counterparty: string | null;
  description: string;
  reference: string;
  actor: Actor;
  createdAt?: string;
}): string {
  const id = newTxId();
  db.prepare(
    `INSERT INTO transactions (id, account_id, type, amount, balance_after, currency, counterparty, description, reference, initiated_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    params.accountId,
    params.type,
    round2(params.signedAmount),
    round2(params.balanceAfter),
    params.currency,
    params.counterparty,
    params.description.slice(0, 240),
    params.reference,
    params.actor.name,
    params.createdAt ?? new Date().toISOString(),
  );
  return id;
}

function applyBalance(accountId: string, balance: number) {
  db.prepare('UPDATE client_accounts SET balance = ? WHERE id = ?').run(round2(balance), accountId);
}

function inTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

/** Records the opening balance of a freshly created account (balance already set on the row). */
export function recordOpening(accountId: string, amount: number, currency: string, actor: Actor, description = 'Hisob ochildi — boshlangʻich qoldiq') {
  if (amount <= 0) return;
  insertLeg({
    accountId,
    type: 'opening',
    signedAmount: amount,
    balanceAfter: amount,
    currency,
    counterparty: null,
    description,
    reference: newReference(),
    actor,
  });
}

export function deposit(input: { accountId: string; amount: unknown; description?: string; actor: Actor }) {
  return inTransaction(() => {
    const acc = getAccountForUpdate(input.accountId);
    assertActive(acc);
    if (!CREDITABLE.has(acc.account_type)) throw new HttpError(409, 'Kredit hisobiga toʻgʻridan-toʻgʻri kirim qilinmaydi');
    const amount = parseAmount(input.amount, acc.currency);
    const next = acc.balance + amount;
    const reference = newReference();
    applyBalance(acc.id, next);
    const id = insertLeg({
      accountId: acc.id,
      type: 'deposit',
      signedAmount: amount,
      balanceAfter: next,
      currency: acc.currency,
      counterparty: 'Kassa',
      description: input.description?.trim() || 'Naqd pul kirimi (kassa)',
      reference,
      actor: input.actor,
    });
    return { id, reference, balance: round2(next), currency: acc.currency };
  });
}

export function withdraw(input: { accountId: string; amount: unknown; description?: string; actor: Actor }) {
  return inTransaction(() => {
    const acc = getAccountForUpdate(input.accountId);
    assertActive(acc);
    if (!DEBITABLE.has(acc.account_type)) throw new HttpError(409, 'Bu turdagi hisobdan pul yechib boʻlmaydi');
    const amount = parseAmount(input.amount, acc.currency);
    if (acc.balance < amount) throw new HttpError(409, 'Hisobda mablagʻ yetarli emas');
    const next = acc.balance - amount;
    const reference = newReference();
    applyBalance(acc.id, next);
    const id = insertLeg({
      accountId: acc.id,
      type: 'withdrawal',
      signedAmount: -amount,
      balanceAfter: next,
      currency: acc.currency,
      counterparty: 'Kassa',
      description: input.description?.trim() || 'Naqd pul yechish (kassa)',
      reference,
      actor: input.actor,
    });
    return { id, reference, balance: round2(next), currency: acc.currency };
  });
}

export function transfer(input: {
  fromAccountId: string;
  toAccountId?: string;
  toIban?: string;
  amount: unknown;
  description?: string;
  actor: Actor;
  /** When set, the source account must belong to this client (self-service transfers). */
  ownerClientId?: string;
}) {
  return inTransaction(() => {
    const from = getAccountForUpdate(input.fromAccountId);
    if (input.ownerClientId && from.client_id !== input.ownerClientId) throw new HttpError(403, 'Bu hisob sizga tegishli emas');

    let to: AccountRow | undefined;
    if (input.toAccountId) to = getAccountForUpdate(input.toAccountId);
    else if (input.toIban) to = findAccountByIban(input.toIban);
    if (!to) throw new HttpError(404, 'Qabul qiluvchi hisob topilmadi');
    if (to.id === from.id) throw new HttpError(400, 'Bir hisobning oʻziga oʻtkazib boʻlmaydi');

    assertActive(from);
    assertActive(to);
    if (!DEBITABLE.has(from.account_type)) throw new HttpError(409, 'Bu turdagi hisobdan pul oʻtkazib boʻlmaydi');
    if (!CREDITABLE.has(to.account_type)) throw new HttpError(409, 'Qabul qiluvchi hisob oʻtkazmalarni qabul qilmaydi');
    if (from.currency !== to.currency) throw new HttpError(409, `Valyutalar mos emas: ${from.currency} → ${to.currency}`);

    const amount = parseAmount(input.amount, from.currency);
    if (from.balance < amount) throw new HttpError(409, 'Hisobda mablagʻ yetarli emas');

    const reference = newReference();
    const description = input.description?.trim() || 'Hisoblararo oʻtkazma';
    const fromNext = from.balance - amount;
    const toNext = to.balance + amount;
    applyBalance(from.id, fromNext);
    applyBalance(to.id, toNext);

    const outId = insertLeg({
      accountId: from.id,
      type: 'transfer_out',
      signedAmount: -amount,
      balanceAfter: fromNext,
      currency: from.currency,
      counterparty: `${to.client_name ?? ''} ${to.iban}`.trim(),
      description,
      reference,
      actor: input.actor,
    });
    insertLeg({
      accountId: to.id,
      type: 'transfer_in',
      signedAmount: amount,
      balanceAfter: toNext,
      currency: to.currency,
      counterparty: `${from.client_name ?? ''} ${from.iban}`.trim(),
      description,
      reference,
      actor: input.actor,
    });

    return {
      id: outId,
      reference,
      balance: round2(fromNext),
      currency: from.currency,
      recipient: { name: to.client_name, iban: to.iban },
    };
  });
}

/** Masks a full name for recipient confirmation: "Dilshod Murodov" → "Dilshod M." */
export function maskName(fullName: string | undefined): string {
  if (!fullName) return '—';
  const [first, ...rest] = fullName.split(/\s+/);
  return rest.length ? `${first} ${rest[0][0]}.` : first;
}
