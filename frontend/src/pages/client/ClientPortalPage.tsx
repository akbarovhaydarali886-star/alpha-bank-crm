import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Briefcase,
  History,
  Building2,
  Calculator,
  Globe,
  LogOut,
  MessageSquare,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AiAssistantPanel } from '../../components/ai/AiAssistantPanel';
import { OperationModal } from '../../components/banking/OperationModal';
import { TransactionList } from '../../components/banking/TransactionList';
import { AlphaLogo } from '../../components/brand/AlphaLogo';
import { Girih } from '../../components/brand/Girih';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import type { ClientAccount, CrmInteraction, Transaction } from '../../types/crm';
import { ACCOUNT_TYPE_LABELS, formatIban, formatMoney, formatShortDate } from '../../utils/formatters';

interface PortalPayload {
  client: Record<string, any>;
  accounts: ClientAccount[];
  manager: Record<string, any> | null;
  interactions: CrmInteraction[];
  transactions: Transaction[];
}

type TabKey = 'overview' | 'payments' | 'accounts' | 'advisor' | 'profile';

export const ClientPortalPage: React.FC = () => {
  const { logout, notify, refreshUser } = useCrm();
  const { bi, lang, toggleLang } = useLanguage();
  const navigate = useNavigate();

  const [tab, setTab] = useState<TabKey>('overview');
  const [data, setData] = useState<PortalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [transferFrom, setTransferFrom] = useState<string | null>(null);
  const [historyAccount, setHistoryAccount] = useState('all');
  const [history, setHistory] = useState<Transaction[] | null>(null);

  // Yield planner state
  const [simAmount, setSimAmount] = useState(50_000_000);
  const [simMonths, setSimMonths] = useState(12);
  const [simRate, setSimRate] = useState(22);

  // Message state
  const [messageText, setMessageText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  // Editable Profile state (for email-registered clients)
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadPortal = async () => {
    if (!data) setLoading(true);
    try {
      const res = (await api.getClientPortal()) as PortalPayload;
      setData(res);
      setFirstName(String(res.client.first_name || ''));
      setLastName(String(res.client.last_name || ''));
      setPhone(String(res.client.phone || ''));
      setCity(String(res.client.city || ''));
    } catch (err) {
      notify(bi('Xatolik', 'Error'), (err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPortal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab !== 'payments') return;
    api
      .getMyTransactions(historyAccount === 'all' ? undefined : historyAccount)
      .then((r) => setHistory(r.transactions))
      .catch(() => setHistory([]));
  }, [tab, historyAccount, data]);

  const spendable = (data?.accounts || []).filter((a) => a.status === 'active' && (a.account_type === 'checking' || a.account_type === 'savings'));
  const openTransfer = (accountId?: string) => setTransferFrom(accountId ?? spendable[0]?.id ?? '');

  const totalUzs = useMemo(
    () => (data?.accounts || []).filter((a) => a.currency === 'UZS' && a.account_type !== 'loan').reduce((s, a) => s + a.balance, 0),
    [data],
  );
  const fxTotals = useMemo(() => {
    const out: Record<string, number> = {};
    for (const a of data?.accounts || []) {
      if (a.currency === 'UZS' || a.account_type === 'loan') continue;
      out[a.currency] = (out[a.currency] || 0) + a.balance;
    }
    return Object.entries(out);
  }, [data]);

  const estimatedProfit = Math.round(simAmount * (simRate / 100) * (simMonths / 12));

  const sendAdvisorMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    setSendingMsg(true);
    try {
      await api.sendClientMessage(messageText.trim());
      setMessageText('');
      notify(bi('Xabar yuborildi', 'Message Sent'));
      await loadPortal();
    } catch (err) {
      notify(bi('Xatolik', 'Error'), (err as Error).message, 'error');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.updateClientProfile({ firstName, lastName, phone, city });
      await loadPortal();
      await refreshUser();
      notify(bi('Profil yangilandi', 'Profile Updated'));
    } catch (err) {
      notify(bi('Xatolik', 'Error'), (err as Error).message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-chinni dark:bg-[#06101d] text-slate-900 dark:text-slate-100">
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 dark:border-lapis-900 bg-chinni/85 dark:bg-[#06101d]/85 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <AlphaLogo size="sm" showTagline />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
            >
              <Globe className="h-3.5 w-3.5" />
              {lang.toUpperCase()}
            </button>
            <ThemeToggle compact />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{bi('Chiqish', 'Sign Out')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {loading || !data ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
            {bi('Kabinet yuklanmoqda...', 'Loading Client Portal...')}
          </div>
        ) : (
          <>
            {/* Client Banner */}
            <section className="rounded-2xl bg-lapis-800 text-white p-6 sm:p-8 relative overflow-hidden">
              <Girih className="text-amber-300/[0.09]" size={64} />
              <div className="relative flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-amber-400/15 border border-amber-400/30 px-3 py-1 text-[11px] font-semibold text-amber-300">
                      {lang === 'uz' ? data.client.category_name_uz : data.client.category_name}
                    </span>
                    <span className="font-mono text-xs text-lapis-200">{data.client.bank_id}</span>
                    <StatusBadge value={data.client.kyc_status} />
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold">{data.client.full_name}</h1>
                  <p className="text-sm text-lapis-100">{data.client.email}</p>
                </div>

                <div className="ink-in space-y-3 md:text-right">
                  <div>
                    <p className="text-sm text-lapis-100">{bi('Soʻmdagi mablagʻingiz', 'Your balance in som')}</p>
                    <p className="font-display text-3xl sm:text-4xl font-semibold tabular-nums">{formatMoney(totalUzs, 'UZS')}</p>
                    {fxTotals.length > 0 && (
                      <p className="text-sm text-lapis-100 tabular-nums">
                        {bi('Valyutada', 'In foreign currency')}: {fxTotals.map(([cur, v]) => formatMoney(v, cur)).join(bi(' va ', ' and '))}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openTransfer()}
                    disabled={!spendable.length}
                    className="no-print inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-lapis-950 hover:bg-amber-300 disabled:opacity-50"
                  >
                    <ArrowLeftRight className="h-4 w-4" /> {bi('Pul oʻtkazish', 'Send money')}
                  </button>
                </div>
              </div>
            </section>

            {/* Interactive Tabs */}
            <div className="no-print flex flex-wrap gap-2">
              {(
                [
                  ['overview', bi('Umumiy', 'Overview'), Calculator],
                  ['payments', bi('Oʻtkazmalar va tarix', 'Payments and history'), History],
                  ['accounts', bi('Hisoblar', 'Accounts'), Building2],
                  ['advisor', bi('Menejerim', 'My advisor'), Briefcase],
                  ['profile', bi('Profil', 'Profile'), User],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  aria-pressed={tab === key}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                    tab === key
                      ? 'bg-lapis-800 dark:bg-amber-400 text-white dark:text-lapis-950'
                      : 'border border-slate-200 dark:border-lapis-800 bg-white dark:bg-lapis-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>

            {tab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Yield Planner */}
                <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-amber-500" />
                    <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                      {bi('Depozit daromadi kalkulyatori', 'Deposit yield calculator')}
                    </h2>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1.5">
                        <span>{bi('Depozit summasi', 'Deposit Principal')}</span>
                        <span className="font-mono">{formatMoney(simAmount, 'UZS')}</span>
                      </div>
                      <input
                        type="range"
                        min={5_000_000}
                        max={500_000_000}
                        step={5_000_000}
                        value={simAmount}
                        onChange={(e) => setSimAmount(Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">{bi('Muddat (oy)', 'Term (Months)')}</label>
                        <select
                          value={simMonths}
                          onChange={(e) => setSimMonths(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                        >
                          {[6, 12, 18, 24, 36].map((m) => (
                            <option key={m} value={m}>
                              {m} {bi('oy', 'months')}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">{bi('Yillik stavka (%)', 'Annual Yield (%)')}</label>
                        <select
                          value={simRate}
                          onChange={(e) => setSimRate(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                        >
                          {[16, 19, 22, 24].map((r) => (
                            <option key={r} value={r}>
                              {r}% APR
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-4 border border-emerald-200 dark:border-emerald-900">
                      <p className="text-[11px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">
                        {bi('Kutilayotgan sof foyda', 'Projected Interest Gain')}
                      </p>
                      <p className="font-display text-xl font-bold text-emerald-900 dark:text-emerald-200 mt-1 tabular-nums">
                        +{formatMoney(estimatedProfit, 'UZS')}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-100 dark:bg-slate-800/80 p-4">
                      <p className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                        {bi('Muddat yakunidagi jami', 'Maturity Balance')}
                      </p>
                      <p className="font-display text-xl font-bold text-slate-950 dark:text-white mt-1 tabular-nums">
                        {formatMoney(simAmount + estimatedProfit, 'UZS')}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Summary & Notice */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="rounded-2xl border border-slate-200 dark:border-lapis-900 bg-white dark:bg-lapis-900/60 p-6">
                    <div className="mb-1 flex items-baseline justify-between">
                      <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">{bi('Soʻnggi harakatlar', 'Recent activity')}</h3>
                      <button type="button" onClick={() => setTab('payments')} className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400">
                        {bi('Barchasi', 'View all')}
                      </button>
                    </div>
                    <TransactionList transactions={(data.transactions || []).slice(0, 5)} compact />
                  </div>

                  {data.manager && (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        {bi('Sizning shaxsiy menejeringiz', 'Assigned Bank Advisor')}
                      </p>
                      <p className="font-display text-lg font-bold text-slate-950 dark:text-white">
                        {data.manager.full_name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {data.manager.position} · {data.manager.grade}
                      </p>
                      <p className="text-xs font-mono text-slate-600 dark:text-slate-300 pt-1">
                        {data.manager.email} · {data.manager.phone}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'payments' && (
              <div className="rounded-2xl border border-slate-200 dark:border-lapis-900 bg-white dark:bg-lapis-900/60 p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">{bi('Hisob harakati', 'Account activity')}</h2>
                  <div className="flex gap-2">
                    <select
                      value={historyAccount}
                      onChange={(e) => setHistoryAccount(e.target.value)}
                      aria-label={bi('Hisob', 'Account')}
                      className="rounded-xl border border-slate-200 dark:border-lapis-800 bg-white dark:bg-lapis-950 px-3 py-2 text-sm"
                    >
                      <option value="all">{bi('Barcha hisoblar', 'All accounts')}</option>
                      {data.accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {ACCOUNT_TYPE_LABELS[a.account_type]?.[lang]}, {a.currency}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => openTransfer(historyAccount !== 'all' ? historyAccount : undefined)}
                      disabled={!spendable.length}
                      className="inline-flex items-center gap-2 rounded-xl bg-lapis-800 dark:bg-amber-500 px-4 py-2 text-sm font-semibold text-white dark:text-lapis-950 disabled:opacity-50"
                    >
                      <ArrowLeftRight className="h-4 w-4" /> {bi('Oʻtkazma', 'Transfer')}
                    </button>
                  </div>
                </div>
                {history === null ? (
                  <div className="h-40 animate-pulse rounded-xl bg-slate-100 dark:bg-lapis-800" />
                ) : (
                  <TransactionList transactions={history} emptyText={bi('Bu hisobda hali operatsiya yoʻq. Birinchi oʻtkazmani yuboring yoki menejeringizdan kirim qilishni soʻrang.', 'No activity on this account yet.')} />
                )}
              </div>
            )}

            {tab === 'accounts' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                      {bi('Mening Bank Hisoblarim', 'My Active Bank Accounts')}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {bi('Rasmiy hisobvaraq koʻchirmasini chop etish mumkin', 'Printable IBAN & balance summary')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="no-print inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Printer className="h-4 w-4" />
                    {bi('Sertifikatni chop etish', 'Print Statement')}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.accounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                          {ACCOUNT_TYPE_LABELS[acc.account_type]?.[lang]}, {acc.currency}
                        </span>
                        <StatusBadge value={acc.status} />
                      </div>
                      <p className="font-display text-2xl font-bold text-slate-950 dark:text-white tabular-nums">
                        {formatMoney(acc.balance, acc.currency)}
                      </p>
                      <dl className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                        <div className="flex justify-between gap-3"><dt>IBAN</dt><dd className="font-mono text-slate-700 dark:text-slate-300">{formatIban(acc.iban)}</dd></div>
                        <div className="flex justify-between gap-3"><dt>{bi('Foiz stavkasi', 'Interest rate')}</dt><dd>{acc.interest_rate}%</dd></div>
                        <div className="flex justify-between gap-3"><dt>{bi('Ochilgan', 'Opened')}</dt><dd>{formatShortDate(acc.opened_at)}</dd></div>
                      </dl>
                      {acc.status === 'active' && (acc.account_type === 'checking' || acc.account_type === 'savings') && (
                        <div className="no-print flex gap-2 pt-1">
                          <button type="button" onClick={() => openTransfer(acc.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-lapis-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-lapis-700 dark:bg-lapis-600">
                            <ArrowLeftRight className="h-3.5 w-3.5" /> {bi('Oʻtkazma', 'Transfer')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(acc.iban);
                              notify(bi('IBAN nusxalandi', 'IBAN copied'));
                            }}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-white dark:border-lapis-700 dark:hover:bg-lapis-800"
                          >
                            {bi('IBAN ni nusxalash', 'Copy IBAN')}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'advisor' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                    {bi('Masʼul Menejerga Xabar Yuborish', 'Message Your Relationship Manager')}
                  </h2>
                  {data.manager && (
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-4 border border-slate-200 dark:border-slate-800 space-y-1">
                      <p className="text-sm font-bold text-slate-950 dark:text-white">{data.manager.full_name}</p>
                      <p className="text-xs text-slate-500">{data.manager.position} ({data.manager.branch})</p>
                      <p className="text-xs font-mono text-slate-500">{data.manager.email}</p>
                    </div>
                  )}
                  <form onSubmit={sendAdvisorMsg} className="space-y-3">
                    <textarea
                      rows={4}
                      required
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      placeholder={bi('Konsultatsiya yoki depozit boʻyicha savolingizni yozing...', 'Write your inquiry to your advisor...')}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={sendingMsg}
                      className="inline-flex items-center gap-2 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 px-4 py-2.5 text-xs font-semibold"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {bi('Yuborish', 'Send Inquiry')}
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-slate-500" />
                    <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                      {bi('Murojaatlar Tarixi', 'Interaction History')}
                    </h3>
                  </div>
                  <div className="space-y-3">
                    {data.interactions.length === 0 ? (
                      <p className="text-xs text-slate-500">{bi('Hali xabarlar yoʻq.', 'No interactions recorded yet.')}</p>
                    ) : (
                      data.interactions.map((i) => (
                        <div key={i.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span>{i.channel}</span>
                            <span>{formatShortDate(i.created_at)}</span>
                          </div>
                          <p className="text-xs font-semibold text-slate-950 dark:text-white">{i.summary}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{i.outcome}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === 'profile' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleSaveProfile}
                  className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
                >
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                      {bi('Shaxsiy Profilni Toʻldirish', 'Update Profile Information')}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {bi(
                        'Ism, telefon va shaharingizni shu yerda yangilashingiz mumkin.',
                        'Update your name, phone and city here.',
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold mb-1">{bi('Ism', 'First Name')}</label>
                      <input
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{bi('Familiya', 'Last Name')}</label>
                      <input
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{bi('Telefon', 'Phone')}</label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{bi('Shahar', 'City')}</label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 px-5 py-2.5 text-xs font-semibold"
                  >
                    {savingProfile ? bi('Saqlanmoqda...', 'Saving...') : bi('Saqlash', 'Save Changes')}
                  </button>
                </form>

                <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
                  <Award className="h-5 w-5 text-amber-500" />
                  <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                    {data.client.target_tier || 'Everest Tier'}
                  </h3>
                  <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-2 list-disc pl-4">
                    <li>{bi('Email tasdiqlash va parol bilan himoyalangan kirish', 'Sign-in protected by email confirmation and password')}</li>
                    <li>{bi('24/7 Alpha AI yordamchisi', '24/7 Alpha AI assistant')}</li>
                    <li>{bi('Shaxsiy bank menejeri biriktirilgan', 'Dedicated relationship manager assigned')}</li>
                  </ul>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <AiAssistantPanel />
      <OperationModal
        open={transferFrom !== null}
        onClose={() => setTransferFrom(null)}
        accounts={(data?.accounts || []).map((a) => ({ ...a }))}
        initialAccountId={transferFrom ?? undefined}
        initialKind="transfer"
        allowed={['transfer']}
        audience="client"
        onDone={() => void loadPortal()}
      />
    </div>
  );
};
