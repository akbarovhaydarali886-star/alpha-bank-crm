import React from 'react';
import { Briefcase, Landmark, Shield, TrendingUp } from 'lucide-react';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { useLanguage } from '../../i18n/LanguageContext';

export const ProductsPage: React.FC = () => {
  const { bi } = useLanguage();

  const products = [
    {
      icon: Landmark,
      tier: 'Everest Vault',
      name: bi('Muddatli Depozit Hisoblari', 'Fixed-Term Vault Deposits'),
      rate: '22% UZS / 6.5% USD',
      desc: bi('Kapitalni himoya qilish va kafolatlangan yillik daromad olish uchun bank hisobi.', 'Capital preservation accounts with fixed annualized yields.'),
    },
    {
      icon: Briefcase,
      tier: 'Corporate & SME',
      name: bi('Hisob-kitob (Checking) Hisoblar', 'Commercial Checking Accounts'),
      rate: '0% Fee · Multi-Currency',
      desc: bi('Korporativ va kichik biznes mijozlari uchun UZS, USD va EUR hisoblari.', 'Institutional UZS, USD, and EUR custody accounts.'),
    },
    {
      icon: TrendingUp,
      tier: 'Retail Prime',
      name: bi('Jamgʻarma Hisoblari', 'Prime Savings Accounts'),
      rate: '16% UZS / 4.5% USD',
      desc: bi('Moslashuvchan jamgʻarma hisoblari, foiz kalkulyatori bilan.', 'Flexible liquidity savings with interactive yield forecasting.'),
    },
    {
      icon: Shield,
      tier: 'Structured Credit',
      name: bi('Kredit Portfeli Hisoblari', 'Underwritten Credit Facilities'),
      rate: '24% APR',
      desc: bi('Biznes aylanmasi va ipoteka uchun nazorat ostidagi kredit liniyalari.', 'Audited working-capital and mortgage credit lines.'),
    },
  ];

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600 dark:text-amber-400">
            {bi('Bank Mahsulotlari', 'Institutional Products')}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white">
            {bi('Hisoblar, Depozitlar va Kredit Portfeli', 'Accounts, Term Deposits & Structured Credit')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {bi('Joriy hisob, jamgʻarma, muddatli depozit va kredit. Hisoblar oʻrtasida IBAN orqali oʻtkazma qilish mumkin.', 'Checking, savings, term deposits and loans, with IBAN transfers between accounts.')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {products.map((p) => {
            const Icon = p.icon;
            return (
              <div key={p.name} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="h-10 w-10 rounded-xl bg-slate-950 dark:bg-amber-400 text-white dark:text-slate-950 flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 rounded-full">
                    {p.rate}
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{p.tier}</p>
                  <h3 className="font-display text-xl font-bold text-slate-950 dark:text-white mt-0.5">{p.name}</h3>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400">{p.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </PublicLayout>
  );
};
