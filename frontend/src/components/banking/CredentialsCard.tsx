import React from 'react';
import { Copy, KeyRound } from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';

/** Shows freshly issued sign-in details once; the password is never retrievable again. */
export const CredentialsCard: React.FC<{
  fullName: string;
  firstName: string;
  bankId: string;
  tempPassword: string;
  extra?: React.ReactNode;
  onDone: () => void;
}> = ({ fullName, firstName, bankId, tempPassword, extra, onDone }) => {
  const { bi } = useLanguage();
  const { notify } = useCrm();

  const text = `Alpha Bank\n${bi('Ism', 'First name')}: ${firstName}\nID: ${bankId}\n${bi('Vaqtinchalik parol', 'Temporary password')}: ${tempPassword}`;

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
        <KeyRound className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          {bi(
            `${fullName} uchun kirish maʼlumotlari. Parol faqat hozir koʻrinadi, uni xavfsiz yoʻl bilan topshiring.`,
            `Sign-in details for ${fullName}. The password is shown only now, hand it over securely.`,
          )}
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-lapis-700">
        <div>
          <dt className="text-xs text-slate-500">{bi('Ism', 'First name')}</dt>
          <dd className="font-semibold">{firstName}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">ID</dt>
          <dd className="font-mono font-semibold">{bankId}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">{bi('Parol', 'Password')}</dt>
          <dd className="font-mono font-semibold">{tempPassword}</dd>
        </div>
      </dl>
      {extra}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(text);
            notify(bi('Nusxalandi', 'Copied'));
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:border-lapis-700 dark:hover:bg-lapis-800"
        >
          <Copy className="h-4 w-4" /> {bi('Nusxalash', 'Copy')}
        </button>
        <button type="button" onClick={onDone} className="rounded-xl bg-lapis-800 py-2.5 text-sm font-semibold text-white hover:bg-lapis-700 dark:bg-amber-500 dark:text-lapis-950">
          {bi('Tayyor', 'Done')}
        </button>
      </div>
    </div>
  );
};
