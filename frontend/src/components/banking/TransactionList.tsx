import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Landmark, Percent } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../i18n/LanguageContext';
import type { Transaction } from '../../types/crm';
import { TX_LABELS, formatDateTime, formatSigned } from '../../utils/formatters';

function TxIcon({ tx }: { tx: Transaction }) {
  const base = 'h-9 w-9 shrink-0 rounded-full flex items-center justify-center';
  if (tx.type === 'opening')
    return (
      <span className={`${base} bg-lapis-50 text-lapis-600 dark:bg-lapis-800 dark:text-lapis-200`}>
        <Landmark className="h-4 w-4" />
      </span>
    );
  if (tx.type === 'interest')
    return (
      <span className={`${base} bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300`}>
        <Percent className="h-4 w-4" />
      </span>
    );
  return tx.amount >= 0 ? (
    <span className={`${base} bg-firuza-50 text-firuza-700 dark:bg-firuza-900/40 dark:text-firuza-300`}>
      <ArrowDownLeft className="h-4 w-4" />
    </span>
  ) : (
    <span className={`${base} bg-anor-50 text-anor-600 dark:bg-anor-700/20 dark:text-anor-300`}>
      <ArrowUpRight className="h-4 w-4" />
    </span>
  );
}

export const TransactionList: React.FC<{
  transactions: Transaction[];
  showClient?: boolean;
  emptyText?: string;
  compact?: boolean;
}> = ({ transactions, showClient = false, emptyText, compact = false }) => {
  const { bi, lang } = useLanguage();

  if (transactions.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-lapis-800">
        {emptyText ?? bi('Hozircha operatsiyalar yoʻq.', 'No transactions yet.')}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-slate-100 dark:divide-lapis-800/70">
      {transactions.map((tx) => (
        <li key={tx.id} className={`flex items-center gap-3 ${compact ? 'py-2.5' : 'py-3'}`}>
          <TxIcon tx={tx} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{tx.description}</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {TX_LABELS[tx.type]?.[lang] ?? tx.type}
              {showClient && tx.client_name && (
                <>
                  {', '}
                  {tx.client_id ? (
                    <Link to={`/app/clients/${tx.client_id}`} className="hover:underline">
                      {tx.client_name}
                    </Link>
                  ) : (
                    tx.client_name
                  )}
                </>
              )}
              {!showClient && tx.counterparty && tx.type.startsWith('transfer') && <>, {tx.counterparty}</>}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p
              className={`text-sm font-bold tabular-nums ${
                tx.amount >= 0 ? 'text-firuza-700 dark:text-firuza-300' : 'text-slate-900 dark:text-white'
              }`}
            >
              {formatSigned(tx.amount, tx.currency)}
            </p>
            <p className="text-[11px] text-slate-400">{formatDateTime(tx.created_at, lang)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
};
