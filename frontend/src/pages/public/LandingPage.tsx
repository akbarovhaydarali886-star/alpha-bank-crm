import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Briefcase, UserRound, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Girih } from '../../components/brand/Girih';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { useLanguage } from '../../i18n/LanguageContext';

/** A sample statement — clearly labelled — that shows what the product actually records. */
const SampleStatement: React.FC = () => {
  const { bi } = useLanguage();
  const rows = [
    { in: true, title: bi('Ish haqi tushumi', 'Salary received'), who: 'Alpha Bank HR', amount: '+14 320 000' },
    { in: false, title: bi('Ijara toʻlovi', 'Rent payment'), who: 'Javohir R.', amount: '−4 500 000' },
    { in: true, title: bi('Hamkordan tushum', 'Partner payment'), who: 'Silk Road Logistics', amount: '+28 750 000' },
    { in: false, title: bi('Kommunal toʻlovlar', 'Utilities'), who: 'Kassa', amount: '−612 400' },
  ];
  return (
    <div className="ink-in relative overflow-hidden rounded-2xl bg-white p-6 text-slate-900 shadow-[0_30px_60px_-30px_rgba(6,20,38,0.6)] ring-1 ring-lapis-900/10">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-slate-500">{bi('Joriy hisob, soʻm', 'Checking account, UZS')}</p>
          <p className="mt-1 font-display text-3xl font-semibold tabular-nums">148 206 900</p>
        </div>
        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">{bi('Namuna', 'Sample')}</span>
      </div>
      <p className="mt-1 font-mono text-xs text-slate-400">UZ64 ALPH 2020 8000 0000 1000 01</p>
      <ul className="mt-5 divide-y divide-slate-100">
        {rows.map((r) => (
          <li key={r.title} className="flex items-center gap-3 py-2.5">
            <span className={`flex h-8 w-8 items-center justify-center rounded-full ${r.in ? 'bg-firuza-50 text-firuza-700' : 'bg-anor-50 text-anor-600'}`}>
              {r.in ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{r.title}</span>
              <span className="block truncate text-xs text-slate-500">{r.who}</span>
            </span>
            <span className={`text-sm font-semibold tabular-nums ${r.in ? 'text-firuza-700' : ''}`}>{r.amount}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export const LandingPage: React.FC = () => {
  const { bi } = useLanguage();

  const roles = [
    {
      icon: UserRound,
      who: bi('Mijoz uchun', 'For clients'),
      title: bi('Hisoblar va oʻtkazmalar', 'Accounts and transfers'),
      body: bi(
        'Soʻm, dollar va yevro hisoblari bir joyda. IBAN orqali pul yuborasiz, qabul qiluvchining ismi oldindan tekshiriladi, har bir operatsiya koʻchirmada qoladi.',
        'Som, dollar and euro accounts in one place. Send money by IBAN with the recipient checked first; every operation lands on your statement.',
      ),
    },
    {
      icon: Briefcase,
      who: bi('Menejer uchun', 'For relationship managers'),
      title: bi('Mijozlar bazasi va CRM', 'Client base and CRM'),
      body: bi(
        'Har bir mijozning hisoblari, KYC holati, risk darajasi va aloqalar tarixi. Kassa kirimi va oʻtkazmalarni mijoz kartochkasidan bajarasiz.',
        'Every client’s accounts, KYC status, risk level and contact history. Run cash deposits and transfers from the client card.',
      ),
    },
    {
      icon: Wallet,
      who: bi('Direktor va HR uchun', 'For the director and HR'),
      title: bi('Xodimlar va oylik maosh', 'Staff and payroll'),
      body: bi(
        'Oylik, KPI bonusi va 12% daromad soligʻi avtomatik hisoblanadi. Yangi oyni bir tugma bilan ochasiz, maosh maʼlumoti faqat sizga koʻrinadi.',
        'Salary, KPI bonus and 12% income tax are calculated for you. Open a new month in one click; pay data stays visible to you only.',
      ),
    },
  ];

  return (
    <PublicLayout>
      <section className="relative overflow-hidden bg-lapis-800 text-white">
        <Girih className="text-amber-300/[0.08]" size={72} />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:px-8 lg:py-28">
          <div className="max-w-xl">
            <h1 className="font-display text-4xl font-semibold leading-[1.08] sm:text-5xl lg:text-[3.6rem]">
              {bi('Bankning butun kuni bitta daftarda.', 'The whole banking day in one ledger.')}
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-lapis-100">
              {bi(
                'Alpha Bank mijoz hisoblari, pul oʻtkazmalari, CRM va xodimlar oyligini bitta tizimda yuritadi. Har bir soʻm qayerdan kelib, qayerga ketgani yozib boriladi.',
                'Alpha Bank runs client accounts, transfers, CRM and staff payroll in one system. Every som is traced from where it came to where it went.',
              )}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/register" className="rounded-xl bg-amber-400 px-6 py-3.5 text-sm font-semibold text-lapis-950 hover:bg-amber-300">
                {bi('Hisob ochish', 'Open an account')}
              </Link>
              <Link to="/login" className="rounded-xl border border-lapis-400/50 px-6 py-3.5 text-sm font-semibold text-white hover:bg-lapis-700">
                {bi('Tizimga kirish', 'Sign in')}
              </Link>
            </div>
          </div>
          <div className="mx-auto w-full max-w-md lg:mr-0">
            <SampleStatement />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <h2 className="max-w-2xl font-display text-3xl font-semibold text-slate-950 dark:text-white">
          {bi('Har kim oʻz ishini koʻradi, hech kim ortiqchasini emas.', 'Everyone sees their work, and nothing more.')}
        </h2>
        <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
          {bi(
            'Kirish huquqi rolga bogʻliq: mijoz faqat oʻz hisoblarini, menejer mijozlarni, direktor va HR esa oyliklarni boshqaradi.',
            'Access follows the role: clients see their own accounts, managers see clients, and only the director and HR handle pay.',
          )}
        </p>
        <div className="mt-12 grid gap-10 md:grid-cols-3">
          {roles.map(({ icon: Icon, who, title, body }) => (
            <div key={title} className="border-t-2 border-amber-500 pt-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-400">
                <Icon className="h-4 w-4" /> {who}
              </p>
              <h3 className="mt-2 font-display text-xl font-semibold text-slate-950 dark:text-white">{title}</h3>
              <p className="mt-3 leading-relaxed text-slate-600 dark:text-slate-400">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white dark:border-lapis-900 dark:bg-lapis-950">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div>
            <p className="font-display text-xl font-semibold text-slate-950 dark:text-white">{bi('Tizimni oʻzingiz sinab koʻring', 'Try the system yourself')}</p>
            <p className="mt-1 text-slate-600 dark:text-slate-400">
              {bi('Kirish sahifasida direktor, HR, menejer yoki mijoz sifatida demo rejimda kiring.', 'On the sign-in page, enter in demo mode as the director, HR, a manager or a client.')}
            </p>
          </div>
          <Link to="/login" className="rounded-xl bg-lapis-800 px-6 py-3.5 text-sm font-semibold text-white hover:bg-lapis-700 dark:bg-amber-500 dark:text-lapis-950">
            {bi('Demo rejimni ochish', 'Open demo mode')}
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
};
