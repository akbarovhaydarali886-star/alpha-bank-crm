import React, { useEffect, useState } from 'react';
import { ArrowRight, FolderKanban } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import type { ClientCategory } from '../../types/crm';
import { formatCompact } from '../../utils/formatters';

export const CategoriesPage: React.FC = () => {
  const { bi, lang } = useLanguage();
  const [categories, setCategories] = useState<ClientCategory[]>([]);

  useEffect(() => {
    api.getCategories().then((r) => setCategories(r.categories || [])).catch(() => {});
  }, []);

  return (
    <PortalLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            {bi('Mijoz Kategoriyalari (1,000+ Mijoz)', 'Client Categories (1,000+ Clients)')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {bi('Har bir kategoriya boʻyicha mijozlar soni, hisoblar va portfel hajmi', 'Segmented breakdown of client count, accounts & custody volume')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat) => (
            <div key={cat.slug} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="h-9 w-9 rounded-xl flex items-center justify-center text-white" style={{ backgroundColor: cat.accent_color }}>
                    <FolderKanban className="h-4 w-4" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-500">{cat.target_tier}</span>
                </div>
                <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                  {lang === 'uz' ? cat.name_uz : cat.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{cat.description}</p>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 dark:bg-slate-950 p-3.5 border border-slate-100 dark:border-slate-800">
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">{bi('Mijozlar', 'Clients')}</p>
                    <p className="font-display text-xl font-bold tabular-nums">{cat.client_count}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-400">{bi('UZS Hajmi', 'UZS Volume')}</p>
                    <p className="font-display text-base font-bold tabular-nums">{formatCompact(cat.uzs_volume, 'UZS')}</p>
                  </div>
                </div>

                <Link
                  to={`/app/clients?category=${cat.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                >
                  {bi('Ushbu mijozlarni koʻrish', 'Browse Category Clients')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </PortalLayout>
  );
};
