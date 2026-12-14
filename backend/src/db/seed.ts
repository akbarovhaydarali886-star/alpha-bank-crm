import bcrypt from 'bcryptjs';
import { db } from './database.js';

const FIRST_NAMES_M = [
  'Amirbek', 'Sardorbek', 'Jasur', 'Dilshod', 'Azizbek', 'Ulugbek', 'Bekzod', 'Timur',
  'Otabek', 'Shoxrux', 'Farrux', 'Bobur', 'Kamoliddin', 'Sanjar', 'Javohir', 'Doston',
  'Rustam', 'Mirjalol', 'Sherzod', 'Alisher', 'Akmal', 'Zafar', 'Nodirbek', 'Eldor',
  'Anvar', 'Islom', 'Murod', 'Mansur', 'Firdavs', 'Behruz',
];

const FIRST_NAMES_F = [
  'Nodira', 'Dilnoza', 'Madina', 'Sevara', 'Kamola', 'Malika', 'Zarina', 'Nigora',
  'Gulnoza', 'Shahlo', 'Laylo', 'Feruza', 'Dildora', 'Nilufar', 'Munira', 'Aziza',
  'Mohira', 'Saida', 'Barno', 'Rayhon', 'Umida', 'Nargiza', 'Farida', 'Shirin',
];

const LAST_NAMES = [
  'Karimov', 'Tursunov', 'Rakhimov', 'Alimov', 'Murodov', 'Rustamov', 'Yusupov',
  'Abdullaev', 'Tashmatov', 'Qodirov', 'Nazarov', 'Sharipov', 'Akhmedov', 'Ergashev',
  'Mirzaev', 'Ismoilov', 'Khasanov', 'Sodiqov', 'Umarov', 'Zokirov', 'Xolmatov',
  'Normatov', 'Rasulov', 'Saidov', 'Turgunov', 'Hamidov', 'Ibragimov', 'Sattorov',
];

const COMPANY_PREFIXES = [
  'Everest', 'Apex', 'Silk Road', 'Alpine', 'Navoi', 'Tashkent', 'Samarkand', 'Orient',
  'Atlas', 'Summit', 'Baraka', 'Techno', 'Agro', 'Meridian', 'Prime', 'Vanguard',
  'Continental', 'Fergana', 'Global', 'Capital',
];

const COMPANY_SUFFIXES = [
  'Ventures MChJ', 'Logistics LLC', 'Textiles Group', 'Trading AJ', 'Pharma Plus',
  'Energy Systems', 'Construction XK', 'Holdings MChJ', 'Distribution LLC', 'Agro Export',
];

const CITIES = [
  'Tashkent', 'Samarkand', 'Bukhara', 'Fergana', 'Andijan', 'Namangan',
  'Navoi', 'Nukus', 'Qarshi', 'Termez',
];

const BRANCHES = [
  'Everest Tower HQ', 'Tashkent City Hub', 'Samarkand Heritage', 'Fergana Valley', 'Bukhara Center',
];

const DEPARTMENTS = [
  { name: 'Retail Client Operations', juniorPos: 'Junior Client Specialist', midPos: 'Client Advisor', seniorPos: 'Senior Client Manager', leadPos: 'Branch Operations Lead' },
  { name: 'SME & Business Desk', juniorPos: 'Junior SME Analyst', midPos: 'SME Relationship Manager', seniorPos: 'Senior SME Credit Officer', leadPos: 'SME Portfolio Lead' },
  { name: 'Corporate Banking', juniorPos: 'Junior Corporate Analyst', midPos: 'Corporate RM', seniorPos: 'Senior Corporate Banker', leadPos: 'Corporate Banking Lead' },
  { name: 'Private & VIP Banking', juniorPos: 'Junior Wealth Associate', midPos: 'Private Banker', seniorPos: 'Senior Wealth Advisor', leadPos: 'VIP Banking Lead' },
  { name: 'Credit & Risk Underwriting', juniorPos: 'Junior Risk Analyst', midPos: 'Credit Underwriter', seniorPos: 'Senior Risk Specialist', leadPos: 'Risk Committee Lead' },
  { name: 'Treasury & Deposits', juniorPos: 'Junior Treasury Analyst', midPos: 'Treasury Specialist', seniorPos: 'Senior FX & Vault Officer', leadPos: 'Treasury Desk Lead' },
  { name: 'Compliance, HR & IT', juniorPos: 'Junior Compliance Specialist', midPos: 'HR & Payroll Officer', seniorPos: 'Senior Audit Specialist', leadPos: 'HR & Compliance Lead' },
];

function createRng(seed = 8848) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export const GRADE_RANK_MAP: Record<string, number> = {
  Junior: 1,
  Middle: 2,
  Senior: 3,
  Lead: 4,
  Director: 5,
};

function backfillMissingCredentials(defaultHash: string): void {
  db.exec('BEGIN TRANSACTION');
  try {
    db.prepare("UPDATE employees SET password_hash = ? WHERE password_hash = '' OR password_hash IS NULL").run(defaultHash);
    db.prepare("UPDATE clients SET password_hash = ? WHERE password_hash = '' OR password_hash IS NULL").run(defaultHash);

    const missingBankId = db
      .prepare("SELECT id FROM clients WHERE bank_id = '' OR bank_id IS NULL ORDER BY id ASC")
      .all() as Array<{ id: string }>;

    const updBankId = db.prepare('UPDATE clients SET bank_id = ? WHERE id = ?');
    for (const row of missingBankId) {
      const num = parseInt(row.id.replace(/\D/g, ''), 10) || 1;
      updBankId.run(`ALPH-${2000 + num}`, row.id);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function seedDatabaseIfEmpty(): void {
  const defaultHash = bcrypt.hashSync('alpha2026', 8);

  const empCount = db.prepare('SELECT COUNT(*) as c FROM employees').get() as { c: number };
  const clientCount = db.prepare('SELECT COUNT(*) as c FROM clients').get() as { c: number };

  if (empCount.c >= 50 && clientCount.c >= 1000) {
    backfillMissingCredentials(defaultHash);
    return;
  }

  const rand = createRng(8848);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const randInt = (min: number, max: number) => Math.floor(min + rand() * (max - min + 1));

  db.exec('BEGIN TRANSACTION');
  try {
    db.exec(`
      DELETE FROM transactions;
      DELETE FROM email_otp_codes;
      DELETE FROM crm_interactions;
      DELETE FROM client_accounts;
      DELETE FROM clients;
      DELETE FROM payroll_records;
      DELETE FROM employees;
      DELETE FROM client_categories;
      DELETE FROM users;
      DELETE FROM audit_logs;
    `);

    const insertUser = db.prepare(
      'INSERT INTO users (id, full_name, email, password_hash, role, department) VALUES (?, ?, ?, ?, ?, ?)',
    );
    insertUser.run('USR-DIRECTOR', 'Amirbek Karimov', 'admin@alphabank.uz', defaultHash, 'director', 'Executive Board');
    insertUser.run('USR-HR', 'Nodira Rustamova', 'hr@alphabank.uz', defaultHash, 'hr', 'Compliance, HR & IT');
    insertUser.run('USR-MGR', 'Sardorbek Tursunov', 'manager@alphabank.uz', defaultHash, 'manager', 'Corporate Banking');

    const insertEmp = db.prepare(`
      INSERT INTO employees (
        id, company_id, first_name, last_name, full_name, email, phone, password_hash,
        department, position, grade, rank_level, base_salary, bonus_percent,
        kpi_score, status, branch, hired_at, bio
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertPayroll = db.prepare(`
      INSERT INTO payroll_records (
        id, employee_id, period, base_salary, bonus_amount, tax_deduction, net_salary, status, paid_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const empIds: string[] = [];

    for (let i = 1; i <= 50; i++) {
      const empId = `EMP-${String(i).padStart(3, '0')}`;
      const companyId = `ALPH-${1000 + i}`;
      empIds.push(empId);

      let grade: keyof typeof GRADE_RANK_MAP = 'Junior';
      if (i > 14 && i <= 28) grade = 'Middle';
      else if (i > 28 && i <= 40) grade = 'Senior';
      else if (i > 40 && i <= 47) grade = 'Lead';
      else if (i > 47) grade = 'Director';

      const rankLevel = GRADE_RANK_MAP[grade];
      const deptObj = DEPARTMENTS[(i - 1) % DEPARTMENTS.length];

      let first = i % 2 === 1 ? FIRST_NAMES_M[(i * 3) % FIRST_NAMES_M.length] : FIRST_NAMES_F[(i * 3) % FIRST_NAMES_F.length];
      let last = LAST_NAMES[(i * 5) % LAST_NAMES.length];
      let department = deptObj.name;
      let position =
        grade === 'Junior'
          ? deptObj.juniorPos
          : grade === 'Middle'
          ? deptObj.midPos
          : grade === 'Senior'
          ? deptObj.seniorPos
          : grade === 'Lead'
          ? deptObj.leadPos
          : 'Executive Bank Director';
      let branch = BRANCHES[(i - 1) % BRANCHES.length];
      let phone = `+998 9${(i % 9) + 1} ${String(200 + i).padStart(3, '0')} ${String(10 + (i % 89)).padStart(2, '0')} ${String(10 + ((i * 7) % 89)).padStart(2, '0')}`;
      let email = `${first.toLowerCase()}.${last.toLowerCase()}${i}@alphabank.uz`;
      let baseSalary =
        grade === 'Junior'
          ? randInt(6_800_000, 9_500_000)
          : grade === 'Middle'
          ? randInt(11_500_000, 16_500_000)
          : grade === 'Senior'
          ? randInt(18_500_000, 26_000_000)
          : grade === 'Lead'
          ? randInt(29_000_000, 39_000_000)
          : randInt(48_000_000, 62_000_000);
      let bonusPct = grade === 'Director' ? 28 : grade === 'Lead' ? 20 : grade === 'Senior' ? 15 : grade === 'Middle' ? 10 : 6;
      let kpiScore = grade === 'Director' ? 98 : randInt(80, 97);
      let status = i === 12 || i === 33 ? 'on_leave' : 'active';
      let bio = `${grade}-level banking specialist serving Alpha Bank ${department}.`;

      if (i === 50) {
        first = 'Amirbek';
        last = 'Karimov';
        department = 'Executive Board';
        position = 'Managing Director & Chairman';
        branch = 'Everest Tower HQ';
        phone = '+998 90 100 88 48';
        email = 'admin@alphabank.uz';
        baseSalary = 68_000_000;
        bonusPct = 30;
        kpiScore = 99;
        status = 'active';
        bio = 'Bosh Direktor — Alpha Bank boshqaruvi raisi, 50 nafar hodim va 1,000+ mijoz portfeli kuratori.';
      } else if (i === 49) {
        first = 'Nodira';
        last = 'Rustamova';
        department = 'Compliance, HR & IT';
        position = 'HR & Payroll Director';
        branch = 'Everest Tower HQ';
        phone = '+998 90 200 88 49';
        email = 'hr@alphabank.uz';
        baseSalary = 52_000_000;
        bonusPct = 24;
        kpiScore = 97;
        status = 'active';
        bio = 'HR va Oylik boshqaruvi direktori — kadrlar iyerarxiyasi va kompensatsiya nazorati.';
      } else if (i === 48) {
        first = 'Sardorbek';
        last = 'Tursunov';
        department = 'Corporate Banking';
        position = 'Corporate & CRM Director';
        branch = 'Everest Tower HQ';
        phone = '+998 90 300 88 48';
        email = 'manager@alphabank.uz';
        baseSalary = 54_000_000;
        bonusPct = 25;
        kpiScore = 96;
        status = 'active';
        bio = 'Korporativ bank va VIP mijozlar CRM direktori.';
      }

      const fullName = `${first} ${last}`;
      const hiredYear = 2018 + (i % 7);
      const hiredMonth = String((i % 12) + 1).padStart(2, '0');
      const hiredDay = String(((i * 2) % 27) + 1).padStart(2, '0');

      insertEmp.run(
        empId, companyId, first, last, fullName, email, phone, defaultHash,
        department, position, grade, rankLevel, baseSalary, bonusPct,
        kpiScore, status, branch, `${hiredYear}-${hiredMonth}-${hiredDay}`, bio,
      );

      for (const period of ['2026-10', '2026-11', '2026-12']) {
        const bonusAmount = Math.round((baseSalary * bonusPct) / 100);
        const gross = baseSalary + bonusAmount;
        const tax = Math.round(gross * 0.12);
        const net = gross - tax;
        const isPaid = period !== '2026-12' || i <= 25;
        insertPayroll.run(
          `PAY-${period.replace('-', '')}-${empId}`,
          empId,
          period,
          baseSalary,
          bonusAmount,
          tax,
          net,
          isPaid ? 'paid' : 'pending',
          isPaid ? `${period}-28T10:30:00Z` : null,
        );
      }
    }

    const categories = [
      {
        slug: 'vip_private',
        name: 'VIP Private Wealth',
        name_uz: 'VIP Private Mijozlar',
        description: 'High-net-worth private banking clients with dedicated wealth directors and Everest vault access.',
        target_tier: 'Tier I · Ultra Prime',
        accent_color: '#F59E0B',
        min_balance: 500_000_000,
      },
      {
        slug: 'corporate',
        name: 'Corporate Institutional',
        name_uz: 'Korporativ Mijozlar',
        description: 'Enterprise groups, holdings, and institutional treasury accounts managed by Senior Corporate RMs.',
        target_tier: 'Enterprise B2B',
        accent_color: '#0F766E',
        min_balance: 250_000_000,
      },
      {
        slug: 'sme_business',
        name: 'SME & Trade Business',
        name_uz: 'Kichik va Oʻrta Biznes',
        description: 'Growing operating businesses, exporters, and commercial distributors across Uzbekistan.',
        target_tier: 'Commercial SME',
        accent_color: '#2563EB',
        min_balance: 40_000_000,
      },
      {
        slug: 'retail_prime',
        name: 'Retail Prime Individuals',
        name_uz: 'Chakana Prime Mijozlar',
        description: 'Salaried professionals and individual depositors with multi-currency savings and checking.',
        target_tier: 'Mass Affluent',
        accent_color: '#4F46E5',
        min_balance: 5_000_000,
      },
      {
        slug: 'deposit_vault',
        name: 'Everest Deposit Vault',
        name_uz: 'Depozit va Jamgʻarma',
        description: 'Fixed-term high-yield deposit clients prioritizing capital preservation in UZS and USD.',
        target_tier: 'Yield & Vault',
        accent_color: '#059669',
        min_balance: 20_000_000,
      },
      {
        slug: 'credit_portfolio',
        name: 'Structured Credit Portfolio',
        name_uz: 'Kredit Portfeli',
        description: 'Verified borrowers with mortgage, working-capital, and equipment financing facilities.',
        target_tier: 'Underwritten Credit',
        accent_color: '#DC2626',
        min_balance: 10_000_000,
      },
    ];

    const insertCat = db.prepare(`
      INSERT INTO client_categories (slug, name, name_uz, description, target_tier, accent_color, min_balance)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of categories) {
      insertCat.run(c.slug, c.name, c.name_uz, c.description, c.target_tier, c.accent_color, c.min_balance);
    }

    const catDistribution: string[] = [
      ...Array(60).fill('vip_private'),
      ...Array(90).fill('corporate'),
      ...Array(220).fill('sme_business'),
      ...Array(360).fill('retail_prime'),
      ...Array(150).fill('deposit_vault'),
      ...Array(120).fill('credit_portfolio'),
    ];

    const insertClient = db.prepare(`
      INSERT INTO clients (
        id, bank_id, first_name, last_name, full_name, company_name, client_type, category_slug,
        phone, email, password_hash, city, document_id, manager_id, crm_stage, risk_level, kyc_status,
        created_at, last_contact_at, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertAcc = db.prepare(`
      INSERT INTO client_accounts (
        id, client_id, account_number, iban, currency, account_type, balance, interest_rate, status, opened_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertCrm = db.prepare(`
      INSERT INTO crm_interactions (id, client_id, employee_id, channel, summary, outcome, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const stages = ['lead', 'kyc_review', 'onboarding', 'active', 'vip_retained'] as const;
    const channels = ['Branch Meeting', 'Phone Call', 'Video Desk', 'Email Briefing'] as const;
    const outcomes = [
      'Portfolio allocation reviewed and confirmed.',
      'Annual KYC compliance verification signed.',
      'Fixed-term deposit ceiling extended for 12 months.',
      'Multi-currency liquidity schedule approved.',
    ];

    let accSeq = 100001;

    for (let i = 1; i <= 1000; i++) {
      const clientId = `CL-${String(i).padStart(4, '0')}`;
      const bankId = `ALPH-${2000 + i}`;
      const categorySlug = catDistribution[i - 1];
      const isCorporate = categorySlug === 'corporate' || (categorySlug === 'sme_business' && i % 2 === 0);

      let firstName = i % 3 === 0 ? FIRST_NAMES_F[(i * 7) % FIRST_NAMES_F.length] : FIRST_NAMES_M[(i * 7) % FIRST_NAMES_M.length];
      let lastName = LAST_NAMES[(i * 11) % LAST_NAMES.length];
      if (i === 1) {
        firstName = 'Dilshod';
        lastName = 'Murodov';
      }

      const fullName = `${firstName} ${lastName}`;
      const companyName = isCorporate
        ? `${COMPANY_PREFIXES[i % COMPANY_PREFIXES.length]} ${COMPANY_SUFFIXES[(i * 3) % COMPANY_SUFFIXES.length]}`
        : null;
      const clientType = isCorporate ? 'corporate' : 'individual';

      const phone =
        i === 1
          ? '+998 90 555 10 01'
          : `+998 9${(i % 9) + 1} ${String(100 + (i % 899)).padStart(3, '0')} ${String(10 + (i % 89)).padStart(2, '0')} ${String(10 + ((i * 3) % 89)).padStart(2, '0')}`;
      const email =
        i === 1
          ? 'dilshod.murodov@mail.uz'
          : `${firstName.toLowerCase()}.${lastName.toLowerCase()}${i}@mail.uz`;
      const city = CITIES[i % CITIES.length];
      const documentId = i === 1 ? 'AA 8848001' : `AA ${1000000 + i * 73}`;

      let managerId: string;
      if (categorySlug === 'vip_private') {
        managerId = empIds[40 + (i % 10)];
      } else if (categorySlug === 'corporate') {
        managerId = empIds[28 + (i % 19)];
      } else {
        managerId = empIds[(i - 1) % 50];
      }

      const stage =
        categorySlug === 'vip_private'
          ? i % 3 === 0
            ? 'active'
            : 'vip_retained'
          : stages[(i + Math.floor(rand() * 3)) % stages.length];

      const riskLevel =
        categorySlug === 'credit_portfolio' && i % 4 === 0
          ? 'high'
          : i % 5 === 0
          ? 'medium'
          : 'low';

      const kycStatus = stage === 'lead' || stage === 'kyc_review' ? 'pending' : 'verified';
      const year = 2022 + (i % 5);
      const month = String((i % 12) + 1).padStart(2, '0');
      const day = String((i % 27) + 1).padStart(2, '0');
      const createdAt = `${year}-${month}-${day}`;
      const lastContactAt = `2026-${String(((i % 3) + 10)).padStart(2, '0')}-${String((i % 26) + 1).padStart(2, '0')}`;

      insertClient.run(
        clientId, bankId, firstName, lastName, fullName, companyName, clientType, categorySlug,
        phone, email, defaultHash, city, documentId, managerId, stage, riskLevel, kycStatus,
        createdAt, lastContactAt,
        `${categorySlug.replace('_', ' ')} client portfolio managed from ${city}.`,
      );

      const accountsToCreate = categorySlug === 'vip_private' || categorySlug === 'corporate' ? 2 : i % 3 === 0 ? 2 : 1;
      for (let a = 0; a < accountsToCreate; a++) {
        const seq = accSeq++;
        const currency = a === 1 ? (i % 3 === 0 ? 'EUR' : 'USD') : 'UZS';
        const accountType =
          categorySlug === 'deposit_vault'
            ? 'term_deposit'
            : categorySlug === 'credit_portfolio' && a === 0
            ? 'loan'
            : a === 1
            ? 'savings'
            : 'checking';

        let balance: number;
        if (currency === 'UZS') {
          if (categorySlug === 'vip_private') balance = randInt(450_000_000, 2_800_000_000);
          else if (categorySlug === 'corporate') balance = randInt(250_000_000, 1_900_000_000);
          else if (categorySlug === 'sme_business') balance = randInt(45_000_000, 380_000_000);
          else if (categorySlug === 'deposit_vault') balance = randInt(30_000_000, 240_000_000);
          else if (categorySlug === 'credit_portfolio') balance = randInt(18_000_000, 180_000_000);
          else balance = randInt(4_500_000, 58_000_000);
        } else {
          if (categorySlug === 'vip_private') balance = randInt(35_000, 280_000);
          else if (categorySlug === 'corporate') balance = randInt(18_000, 160_000);
          else balance = randInt(1_500, 24_000);
        }

        const interestRate =
          accountType === 'term_deposit' ? (currency === 'UZS' ? 22 : 6.5) : accountType === 'savings' ? (currency === 'UZS' ? 16 : 4.5) : accountType === 'loan' ? 24 : 0;

        const accStatus = i % 29 === 0 ? 'frozen' : 'active';
        const accNumber = `20208000${currency === 'USD' ? '840' : currency === 'EUR' ? '978' : '000'}${String(seq).padStart(9, '0')}`;
        const iban = `UZ64ALPH${accNumber}`;

        insertAcc.run(
          `ACC-${seq}`, clientId, accNumber, iban, currency, accountType, balance, interestRate, accStatus, createdAt,
        );
      }

      if (i <= 180) {
        insertCrm.run(
          `CRM-${String(i).padStart(4, '0')}`,
          clientId,
          managerId,
          pick([...channels]),
          `Scheduled account review for ${companyName || fullName} (${categorySlug}).`,
          pick(outcomes),
          `${lastContactAt}T11:20:00Z`,
        );
      }
    }

    const insertAudit = db.prepare(
      'INSERT INTO audit_logs (actor, action, target_type, target_id, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    );
    insertAudit.run('System Core', 'Seeded 50 hierarchical employees & 1,000 categorized clients', 'system', 'ALPHA-CORE', '127.0.0.1', new Date().toISOString());
    insertAudit.run('Amirbek Karimov', 'Enabled Email OTP Registration & Company ID + Password Login', 'security', 'AUTH-CORE', '10.0.88.48', new Date().toISOString());

    db.exec('COMMIT');
    console.log('[Alpha Bank DB] Seeded 50 hierarchical employees & 1,000 categorized clients.');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

const DEPOSIT_NOTES = [
  'Hamkordan tushum', 'Naqd pul kirimi (kassa)', 'Ish haqi tushumi', 'Shartnoma boʻyicha toʻlov',
  'Eksport tushumi', 'Ijara daromadi', 'Dividend tushumi',
];
const WITHDRAW_NOTES = [
  'Naqd pul yechish (kassa)', 'Kommunal toʻlovlar', 'Yetkazib beruvchiga toʻlov', 'Soliq toʻlovi',
  'Ijara toʻlovi', 'Xodimlarga ish haqi', 'Logistika xizmatlari',
];

/**
 * Builds a believable ledger history for every account that has none, without changing balances:
 * opening + movements always sum to the account's current balance.
 */
export function seedLedgerIfEmpty(): void {
  const accounts = db
    .prepare(
      `SELECT a.id, a.currency, a.account_type, a.balance, a.opened_at FROM client_accounts a
       WHERE NOT EXISTS (SELECT 1 FROM transactions t WHERE t.account_id = a.id)`,
    )
    .all() as Array<{ id: string; currency: string; account_type: string; balance: number; opened_at: string }>;
  if (accounts.length === 0) return;

  const rand = createRng(4242);
  const insert = db.prepare(
    `INSERT INTO transactions (id, account_id, type, amount, balance_after, currency, counterparty, description, reference, initiated_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const now = Date.now();
  let txSeq = 0;
  const ref = () => `REF-S${(++txSeq).toString(16).toUpperCase().padStart(8, '0')}`;

  db.exec('BEGIN TRANSACTION');
  try {
    for (const acc of accounts) {
      const flows: Array<{ type: string; amount: number; note: string; at: number }> = [];
      if (acc.account_type === 'checking' || acc.account_type === 'savings') {
        const n = 2 + Math.floor(rand() * 6);
        for (let i = 0; i < n; i++) {
          const isIn = rand() < 0.55;
          const share = 0.02 + rand() * (isIn ? 0.16 : 0.12);
          const amount = round2(acc.balance * share);
          if (amount <= 0) continue;
          flows.push({
            type: isIn ? 'deposit' : 'withdrawal',
            amount: isIn ? amount : -amount,
            note: (isIn ? DEPOSIT_NOTES : WITHDRAW_NOTES)[Math.floor(rand() * 7)],
            at: now - Math.floor(rand() * 60 * 86_400_000),
          });
        }
      } else if (acc.account_type === 'term_deposit') {
        for (let m = 1; m <= 2; m++) {
          flows.push({
            type: 'interest',
            amount: round2(acc.balance * 0.015),
            note: 'Depozit foizi hisoblandi',
            at: now - (m * 30 - 2) * 86_400_000,
          });
        }
      }
      flows.sort((a, b) => a.at - b.at);

      const net = flows.reduce((sum, f) => sum + f.amount, 0);
      let opening = round2(acc.balance - net);
      // Keep the running balance non-negative; otherwise fall back to a plain opening entry.
      let running = opening;
      let valid = opening > 0;
      for (const f of flows) {
        running += f.amount;
        if (running < 0) valid = false;
      }
      const useFlows = valid ? flows : [];
      if (!valid) opening = round2(acc.balance);

      const openedAt = new Date(`${acc.opened_at}T09:00:00Z`).getTime();
      const firstFlowAt = useFlows.length ? useFlows[0].at : now;
      const openingAt = Math.min(Number.isFinite(openedAt) ? openedAt : now - 90 * 86_400_000, firstFlowAt - 86_400_000);
      running = opening;
      if (opening > 0) {
        insert.run(
          `TXN-SEED-${acc.id}-0`, acc.id, 'opening', opening, opening, acc.currency, null,
          acc.account_type === 'loan' ? 'Kredit ajratildi — asosiy qarz' : 'Hisob ochildi — boshlangʻich qoldiq',
          ref(), 'System Core', new Date(openingAt).toISOString(),
        );
      }
      useFlows.forEach((f, i) => {
        running = round2(running + f.amount);
        insert.run(
          `TXN-SEED-${acc.id}-${i + 1}`, acc.id, f.type, f.amount, running, acc.currency,
          f.type === 'interest' ? null : 'Kassa', f.note, ref(), 'System Core', new Date(f.at).toISOString(),
        );
      });
    }
    db.exec('COMMIT');
    console.log(`[Alpha Bank DB] Built ledger history for ${accounts.length} accounts.`);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
