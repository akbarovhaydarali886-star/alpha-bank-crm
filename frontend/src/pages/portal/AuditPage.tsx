import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import type { AuditLog } from '../../types/crm';

export const AuditPage: React.FC = () => {
  const { bi } = useLanguage();
  const [logs, setLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    api.getAuditLogs().then((r) => setLogs(r.logs || [])).catch(() => {});
  }, []);

  return (
    <PortalLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-6 w-6 text-amber-500" />
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            {bi('Xavfsizlik va Audit Jurnali', 'Security & Audit Trail')}
          </h1>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500">
              <tr>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 font-semibold">{l.actor}</td>
                  <td className="px-4 py-3">{l.action}</td>
                  <td className="px-4 py-3 font-mono text-slate-400">{l.target_type} · {l.target_id}</td>
                  <td className="px-4 py-3 font-mono text-slate-400">{l.created_at.replace('T', ' ').slice(0, 19)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PortalLayout>
  );
};
