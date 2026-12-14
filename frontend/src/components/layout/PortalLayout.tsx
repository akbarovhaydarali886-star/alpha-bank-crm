import React, { useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Briefcase,
  Building2,
  Crown,
  FolderKanban,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldAlert,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useCrm } from '../../context/CrmContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { AiAssistantPanel } from '../ai/AiAssistantPanel';
import { AlphaLogo } from '../brand/AlphaLogo';
import { Girih } from '../brand/Girih';
import { ThemeToggle } from '../ui/ThemeToggle';

interface NavEntry {
  to: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  end?: boolean;
  hidden?: boolean;
}

const ROLE_LABEL: Record<string, { uz: string; en: string }> = {
  director: { uz: 'Direktor', en: 'Director' },
  hr: { uz: 'HR va oylik', en: 'HR & payroll' },
  manager: { uz: 'Mijozlar menejeri', en: 'Relationship manager' },
  client: { uz: 'Mijoz', en: 'Client' },
};

export const PortalLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout, canManagePay } = useCrm();
  const { bi, lang, toggleLang } = useLanguage();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navGroups: Array<{ title: string; items: NavEntry[] }> = [
    {
      title: bi('Bank', 'Banking'),
      items: [
        { to: '/app', label: bi('Bosh panel', 'Overview'), icon: LayoutDashboard, end: true },
        { to: '/app/accounts', label: bi('Hisoblar', 'Accounts'), icon: Building2 },
        { to: '/app/transactions', label: bi('Tranzaksiyalar', 'Transactions'), icon: ArrowLeftRight },
      ],
    },
    {
      title: bi('Mijozlar', 'Clients'),
      items: [
        { to: '/app/clients', label: bi('Mijozlar bazasi', 'Client directory'), icon: UserCheck },
        { to: '/app/crm', label: bi('CRM bosqichlari', 'CRM pipeline'), icon: Briefcase },
        { to: '/app/categories', label: bi('Segmentlar', 'Segments'), icon: FolderKanban },
      ],
    },
    {
      title: bi('Xodimlar', 'People'),
      items: [
        { to: '/app/employees', label: bi('Xodimlar', 'Employees'), icon: Users },
        { to: '/app/payroll', label: bi('Oylik maosh', 'Payroll'), icon: Wallet, hidden: !canManagePay },
        { to: '/app/director', label: bi('Rahbariyat', 'Leadership'), icon: Crown },
      ],
    },
    {
      title: bi('Tizim', 'System'),
      items: [
        { to: '/app/analytics', label: bi('Hisobotlar', 'Reports'), icon: BarChart3 },
        { to: '/app/audit', label: bi('Audit jurnali', 'Audit log'), icon: ShieldAlert, hidden: !canManagePay },
        { to: '/app/settings', label: bi('Sozlamalar', 'Settings'), icon: Settings },
      ],
    },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`;

  const sidebarContent = (
    <div className="relative flex h-full flex-col overflow-hidden bg-lapis-800 text-lapis-100">
      <Girih className="text-amber-300/[0.07]" size={56} />
      <div className="relative flex h-16 items-center justify-between px-5">
        <Link to="/app" onClick={() => setDrawerOpen(false)}>
          <AlphaLogo variant="light" size="sm" />
        </Link>
        <button type="button" onClick={() => setDrawerOpen(false)} aria-label={bi('Menyuni yopish', 'Close menu')} className="rounded-lg p-1.5 text-lapis-200 lg:hidden">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="relative flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label={bi('Asosiy menyu', 'Main navigation')}>
        {navGroups.map((group) => {
          const items = group.items.filter((i) => !i.hidden);
          if (!items.length) return null;
          return (
            <div key={group.title} className="space-y-0.5">
              <p className="px-3 pb-1.5 text-[11px] font-semibold text-lapis-300">{group.title}</p>
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      `relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors ${
                        isActive ? 'bg-lapis-950/50 text-white' : 'text-lapis-100 hover:bg-lapis-700/60 hover:text-white'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-amber-400" aria-hidden="true" />}
                        <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-amber-300' : ''}`} />
                        <span>{item.label}</span>
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="relative border-t border-lapis-700/70 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400 font-display text-xs font-semibold text-lapis-950">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{user?.fullName}</p>
            <p className="truncate text-xs text-lapis-200">
              {ROLE_LABEL[user?.role ?? 'manager']?.[lang]}, {user?.companyId}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-lapis-600 px-3 py-2 text-xs font-semibold text-lapis-100 hover:bg-lapis-700 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          {bi('Chiqish', 'Sign out')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-chinni text-slate-900 dark:bg-[#06101d] dark:text-slate-100">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex bg-lapis-950/60 lg:hidden">
          <div className="h-full w-72">{sidebarContent}</div>
          <div className="flex-1" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-chinni/85 px-4 backdrop-blur sm:px-6 lg:px-8 dark:border-lapis-900 dark:bg-[#06101d]/85">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={bi('Menyuni ochish', 'Open menu')}
              className="rounded-xl border border-slate-200 p-2 lg:hidden dark:border-lapis-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <AlphaLogo size="sm" />
            </div>
            <p className="hidden text-sm text-slate-500 lg:block dark:text-slate-400">
              {bi('Salom', 'Hello')}, <span className="font-semibold text-slate-900 dark:text-white">{user?.firstName}</span>. {user?.department}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-lapis-800 dark:bg-lapis-900"
            >
              <Globe className="h-3.5 w-3.5" />
              {lang === 'uz' ? 'UZ' : 'EN'}
            </button>
            <ThemeToggle compact />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      <AiAssistantPanel />
    </div>
  );
};
