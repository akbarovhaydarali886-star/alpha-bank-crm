import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowLeftRight, Mail, MapPin, MessageSquarePlus, Phone, Plus } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { OpenAccountModal } from '../../components/banking/OpenAccountModal';
import { OperationModal, type OperationKind } from '../../components/banking/OperationModal';
import { TransactionList } from '../../components/banking/TransactionList';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import { ACCOUNT_TYPE_LABELS, formatDateTime, formatIban, formatMoney } from '../../utils/formatters';

const card = 'rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-lapis-900 dark:bg-lapis-900/60';
const selectCls = 'rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-lapis-700 dark:bg-lapis-950';

const STAGES: Array<[string, string, string]> = [
  ['lead', 'Lid', 'Lead'],
  ['kyc_review', 'KYC tekshiruvi', 'KYC review'],
  ['onboarding', 'Ulanmoqda', 'Onboarding'],
  ['active', 'Faol', 'Active'],
  ['vip_retained', 'VIP', 'VIP retained'],
];

export const ClientDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { bi, lang } = useLanguage();
  const { notify } = useCrm();

  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [op, setOp] = useState<{ accountId: string; kind: OperationKind } | null>(null);
  const [openAccount, setOpenAccount] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState({ channel: 'Phone Call', summary: '', outcome: '' });

  const load = async () => {
    if (!id) return;
    try {
      setData(await api.getClientDetail(id));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const clientRef = useMemo(() => (data ? { id: data.client.id, full_name: data.client.full_name } : undefined), [data]);

  const update = async (patch: Record<string, string>, label: string) => {
    if (!id) return;
    try {
      await api.updateClient(id, patch);
      notify(label);
      await load();
    } catch (err) {
      notify(bi('Saqlanmadi', 'Not saved'), (err as Error).message, 'error');
    }
  };

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.addInteraction({ clientId: id, ...note, outcome: note.outcome || undefined });
      notify(bi('Aloqa yozib qoʻyildi', 'Interaction logged'));
      setNoteOpen(false);
      setNote({ channel: 'Phone Call', summary: '', outcome: '' });
      await load();
    } catch (err) {
      notify(bi('Saqlanmadi', 'Not saved'), (err as Error).message, 'error');
    }
  };

  if (!data) {
    return (
      <PortalLayout>
        {error ? (
          <div className="space-y-3 py-12 text-center">
            <p className="text-sm text-anor-600">{error}</p>
            <Link to="/app/clients" className="text-sm font-semibold text-amber-700 hover:underline">
              {bi('Mijozlar roʻyxatiga qaytish', 'Back to clients')}
            </Link>
          </div>
        ) : (
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-lapis-900" />
        )}
      </PortalLayout>
    );
  }

  const { client, accounts, interactions, transactions } = data;

  return (
    <PortalLayout>
      <div className="space-y-6">
        <Link to="/app/clients" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-950 dark:hover:text-white">
          <ArrowLeft className="h-4 w-4" />
          {bi('Mijozlar', 'Clients')}
        </Link>

        <section className={`${card} flex flex-col justify-between gap-6 lg:flex-row`}>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-slate-500">
                {client.id}, {client.bank_id}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: client.accent_color }}>
                <span className="h-2 w-2 rounded-full" style={{ background: client.accent_color }} />
                {lang === 'uz' ? client.category_name_uz : client.category_name}
              </span>
            </div>
            <h1 className="font-display text-2xl font-semibold text-slate-950 dark:text-white">{client.full_name}</h1>
            {client.company_name && <p className="text-sm text-slate-600 dark:text-slate-300">{client.company_name}</p>}
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-4 w-4" /> {client.email}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-4 w-4" /> {client.phone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4" /> {client.city}
              </span>
            </div>
            <p className="text-sm text-slate-500">
              {bi('Masʼul menejer', 'Relationship manager')}:{' '}
              <Link to={`/app/employees/${client.manager_id}`} className="font-semibold text-slate-800 hover:underline dark:text-slate-200">
                {client.manager_name}
              </Link>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[420px] lg:grid-cols-1">
            <label className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-500">{bi('CRM bosqichi', 'CRM stage')}</span>
              <select value={client.crm_stage} onChange={(e) => void update({ crmStage: e.target.value }, bi('Bosqich yangilandi', 'Stage updated'))} className={selectCls}>
                {STAGES.map(([v, uz, en]) => (
                  <option key={v} value={v}>
                    {lang === 'uz' ? uz : en}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-500">KYC</span>
              <select value={client.kyc_status} onChange={(e) => void update({ kycStatus: e.target.value }, bi('KYC holati yangilandi', 'KYC updated'))} className={selectCls}>
                <option value="pending">{bi('Tekshirilmoqda', 'Pending')}</option>
                <option value="verified">{bi('Tasdiqlangan', 'Verified')}</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-500">{bi('Risk darajasi', 'Risk level')}</span>
              <select value={client.risk_level} onChange={(e) => void update({ riskLevel: e.target.value }, bi('Risk darajasi yangilandi', 'Risk updated'))} className={selectCls}>
                <option value="low">{bi('Past', 'Low')}</option>
                <option value="medium">{bi('Oʻrta', 'Medium')}</option>
                <option value="high">{bi('Yuqori', 'High')}</option>
              </select>
            </label>
          </div>
        </section>

        <section className={card}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">
              {bi('Hisoblar', 'Accounts')} ({accounts.length})
            </h2>
            <button
              type="button"
              onClick={() => setOpenAccount(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-lapis-700 dark:hover:bg-lapis-800"
            >
              <Plus className="h-3.5 w-3.5" /> {bi('Hisob ochish', 'Open account')}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {accounts.map((a: any) => (
              <div key={a.id} className="rounded-xl border border-slate-200 p-4 dark:border-lapis-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {ACCOUNT_TYPE_LABELS[a.account_type]?.[lang]}, {a.currency}
                    {a.interest_rate > 0 && <span className="font-normal text-slate-500">, {a.interest_rate}%</span>}
                  </span>
                  <StatusBadge value={a.status} />
                </div>
                <p className="mt-2 font-display text-xl font-semibold tabular-nums text-slate-950 dark:text-white">{formatMoney(a.balance, a.currency)}</p>
                <p className="mt-1 font-mono text-xs text-slate-500">{formatIban(a.iban)}</p>
                {a.status === 'active' && a.account_type !== 'loan' && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {CREDITABLE(a) && (
                      <button type="button" onClick={() => setOp({ accountId: a.id, kind: 'deposit' })} className="rounded-lg bg-firuza-50 px-2.5 py-1.5 text-xs font-semibold text-firuza-700 hover:bg-firuza-100 dark:bg-firuza-900/40 dark:text-firuza-300">
                        {bi('Kirim', 'Deposit')}
                      </button>
                    )}
                    {DEBITABLE(a) && (
                      <>
                        <button type="button" onClick={() => setOp({ accountId: a.id, kind: 'withdraw' })} className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-lapis-800 dark:text-slate-200">
                          {bi('Yechish', 'Withdraw')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setOp({ accountId: a.id, kind: 'transfer' })}
                          className="inline-flex items-center gap-1 rounded-lg bg-lapis-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-lapis-700 dark:bg-lapis-600"
                        >
                          <ArrowLeftRight className="h-3 w-3" /> {bi('Oʻtkazma', 'Transfer')}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className={card}>
            <h2 className="mb-2 font-display text-base font-semibold text-slate-950 dark:text-white">{bi('Hisob harakati', 'Account activity')}</h2>
            <TransactionList transactions={transactions} compact />
          </section>

          <section className={card}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">{bi('Aloqalar tarixi', 'Contact history')}</h2>
              <button
                type="button"
                onClick={() => setNoteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-lapis-700 dark:hover:bg-lapis-800"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" /> {bi('Yozib qoʻyish', 'Log contact')}
              </button>
            </div>
            {interactions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-lapis-800">
                {bi('Hali aloqa yozilmagan. Birinchi qoʻngʻiroq yoki uchrashuvni yozib qoʻying.', 'No contact logged yet. Record the first call or meeting.')}
              </p>
            ) : (
              <ol className="space-y-4 border-l border-slate-200 pl-4 dark:border-lapis-800">
                {interactions.map((i: any) => (
                  <li key={i.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-amber-500 dark:border-lapis-900" />
                    <p className="text-xs text-slate-500">
                      {formatDateTime(i.created_at, lang)}, {i.channel}, {i.employee_name}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{i.summary}</p>
                    <p className="text-sm text-slate-500">{i.outcome}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      <OperationModal
        open={Boolean(op)}
        onClose={() => setOp(null)}
        accounts={accounts.map((a: any) => ({ ...a, client_name: client.full_name }))}
        initialAccountId={op?.accountId}
        initialKind={op?.kind}
        audience="staff"
        onDone={() => void load()}
      />
      <OpenAccountModal open={openAccount} onClose={() => setOpenAccount(false)} client={clientRef} onDone={() => void load()} />

      <Modal open={noteOpen} onClose={() => setNoteOpen(false)} title={bi('Aloqani yozib qoʻyish', 'Log a contact')} subtitle={client.full_name}>
        <form onSubmit={saveNote} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Kanal', 'Channel')}</span>
            <select value={note.channel} onChange={(e) => setNote({ ...note, channel: e.target.value })} className={`${selectCls} w-full py-2.5`}>
              <option value="Phone Call">{bi('Telefon', 'Phone call')}</option>
              <option value="Branch Meeting">{bi('Filialda uchrashuv', 'Branch meeting')}</option>
              <option value="Video Desk">{bi('Video qoʻngʻiroq', 'Video call')}</option>
              <option value="Email Briefing">Email</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Nima muhokama qilindi', 'What was discussed')}</span>
            <textarea
              required
              rows={3}
              value={note.summary}
              onChange={(e) => setNote({ ...note, summary: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-lapis-700 dark:bg-lapis-950"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Natija yoki keyingi qadam', 'Outcome or next step')}</span>
            <input
              value={note.outcome}
              onChange={(e) => setNote({ ...note, outcome: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-lapis-700 dark:bg-lapis-950"
            />
          </label>
          <button type="submit" className="w-full rounded-xl bg-lapis-800 py-2.5 text-sm font-semibold text-white hover:bg-lapis-700 dark:bg-amber-500 dark:text-lapis-950">
            {bi('Saqlash', 'Save')}
          </button>
        </form>
      </Modal>
    </PortalLayout>
  );
};

function CREDITABLE(a: { account_type: string }) {
  return ['checking', 'savings', 'term_deposit'].includes(a.account_type);
}
function DEBITABLE(a: { account_type: string }) {
  return ['checking', 'savings'].includes(a.account_type);
}
