import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'alpha_bank.db');

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL,
    department TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS employees (
    id TEXT PRIMARY KEY,
    company_id TEXT UNIQUE NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL,
    password_hash TEXT NOT NULL DEFAULT '',
    department TEXT NOT NULL,
    position TEXT NOT NULL,
    grade TEXT NOT NULL,
    rank_level INTEGER NOT NULL,
    base_salary INTEGER NOT NULL,
    bonus_percent INTEGER NOT NULL,
    kpi_score INTEGER NOT NULL,
    status TEXT NOT NULL,
    branch TEXT NOT NULL,
    hired_at TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS payroll_records (
    id TEXT PRIMARY KEY,
    employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    period TEXT NOT NULL,
    base_salary INTEGER NOT NULL,
    bonus_amount INTEGER NOT NULL,
    tax_deduction INTEGER NOT NULL,
    net_salary INTEGER NOT NULL,
    status TEXT NOT NULL,
    paid_at TEXT
  );

  CREATE TABLE IF NOT EXISTS client_categories (
    slug TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    name_uz TEXT NOT NULL,
    description TEXT NOT NULL,
    target_tier TEXT NOT NULL,
    accent_color TEXT NOT NULL,
    min_balance INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS clients (
    id TEXT PRIMARY KEY,
    bank_id TEXT UNIQUE NOT NULL DEFAULT '',
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    full_name TEXT NOT NULL,
    company_name TEXT,
    client_type TEXT NOT NULL,
    category_slug TEXT NOT NULL REFERENCES client_categories(slug),
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL,
    document_id TEXT NOT NULL,
    manager_id TEXT NOT NULL REFERENCES employees(id),
    crm_stage TEXT NOT NULL,
    risk_level TEXT NOT NULL,
    kyc_status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_contact_at TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS client_accounts (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    account_number TEXT UNIQUE NOT NULL,
    iban TEXT UNIQUE NOT NULL,
    currency TEXT NOT NULL,
    account_type TEXT NOT NULL,
    balance REAL NOT NULL,
    interest_rate REAL NOT NULL,
    status TEXT NOT NULL,
    opened_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS crm_interactions (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    employee_id TEXT NOT NULL REFERENCES employees(id),
    channel TEXT NOT NULL,
    summary TEXT NOT NULL,
    outcome TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    ip_address TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS email_otp_codes (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    purpose TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    consumed_at TEXT,
    created_at TEXT NOT NULL
  );

  -- Double-entry style ledger: every balance change is one row (transfers write two rows sharing a reference)
  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES client_accounts(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    amount REAL NOT NULL,
    balance_after REAL NOT NULL,
    currency TEXT NOT NULL,
    counterparty TEXT,
    description TEXT NOT NULL DEFAULT '',
    reference TEXT NOT NULL,
    initiated_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_tx_account ON transactions(account_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_tx_created ON transactions(created_at);
  CREATE INDEX IF NOT EXISTS idx_tx_reference ON transactions(reference);

  CREATE INDEX IF NOT EXISTS idx_clients_category ON clients(category_slug);
  CREATE INDEX IF NOT EXISTS idx_clients_manager ON clients(manager_id);
  CREATE INDEX IF NOT EXISTS idx_clients_stage ON clients(crm_stage);
  CREATE INDEX IF NOT EXISTS idx_clients_email ON clients(LOWER(email));
  CREATE INDEX IF NOT EXISTS idx_accounts_client ON client_accounts(client_id);
  CREATE INDEX IF NOT EXISTS idx_payroll_period ON payroll_records(period);
  CREATE INDEX IF NOT EXISTS idx_otp_email_purpose ON email_otp_codes(LOWER(email), purpose);
`);

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('employees', 'password_hash', "TEXT NOT NULL DEFAULT ''");
ensureColumn('clients', 'bank_id', "TEXT NOT NULL DEFAULT ''");
ensureColumn('clients', 'password_hash', "TEXT NOT NULL DEFAULT ''");
ensureColumn('email_otp_codes', 'meta_json', "TEXT NOT NULL DEFAULT '{}'");

db.exec(`CREATE INDEX IF NOT EXISTS idx_clients_bank_id ON clients(UPPER(bank_id))`);
