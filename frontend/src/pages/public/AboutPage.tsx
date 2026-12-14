import React from 'react';
import { Mountain, ShieldCheck, Users } from 'lucide-react';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { useLanguage } from '../../i18n/LanguageContext';

export const AboutPage: React.FC = () => {
  const { bi } = useLanguage();

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
        <div className="space-y-3">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-amber-600 dark:text-amber-400">
            <Mountain className="h-4 w-4" />
            Everest 8848 Architecture
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white">
            {bi('Alpha Bank — Shaffof kadrlar iyerarxiyasi va mijozlar CRM platformasi', 'Transparent Staff Hierarchy & Institutional CRM')}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            {bi(
              'Everest choʻqqisidek mustahkam tizim: har bir bank hodimi oʻz darajasi (Junior, Middle, Senior, Lead, Director) boʻyicha oylik va biriktirilgan mijozlarni koʻradi.',
              'Built around transparent staff hierarchy (Junior through Managing Director), real-time SQLite payroll, and dedicated client advisory desks.',
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2">
            <Users className="h-5 w-5 text-amber-500" />
            <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              {bi('50 Hodim & Oylik Nazorati', '50 Employees & Payroll Ledger')}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {bi('14 Junior, 14 Middle, 12 Senior, 7 Lead va 3 Direktor lavozimlari boʻyicha toʻliq baza.', 'Balanced banking org chart with live KPI scores and monthly net payroll disbursements.')}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2">
            <ShieldCheck className="h-5 w-5 text-emerald-500" />
            <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              {bi('Xavfsiz kirish', 'Secure sign-in')}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {bi('Roʻyxatdan oʻtishda email 6 xonali kod bilan tasdiqlanadi, kirish esa bank ID va kuchli parol orqali. Xato urinishlar cheklanadi va audit jurnaliga yoziladi.', 'Registration confirms your email with a 6-digit code; sign-in uses your bank ID and a strong password. Failed attempts are rate-limited and logged.')}
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
};
