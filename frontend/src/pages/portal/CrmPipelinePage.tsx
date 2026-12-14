import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import { formatCompact } from '../../utils/formatters';

export const CrmPipelinePage: React.FC = () => {
  const { bi } = useLanguage();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api.getCrmOverview().then(setData).catch(() => {});
  }, []);

  return (
    <PortalLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            {bi('CRM Bosqichlari (Pipeline)', 'CRM Relationship Pipeline')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {bi('Lead dan VIP Retained darajasigacha boʻlgan mijozlar oqimi', 'Client progression across 5 institutional lifecycle stages')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {(data?.columns || []).map((col: any) => (
            <div key={col.stage} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <StatusBadge value={col.stage} />
                <span className="font-mono text-xs font-bold">{col.count}</span>
              </div>
              <div className="space-y-2">
                {col.clients.map((c: any) => (
                  <Link
                    key={c.id}
                    to={`/app/clients/${c.id}`}
                    className="block rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 hover:border-slate-400 transition-colors"
                  >
                    <p className="text-xs font-bold text-slate-950 dark:text-white truncate">{c.full_name}</p>
                    <p className="text-[10px] text-slate-400 truncate">{c.category_name_uz}</p>
                    <p className="text-[11px] font-mono font-semibold text-amber-600 dark:text-amber-400 mt-1">
                      {formatCompact(c.uzs_balance, 'UZS')}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </PortalLayout>
  );
};
