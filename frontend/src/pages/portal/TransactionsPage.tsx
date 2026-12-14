import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import type { Transaction } from '../../types/crm';
import { TX_LABELS, downloadCsv, formatCompact, formatDateTime, formatIban, formatMoney, formatSigned } from '../../utils/formatters';

const selectCls = 'rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-lapis-800 dark:bg-lapis-900';

export const TransactionsPage: React.FC = () => {
  const { bi, lang } = useLanguage();
  const { notify } = useCrm();

  const [rows, setRows] = useState<Transaction[]>([]);
  const [totals, setTotals] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [currency, setCurrency] = useState('all');
  const [direction, setDirection] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => setPage(1), [search, type, currency, direction]);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.getTransactions({ search, type, currency, direction, page: String(page), limit: '30' });
        if (cancelled) return;
        setRows(res.transactions);
        setTotals(res.totals30d);
        setPagination(res.pagination);
      } catch (err) {
        if (!cancelled) notify(bi('Yuklab boʻlmadi', 'Could not load'), (err as Error).message, 'error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, search ? 250 : 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, type, currency, direction, page]);

  const exportCsv = () => {
    downloadCsv(`alpha-tranzaksiyalar-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Sana', 'Referens', 'Mijoz', 'IBAN', 'Turi', 'Summa', 'Valyuta', 'Qoldiq', 'Izoh', 'Kim bajardi'],
      ...rows.map((t) => [t.created_at, t.reference, t.client_name, t.iban, t.type, t.amount, t.currency, t.balance_after, t.description, t.initiated_by]),
    ]);
  };

  return (
    <PortalLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-2xl font-semibold text-slate-950 dark:text-white">{bi('Tranzaksiyalar', 'Transactions')}</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {bi('Barcha hisoblar boʻyicha har bir kirim va chiqim.', 'Every credit and debit across all accounts.')}
            </p>
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!rows.length}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:border-slate-400 disabled:opacity-50 dark:border-lapis-700 dark:bg-lapis-900"
          >
            <Download className="h-4 w-4" /> {bi('Sahifani CSV ga yuklash', 'Export page to CSV')}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[...totals].sort((a, b) => ['UZS', 'USD', 'EUR'].indexOf(a.currency) - ['UZS', 'USD', 'EUR'].indexOf(b.currency)).map((t) => (
            <div key={t.currency} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-lapis-900 dark:bg-lapis-900/60">
              <p className="text-sm text-slate-500">
                {t.currency}, {bi('30 kun', '30 days')}, {t.count} {bi('operatsiya', 'operations')}
              </p>
              <dl className="mt-3 space-y-1.5 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-slate-500">{bi('Kirim', 'In')}</dt>
                  <dd className="whitespace-nowrap font-display text-base font-semibold tabular-nums text-firuza-700 dark:text-firuza-300">+{formatCompact(t.inflow, t.currency)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-slate-500">{bi('Chiqim', 'Out')}</dt>
                  <dd className="whitespace-nowrap font-display text-base font-semibold tabular-nums text-slate-700 dark:text-slate-200">{'\u2212'}{formatCompact(t.outflow, t.currency)}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={bi('Referens, IBAN, mijoz', 'Reference, IBAN, client')}
              aria-label={bi('Qidirish', 'Search')}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm dark:border-lapis-800 dark:bg-lapis-900"
            />
          </div>
          <select value={type} onChange={(e) => setType(e.target.value)} className={selectCls} aria-label={bi('Turi', 'Type')}>
            <option value="all">{bi('Barcha turlar', 'All types')}</option>
            {Object.entries(TX_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v[lang]}
              </option>
            ))}
          </select>
          <select value={direction} onChange={(e) => setDirection(e.target.value)} className={selectCls} aria-label={bi('Yoʻnalish', 'Direction')}>
            <option value="all">{bi('Kirim va chiqim', 'In and out')}</option>
            <option value="in">{bi('Faqat kirim', 'Inflow only')}</option>
            <option value="out">{bi('Faqat chiqim', 'Outflow only')}</option>
          </select>
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={selectCls} aria-label={bi('Valyuta', 'Currency')}>
            <option value="all">{bi('Barcha valyutalar', 'All currencies')}</option>
            <option value="UZS">UZS</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-lapis-900 dark:bg-lapis-900/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-lapis-800">
              <tr>
                <th className="px-4 py-3 font-semibold">{bi('Vaqt', 'Time')}</th>
                <th className="px-4 py-3 font-semibold">{bi('Mijoz va hisob', 'Client and account')}</th>
                <th className="px-4 py-3 font-semibold">{bi('Operatsiya', 'Operation')}</th>
                <th className="px-4 py-3 text-right font-semibold">{bi('Summa', 'Amount')}</th>
                <th className="px-4 py-3 text-right font-semibold">{bi('Qoldiq', 'Balance after')}</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 dark:divide-lapis-800 ${loading ? 'opacity-60' : ''}`}>
              {rows.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-lapis-800/40">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                    {formatDateTime(t.created_at, lang)}
                    <p className="font-mono text-[11px]">{t.reference}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Link to={`/app/clients/${t.client_id}`} className="font-semibold text-slate-900 hover:underline dark:text-white">
                      {t.client_name}
                    </Link>
                    <p className="font-mono text-[11px] text-slate-500">{formatIban(t.iban)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-slate-900 dark:text-white">{t.description}</p>
                    <p className="text-xs text-slate-500">
                      {TX_LABELS[t.type]?.[lang]}, {t.initiated_by}
                    </p>
                  </td>
                  <td className={`whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums ${t.amount >= 0 ? 'text-firuza-700 dark:text-firuza-300' : ''}`}>
                    {formatSigned(t.amount, t.currency)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-500">{formatMoney(t.balance_after, t.currency)}</td>
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                    {bi('Filtrga mos operatsiya topilmadi.', 'No transactions match these filters.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>
            {pagination.total.toLocaleString('en-US')} {bi('ta operatsiya', 'transactions')}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label={bi('Oldingi sahifa', 'Previous page')} className="rounded-lg border border-slate-200 p-2 disabled:opacity-40 dark:border-lapis-800">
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
    </PortalLayout>
  );
};
