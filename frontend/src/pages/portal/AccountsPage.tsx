import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, ChevronLeft, ChevronRight, Lock, Plus, Search, Unlock } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { OpenAccountModal } from '../../components/banking/OpenAccountModal';
import { OperationModal, type OperationAccount } from '../../components/banking/OperationModal';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import { ACCOUNT_TYPE_LABELS, formatCompact, formatIban, formatMoney } from '../../utils/formatters';

const selectCls =
  'rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-lapis-800 dark:bg-lapis-900';

export const AccountsPage: React.FC = () => {
  const { bi, lang } = useLanguage();
  const { notify } = useCrm();
  const [params] = useSearchParams();

  const [accounts, setAccounts] = useState<any[]>([]);
  const [summary, setSummary] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [currency, setCurrency] = useState('all');
  const [accountType, setAccountType] = useState('all');
  const [status, setStatus] = useState(params.get('status') || 'all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [opAccount, setOpAccount] = useState<OperationAccount | null>(null);
  const [openNew, setOpenNew] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAccounts({ search, currency, accountType, status, page: String(page), limit: '25' });
      setAccounts(res.accounts || []);
      setSummary(res.summary || []);
      setPagination(res.pagination);
    } catch (err) {
      notify(bi('Yuklab boʻlmadi', 'Could not load'), (err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, currency, accountType, status, page]);

  useEffect(() => {
    const t = setTimeout(() => void load(), search ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  useEffect(() => setPage(1), [search, currency, accountType, status]);

  const toggleStatus = async (a: any) => {
    const next = a.status === 'active' ? 'frozen' : 'active';
    try {
      await api.setAccountStatus(a.id, next);
      notify(next === 'frozen' ? bi('Hisob muzlatildi', 'Account frozen') : bi('Hisob faollashtirildi', 'Account unfrozen'), formatIban(a.iban));
      await load();
    } catch (err) {
      notify(bi('Bajarilmadi', 'Not done'), (err as Error).message, 'error');
    }
  };

  return (
    <PortalLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-2xl font-semibold text-slate-950 dark:text-white">{bi('Mijozlar hisoblari', 'Client accounts')}</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {bi('Kirim, yechish va oʻtkazmalar shu yerdan bajariladi.', 'Deposits, withdrawals and transfers start here.')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpenNew(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-lapis-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-lapis-700 dark:bg-amber-500 dark:text-lapis-950"
          >
            <Plus className="h-4 w-4" /> {bi('Hisob ochish', 'Open account')}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {summary.map((s) => (
            <div key={s.currency} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-lapis-900 dark:bg-lapis-900/60">
              <p className="text-sm text-slate-500">
                {s.currency}, {s.count} {bi('ta hisob', 'accounts')}
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{formatCompact(s.total_balance, s.currency)}</p>
              {s.loan_balance > 0 && (
                <p className="mt-1 text-xs text-slate-500">
                  {bi('Kreditlar', 'Loans')}: {formatCompact(s.loan_balance, s.currency)}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={bi('IBAN yoki mijoz ismi', 'IBAN or client name')}
              aria-label={bi('Qidirish', 'Search')}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm dark:border-lapis-800 dark:bg-lapis-900"
            />
          </div>
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={selectCls} aria-label={bi('Valyuta', 'Currency')}>
            <option value="all">{bi('Barcha valyutalar', 'All currencies')}</option>
            <option value="UZS">UZS</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </select>
          <select value={accountType} onChange={(e) => setAccountType(e.target.value)} className={selectCls} aria-label={bi('Hisob turi', 'Account type')}>
            <option value="all">{bi('Barcha turlar', 'All types')}</option>
            {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v[lang]}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls} aria-label={bi('Holat', 'Status')}>
            <option value="all">{bi('Barcha holatlar', 'All statuses')}</option>
            <option value="active">{bi('Faol', 'Active')}</option>
            <option value="frozen">{bi('Muzlatilgan', 'Frozen')}</option>
            <option value="closed">{bi('Yopilgan', 'Closed')}</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-lapis-900 dark:bg-lapis-900/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-lapis-800">
              <tr>
                <th className="px-4 py-3 font-semibold">{bi('Mijoz', 'Client')}</th>
                <th className="px-4 py-3 font-semibold">{bi('Hisob', 'Account')}</th>
                <th className="px-4 py-3 text-right font-semibold">{bi('Qoldiq', 'Balance')}</th>
                <th className="px-4 py-3 font-semibold">{bi('Holat', 'Status')}</th>
                <th className="px-4 py-3 text-right font-semibold">
                  <span className="sr-only">{bi('Amallar', 'Actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 dark:divide-lapis-800 ${loading ? 'opacity-60' : ''}`}>
              {accounts.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-lapis-800/40">
                  <td className="px-4 py-3">
                    <Link to={`/app/clients/${a.client_id}`} className="font-semibold text-slate-900 hover:underline dark:text-white">
                      {a.client_name}
                    </Link>
                    <p className="text-xs text-slate-500">{lang === 'uz' ? a.category_name_uz : a.category_name}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs text-slate-700 dark:text-slate-300">{formatIban(a.iban)}</p>
                    <p className="text-xs text-slate-500">
                      {ACCOUNT_TYPE_LABELS[a.account_type]?.[lang]}
                      {a.interest_rate > 0 ? `, ${a.interest_rate}%` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatMoney(a.balance, a.currency)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge value={a.status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      {a.status === 'active' && a.account_type !== 'loan' && (
                        <button
                          type="button"
                          onClick={() => setOpAccount(a)}
                          className="inline-flex items-center gap-1 rounded-lg bg-lapis-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-lapis-700 dark:bg-lapis-600"
                        >
                          <ArrowLeftRight className="h-3 w-3" /> {bi('Operatsiya', 'Operate')}
                        </button>
                      )}
                      {a.status !== 'closed' && (
                        <button
                          type="button"
                          onClick={() => void toggleStatus(a)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-lapis-700 dark:hover:bg-lapis-800"
                        >
                          {a.status === 'active' ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                          {a.status === 'active' ? bi('Muzlatish', 'Freeze') : bi('Faollashtirish', 'Unfreeze')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && accounts.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                    {bi('Filtrga mos hisob topilmadi. Filtrlarni oʻzgartirib koʻring.', 'No accounts match. Try different filters.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>
            {pagination.total.toLocaleString('en-US')} {bi('ta hisob', 'accounts')}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label={bi('Oldingi sahifa', 'Previous page')}
              className="rounded-lg border border-slate-200 p-2 disabled:opacity-40 dark:border-lapis-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="tabular-nums">
              {pagination.page} / {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              aria-label={bi('Keyingi sahifa', 'Next page')}
              className="rounded-lg border border-slate-200 p-2 disabled:opacity-40 dark:border-lapis-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <OperationModal
        open={Boolean(opAccount)}
        onClose={() => setOpAccount(null)}
        accounts={opAccount ? [opAccount] : []}
        initialAccountId={opAccount?.id}
        initialKind="deposit"
        audience="staff"
        onDone={() => void load()}
      />
      <OpenAccountModal open={openNew} onClose={() => setOpenNew(false)} onDone={() => void load()} />
    </PortalLayout>
  );
};
