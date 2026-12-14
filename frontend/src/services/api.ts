import type { AuthConfig, AuthUser, OtpStatusResponse, Transaction, UserRole } from '../types/crm';

const TOKEN_KEY = 'alpha_bank_jwt';
const GEMINI_KEY_STORAGE = 'alpha_bank_gemini_override';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getGeminiOverride(): string {
  return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
}

export function setGeminiOverride(key: string): void {
  const clean = key.trim();
  if (clean) localStorage.setItem(GEMINI_KEY_STORAGE, clean);
  else localStorage.removeItem(GEMINI_KEY_STORAGE);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const geminiOverride = getGeminiOverride();
  if (geminiOverride) headers['x-gemini-key'] = geminiOverride;

  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, { ...options, headers });
  } catch {
    throw new Error('Server bilan aloqa yoʻq. Internetni tekshirib, qayta urinib koʻring.');
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    // Expired or revoked session: let the app sign the user out cleanly.
    if (res.status === 401 && token && !path.startsWith('/auth/login')) {
      window.dispatchEvent(new CustomEvent('alpha:unauthorized'));
    }
    throw new Error(data.error || `Soʻrov bajarilmadi (${res.status})`);
  }
  return data;
}

export const api = {
  // Mail Status + Email OTP Registration + Company ID & Password Login
  getOtpStatus: () => request<OtpStatusResponse>('/auth/otp-status'),
  getAuthConfig: () => request<AuthConfig>('/auth/config'),
  requestRegisterOtp: (payload: { firstName: string; lastName: string; email: string }) =>
    request<{
      sent: boolean;
      email: string;
      firstName: string;
      lastName: string;
      expiresInSeconds: number;
      deliveryMode: 'smtp' | 'sandbox';
      sandboxCode?: string;
    }>('/auth/request-register-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyRegisterOtp: (payload: {
    email: string;
    code: string;
    password: string;
    firstName?: string;
    lastName?: string;
  }) =>
    request<{ token: string; user: AuthUser; issuedCompanyId: string }>('/auth/verify-register-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  loginWithCredentials: (payload: { firstName: string; companyId: string; password: string }) =>
    request<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  loginDemo: (role: UserRole) =>
    request<{ token: string; user: AuthUser }>('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),
  me: () => request<{ user: AuthUser }>('/auth/me'),

  // Client Self-Service Portal
  getClientPortal: () => request<any>('/auth/client-portal'),
  updateClientProfile: (payload: { firstName?: string; lastName?: string; phone?: string; city?: string }) =>
    request<{ updated: boolean; fullName: string; phone: string; city: string }>('/auth/client-profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  sendClientMessage: (summary: string, channel = 'Client Portal') =>
    request<{ id: string; createdAt: string }>('/auth/client-message', {
      method: 'POST',
      body: JSON.stringify({ summary, channel }),
    }),

  // Client self-service banking
  getMyTransactions: (accountId?: string) =>
    request<{ transactions: Transaction[] }>(`/me/transactions${accountId ? `?accountId=${encodeURIComponent(accountId)}` : ''}`),
  lookupIban: (iban: string) =>
    request<{ iban: string; currency: string; recipientName: string; own: boolean }>(`/me/lookup?iban=${encodeURIComponent(iban)}`),
  myTransfer: (payload: { fromAccountId: string; toIban: string; amount: number; description?: string }) =>
    request<{ reference: string; balance: number; currency: string; recipient: { name: string; iban: string } }>('/me/transfer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // AI Assistant
  getAiStatus: () =>
    request<{ configured: boolean; keyMasked: string; activeModel: string; fallbackModels: string[]; databaseReady: boolean }>(
      '/ai/status',
    ),
  askAi: (prompt: string, lang: 'uz' | 'en', history: Array<{ role: 'user' | 'assistant'; text: string }>) =>
    request<{ reply: string; model: string; mode: 'gemini' | 'fallback' }>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ prompt, lang, history }),
    }),

  // Executive Dashboard & Audit
  getDashboard: () => request<any>('/dashboard'),
  getAuditLogs: () => request<any>('/dashboard/audit'),

  // Employees & Director
  getDirectorProfile: () => request<any>('/employees/director'),
  getEmployees: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<any>(`/employees${qs ? `?${qs}` : ''}`);
  },
  getEmployeeDetail: (id: string) => request<any>(`/employees/${id}`),
  createEmployee: (payload: Record<string, unknown>) =>
    request<any>('/employees', { method: 'POST', body: JSON.stringify(payload) }),
  updateEmployee: (id: string, payload: Record<string, unknown>) =>
    request<any>(`/employees/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Payroll
  getPayroll: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<any>(`/payroll${qs ? `?${qs}` : ''}`);
  },
  payOne: (id: string) => request<any>(`/payroll/pay/${id}`, { method: 'POST' }),
  payBatch: (period: string) => request<any>('/payroll/pay-batch', { method: 'POST', body: JSON.stringify({ period }) }),
  generatePayroll: (period: string) =>
    request<{ period: string; created: number }>('/payroll/generate', { method: 'POST', body: JSON.stringify({ period }) }),

  // Ledger (staff)
  getTransactions: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<any>(`/transactions${qs ? `?${qs}` : ''}`);
  },
  staffLookupIban: (iban: string) =>
    request<{ iban: string; currency: string; recipientName: string; own: boolean }>(`/transactions/lookup?iban=${encodeURIComponent(iban)}`),
  deposit: (payload: { accountId: string; amount: number; description?: string }) =>
    request<{ reference: string; balance: number; currency: string }>('/transactions/deposit', { method: 'POST', body: JSON.stringify(payload) }),
  withdraw: (payload: { accountId: string; amount: number; description?: string }) =>
    request<{ reference: string; balance: number; currency: string }>('/transactions/withdraw', { method: 'POST', body: JSON.stringify(payload) }),
  transfer: (payload: { fromAccountId: string; toIban: string; amount: number; description?: string }) =>
    request<{ reference: string; balance: number; currency: string; recipient: { name: string; iban: string } }>('/transactions/transfer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Clients & Categories
  getCategories: () => request<any>('/clients/categories'),
  getClients: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<any>(`/clients${qs ? `?${qs}` : ''}`);
  },
  getClientDetail: (id: string) => request<any>(`/clients/${id}`),
  createClient: (payload: Record<string, unknown>) =>
    request<any>('/clients', { method: 'POST', body: JSON.stringify(payload) }),
  updateClient: (id: string, payload: Record<string, unknown>) =>
    request<any>(`/clients/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Accounts
  getAccounts: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<any>(`/accounts${qs ? `?${qs}` : ''}`);
  },
  openAccount: (payload: Record<string, unknown>) =>
    request<any>('/accounts', { method: 'POST', body: JSON.stringify(payload) }),
  setAccountStatus: (id: string, status: 'active' | 'frozen' | 'closed') =>
    request<any>(`/accounts/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  // CRM Pipeline
  getCrmOverview: () => request<any>('/crm/overview'),
  addInteraction: (payload: Record<string, unknown>) =>
    request<any>('/crm/interactions', { method: 'POST', body: JSON.stringify(payload) }),
};
