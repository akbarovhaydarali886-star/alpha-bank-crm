import React, { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, CheckCircle2, Download, Printer, Search, Wallet } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { Girih } from '../../components/brand/Girih';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { TrendBars } from '../../components/ui/Charts';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import { downloadCsv, formatCompact, formatMoney, formatNumber, formatPeriod, nextPeriod } from '../../utils/formatters';

const selectCls = 'rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-lapis-800 dark:bg-lapis-900';
const card = 'min-w-0 rounded-2xl border border-slate-200 bg-white p-5 dark:border-lapis-900 dark:bg-lapis-900/60';

export const PayrollPage: React.FC = () => {
  const { bi, lang } = useLanguage();
  const { notify, canManagePay, isDirector } = useCrm();

  const [period, setPeriod] = useState('');
  const [status, setStatus] = useState('all');
  const [department, setDepartment] = useState('all');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [slip, setSlip] = useState<any>(null);
  const [confirmBatch, setConfirmBatch] = useState(false);

  const load = async (p = period) => {
    try {
      const res = await api.getPayroll({ ...(p ? { period: p } : {}), status, department });
      setData(res);
      if (!p) setPeriod(res.period);
    } catch (err) {
      notify(bi('Yuklab boʻlmadi', 'Could not load'), (err as Error).message, 'error');
    }
  };

  useEffect(() => {
    if (canManagePay) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, status, department, canManagePay]);

  const records = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.records || []).filter((r: any) => !q || r.full_name.toLowerCase().includes(q) || r.company_id.toLowerCase().includes(q));
  }, [data, search]);

  if (!canManagePay) return <Navigate to="/app" replace />;

  const latest = data?.periods?.[0]?.period as string | undefined;
  const upcoming = latest ? nextPeriod(latest) : undefined;
  const s = data?.summary;

  const payOne = async (r: any) => {
    try {
      await api.payOne(r.id);
      notify(bi('Oylik toʻlandi', 'Salary paid'), `${r.full_name}, ${formatMoney(r.net_salary)}`);
      await load();
    } catch (err) {
      notify(bi('Toʻlanmadi', 'Not paid'), (err as Error).message, 'error');
    }
  };

  const payBatch = async () => {
    setBusy(true);
    try {
      const res = await api.payBatch(period);
      notify(bi('Oyliklar toʻlandi', 'Salaries paid'), `${res.paidCount} ${bi('xodim', 'employees')}`);
      setConfirmBatch(false);
      await load();
    } catch (err) {
      notify(bi('Toʻlanmadi', 'Not paid'), (err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const openPeriod = async () => {
    if (!upcoming) return;
    setBusy(true);
    try {
      const res = await api.generatePayroll(upcoming);
      notify(bi('Yangi davr ochildi', 'Period opened'), `${formatPeriod(upcoming, lang)}: ${res.created} ${bi('xodim', 'employees')}`);
      setPeriod(upcoming);
    } catch (err) {
      notify(bi('Davr ochilmadi', 'Period not opened'), (err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () =>
    downloadCsv(`alpha-oylik-${period}.csv`, [
      ['ID', 'Xodim', 'Boʻlim', 'Lavozim', 'Bazaviy', 'Bonus', 'Soliq (12%)', 'Sof', 'Holat', 'Toʻlangan'],
      ...records.map((r: any) => [r.company_id, r.full_name, r.department, r.position, r.base_salary, r.bonus_amount, r.tax_deduction, r.net_salary, r.status, r.paid_at ?? '']),
    ]);

  return (
    <PortalLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <h1 className="font-display text-2xl font-semibold text-slate-950 dark:text-white">
              {bi('Oylik maosh', 'Payroll')}, {period ? formatPeriod(period, lang) : '…'}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {bi('Bazaviy oylik + KPI bonus − 12% daromad soligʻi = qoʻlga tegadigan summa.', 'Base salary + KPI bonus − 12% income tax = take-home pay.')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {upcoming && period === latest && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void openPeriod()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:border-slate-400 disabled:opacity-60 dark:border-lapis-700 dark:bg-lapis-900"
              >
                <CalendarPlus className="h-4 w-4" /> {bi(`${formatPeriod(upcoming, lang)} oyini ochish`, `Open ${formatPeriod(upcoming, lang)}`)}
              </button>
            )}
            <button
              type="button"
              onClick={exportCsv}
              disabled={!records.length}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:border-slate-400 disabled:opacity-50 dark:border-lapis-700 dark:bg-lapis-900"
            >
              <Download className="h-4 w-4" /> CSV
            </button>
            {isDirector && s?.pending_count > 0 && (
              <button
                type="button"
                onClick={() => setConfirmBatch(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-lapis-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-lapis-700 dark:bg-amber-500 dark:text-lapis-950"
              >
                <CheckCircle2 className="h-4 w-4" /> {bi(`Hammasini toʻlash (${s.pending_count})`, `Pay all (${s.pending_count})`)}
              </button>
            )}
          </div>
        </div>

        {s && (
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="relative overflow-hidden rounded-2xl bg-lapis-800 p-6 text-white lg:col-span-1">
              <Girih className="text-amber-300/[0.09]" />
              <p className="relative text-sm text-lapis-100">{bi('Qoʻlga beriladigan jami', 'Total take-home pay')}</p>
              <p className="relative mt-1 font-display text-3xl font-semibold tabular-nums">{formatCompact(s.total_net, 'UZS')}</p>
              <div className="relative mt-4 h-1.5 overflow-hidden rounded-full bg-lapis-950/50">
                <div className="h-full rounded-full bg-amber-400" style={{ width: `${(s.paid_count / Math.max(1, s.count)) * 100}%` }} />
              </div>
              <p className="relative mt-2 text-xs text-lapis-100">
                {s.paid_count} / {s.count} {bi('toʻlangan', 'paid')}, {formatCompact(s.paid_net, 'UZS')}
              </p>
            </div>
            <dl className={`${card} flex flex-col justify-center divide-y divide-slate-100 py-3 text-sm lg:col-span-1 dark:divide-lapis-800`}>
              <div className="flex items-baseline justify-between gap-3 py-2">
                <dt className="text-slate-500">{bi('Bazaviy oyliklar', 'Base salaries')}</dt>
                <dd className="font-semibold tabular-nums">{formatCompact(s.total_base, 'UZS')}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2">
                <dt className="text-slate-500">{bi('KPI bonuslari', 'KPI bonuses')}</dt>
                <dd className="font-semibold tabular-nums text-firuza-700 dark:text-firuza-300">+{formatCompact(s.total_bonus, 'UZS')}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2">
                <dt className="text-slate-500">{bi('Daromad soligʻi, 12%', 'Income tax, 12%')}</dt>
                <dd className="font-semibold tabular-nums">−{formatCompact(s.total_tax, 'UZS')}</dd>
              </div>
            </dl>
            <div className={`${card} lg:col-span-1`}>
              <p className="mb-1 text-xs text-slate-500">{bi('Sof oylik fondi, oylar boʻyicha', 'Net payroll by month')}</p>
              <TrendBars
                data={(data.trend || []).map((t: any) => ({ label: formatPeriod(t.period, lang).slice(0, 3), value: t.total_net }))}
                format={(n) => formatCompact(n, 'UZS')}
                seriesLabel={bi('Sof oylik', 'Net pay')}
                height={110}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={bi('Xodim ismi yoki ID', 'Employee name or ID')}
              aria-label={bi('Qidirish', 'Search')}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm dark:border-lapis-800 dark:bg-lapis-900"
            />
          </div>
          <select value={period} onChange={(e) => setPeriod(e.target.value)} className={selectCls} aria-label={bi('Davr', 'Period')}>
            {(data?.periods || []).map((p: any) => (
              <option key={p.period} value={p.period}>
                {formatPeriod(p.period, lang)}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls} aria-label={bi('Holat', 'Status')}>
            <option value="all">{bi('Barcha holatlar', 'All statuses')}</option>
            <option value="paid">{bi('Toʻlangan', 'Paid')}</option>
            <option value="pending">{bi('Kutilmoqda', 'Pending')}</option>
          </select>
          <select value={department} onChange={(e) => setDepartment(e.target.value)} className={selectCls} aria-label={bi('Boʻlim', 'Department')}>
            <option value="all">{bi('Barcha boʻlimlar', 'All departments')}</option>
            {(data?.departments || []).map((d: any) => (
              <option key={d.department} value={d.department}>
                {d.department}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-lapis-900 dark:bg-lapis-900/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-lapis-800">
              <tr>
                <th className="px-4 py-3 font-semibold">{bi('Xodim', 'Employee')}</th>
                <th className="px-4 py-3 font-semibold">{bi('Daraja', 'Grade')}</th>
                <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">{bi('Bazaviy, soʻm', 'Base, UZS')}</th>
                <th className="px-4 py-3 text-right font-semibold">{bi('Bonus', 'Bonus')}</th>
                <th className="px-4 py-3 text-right font-semibold">{bi('Soliq', 'Tax')}</th>
                <th className="px-4 py-3 text-right font-semibold">{bi('Qoʻlga', 'Net')}</th>
                <th className="px-4 py-3 font-semibold">{bi('Holat', 'Status')}</th>
                <th className="px-4 py-3">
                  <span className="sr-only">{bi('Amallar', 'Actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-lapis-800">
              {records.map((r: any) => (
                <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-lapis-800/40">
                  <td className="px-4 py-3">
                    <Link to={`/app/employees/${r.employee_id}`} className="font-semibold text-slate-900 hover:underline dark:text-white">
                      {r.full_name}
                    </Link>
                    <p className="text-xs text-slate-500">{r.department}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge value={r.grade} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{formatNumber(r.base_salary)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-firuza-700 dark:text-firuza-300">+{formatNumber(r.bonus_amount)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-500">{'−'}{formatNumber(r.tax_deduction)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{formatNumber(r.net_salary)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge value={r.status} label={r.status === 'paid' ? bi('Toʻlangan', 'Paid') : bi('Kutilmoqda', 'Pending')} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button type="button" onClick={() => setSlip(r)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-lapis-700 dark:hover:bg-lapis-800">
                        {bi('Varaqa', 'Payslip')}
                      </button>
                      {r.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => void payOne(r)}
                          className="inline-flex items-center gap-1 rounded-lg bg-lapis-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-lapis-700 dark:bg-lapis-600"
                        >
                          <Wallet className="h-3 w-3" /> {bi('Toʻlash', 'Pay')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {data && records.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    {bi('Bu filtrlar boʻyicha yozuv yoʻq.', 'No payroll rows for these filters.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={confirmBatch} onClose={() => setConfirmBatch(false)} title={bi('Barcha oyliklarni toʻlash', 'Pay all salaries')}>
        {s && (
          <div className="space-y-5">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {bi(
                `${formatPeriod(period, lang)} uchun ${s.pending_count} xodimga oylik toʻlanadi. Bu amalni bekor qilib boʻlmaydi.`,
                `${s.pending_count} employees will be paid for ${formatPeriod(period, lang)}. This cannot be undone.`,
              )}
            </p>
            <p className="font-display text-2xl font-semibold tabular-nums">{formatMoney(s.total_net - s.paid_net)}</p>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setConfirmBatch(false)} className="rounded-xl border border-slate-300 py-2.5 text-sm font-semibold dark:border-lapis-700">
                {bi('Bekor qilish', 'Cancel')}
              </button>
              <button type="button" disabled={busy} onClick={() => void payBatch()} className="rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-lapis-950 hover:bg-amber-400 disabled:opacity-60">
                {busy ? bi('Toʻlanmoqda…', 'Paying…') : bi('Oyliklarni toʻlash', 'Pay salaries')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(slip)} onClose={() => setSlip(null)} title={bi('Hisob-kitob varaqasi', 'Payslip')} subtitle={slip ? formatPeriod(slip.period, lang) : ''}>
        {slip && (
          <div className="space-y-5">
            <div>
              <p className="font-display text-lg font-semibold text-slate-950 dark:text-white">{slip.full_name}</p>
              <p className="text-sm text-slate-500">
                {slip.position}, {slip.department}
              </p>
              <p className="font-mono text-xs text-slate-500">{slip.company_id}</p>
            </div>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">{bi('Bazaviy oylik', 'Base salary')}</dt>
                <dd className="tabular-nums">{formatMoney(slip.base_salary)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">
                  {bi('KPI bonusi', 'KPI bonus')} ({slip.bonus_percent}%, KPI {slip.kpi_score})
                </dt>
                <dd className="tabular-nums">+{formatMoney(slip.bonus_amount)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2.5 dark:border-lapis-800">
                <dt className="text-slate-500">{bi('Hisoblangan', 'Gross')}</dt>
                <dd className="tabular-nums">{formatMoney(slip.base_salary + slip.bonus_amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">{bi('Daromad soligʻi (12%)', 'Income tax (12%)')}</dt>
                <dd className="tabular-nums">{'−'}{formatMoney(slip.tax_deduction)}</dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-slate-200 pt-3 dark:border-lapis-700">
                <dt className="font-semibold">{bi('Qoʻlga beriladi', 'Take-home pay')}</dt>
                <dd className="font-display text-xl font-semibold tabular-nums">{formatMoney(slip.net_salary)}</dd>
              </div>
            </dl>
            <p className="text-xs text-slate-500">
              {slip.status === 'paid'
                ? bi(`Toʻlangan: ${slip.paid_at?.slice(0, 10)}`, `Paid on ${slip.paid_at?.slice(0, 10)}`)
                : bi('Hali toʻlanmagan', 'Not paid yet')}
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold dark:border-lapis-700"
            >
              <Printer className="h-4 w-4" /> {bi('Chop etish', 'Print')}
            </button>
          </div>
        )}
      </Modal>
    </PortalLayout>
  );
};
