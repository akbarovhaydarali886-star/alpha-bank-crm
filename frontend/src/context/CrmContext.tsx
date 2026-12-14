import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../services/api';
import type { AuthUser, ToastMessage, UserRole } from '../types/crm';

interface CrmContextValue {
  user: AuthUser | null;
  authLoading: boolean;
  toasts: ToastMessage[];
  notify: (title: string, detail?: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  loginWithCredentials: (firstName: string, companyId: string, password: string) => Promise<AuthUser>;
  verifyRegisterOtp: (payload: {
    email: string;
    code: string;
    password: string;
    firstName?: string;
    lastName?: string;
  }) => Promise<{ user: AuthUser; issuedCompanyId: string }>;
  loginDemo: (role: UserRole) => Promise<AuthUser>;
  refreshUser: () => Promise<void>;
  logout: () => void;
  /** Director and HR can see and move salaries. */
  canManagePay: boolean;
  isDirector: boolean;
}

const CrmContext = createContext<CrmContextValue | null>(null);

export const CrmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(Boolean(getToken()));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, detail?: string, type: ToastMessage['type'] = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, title, detail, type }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast],
  );

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    try {
      const res = await api.me();
      setUser(res.user);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const onUnauthorized = () => {
      setToken(null);
      setUser((prev) => {
        if (prev) notify('Sessiya tugadi', 'Xavfsizlik uchun qaytadan kiring.', 'info');
        return null;
      });
    };
    window.addEventListener('alpha:unauthorized', onUnauthorized);
    return () => window.removeEventListener('alpha:unauthorized', onUnauthorized);
  }, [notify]);

  const loginWithCredentials = useCallback(async (firstName: string, companyId: string, password: string) => {
    const res = await api.loginWithCredentials({ firstName, companyId, password });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const verifyRegisterOtp = useCallback(
    async (payload: { email: string; code: string; password: string; firstName?: string; lastName?: string }) => {
      const res = await api.verifyRegisterOtp(payload);
      setToken(res.token);
      setUser(res.user);
      return { user: res.user, issuedCompanyId: res.issuedCompanyId };
    },
    [],
  );

  const loginDemo = useCallback(async (role: UserRole) => {
    const res = await api.loginDemo(role);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  return (
    <CrmContext.Provider
      value={{
        user,
        authLoading,
        toasts,
        notify,
        dismissToast,
        loginWithCredentials,
        verifyRegisterOtp,
        loginDemo,
        refreshUser,
        logout,
        canManagePay: user?.role === 'director' || user?.role === 'hr',
        isDirector: user?.role === 'director',
      }}
    >
      {children}
    </CrmContext.Provider>
  );
};

export function useCrm() {
  const ctx = useContext(CrmContext);
  if (!ctx) throw new Error('useCrm must be used within CrmProvider');
  return ctx;
}
