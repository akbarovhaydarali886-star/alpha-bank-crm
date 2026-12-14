import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, ShieldCheck, Snowflake, UserPlus, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TransactionList } from '../../components/banking/TransactionList';
import { Girih } from '../../components/brand/Girih';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { InOutBars } from '../../components/ui/Charts';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import { formatCompact, formatLongDate, formatMoney, formatPeriod } from '../../utils/formatters';

const card = 'min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-lapis-900 dark:bg-lapis-900/60';

export const DashboardPage: React.FC = () => {
  const { bi, lang } = useLanguage();
  const { canManagePay } = useCrm();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getDashboard().then(setData).catch((e) => setError((e as Error).message));
  }, []);

  if (!data) {
    return (
      <PortalLayout>
        <div className="space-y-4" aria-busy="true">
          {error ? (
            <p className="rounded-xl bg-anor-50 p-4 text-sm text-anor-700">{error}</p>
          ) : (
            <>
              <div className="h-48 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-lapis-900" />
              <div className="grid gap-4 lg:grid-cols-3">
                <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70 lg:col-span-2 dark:bg-lapis-900" />
                <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-lapis-900" />
              </div>
            </>
          )}
        </div>
      </PortalLayout>
    );
  }

  const bal = (cur: string) => data.metrics.balancesByCurrency.find((b: any) => b.currency === cur) ?? { total_balance: 0, loan_balance: 0 };
  const uzs = bal('UZS');
  const usd = bal('USD');
  const eur = bal('EUR');
  const latestPayroll = data.metrics.payrollSummary?.[0];
  const flowIn = data.cashflow.reduce((s: number, d: any) => s + d.inflow, 0);
  const flowOut = data.cashflow.reduce((s: number, d: any) => s + d.outflow, 0);
  const net = flowIn - flowOut;

  const dateLabel = formatLongDate(new Date(), lang);

  return (
    <PortalLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">{dateLabel}</p>
            <h1 className="font-display text-2xl font-semibold text-slate-950 sm:text-3xl dark:text-white">{bi('Bank holati', 'Bank at a glance')}</h1>
          </div>
          <div className="flex gap-2">
            <Link
              to="/app/clients?new=1"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:border-slate-400 dark:border-lapis-700 dark:bg-lapis-900 dark:text-slate-100"
            >
              <UserPlus className="h-4 w-4" /> {bi('Yangi mijoz', 'New client')}
            </Link>
            <Link
              to="/app/accounts"
              className="inline-flex items-center gap-2 rounded-xl bg-lapis-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-lapis-700 dark:bg-amber-500 dark:text-lapis-950 dark:hover:bg-amber-400"
            >
              <ArrowLeftRight className="h-4 w-4" /> {bi('Operatsiya', 'New operation')}
            </Link>
          </div>
        </div>

        {/* Hero: deposits held — the number the bank lives by */}
        <section className="relative overflow-hidden rounded-2xl bg-lapis-800 p-6 text-white sm:p-8">
          <Girih className="text-amber-300/[0.09]" size={64} />
          <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr]">
            <div className="ink-in">
              <p className="text-sm text-lapis-100">{bi('Mijozlar hisoblaridagi mablagʻ', 'Client deposits held')}</p>
              <p className="mt-2 font-display text-4xl font-semibold tabular-nums sm:text-5xl">{formatCompact(uzs.total_balance, 'UZS')}</p>
              <p className="mt-3 text-sm text-lapis-100">
                {formatMoney(usd.total_balance, 'USD')} {bi('va', 'and')} {formatMoney(eur.total_balance, 'EUR')} {bi('valyuta hisoblarida', 'in FX accounts')}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5 self-end text-sm">
              <div>
                <dt className="text-lapis-200">{bi('Mijozlar', 'Clients')}</dt>
                <dd className="font-display text-xl font-semibold tabular-nums">{data.metrics.clientCount.toLocaleString('en-US')}</dd>
              </div>
              <div>
                <dt className="text-lapis-200">{bi('Hisoblar', 'Accounts')}</dt>
                <dd className="font-display text-xl font-semibold tabular-nums">{data.metrics.accountCount.toLocaleString('en-US')}</dd>
              </div>
              <div>
                <dt className="text-lapis-200">{bi('Kredit portfeli', 'Loan book')}</dt>
                <dd className="font-display text-xl font-semibold tabular-nums">{formatCompact(uzs.loan_balance, 'UZS')}</dd>
              </div>
              <div>
                <dt className="text-lapis-200">{bi('14 kunlik sof oqim', '14-day net flow')}</dt>
                <dd className={`font-display text-xl font-semibold tabular-nums ${net >= 0 ? 'text-firuza-300' : 'text-anor-300'}`}>
                  {net >= 0 ? '+' : '−'}
                  {formatCompact(Math.abs(net), 'UZS')}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
          <section className={`${card} lg:col-span-2`}>
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">{bi('Pul oqimi, soʻm', 'Cash flow, UZS')}</h2>
              <span className="text-xs text-slate-500">{bi('Oxirgi 14 kun', 'Last 14 days')}</span>
            </div>
            <InOutBars
              data={data.cashflow.map((d: any) => ({ label: d.day.slice(8, 10) + '.' + d.day.slice(5, 7), inflow: d.inflow, outflow: d.outflow }))}
              format={(n) => formatCompact(n, 'UZS')}
              axisFormat={(n) => (n === 0 ? "0" : n >= 1e9 ? `${+(n / 1e9).toFixed(2)} mlrd` : `${Math.round(n / 1e6)} mln`)}
              labels={{ inflow: bi('Kirim', 'Inflow'), outflow: bi('Chiqim', 'Outflow'), table: bi('Jadval', 'Table'), chart: bi('Grafik', 'Chart'), period: bi('Kun', 'Day') }}
            />
          </section>

          <section className="space-y-4">
            <div className={card}>
              <h2 className="mb-3 font-display text-base font-semibold text-slate-950 dark:text-white">{bi('Eʼtibor talab qiladi', 'Needs attention')}</h2>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link to="/app/clients?kyc=pending" className="flex items-center gap-3 rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-lapis-800">
                    <ShieldCheck className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                    <span className="flex-1">{bi('KYC tekshiruvi kutilmoqda', 'KYC review pending')}</span>
                    <span className="font-semibold tabular-nums">{data.alerts.pendingKyc}</span>
                  </Link>
                </li>
                <li>
                  <Link to="/app/accounts?status=frozen" className="flex items-center gap-3 rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-lapis-800">
                    <Snowflake className="h-5 w-5 text-lapis-500 dark:text-lapis-300" />
                    <span className="flex-1">{bi('Muzlatilgan hisoblar', 'Frozen accounts')}</span>
                    <span className="font-semibold tabular-nums">{data.alerts.frozenAccounts}</span>
                  </Link>
                </li>
                {canManagePay && latestPayroll && latestPayroll.paid_count < latestPayroll.total_count && (
                  <li>
                    <Link to="/app/payroll" className="flex items-center gap-3 rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-lapis-800">
                      <AlertTriangle className="h-5 w-5 text-anor-500" />
                      <span className="flex-1">{bi('Toʻlanmagan oyliklar', 'Unpaid salaries')}</span>
                      <span className="font-semibold tabular-nums">{latestPayroll.total_count - latestPayroll.paid_count}</span>
                    </Link>
                  </li>
                )}
              </ul>
            </div>

            {canManagePay && latestPayroll && (
              <Link to="/app/payroll" className={`${card} block hover:border-amber-400`}>
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <Wallet className="h-4 w-4 text-amber-600" /> {bi('Oylik fondi', 'Payroll')}, {formatPeriod(latestPayroll.period, lang)}
                </div>
                <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-950 dark:text-white">{formatCompact(latestPayroll.total_net, 'UZS')}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-lapis-800">
                  <div className="h-full rounded-full bg-firuza-500" style={{ width: `${(latestPayroll.paid_count / Math.max(1, latestPayroll.total_count)) * 100}%` }} />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {latestPayroll.paid_count} / {latestPayroll.total_count} {bi('xodimga toʻlangan', 'employees paid')}
                </p>
              </Link>
            )}
          </section>
        </div>

        <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
          <section className={card}>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">{bi('Soʻnggi operatsiyalar', 'Latest transactions')}</h2>
              <Link to="/app/transactions" className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400">
                {bi('Barchasi', 'View all')}
              </Link>
            </div>
            <TransactionList transactions={data.recentTransactions} showClient compact />
          </section>

          <section className={card}>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">{bi('Mijoz segmentlari', 'Client segments')}</h2>
              <Link to="/app/categories" className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400">
                {bi('Batafsil', 'Details')}
              </Link>
            </div>
            <ul className="space-y-3">
              {data.categories.map((c: any) => {
                const share = (c.client_count / Math.max(1, data.metrics.clientCount)) * 100;
                return (
                  <li key={c.slug}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-semibold text-slate-900 dark:text-white">{lang === 'uz' ? c.name_uz : c.name}</span>
                      <span className="tabular-nums text-slate-500">
                        {c.client_count} {bi('mijoz', 'clients')}, {formatCompact(c.uzs_volume, 'UZS')}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-lapis-800">
                      <div className="h-full rounded-full bg-lapis-500 dark:bg-lapis-300" style={{ width: `${share}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>

            <h3 className="mb-2 mt-7 font-display text-sm font-semibold text-slate-950 dark:text-white">{bi('Eng koʻp mijozga ega xodimlar', 'Officers with the largest books')}</h3>
            <ul className="divide-y divide-slate-100 dark:divide-lapis-800">
              {data.topEmployees.slice(0, 5).map((emp: any) => (
                <li key={emp.id}>
                  <Link to={`/app/employees/${emp.id}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:text-amber-700 dark:hover:text-amber-300">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{emp.full_name}</span>
                      <span className="block truncate text-xs text-slate-500">{emp.position}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-xs tabular-nums text-slate-500">
                        {emp.client_count} {bi('mijoz', 'clients')}
                      </span>
                      <StatusBadge value={emp.grade} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </PortalLayout>
  );
};
