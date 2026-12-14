import React, { useEffect, useState } from 'react';
import { Award, Crown, Mail, Phone, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import { formatMoney } from '../../utils/formatters';

export const DirectorProfilePage: React.FC = () => {
  const { bi } = useLanguage();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api.getDirectorProfile().then(setData).catch(() => {});
  }, []);

  if (!data) {
    return (
      <PortalLayout>
        <div className="py-12 text-center text-sm text-slate-500">Loading Director Profile...</div>
      </PortalLayout>
    );
  }

  const { director, board, hierarchyBreakdown, directorClients } = data;

  return (
    <PortalLayout>
      <div className="space-y-8">
        {/* Executive Header */}
        {director && (
          <section className="rounded-3xl bg-[#0e2a47] text-white p-6 sm:p-8 border border-slate-800">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-400/30 px-3 py-1 text-xs font-semibold text-amber-300">
                  <Crown className="h-3.5 w-3.5" />
                  {bi('Bosh Direktor Profili', 'Managing Director Profile')} · {director.company_id}
                </span>
                <h1 className="font-display text-3xl font-bold">{director.full_name}</h1>
                <p className="text-sm text-slate-300">{director.position} · {director.branch}</p>
                <p className="text-xs text-slate-400 max-w-2xl">{director.bio}</p>
              </div>

              <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-5 space-y-2 min-w-[260px]">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Mail className="h-3.5 w-3.5 text-amber-300" />
                  <span className="font-mono">{director.email}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Phone className="h-3.5 w-3.5 text-amber-300" />
                  <span className="font-mono">{director.phone}</span>
                </div>
                <div className="pt-2 border-t border-white/10 flex justify-between text-xs">
                  <span className="text-slate-400">{bi('Bazaviy oylik:', 'Base Salary:')}</span>
                  <span className="font-mono font-bold text-amber-300">{director.base_salary === null ? '—' : formatMoney(director.base_salary, 'UZS')}</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Grade Ladder (Junior -> Director) */}
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
            {bi('Bank Hodimlari Iyerarxiyasi (Junior → Direktor)', 'Staff Grade Hierarchy (Junior → Director)')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {hierarchyBreakdown.map((h: any) => (
              <div key={h.grade} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <StatusBadge value={h.grade} />
                  <span className="font-mono text-xs text-slate-400">L{h.rank_level}</span>
                </div>
                <p className="font-display text-2xl font-bold text-slate-950 dark:text-white tabular-nums">
                  {h.staff_count} <span className="text-xs font-normal text-slate-500">{bi('hodim', 'staff')}</span>
                </p>
                {h.avg_salary !== null && <p className="text-[11px] font-mono text-slate-500">Avg: {formatMoney(h.avg_salary, 'UZS')}</p>}
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400">KPI: {h.avg_kpi}%</p>
              </div>
            ))}
          </div>
        </section>

        {/* Executive Board + Assigned Clients */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-500" />
              <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                {bi('Direktorlar va Leadlar Kengashi', 'Directors & Lead Officers')}
              </h2>
            </div>
            <div className="space-y-2.5">
              {board.map((m: any) => (
                <Link
                  key={m.id}
                  to={`/app/employees/${m.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 dark:border-slate-800 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-950 dark:text-white">{m.full_name}</p>
                    <p className="text-[11px] text-slate-500">{m.position}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-slate-500">{m.assigned_clients_count} clients</span>
                    <StatusBadge value={m.grade} />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-emerald-500" />
              <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                {bi('Direktorga Biriktirilgan VIP Mijozlar', 'Director Assigned Portfolio')}
              </h2>
            </div>
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto">
              {directorClients.map((c: any) => (
                <Link
                  key={c.id}
                  to={`/app/clients/${c.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 dark:border-slate-800 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-950 dark:text-white">{c.full_name}</p>
                    <p className="text-[11px] text-slate-500">{c.category_name_uz} · {c.city}</p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-950 dark:text-white">
                    {formatMoney(c.uzs_balance, 'UZS')}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </PortalLayout>
  );
};
