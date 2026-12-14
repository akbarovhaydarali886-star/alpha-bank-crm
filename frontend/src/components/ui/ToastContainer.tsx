import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useCrm } from '../../context/CrmContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useCrm();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-start gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xl"
        >
          {t.type === 'error' ? (
            <AlertCircle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
          ) : t.type === 'info' ? (
            <Info className="h-5 w-5 text-sky-500 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-950 dark:text-white">{t.title}</p>
            {t.detail && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.detail}</p>}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
