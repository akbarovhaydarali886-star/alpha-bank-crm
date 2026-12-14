import React, { useEffect, useState } from 'react';
import { ArrowUpDown, Plus, Search, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CredentialsCard } from '../../components/banking/CredentialsCard';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../services/api';
import type { Employee } from '../../types/crm';
import { formatCompact, formatMoney } from '../../utils/formatters';

export const EmployeesPage: React.FC = () => {
  const { bi } = useLanguage();
  const { notify, canManagePay } = useCrm();
  const [issued, setIssued] = useState<any>(null);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [grade, setGrade] = useState('all');
  const [department, setDepartment] = useState('all');
  const [sort, setSort] = useState<'rank_asc' | 'rank_desc' | 'clients_desc'>('rank_asc');
  const [openModal, setOpenModal] = useState(false);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '+998 90 ',
    department: 'Retail Client Operations',
    position: 'Client Advisor',
    grade: 'Middle',
    baseSalary: 14_000_000,
  });

  const loadEmployees = async () => {
    try {
      const res = await api.getEmployees({ search, grade, department, sort });
      setEmployees(res.employees || []);
      setDepartments((res.departments || []).map((d: any) => d.department));
    } catch {}
  };

  useEffect(() => {
    void loadEmployees();
  }, [search, grade, department, sort]);

  const handleHire = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.createEmployee(form);
      setIssued(res);
      notify(bi('Yangi xodim qoʻshildi', 'Employee added'), res.fullName);
      await loadEmployees();
    } catch (err) {
      notify(bi('Xatolik', 'Error'), (err as Error).message, 'error');
    }
  };

  return (
    <PortalLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
              {bi('Hodimlar Iyerarxiyasi (Junior → Direktor)', 'Employee Directory (Junior → Director)')}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {bi('Kichik lavozimdan katta lavozimgacha tartiblangan bank jamoasi va mijozlari', 'Ranked bank officers with assigned client counts and compensation')}
            </p>
          </div>
          {canManagePay && (
          <button
            type="button"
            onClick={() => setOpenModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 dark:bg-amber-400 text-white dark:text-slate-950 px-4 py-2.5 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            {bi('Hodim qoʻshish', 'Add Employee')}
          </button>
          )}
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={bi('Ism, ID, email qidirish...', 'Search staff or ID...')}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <select
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
          >
            <option value="all">{bi('Barcha lavozimlar', 'All Grades')}</option>
            {['Junior', 'Middle', 'Senior', 'Lead', 'Director'].map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
          >
            <option value="all">{bi('Barcha boʻlimlar', 'All Departments')}</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setSort((s) => (s === 'rank_asc' ? 'rank_desc' : s === 'rank_desc' ? 'clients_desc' : 'rank_asc'))}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            {sort === 'rank_asc'
              ? bi('Kichik → Katta (Junior → Director)', 'Junior → Director')
              : sort === 'rank_desc'
              ? bi('Katta → Kichik (Director → Junior)', 'Director → Junior')
              : bi('Mijozlar soni boʻyicha', 'By Assigned Clients')}
          </button>
        </div>

        {/* Table */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">{bi('Hodim', 'Employee')}</th>
                <th className="px-4 py-3 font-semibold">{bi('Lavozim', 'Grade & Role')}</th>
                <th className="px-4 py-3 font-semibold">{bi('Boʻlim', 'Department')}</th>
                <th className="px-4 py-3 font-semibold">{bi('Biriktirilgan Mijozlar', 'Assigned Clients')}</th>
                <th className="px-4 py-3 font-semibold">{bi('Oylik', 'Base Salary')}</th>
                <th className="px-4 py-3 font-semibold">KPI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {employees.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <Link to={`/app/employees/${emp.id}`} className="font-bold text-slate-950 dark:text-white hover:underline block">
                      {emp.full_name}
                    </Link>
                    <span className="font-mono text-[11px] text-slate-400">{emp.company_id} · {emp.email}</span>
                  </td>
                  <td className="px-4 py-3 space-y-1">
                    <StatusBadge value={emp.grade} />
                    <p className="text-[11px] text-slate-500">{emp.position}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{emp.department}</td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/app/employees/${emp.id}`}
                      className="inline-flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                    >
                      <Users className="h-3.5 w-3.5" />
                      {emp.assigned_clients_count || 0} {bi('mijoz', 'clients')}
                    </Link>
                    <p className="text-[10px] font-mono text-slate-400">{formatCompact(emp.managed_uzs_volume || 0, 'UZS')}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold tabular-nums">{emp.base_salary === null ? <span className="text-slate-400">{bi('yashirin', 'hidden')}</span> : formatMoney(emp.base_salary, 'UZS')}</td>
                  <td className="px-4 py-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">{emp.kpi_score}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={openModal}
        onClose={() => {
          setOpenModal(false);
          setIssued(null);
        }}
        title={issued ? bi('Xodim ishga olindi', 'Employee hired') : bi('Yangi xodim', 'New employee')}
      >
        {issued ? (
          <CredentialsCard
            fullName={issued.fullName}
            firstName={issued.firstName}
            bankId={issued.companyId}
            tempPassword={issued.tempPassword}
            onDone={() => {
              setOpenModal(false);
              setIssued(null);
            }}
          />
        ) : (
        <form onSubmit={handleHire} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Ism" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
            <input required placeholder="Familiya" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <input required type="email" placeholder="Email (@alphabank.uz)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs">
              {['Junior', 'Middle', 'Senior', 'Lead'].map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <input type="number" value={form.baseSalary} onChange={(e) => setForm({ ...form, baseSalary: Number(e.target.value) })} className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} aria-label={bi('Boʻlim', 'Department')} className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs">
              {(departments.length ? departments : [form.department]).map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input required placeholder={bi('Lavozim', 'Position')} value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs" />
          </div>
          <button type="submit" className="w-full rounded-xl bg-lapis-800 dark:bg-amber-500 text-white dark:text-lapis-950 py-2.5 text-sm font-semibold">
            {bi('Ishga olish', 'Hire employee')}
          </button>
        </form>
        )}
      </Modal>
    </PortalLayout>
  );
};
