import React, { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import { formatCompact } from '../../utils/formatters';

export const AnalyticsPage: React.FC = () => {
  const { bi, lang } = useLanguage();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api.getDashboard().then(setData).catch(() => {});
  }, []);

  const maxClients = Math.max(1, ...((data?.categories || []).map((c: any) => Number(c.client_count || 0))));

  return (
    <PortalLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-amber-500" />
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            {bi('Portfel Tahlili & Hisobotlar', 'Portfolio Analytics')}
          </h1>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <h2 className="font-display text-base font-bold">{bi('Kategoriyalar boʻyicha taqsimot', 'Client Distribution by Category')}</h2>
          <div className="space-y-4">
            {(data?.categories || []).map((cat: any) => {
              const pct = Math.round((cat.client_count / maxClients) * 100);
              return (
                <div key={cat.slug} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{lang === 'uz' ? cat.name_uz : cat.name}</span>
                    <span className="font-mono">{cat.client_count} ({formatCompact(cat.uzs_volume, 'UZS')})</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: cat.accent_color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </PortalLayout>
  );
};
