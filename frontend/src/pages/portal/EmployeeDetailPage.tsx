import React, { useEffect, useState } from 'react';
import { ArrowLeft, Lock, Mail, Pencil, Phone, Users } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import { formatMoney, formatPeriod, parseAmountInput } from '../../utils/formatters';

export const EmployeeDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { bi, lang } = useLanguage();
  const { canManagePay, notify, isDirector } = useCrm();
  const [data, setData] = useState<any>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ baseSalary: '', bonusPercent: '', kpiScore: '', grade: '', status: '' });
  const [saving, setSaving] = useState(false);

  const load = () => {
    if (!id) return;
    api.getEmployeeDetail(id).then(setData).catch((e) => notify('Xatolik', (e as Error).message, 'error'));
  };

  useEffect(load, [id]);

  const startEdit = () => {
    const e = data.employee;
    setForm({ baseSalary: String(e.base_salary), bonusPercent: String(e.bonus_percent), kpiScore: String(e.kpi_score), grade: e.grade, status: e.status });
    setEditing(true);
  };

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!id) return;
    setSaving(true);
    try {
      const res = await api.updateEmployee(id, {
        baseSalary: parseAmountInput(form.baseSalary),
        bonusPercent: Number(form.bonusPercent),
        kpiScore: Number(form.kpiScore),
        grade: form.grade,
        status: form.status,
      });
      notify(
        bi('Xodim maʼlumotlari saqlandi', 'Employee saved'),
        res.repricedPayrollRecords ? bi(`${res.repricedPayrollRecords} ta toʻlanmagan oylik qayta hisoblandi`, `${res.repricedPayrollRecords} unpaid payroll rows repriced`) : undefined,
      );
      setEditing(false);
      load();
    } catch (err) {
      notify(bi('Saqlanmadi', 'Not saved'), (err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!data) {
    return (
      <PortalLayout>
        <div className="py-12 text-center text-sm text-slate-500">Loading employee record...</div>
      </PortalLayout>
    );
  }

  const { employee, clients, payroll } = data;

  return (
    <PortalLayout>
      <div className="space-y-6">
        <Link to="/app/employees" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-950 dark:hover:text-white">
          <ArrowLeft className="h-4 w-4" />
          {bi('Hodimlar roʻyxatiga qaytish', 'Back to Employees')}
        </Link>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <StatusBadge value={employee.grade} />
              <span className="font-mono text-xs text-slate-400">{employee.company_id}</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">{employee.full_name}</h1>
            <p className="text-xs text-slate-500">{employee.position} · {employee.department} · {employee.branch}</p>
            <div className="flex flex-wrap gap-4 text-xs text-slate-500 font-mono pt-1">
              <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {employee.email}</span>
              <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {employee.phone}</span>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-4 border border-slate-200 dark:border-slate-800 min-w-[240px] space-y-1">
            {employee.base_salary === null ? (
              <p className="flex items-center gap-2 text-sm text-slate-500">
                <Lock className="h-4 w-4" /> {bi('Maosh maʼlumoti faqat direktor va HR uchun', 'Pay is visible to the director and HR only')}
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">{bi('Bazaviy oylik', 'Base salary')}</p>
                  {canManagePay && (employee.rank_level < 5 || isDirector) && (
                    <button type="button" onClick={startEdit} className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400">
                      <Pencil className="h-3 w-3" /> {bi('Tahrirlash', 'Edit')}
                    </button>
                  )}
                </div>
                <p className="font-display text-xl font-semibold text-slate-950 dark:text-white tabular-nums">{formatMoney(employee.base_salary, 'UZS')}</p>
                <p className="text-xs text-slate-500">
                  KPI {employee.kpi_score}, {bi('bonus', 'bonus')} {employee.bonus_percent}%
                </p>
              </>
            )}
          </div>
        </div>

        {/* Assigned Clients */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-amber-500" />
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              {bi('Hodimga Biriktirilgan Mijozlar', 'Assigned Clients')} ({clients.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">{bi('Mijoz', 'Client')}</th>
                  <th className="py-2.5 pr-4">{bi('Kategoriya', 'Category')}</th>
                  <th className="py-2.5 pr-4">{bi('Shahar', 'City')}</th>
                  <th className="py-2.5 pr-4">UZS Balance</th>
                  <th className="py-2.5">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {clients.map((c: any) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-4">
                      <Link to={`/app/clients/${c.id}`} className="font-semibold text-slate-950 dark:text-white hover:underline">
                        {c.full_name}
                      </Link>
                      <p className="text-[10px] font-mono text-slate-400">{c.email}</p>
                    </td>
                    <td className="py-2.5 pr-4">{lang === 'uz' ? c.category_name_uz : c.category_name}</td>
                    <td className="py-2.5 pr-4">{c.city}</td>
                    <td className="py-2.5 pr-4 font-mono">{formatMoney(c.uzs_balance, 'UZS')}</td>
                    <td className="py-2.5"><StatusBadge value={c.crm_stage} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payroll History */}
        {payroll.length > 0 && <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">{bi('Oylik Tarixi', 'Payroll History')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {payroll.map((p: any) => (
              <div key={p.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold">{formatPeriod(p.period, lang)}</span>
                  <StatusBadge value={p.status} />
                </div>
                <p className="font-display text-base font-bold">{formatMoney(p.net_salary, 'UZS')}</p>
              </div>
            ))}
          </div>
        </div>}
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title={bi('Lavozim va maoshni oʻzgartirish', 'Change role and pay')} subtitle={employee.full_name}>
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="col-span-2 block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Bazaviy oylik, soʻm', 'Base salary, UZS')}</span>
              <input value={form.baseSalary} onChange={(e) => setForm({ ...form, baseSalary: e.target.value.replace(/[^\d\s]/g, '') })} inputMode="numeric" className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm tabular-nums dark:border-lapis-700 dark:bg-lapis-950" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Bonus, %', 'Bonus, %')}</span>
              <input type="number" min={0} max={100} value={form.bonusPercent} onChange={(e) => setForm({ ...form, bonusPercent: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-lapis-700 dark:bg-lapis-950" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">KPI</span>
              <input type="number" min={0} max={100} value={form.kpiScore} onChange={(e) => setForm({ ...form, kpiScore: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-lapis-700 dark:bg-lapis-950" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Daraja', 'Grade')}</span>
              <select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-lapis-700 dark:bg-lapis-950">
                {['Junior', 'Middle', 'Senior', 'Lead', ...(isDirector ? ['Director'] : [])].map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{bi('Holat', 'Status')}</span>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-lapis-700 dark:bg-lapis-950">
                <option value="active">{bi('Ishlamoqda', 'Active')}</option>
                <option value="on_leave">{bi('Taʼtilda', 'On leave')}</option>
                <option value="terminated">{bi('Ishdan ketgan', 'Terminated')}</option>
              </select>
            </label>
          </div>
          <p className="text-xs text-slate-500">{bi('Toʻlanmagan oyliklar yangi maosh boʻyicha avtomatik qayta hisoblanadi.', 'Unpaid payroll rows are repriced automatically.')}</p>
          <button type="submit" disabled={saving} className="w-full rounded-xl bg-lapis-800 py-2.5 text-sm font-semibold text-white hover:bg-lapis-700 disabled:opacity-60 dark:bg-amber-500 dark:text-lapis-950">
            {saving ? bi('Saqlanmoqda…', 'Saving…') : bi('Saqlash', 'Save')}
          </button>
        </form>
      </Modal>
    </PortalLayout>
  );
};
