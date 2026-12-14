export type UserRole = 'director' | 'hr' | 'manager' | 'client';
export type AccountKind = 'employee' | 'client';
export type Lang = 'uz' | 'en';
export type Theme = 'light' | 'dark';

export interface AuthUser {
  id: string;
  accountKind: AccountKind;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  companyId?: string;
  passportId?: string;
  role: UserRole;
  department: string;
  grade?: string;
}

export interface OtpStatusResponse {
  smtpConfigured: boolean;
  providerLabel: string;
  senderAddress: string;
}

export interface AuthConfig {
  demoLogin: boolean;
  smtpConfigured: boolean;
  minPasswordLength: number;
}

export type TxType = 'opening' | 'deposit' | 'withdrawal' | 'transfer_in' | 'transfer_out' | 'interest' | 'fee';

export interface Transaction {
  id: string;
  account_id: string;
  type: TxType;
  amount: number;
  balance_after: number;
  currency: 'UZS' | 'USD' | 'EUR';
  counterparty: string | null;
  description: string;
  reference: string;
  initiated_by: string;
  created_at: string;
  iban?: string;
  account_type?: string;
  client_id?: string;
  client_name?: string;
}

export interface Employee {
  id: string;
  company_id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  grade: 'Junior' | 'Middle' | 'Senior' | 'Lead' | 'Director';
  rank_level: number;
  base_salary: number | null;
  bonus_percent: number | null;
  kpi_score: number;
  status: 'active' | 'on_leave' | 'terminated';
  branch: string;
  hired_at: string;
  bio: string;
  assigned_clients_count?: number;
  managed_uzs_volume?: number;
}

export interface PayrollRecord {
  id: string;
  employee_id: string;
  period: string;
  base_salary: number;
  bonus_amount: number;
  tax_deduction: number;
  net_salary: number;
  status: 'paid' | 'pending';
  paid_at: string | null;
  full_name?: string;
  company_id?: string;
  department?: string;
  position?: string;
  grade?: string;
  rank_level?: number;
}

export interface ClientCategory {
  slug: string;
  name: string;
  name_uz: string;
  description: string;
  target_tier: string;
  accent_color: string;
  min_balance: number;
  client_count: number;
  account_count: number;
  uzs_volume: number;
  usd_volume: number;
  eur_volume: number;
}

export interface Client {
  id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  company_name: string | null;
  client_type: 'individual' | 'corporate';
  category_slug: string;
  category_name?: string;
  category_name_uz?: string;
  accent_color?: string;
  phone: string;
  email: string;
  city: string;
  document_id: string;
  manager_id: string;
  manager_name?: string;
  manager_grade?: string;
  manager_position?: string;
  manager_phone?: string;
  crm_stage: 'lead' | 'kyc_review' | 'onboarding' | 'active' | 'vip_retained';
  risk_level: 'low' | 'medium' | 'high';
  kyc_status: 'verified' | 'pending';
  created_at: string;
  last_contact_at: string;
  notes: string;
  uzs_balance?: number;
  usd_balance?: number;
  accounts_count?: number;
}

export interface ClientAccount {
  id: string;
  client_id: string;
  account_number: string;
  iban: string;
  currency: 'UZS' | 'USD' | 'EUR';
  account_type: 'checking' | 'savings' | 'term_deposit' | 'loan';
  balance: number;
  interest_rate: number;
  status: 'active' | 'frozen' | 'closed';
  opened_at: string;
  client_name?: string;
  category_slug?: string;
  category_name_uz?: string;
}

export interface CrmInteraction {
  id: string;
  client_id: string;
  employee_id: string;
  channel: string;
  summary: string;
  outcome: string;
  created_at: string;
  client_name?: string;
  employee_name?: string;
  employee_grade?: string;
}

export interface AuditLog {
  id: number;
  actor: string;
  action: string;
  target_type: string;
  target_id: string;
  ip_address: string;
  created_at: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  detail?: string;
  type: 'success' | 'error' | 'info';
}
