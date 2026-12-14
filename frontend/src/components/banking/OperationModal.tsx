import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CheckCircle2, Search } from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import { ACCOUNT_TYPE_LABELS, formatIban, formatMoney, parseAmountInput } from '../../utils/formatters';
import { Modal } from '../ui/Modal';

export type OperationKind = 'deposit' | 'withdraw' | 'transfer';

export interface OperationAccount {
  id: string;
  iban: string;
  currency: string;
  balance: number;
  account_type: string;
  status: string;
  client_name?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  accounts: OperationAccount[];
  initialAccountId?: string;
  initialKind?: OperationKind;
  allowed?: OperationKind[];
  audience: 'staff' | 'client';
  onDone?: () => void;
}

const DEBITABLE = ['checking', 'savings'];
const CREDITABLE = ['checking', 'savings', 'term_deposit'];

export const OperationModal: React.FC<Props> = ({
  open,
  onClose,
  accounts,
  initialAccountId,
  initialKind = 'transfer',
  allowed = ['deposit', 'withdraw', 'transfer'],
  audience,
  onDone,
}) => {
  const { bi, lang } = useLanguage();
  const { notify } = useCrm();

  const [kind, setKind] = useState<OperationKind>(initialKind);
  const [accountId, setAccountId] = useState(initialAccountId ?? accounts[0]?.id ?? '');
  const [amountText, setAmountText] = useState('');
  const [description, setDescription] = useState('');
  const [iban, setIban] = useState('');
  const [recipient, setRecipient] = useState<{ iban: string; currency: string; recipientName: string } | null>(null);
  const [step, setStep] = useState<'form' | 'confirm' | 'done'>('form');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<{ reference: string; balance: number; currency: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setAccountId(initialAccountId ?? accounts[0]?.id ?? '');
    setAmountText('');
    setDescription('');
    setIban('');
    setRecipient(null);
    setStep('form');
    setError('');
    setReceipt(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialAccountId, initialKind]);

  const account = accounts.find((a) => a.id === accountId);
  const amount = parseAmountInput(amountText);

  const usable = useMemo(
    () =>
      accounts.filter(
        (a) => a.status === 'active' && (kind === 'deposit' ? CREDITABLE.includes(a.account_type) : DEBITABLE.includes(a.account_type)),
      ),
    [accounts, kind],
  );

  useEffect(() => {
    if (open && usable.length && !usable.some((a) => a.id === accountId)) setAccountId(usable[0].id);
  }, [open, usable, accountId]);

  const kinds: Array<{ key: OperationKind; label: string; icon: React.FC<{ className?: string }> }> = [
    { key: 'deposit' as const, label: bi('Kirim', 'Deposit'), icon: ArrowDownLeft },
    { key: 'withdraw' as const, label: bi('Yechish', 'Withdraw'), icon: ArrowUpRight },
    { key: 'transfer' as const, label: bi('Oʻtkazma', 'Transfer'), icon: ArrowLeftRight },
  ].filter((k) => allowed.includes(k.key));

  const lookup = async () => {
    setError('');
    setRecipient(null);
    try {
      const res = audience === 'client' ? await api.lookupIban(iban) : await api.staffLookupIban(iban);
      setRecipient(res);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const validate = (): string => {
    if (!account) return bi('Hisobni tanlang', 'Choose an account');
    if (!Number.isFinite(amount) || amount <= 0) return bi('Summani kiriting', 'Enter an amount');
    if (kind !== 'deposit' && amount > account.balance) return bi('Hisobda mablagʻ yetarli emas', 'Insufficient funds');
    if (kind === 'transfer') {
      if (!recipient) return bi('Avval qabul qiluvchini tekshiring', 'Check the recipient first');
      if (recipient.currency !== account.currency)
        return bi(`Valyuta mos emas: ${account.currency} → ${recipient.currency}`, `Currency mismatch: ${account.currency} → ${recipient.currency}`);
      if (recipient.iban === account.iban) return bi('Bir hisobning oʻziga oʻtkazib boʻlmaydi', 'Cannot transfer to the same account');
    }
    return '';
  };

  const toConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = validate();
    setError(msg);
    if (!msg) setStep('confirm');
  };

  const submit = async () => {
    if (!account) return;
    setBusy(true);
    setError('');
    try {
      const payload = { amount, description: description.trim() || undefined };
      let res: { reference: string; balance: number; currency: string };
      if (kind === 'deposit') res = await api.deposit({ accountId: account.id, ...payload });
      else if (kind === 'withdraw') res = await api.withdraw({ accountId: account.id, ...payload });
      else if (audience === 'client') res = await api.myTransfer({ fromAccountId: account.id, toIban: recipient!.iban, ...payload });
      else res = await api.transfer({ fromAccountId: account.id, toIban: recipient!.iban, ...payload });
      setReceipt(res);
      setStep('done');
      notify(
        kind === 'deposit' ? bi('Kirim qilindi', 'Deposited') : kind === 'withdraw' ? bi('Pul yechildi', 'Withdrawn') : bi('Oʻtkazma yuborildi', 'Transfer sent'),
        `${formatMoney(amount, account.currency)}, ${res.reference}`,
      );
      onDone?.();
    } catch (err) {
      setError((err as Error).message);
      setStep('form');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-lapis-700 dark:bg-lapis-950 dark:text-white';

  const title =
    kind === 'deposit' ? bi('Hisobga kirim', 'Deposit funds') : kind === 'withdraw' ? bi('Hisobdan yechish', 'Withdraw funds') : bi('Pul oʻtkazmasi', 'Send a transfer');

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={account?.client_name}>
      {step === 'done' && receipt && account ? (
        <div className="space-y-5 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-firuza-500" />
          <div>
            <p className="font-display text-2xl font-semibold tabular-nums text-slate-950 dark:text-white">{formatMoney(amount, account.currency)}</p>
            <p className="mt-1 text-sm text-slate-500">
              {kind === 'transfer' && recipient ? `${recipient.recipientName}, ${formatIban(recipient.iban)}` : formatIban(account.iban)}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-left text-xs dark:bg-lapis-950">
            <div>
              <dt className="text-slate-500">{bi('Operatsiya raqami', 'Reference')}</dt>
              <dd className="font-mono font-semibold text-slate-900 dark:text-white">{receipt.reference}</dd>
            </div>
            <div>
              <dt className="text-slate-500">{bi('Yangi qoldiq', 'New balance')}</dt>
              <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatMoney(receipt.balance, receipt.currency)}</dd>
            </div>
          </dl>
          <button type="button" onClick={onClose} className="w-full rounded-xl bg-lapis-800 py-2.5 text-sm font-semibold text-white hover:bg-lapis-700">
            {bi('Tayyor', 'Done')}
          </button>
        </div>
      ) : step === 'confirm' && account ? (
        <div className="space-y-5">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">{kind === 'deposit' ? bi('Hisob', 'Account') : bi('Qayerdan', 'From')}</dt>
              <dd className="text-right font-mono text-xs text-slate-900 dark:text-white">{formatIban(account.iban)}</dd>
            </div>
            {kind === 'transfer' && recipient && (
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">{bi('Qayerga', 'To')}</dt>
                <dd className="text-right">
                  <span className="block font-semibold text-slate-900 dark:text-white">{recipient.recipientName}</span>
                  <span className="font-mono text-xs text-slate-500">{formatIban(recipient.iban)}</span>
                </dd>
              </div>
            )}
            {description.trim() && (
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">{bi('Izoh', 'Note')}</dt>
                <dd className="text-right text-slate-900 dark:text-white">{description.trim()}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-4 border-t border-slate-100 pt-3 dark:border-lapis-800">
              <dt className="text-slate-500">{bi('Summa', 'Amount')}</dt>
              <dd className="font-display text-xl font-semibold tabular-nums text-slate-950 dark:text-white">{formatMoney(amount, account.currency)}</dd>
            </div>
          </dl>
          {error && <p className="rounded-lg bg-anor-50 px-3 py-2 text-sm text-anor-700 dark:bg-anor-700/20 dark:text-anor-300">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setStep('form')}
              className="rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-lapis-700 dark:text-slate-200 dark:hover:bg-lapis-800"
            >
              {bi('Oʻzgartirish', 'Edit')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void submit()}
              className="rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-lapis-950 hover:bg-amber-400 disabled:opacity-60"
            >
              {busy ? bi('Bajarilmoqda…', 'Processing…') : kind === 'transfer' ? bi('Oʻtkazmani yuborish', 'Send transfer') : kind === 'deposit' ? bi('Kirim qilish', 'Deposit') : bi('Pulni yechish', 'Withdraw')}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={toConfirm} className="space-y-4">
          {kinds.length > 1 && (
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-lapis-950" role="tablist">
              {kinds.map((k) => {
                const Icon = k.icon;
                return (
                  <button
                    key={k.key}
                    type="button"
                    role="tab"
                    aria-selected={kind === k.key}
                    onClick={() => {
                      setKind(k.key);
                      setError('');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold ${
                      kind === k.key ? 'bg-white text-slate-950 shadow-sm dark:bg-lapis-800 dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {k.label}
                  </button>
                );
              })}
            </div>
          )}

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {kind === 'deposit' ? bi('Qaysi hisobga', 'To account') : bi('Qaysi hisobdan', 'From account')}
            </span>
            {usable.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500 dark:bg-lapis-950">
                {bi('Bu operatsiya uchun faol hisob yoʻq.', 'No active account supports this operation.')}
              </p>
            ) : (
              <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={inputCls}>
                {usable.map((a) => (
                  <option key={a.id} value={a.id}>
                    {ACCOUNT_TYPE_LABELS[a.account_type]?.[lang] ?? a.account_type}, {a.currency}: {formatMoney(a.balance, a.currency)}
                  </option>
                ))}
              </select>
            )}
          </label>

          {kind === 'transfer' && (
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Qabul qiluvchi IBAN yoki hisob raqami', 'Recipient IBAN or account number')}</span>
              <div className="flex gap-2">
                <input
                  value={iban}
                  onChange={(e) => {
                    setIban(e.target.value.toUpperCase());
                    setRecipient(null);
                  }}
                  placeholder="UZ64 ALPH 2020 8000 …"
                  className={`${inputCls} font-mono`}
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  type="button"
                  onClick={() => void lookup()}
                  disabled={iban.replace(/\s/g, '').length < 10}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-lapis-700 dark:text-slate-200 dark:hover:bg-lapis-800"
                >
                  <Search className="h-3.5 w-3.5" /> {bi('Tekshirish', 'Check')}
                </button>
              </div>
              {recipient && (
                <p className="mt-2 rounded-lg bg-firuza-50 px-3 py-2 text-sm text-firuza-700 dark:bg-firuza-900/30 dark:text-firuza-300">
                  {bi('Qabul qiluvchi:', 'Recipient:')} <strong>{recipient.recipientName}</strong>, {recipient.currency}
                </p>
              )}
            </div>
          )}

          <label className="block">
            <span className="mb-1.5 flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span>{bi('Summa', 'Amount')} {account ? `(${account.currency})` : ''}</span>
              {account && kind !== 'deposit' && (
                <button type="button" onClick={() => setAmountText(String(account.balance))} className="font-semibold text-amber-700 hover:underline dark:text-amber-400">
                  {bi('Hammasi', 'Max')}: {formatMoney(account.balance, account.currency)}
                </button>
              )}
            </span>
            <input
              value={amountText}
              onChange={(e) => setAmountText(e.target.value.replace(/[^\d\s.,]/g, ''))}
              inputMode="decimal"
              placeholder="0"
              className={`${inputCls} font-display text-lg tabular-nums`}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Izoh (ixtiyoriy)', 'Note (optional)')}</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={120} className={inputCls} />
          </label>

          {error && <p className="rounded-lg bg-anor-50 px-3 py-2 text-sm text-anor-700 dark:bg-anor-700/20 dark:text-anor-300">{error}</p>}

          <button
            type="submit"
            disabled={usable.length === 0}
            className="w-full rounded-xl bg-lapis-800 py-2.5 text-sm font-semibold text-white hover:bg-lapis-700 disabled:opacity-50 dark:bg-amber-500 dark:text-lapis-950 dark:hover:bg-amber-400"
          >
            {bi('Davom etish', 'Continue')}
          </button>
        </form>
      )}
    </Modal>
  );
};
