import React, { useState } from 'react';
import { Globe, Menu, X } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useLanguage } from '../../i18n/LanguageContext';
import { AlphaLogo } from '../brand/AlphaLogo';
import { ThemeToggle } from '../ui/ThemeToggle';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { bi, lang, toggleLang } = useLanguage();
  const [open, setOpen] = useState(false);

  const navItems = [
    { to: '/', label: bi('Bosh sahifa', 'Home') },
    { to: '/products', label: bi('Xizmatlar', 'Products') },
    { to: '/about', label: bi('Bank haqida', 'About') },
    { to: '/register', label: bi('Roʻyxatdan oʻtish', 'Register') },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-chinni dark:bg-[#06101d] text-slate-900 dark:text-slate-100 transition-colors">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-chinni/85 dark:bg-[#06101d]/85 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/">
            <AlphaLogo size="md" showTagline />
          </Link>

          <nav className="hidden md:flex items-center gap-6">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-slate-950 dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <Globe className="h-3.5 w-3.5" />
              {lang.toUpperCase()}
            </button>
            <ThemeToggle compact />
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-lapis-800 dark:bg-amber-500 px-4 py-2 text-xs font-semibold text-white dark:text-lapis-950 hover:bg-lapis-700 dark:hover:bg-amber-400 transition-colors"
            >
              {bi('Kirish', 'Sign in')}
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="md:hidden rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-slate-700 dark:text-slate-200"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 px-4 py-4 space-y-3 bg-white dark:bg-slate-900">
            <div className="flex flex-col gap-2">
              {navItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={toggleLang}
                className="rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-semibold"
              >
                {lang.toUpperCase()}
              </button>
              <ThemeToggle compact />
              <Link
                to="/login"
                onClick={() => setOpen(false)}
                className="flex-1 text-center rounded-xl bg-slate-950 dark:bg-white py-2 text-xs font-semibold text-white dark:text-slate-950"
              >
                {bi('Kirish', 'Sign In')}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-chinni dark:bg-[#06101d] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <AlphaLogo size="sm" />
          </div>
          <p>{bi('Hisoblar, oʻtkazmalar, CRM va xodimlar oyligi bitta tizimda.', 'Accounts, transfers, CRM and payroll in one system.')}</p>
        </div>
      </footer>
    </div>
  );
};
