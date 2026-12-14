import React, { useEffect, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import { ACCOUNT_TYPE_LABELS, formatIban, parseAmountInput } from '../../utils/formatters';
import { Modal } from '../ui/Modal';

const inputCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-lapis-700 dark:bg-lapis-950 dark:text-white';

export const OpenAccountModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onDone?: () => void;
  client?: { id: string; full_name: string };
}> = ({ open, onClose, onDone, client }) => {
  const { bi, lang } = useLanguage();
  const { notify } = useCrm();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [picked, setPicked] = useState<{ id: string; full_name: string } | null>(client ?? null);
  const [currency, setCurrency] = useState('UZS');
  const [accountType, setAccountType] = useState('savings');
  const [opening, setOpening] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<{ iban: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setPicked(client ?? null);
    setQuery('');
    setResults([]);
    setCurrency('UZS');
    setAccountType('savings');
    setOpening('');
    setError('');
    setCreated(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, client?.id]);

  useEffect(() => {
    if (picked || query.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(() => {
      api
        .getClients({ search: query.trim(), limit: '10' })
        .then((r) => setResults(r.clients || []))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(t);
  }, [query, picked]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!picked) {
      setError(bi('Mijozni tanlang', 'Choose a client'));
      return;
    }
    const balance = opening.trim() ? parseAmountInput(opening) : 0;
    if (!Number.isFinite(balance) || balance < 0) {
      setError(bi('Summa notoʻgʻri', 'Invalid amount'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.openAccount({ clientId: picked.id, currency, accountType, balance });
      setCreated({ iban: res.iban });
      notify(bi('Hisob ochildi', 'Account opened'), formatIban(res.iban));
      onDone?.();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={bi('Yangi hisob ochish', 'Open a new account')} subtitle={picked?.full_name}>
      {created ? (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-firuza-500" />
          <p className="text-sm text-slate-500">{bi('Hisob raqami', 'Account IBAN')}</p>
          <p className="font-mono text-base font-semibold text-slate-900 dark:text-white">{formatIban(created.iban)}</p>
          <button type="button" onClick={onClose} className="w-full rounded-xl bg-lapis-800 py-2.5 text-sm font-semibold text-white">
            {bi('Tayyor', 'Done')}
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {!client && (
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Mijoz', 'Client')}</span>
              {picked ? (
                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm dark:bg-lapis-950">
                  <span>
                    <strong>{picked.full_name}</strong> <span className="text-slate-500">{picked.id}</span>
                  </span>
                  <button type="button" onClick={() => setPicked(null)} className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400">
                    {bi('Oʻzgartirish', 'Change')}
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={bi('Ism, ID yoki email', 'Name, ID or email')} className={`${inputCls} pl-9`} />
                  {results.length > 0 && (
                    <ul className="absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-lapis-700 dark:bg-lapis-900">
                      {results.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => setPicked({ id: c.id, full_name: c.full_name })}
                            className="flex w-full justify-between px-3.5 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-lapis-800"
                          >
                            <span className="font-semibold">{c.full_name}</span>
                            <span className="text-xs text-slate-500">{c.id}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Hisob turi', 'Account type')}</span>
              <select value={accountType} onChange={(e) => setAccountType(e.target.value)} className={inputCls}>
                {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v[lang]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Valyuta', 'Currency')}</span>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputCls}>
                <option value="UZS">UZS</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {accountType === 'loan' ? bi('Kredit summasi', 'Loan principal') : bi('Boshlangʻich kirim (ixtiyoriy)', 'Opening deposit (optional)')}
            </span>
            <input value={opening} onChange={(e) => setOpening(e.target.value.replace(/[^\d\s.,]/g, ''))} inputMode="decimal" placeholder="0" className={`${inputCls} tabular-nums`} />
          </label>

          {error && <p className="rounded-lg bg-anor-50 px-3 py-2 text-sm text-anor-700 dark:bg-anor-700/20 dark:text-anor-300">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-lapis-800 py-2.5 text-sm font-semibold text-white hover:bg-lapis-700 disabled:opacity-60 dark:bg-amber-500 dark:text-lapis-950"
          >
            {busy ? bi('Ochilmoqda…', 'Opening…') : bi('Hisob ochish', 'Open account')}
          </button>
        </form>
      )}
    </Modal>
  );
};
