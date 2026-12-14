import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { CredentialsCard } from '../../components/banking/CredentialsCard';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import type { Client, ClientCategory } from '../../types/crm';
import { formatIban, formatMoney, parseAmountInput } from '../../utils/formatters';

export const ClientsPage: React.FC = () => {
  const { bi, lang } = useLanguage();
  const { notify } = useCrm();
  const [searchParams, setSearchParams] = useSearchParams();

  const [clients, setClients] = useState<Client[]>([]);
  const [categories, setCategories] = useState<ClientCategory[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [stage, setStage] = useState('all');
  const [kyc] = useState(searchParams.get('kyc') || 'all');
  const [city, setCity] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 1000, totalPages: 40 });
  const [openModal, setOpenModal] = useState(searchParams.get('new') === '1');
  const [issued, setIssued] = useState<any>(null);
  const [creating, setCreating] = useState(false);

  const emptyForm = {
    fullName: '',
    email: '',
    phone: '+998 ',
    documentId: '',
    categorySlug: 'retail_prime',
    city: 'Tashkent',
    initialBalance: '',
  };
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    api.getCategories().then((r) => setCategories(r.categories || [])).catch(() => {});
  }, []);

  const loadClients = async () => {
    try {
      const res = await api.getClients({
        search,
        category,
        stage,
        city,
        kyc,
        page: String(page),
        limit: '25',
      });
      setClients(res.clients || []);
      setPagination(res.pagination || { total: 0, totalPages: 1 });
      setCities((res.cities || []).map((c: any) => c.city));
    } catch {}
  };

  useEffect(() => {
    const t = setTimeout(() => void loadClients(), search ? 250 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, category, stage, city, page]);

  const handleCategoryChange = (val: string) => {
    setCategory(val);
    setPage(1);
    if (val === 'all') searchParams.delete('category');
    else searchParams.set('category', val);
    setSearchParams(searchParams);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await api.createClient({ ...form, initialBalance: form.initialBalance ? parseAmountInput(form.initialBalance) : 0 });
      setIssued(res);
      setForm(emptyForm);
      notify(bi('Yangi mijoz qoʻshildi', 'Client added'), res.fullName);
      await loadClients();
    } catch (err) {
      notify(bi('Mijoz qoʻshilmadi', 'Client not added'), (err as Error).message, 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <PortalLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
              {bi('Mijozlar bazasi', 'Client directory')} ({pagination.total.toLocaleString('en-US')})
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {kyc === 'pending' ? bi('Faqat KYC tekshiruvi kutilayotgan mijozlar', 'Only clients awaiting KYC review') : bi('Segment, CRM bosqichi va shahar boʻyicha qidiring', 'Search by segment, CRM stage and city')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpenModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 dark:bg-amber-400 text-white dark:text-slate-950 px-4 py-2.5 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            {bi('Mijoz qoʻshish', 'Add Client')}
          </button>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleCategoryChange('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border ${
              category === 'all'
                ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 border-slate-950'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            {bi('Barchasi', 'All')}
          </button>
          {categories.map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => handleCategoryChange(c.slug)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border ${
                category === c.slug
                  ? 'bg-slate-950 dark:bg-amber-400 text-white dark:text-slate-950 border-transparent'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              {lang === 'uz' ? c.name_uz : c.name} ({c.client_count})
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={bi('Ism, email, ID qidirish...', 'Search name, email, ID...')}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <select value={stage} onChange={(e) => { setStage(e.target.value); setPage(1); }} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs">
            <option value="all">{bi('Barcha CRM bosqichlar', 'All CRM Stages')}</option>
            {['lead', 'kyc_review', 'onboarding', 'active', 'vip_retained'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select value={city} onChange={(e) => { setCity(e.target.value); setPage(1); }} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs">
            <option value="all">{bi('Barcha shaharlar', 'All Cities')}</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {/* Table */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500">
              <tr>
                <th className="px-4 py-3">{bi('Mijoz', 'Client')}</th>
                <th className="px-4 py-3">{bi('Kategoriya', 'Category')}</th>
                <th className="px-4 py-3">{bi('Masʼul Hodim', 'Manager')}</th>
                <th className="px-4 py-3">UZS Balance</th>
                <th className="px-4 py-3">CRM Stage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {clients.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <Link to={`/app/clients/${c.id}`} className="font-bold text-slate-950 dark:text-white hover:underline block">
                      {c.full_name}
                    </Link>
                    <p className="text-[11px] font-mono text-slate-400">{c.id} · {c.email}</p>
                  </td>
                  <td className="px-4 py-3">{lang === 'uz' ? c.category_name_uz : c.category_name}</td>
                  <td className="px-4 py-3">
                    <Link to={`/app/employees/${c.manager_id}`} className="font-medium hover:underline">
                      {c.manager_name}
                    </Link>
                    <p className="text-[10px] text-slate-400">{c.manager_grade}</p>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold tabular-nums">{formatMoney(c.uzs_balance || 0, 'UZS')}</td>
                  <td className="px-4 py-3"><StatusBadge value={c.crm_stage} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            {bi(`Sahifa ${page} / ${pagination.totalPages}`, `Page ${page} of ${pagination.totalPages}`)}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-1.5 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-1.5 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={openModal}
        onClose={() => {
          setOpenModal(false);
          setIssued(null);
        }}
        title={issued ? bi('Mijoz roʻyxatga olindi', 'Client registered') : bi('Yangi mijoz', 'New client')}
      >
        {issued ? (
          <CredentialsCard
            fullName={issued.fullName}
            firstName={issued.firstName}
            bankId={issued.bankId}
            tempPassword={issued.tempPassword}
            extra={
              <p className="text-sm text-slate-500">
                {bi('Joriy hisob', 'Checking account')}: <span className="font-mono text-slate-800 dark:text-slate-200">{formatIban(issued.iban)}</span>
              </p>
            }
            onDone={() => {
              setOpenModal(false);
              setIssued(null);
            }}
          />
        ) : (
          <form onSubmit={handleCreate} className="space-y-3.5">
            {[
              { key: 'fullName', label: bi('Ism va familiya', 'Full name'), type: 'text', auto: 'name' },
              { key: 'email', label: 'Email', type: 'email', auto: 'email' },
              { key: 'phone', label: bi('Telefon', 'Phone'), type: 'tel', auto: 'tel' },
              { key: 'documentId', label: bi('Pasport seriyasi va raqami', 'Passport number'), type: 'text', auto: 'off' },
            ].map((f) => (
              <label key={f.key} className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{f.label}</span>
                <input
                  required={f.key !== 'phone'}
                  type={f.type}
                  autoComplete={f.auto}
                  value={(form as Record<string, string>)[f.key]}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-lapis-700 dark:bg-lapis-950"
                />
              </label>
            ))}
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Segment', 'Segment')}</span>
                <select value={form.categorySlug} onChange={(e) => setForm({ ...form, categorySlug: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-lapis-700 dark:bg-lapis-950">
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {lang === 'uz' ? c.name_uz : c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Shahar', 'City')}</span>
                <select value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-lapis-700 dark:bg-lapis-950">
                  {(cities.length ? cities : ['Tashkent']).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Boshlangʻich kirim, soʻm (ixtiyoriy)', 'Opening deposit, UZS (optional)')}</span>
              <input
                inputMode="numeric"
                value={form.initialBalance}
                onChange={(e) => setForm({ ...form, initialBalance: e.target.value.replace(/[^\d\s]/g, '') })}
                placeholder="0"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm tabular-nums dark:border-lapis-700 dark:bg-lapis-950"
              />
            </label>
            <button type="submit" disabled={creating} className="w-full rounded-xl bg-lapis-800 py-2.5 text-sm font-semibold text-white hover:bg-lapis-700 disabled:opacity-60 dark:bg-amber-500 dark:text-lapis-950">
              {creating ? bi('Saqlanmoqda…', 'Saving…') : bi('Mijozni roʻyxatga olish', 'Register client')}
            </button>
          </form>
        )}
      </Modal>
    </PortalLayout>
  );
};
