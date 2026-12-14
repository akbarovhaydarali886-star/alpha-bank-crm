import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CrmProvider, useCrm } from './context/CrmContext';
import { LanguageProvider } from './i18n/LanguageContext';
import { ThemeProvider } from './theme/ThemeContext';
import { ToastContainer } from './components/ui/ToastContainer';

import { LandingPage } from './pages/public/LandingPage';
import { ProductsPage } from './pages/public/ProductsPage';
import { AboutPage } from './pages/public/AboutPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ClientPortalPage } from './pages/client/ClientPortalPage';

import { DashboardPage } from './pages/portal/DashboardPage';
import { DirectorProfilePage } from './pages/portal/DirectorProfilePage';
import { EmployeesPage } from './pages/portal/EmployeesPage';
import { EmployeeDetailPage } from './pages/portal/EmployeeDetailPage';
import { PayrollPage } from './pages/portal/PayrollPage';
import { CategoriesPage } from './pages/portal/CategoriesPage';
import { ClientsPage } from './pages/portal/ClientsPage';
import { ClientDetailPage } from './pages/portal/ClientDetailPage';
import { AccountsPage } from './pages/portal/AccountsPage';
import { CrmPipelinePage } from './pages/portal/CrmPipelinePage';
import { AnalyticsPage } from './pages/portal/AnalyticsPage';
import { AuditPage } from './pages/portal/AuditPage';
import { SettingsPage } from './pages/portal/SettingsPage';
import { TransactionsPage } from './pages/portal/TransactionsPage';

const EmployeeRoute: React.FC<{ children: React.ReactNode; payOnly?: boolean }> = ({ children, payOnly = false }) => {
  const { user, authLoading, canManagePay } = useCrm();
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-chinni dark:bg-[#06101d] text-sm text-slate-500">
        Yuklanmoqda…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.accountKind === 'client') return <Navigate to="/client" replace />;
  // Salary and audit screens are limited to the director and HR.
  if (payOnly && !canManagePay) return <Navigate to="/app" replace />;
  return <>{children}</>;
};

const ClientRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authLoading } = useCrm();
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-chinni dark:bg-[#06101d] text-sm text-slate-500">
        Yuklanmoqda…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.accountKind === 'employee') return <Navigate to="/app" replace />;
  return <>{children}</>;
};

export function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <CrmProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route path="/client" element={<ClientRoute><ClientPortalPage /></ClientRoute>} />

              <Route path="/app" element={<EmployeeRoute><DashboardPage /></EmployeeRoute>} />
              <Route path="/app/director" element={<EmployeeRoute><DirectorProfilePage /></EmployeeRoute>} />
              <Route path="/app/employees" element={<EmployeeRoute><EmployeesPage /></EmployeeRoute>} />
              <Route path="/app/employees/:id" element={<EmployeeRoute><EmployeeDetailPage /></EmployeeRoute>} />
              <Route path="/app/payroll" element={<EmployeeRoute payOnly><PayrollPage /></EmployeeRoute>} />
              <Route path="/app/categories" element={<EmployeeRoute><CategoriesPage /></EmployeeRoute>} />
              <Route path="/app/clients" element={<EmployeeRoute><ClientsPage /></EmployeeRoute>} />
              <Route path="/app/clients/:id" element={<EmployeeRoute><ClientDetailPage /></EmployeeRoute>} />
              <Route path="/app/accounts" element={<EmployeeRoute><AccountsPage /></EmployeeRoute>} />
              <Route path="/app/transactions" element={<EmployeeRoute><TransactionsPage /></EmployeeRoute>} />
              <Route path="/app/crm" element={<EmployeeRoute><CrmPipelinePage /></EmployeeRoute>} />
              <Route path="/app/analytics" element={<EmployeeRoute><AnalyticsPage /></EmployeeRoute>} />
              <Route path="/app/audit" element={<EmployeeRoute payOnly><AuditPage /></EmployeeRoute>} />
              <Route path="/app/settings" element={<EmployeeRoute><SettingsPage /></EmployeeRoute>} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <ToastContainer />
          </BrowserRouter>
        </CrmProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
