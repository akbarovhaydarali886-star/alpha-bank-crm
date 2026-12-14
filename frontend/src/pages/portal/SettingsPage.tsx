import React, { useEffect, useState } from 'react';
import { Globe, MailCheck, Settings } from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import type { OtpStatusResponse } from '../../types/crm';

export const SettingsPage: React.FC = () => {
  const { bi, lang, toggleLang } = useLanguage();
  const [otpStatus, setOtpStatus] = useState<OtpStatusResponse | null>(null);

  useEffect(() => {
    api.getOtpStatus().then(setOtpStatus).catch(() => {});
  }, []);

  return (
    <PortalLayout>
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-center gap-2">
          <Settings className="h-6 w-6 text-amber-500" />
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            {bi('Tizim Sozlamalari', 'System Preferences')}
          </h1>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold">{bi('Interfeys mavzusi (Dark / Light)', 'Appearance Theme')}</p>
              <p className="text-xs text-slate-500">{bi('Tungi va kunduzgi rejimni almashtirish', 'Toggle dark or light workspace mode')}</p>
            </div>
            <ThemeToggle />
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-sm font-bold">{bi('Til', 'Platform Language')}</p>
              <p className="text-xs text-slate-500">Oʻzbekcha / English</p>
            </div>
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
            >
              <Globe className="h-4 w-4" />
              {lang === 'uz' ? 'Oʻzbekcha (UZ)' : 'English (EN)'}
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <div className="flex items-center gap-2">
            <MailCheck className="h-5 w-5 text-emerald-500" />
            <h2 className="font-display text-base font-bold">{bi('Email yuborish xizmati', 'Email delivery')}</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Status: <span className="font-mono font-bold">{otpStatus?.providerLabel || 'Checking...'}</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {bi(
              'Haqiqiy Gmail pochtalarga kod yuborish uchun backend/.env fayliga SMTP_HOST=smtp.gmail.com, SMTP_USER va Google App Password (SMTP_PASS) qiymatlarini kiriting.',
              'To dispatch real emails to live inboxes, configure SMTP_HOST, SMTP_USER, and SMTP_PASS inside backend/.env.',
            )}
          </p>
        </div>
      </div>
    </PortalLayout>
  );
};
