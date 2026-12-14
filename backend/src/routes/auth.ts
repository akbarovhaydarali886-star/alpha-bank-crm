import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { db } from '../db/database.js';
import { isDemoEnabled } from '../env.js';
import { rateLimit, requireAuth, signToken, writeAudit, type AuthUser, type AuthenticatedRequest } from '../middleware/auth.js';
import { getMailerStatus, sendVerificationEmail, sendWelcomeCredentialsEmail } from '../services/mailer.js';
import { allocateAccountNumber } from './accounts.js';
import { nextClientBankId } from './clients.js';

const MIN_PASSWORD = 8;
const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 10,
  key: (req) => String((req.body as { companyId?: string })?.companyId || '').toUpperCase(),
});
const otpLimiter = rateLimit({ windowMs: 15 * 60_000, max: 8 });
// Constant-cost dummy hash so a wrong ID and a wrong password take the same time.
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer', 8);

export const authRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hashCode(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex');
}

function buildEmployeeAuthUser(emp: {
  id: string;
  company_id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  phone: string;
  department: string;
  grade: string;
  rank_level: number;
}): AuthUser {
  const role: AuthUser['role'] =
    emp.rank_level === 5
      ? 'director'
      : emp.department.includes('HR')
      ? 'hr'
      : 'manager';

  return {
    id: emp.id,
    accountKind: 'employee',
    firstName: emp.first_name,
    lastName: emp.last_name,
    fullName: emp.full_name,
    email: emp.email,
    phone: emp.phone,
    companyId: emp.company_id,
    role,
    department: emp.department,
    grade: emp.grade,
  };
}

function buildClientAuthUser(client: {
  id: string;
  bank_id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  phone: string;
  document_id: string;
  category_slug: string;
}): AuthUser {
  return {
    id: client.id,
    accountKind: 'client',
    firstName: client.first_name,
    lastName: client.last_name,
    fullName: client.full_name,
    email: client.email,
    phone: client.phone,
    companyId: client.bank_id || client.id,
    passportId: client.document_id,
    role: 'client',
    department: client.category_slug,
  };
}

authRouter.get('/otp-status', (_req, res) => {
  res.json(getMailerStatus());
});

/** Public UI config: tells the login screen whether demo sign-in is offered. */
authRouter.get('/config', (_req, res) => {
  const mail = getMailerStatus();
  res.json({ demoLogin: isDemoEnabled(), smtpConfigured: mail.smtpConfigured, minPasswordLength: MIN_PASSWORD });
});

/**
 * REGISTER STEP 1: firstName, lastName, email -> send 6-digit OTP to email
 */
authRouter.post('/request-register-otp', otpLimiter, async (req, res) => {
  const { firstName, lastName, email } = req.body as {
    firstName?: string;
    lastName?: string;
    email?: string;
  };

  if (!firstName?.trim() || !lastName?.trim() || !email?.trim()) {
    res.status(400).json({ error: 'Ism, Familiya va Email manzilini toʻliq kiriting!' });
    return;
  }

  if (!EMAIL_RE.test(email.trim())) {
    res.status(400).json({ error: 'Toʻgʻri email manzilini kiriting (masalan: ism@gmail.com)' });
    return;
  }

  const cleanEmail = email.trim().toLowerCase();
  const cleanFirst = firstName.trim();
  const cleanLast = lastName.trim();

  const existingEmp = db.prepare('SELECT id FROM employees WHERE LOWER(email) = ?').get(cleanEmail);
  const existingClient = db.prepare('SELECT id FROM clients WHERE LOWER(email) = ?').get(cleanEmail);
  if (existingEmp || existingClient) {
    res.status(409).json({
      error: 'Ushbu email allaqachon roʻyxatdan oʻtgan. Login oynasi orqali kiring.',
    });
    return;
  }

  const recentOtp = db
    .prepare(
      "SELECT created_at FROM email_otp_codes WHERE LOWER(email) = ? AND purpose = 'register' AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1",
    )
    .get(cleanEmail) as { created_at: string } | undefined;

  if (recentOtp) {
    const elapsedMs = Date.now() - new Date(recentOtp.created_at).getTime();
    if (elapsedMs < 10_000) {
      const waitSec = Math.ceil((10_000 - elapsedMs) / 1000);
      res.status(429).json({
        error: `Qayta kod yuborish uchun ${waitSec} soniya kuting.`,
      });
      return;
    }
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = hashCode(code);
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const otpId = `OTP-${crypto.randomUUID()}`;
  const metaJson = JSON.stringify({ firstName: cleanFirst, lastName: cleanLast });

  db.prepare(
    "UPDATE email_otp_codes SET consumed_at = ? WHERE LOWER(email) = ? AND purpose = 'register' AND consumed_at IS NULL",
  ).run(nowIso, cleanEmail);

  db.prepare(
    "INSERT INTO email_otp_codes (id, email, purpose, code_hash, attempts, expires_at, created_at, meta_json) VALUES (?, ?, 'register', ?, 0, ?, ?, ?)",
  ).run(otpId, cleanEmail, codeHash, expiresAt, nowIso, metaJson);

  if (!getMailerStatus().smtpConfigured && !isDemoEnabled()) {
    db.prepare('DELETE FROM email_otp_codes WHERE id = ?').run(otpId);
    res.status(503).json({ error: 'Email xizmati sozlanmagan. Bank administratoriga murojaat qiling.' });
    return;
  }

  try {
    const mailRes = await sendVerificationEmail({
      to: cleanEmail,
      code,
      recipientName: `${cleanFirst} ${cleanLast}`,
    });

    writeAudit(`${cleanFirst} ${cleanLast}`, `Registration OTP sent (${mailRes.deliveryMode})`, 'auth', cleanEmail, req.ip);

    res.json({
      sent: true,
      email: cleanEmail,
      firstName: cleanFirst,
      lastName: cleanLast,
      expiresInSeconds: 300,
      deliveryMode: mailRes.deliveryMode,
      ...(mailRes.sandboxCode ? { sandboxCode: mailRes.sandboxCode } : {}),
    });
  } catch (err) {
    db.prepare('DELETE FROM email_otp_codes WHERE id = ?').run(otpId);
    res.status(502).json({ error: `Email yuborishda xatolik: ${(err as Error).message}` });
  }
});

/**
 * REGISTER STEP 2: Verify 6-digit email OTP + set Password -> issue Bank Company ID & JWT
 */
authRouter.post('/verify-register-otp', otpLimiter, (req, res) => {
  const { email, code, password, firstName: bodyFirst, lastName: bodyLast } = req.body as {
    email?: string;
    code?: string;
    password?: string;
    firstName?: string;
    lastName?: string;
  };

  if (!email || !EMAIL_RE.test(email.trim()) || !code?.trim() || !password?.trim()) {
    res.status(400).json({ error: 'Email, 6 xonali kod va parolni toʻliq kiriting!' });
    return;
  }

  if (password.length < MIN_PASSWORD || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    res.status(400).json({ error: `Parol kamida ${MIN_PASSWORD} ta belgi, harf va raqamdan iborat boʻlishi kerak` });
    return;
  }

  const cleanEmail = email.trim().toLowerCase();
  const cleanCode = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) {
    res.status(400).json({ error: 'Tasdiqlash kodi 6 ta raqamdan iborat boʻlishi kerak' });
    return;
  }

  const otpRow = db
    .prepare(
      "SELECT * FROM email_otp_codes WHERE LOWER(email) = ? AND purpose = 'register' AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1",
    )
    .get(cleanEmail) as
    | { id: string; code_hash: string; attempts: number; expires_at: string; meta_json: string }
    | undefined;

  if (!otpRow) {
    res.status(400).json({ error: 'Faol tasdiqlash kodi topilmadi. Qaytadan kod soʻrang.' });
    return;
  }

  if (new Date(otpRow.expires_at).getTime() < Date.now()) {
    db.prepare('UPDATE email_otp_codes SET consumed_at = ? WHERE id = ?').run(new Date().toISOString(), otpRow.id);
    res.status(400).json({ error: 'Kod muddati tugagan (5 daqiqa). Yangi kod yuboring.' });
    return;
  }

  if (otpRow.attempts >= 5) {
    db.prepare('UPDATE email_otp_codes SET consumed_at = ? WHERE id = ?').run(new Date().toISOString(), otpRow.id);
    res.status(429).json({ error: 'Urinishlar soni tugadi. Yangi kod soʻrang.' });
    return;
  }

  if (hashCode(cleanCode) !== otpRow.code_hash) {
    const nextAttempts = otpRow.attempts + 1;
    db.prepare('UPDATE email_otp_codes SET attempts = ? WHERE id = ?').run(nextAttempts, otpRow.id);
    res.status(401).json({
      error: `Tasdiqlash kodi notoʻgʻri (${5 - nextAttempts} ta urinish qoldi)`,
    });
    return;
  }

  const nowIso = new Date().toISOString();
  db.prepare('UPDATE email_otp_codes SET consumed_at = ? WHERE id = ?').run(nowIso, otpRow.id);

  let parsedMeta: { firstName?: string; lastName?: string } = {};
  try {
    parsedMeta = JSON.parse(otpRow.meta_json || '{}');
  } catch {
    parsedMeta = {};
  }

  const firstName = (parsedMeta.firstName || bodyFirst || 'Alpha').trim();
  const lastName = (parsedMeta.lastName || bodyLast || 'Client').trim();
  const fullName = `${firstName} ${lastName}`;

  const existingEmp = db.prepare('SELECT id FROM employees WHERE LOWER(email) = ?').get(cleanEmail);
  const existingClient = db.prepare('SELECT id FROM clients WHERE LOWER(email) = ?').get(cleanEmail);
  if (existingEmp || existingClient) {
    res.status(409).json({ error: 'Ushbu email allaqachon roʻyxatdan oʻtgan' });
    return;
  }

  const maxRow = db
    .prepare('SELECT MAX(CAST(SUBSTR(id, 4) AS INTEGER)) as maxNum FROM clients')
    .get() as { maxNum: number | null };
  const nextNum = (maxRow.maxNum || 1000) + 1;
  const id = `CL-${String(nextNum).padStart(4, '0')}`;
  const issuedCompanyId = nextClientBankId(nextNum);
  const today = nowIso.slice(0, 10);
  const managerNum = ((nextNum - 1) % 50) + 1;
  const managerId = `EMP-${String(managerNum).padStart(3, '0')}`;
  const passwordHash = bcrypt.hashSync(password, 10);

  db.exec('BEGIN TRANSACTION');
  try {
    db.prepare(`
      INSERT INTO clients (
        id, bank_id, first_name, last_name, full_name, company_name, client_type, category_slug,
        phone, email, password_hash, city, document_id, manager_id, crm_stage, risk_level, kyc_status,
        created_at, last_contact_at, notes
      )
      VALUES (?, ?, ?, ?, ?, NULL, 'individual', 'retail_prime', 'Not provided', ?, ?, 'Tashkent', ?, ?, 'onboarding', 'low', 'verified', ?, ?, 'Registered via Email OTP & issued Company ID')
    `).run(id, issuedCompanyId, firstName, lastName, fullName, cleanEmail, passwordHash, issuedCompanyId, managerId, today, today);

    // Every new client gets an empty UZS checking account ready to receive transfers.
    const acc = allocateAccountNumber('UZS');
    db.prepare(`
      INSERT INTO client_accounts (id, client_id, account_number, iban, currency, account_type, balance, interest_rate, status, opened_at)
      VALUES (?, ?, ?, ?, 'UZS', 'checking', 0, 0, 'active', ?)
    `).run(acc.id, id, acc.accountNumber, acc.iban, today);

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: (err as Error).message });
    return;
  }

  // Send welcome email with issued Company ID (best effort)
  void sendWelcomeCredentialsEmail({
    to: cleanEmail,
    firstName,
    lastName,
    companyIssuedId: issuedCompanyId,
  }).catch(() => {});

  const user: AuthUser = {
    id,
    accountKind: 'client',
    firstName,
    lastName,
    fullName,
    email: cleanEmail,
    phone: 'Not provided',
    companyId: issuedCompanyId,
    passportId: issuedCompanyId,
    role: 'client',
    department: 'retail_prime',
  };

  const token = signToken(user);
  writeAudit(fullName, `Registered via Email OTP, issued ID ${issuedCompanyId}`, 'client', id, req.ip);
  res.status(201).json({ token, user, issuedCompanyId });
});

/**
 * UNIFIED LOGIN: firstName (Ism) + companyId (Kompaniya berayotgan ID) + password (Parol)
 */
authRouter.post('/login', loginLimiter, (req, res) => {
  const { firstName, companyId, password } = req.body as {
    firstName?: string;
    companyId?: string;
    password?: string;
  };

  if (!firstName?.trim() || !companyId?.trim() || !password) {
    res.status(400).json({ error: 'Ism, Kompaniya ID va Parolni kiriting!' });
    return;
  }

  const cleanFirst = firstName.trim().toLowerCase();
  const cleanId = companyId.trim().toUpperCase();

  // 1) Check employees
  const emp = db
    .prepare('SELECT * FROM employees WHERE LOWER(first_name) = ? AND (UPPER(company_id) = ? OR UPPER(id) = ?)')
    .get(cleanFirst, cleanId, cleanId) as
    | {
        id: string;
        company_id: string;
        first_name: string;
        last_name: string;
        full_name: string;
        email: string;
        phone: string;
        password_hash: string;
        department: string;
        grade: string;
        rank_level: number;
      }
    | undefined;

  const INVALID = 'Ism, ID yoki parol notoʻgʻri';

  if (emp) {
    if (!emp.password_hash || !bcrypt.compareSync(password, emp.password_hash)) {
      writeAudit(emp.full_name, 'Failed sign-in attempt', 'auth', emp.id, req.ip);
      res.status(401).json({ error: INVALID });
      return;
    }
    const user = buildEmployeeAuthUser(emp);
    const token = signToken(user);
    writeAudit(user.fullName, `Employee signed in (${emp.company_id})`, 'auth', emp.id, req.ip);
    res.json({ token, user });
    return;
  }

  // 2) Check clients
  const client = db
    .prepare('SELECT * FROM clients WHERE LOWER(first_name) = ? AND (UPPER(bank_id) = ? OR UPPER(id) = ?)')
    .get(cleanFirst, cleanId, cleanId) as
    | {
        id: string;
        bank_id: string;
        first_name: string;
        last_name: string;
        full_name: string;
        email: string;
        phone: string;
        password_hash: string;
        document_id: string;
        category_slug: string;
      }
    | undefined;

  if (!client || !client.password_hash) {
    bcrypt.compareSync(password, DUMMY_HASH);
    res.status(401).json({ error: INVALID });
    return;
  }
  if (!bcrypt.compareSync(password, client.password_hash)) {
    writeAudit(client.full_name, 'Failed sign-in attempt', 'auth', client.id, req.ip);
    res.status(401).json({ error: INVALID });
    return;
  }

  const user = buildClientAuthUser(client);
  const token = signToken(user);
  writeAudit(user.fullName, `Client signed in (${client.bank_id})`, 'auth', client.id, req.ip);
  res.json({ token, user });
});

/**
 * DEMO LOGIN SHORTCUT (for quick portfolio / role evaluation)
 */
authRouter.post('/demo-login', (req, res) => {
  if (!isDemoEnabled()) {
    res.status(404).json({ error: 'Demo kirish oʻchirilgan' });
    return;
  }
  const { role = 'director' } = req.body as { role?: AuthUser['role'] };
  if (!['director', 'hr', 'manager', 'client'].includes(role)) {
    res.status(400).json({ error: 'Rol notoʻgʻri' });
    return;
  }

  if (role === 'client') {
    const client = db.prepare('SELECT * FROM clients WHERE id = ?').get('CL-0001') as {
      id: string;
      bank_id: string;
      first_name: string;
      last_name: string;
      full_name: string;
      email: string;
      phone: string;
      document_id: string;
      category_slug: string;
    };
    const user = buildClientAuthUser(client);
    const token = signToken(user);
    writeAudit(user.fullName, 'Client Demo Sign-In', 'auth', client.id, req.ip);
    res.json({ token, user });
    return;
  }

  const empId = role === 'hr' ? 'EMP-049' : role === 'manager' ? 'EMP-048' : 'EMP-050';
  const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(empId) as {
    id: string;
    company_id: string;
    first_name: string;
    last_name: string;
    full_name: string;
    email: string;
    phone: string;
    department: string;
    grade: string;
    rank_level: number;
  };
  const user = buildEmployeeAuthUser(emp);
  user.role = role;
  const token = signToken(user);
  writeAudit(user.fullName, `Employee Demo Sign-In (${role})`, 'auth', emp.id, req.ip);
  res.json({ token, user });
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

authRouter.get('/client-portal', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.user || req.user.accountKind !== 'client') {
    res.status(403).json({ error: 'Client access only' });
    return;
  }

  const client = db
    .prepare(`
      SELECT c.*, cat.name as category_name, cat.name_uz as category_name_uz, cat.accent_color, cat.target_tier
      FROM clients c
      JOIN client_categories cat ON cat.slug = c.category_slug
      WHERE c.id = ?
    `)
    .get(req.user.id) as Record<string, unknown> | undefined;

  if (!client) {
    res.status(404).json({ error: 'Client record not found' });
    return;
  }

  delete client.password_hash;
  const accounts = db
    .prepare("SELECT * FROM client_accounts WHERE client_id = ? AND status <> 'closed' ORDER BY balance DESC")
    .all(req.user.id);
  const transactions = db
    .prepare(
      `SELECT t.*, a.iban, a.account_type FROM transactions t JOIN client_accounts a ON a.id = t.account_id
       WHERE a.client_id = ? ORDER BY t.created_at DESC, t.rowid DESC LIMIT 25`,
    )
    .all(req.user.id);

  const manager = db
    .prepare(
      'SELECT id, company_id, full_name, department, position, grade, rank_level, phone, email, branch, bio FROM employees WHERE id = ?',
    )
    .get(client.manager_id as string);

  const interactions = db
    .prepare(`
      SELECT i.*, e.full_name as employee_name, e.grade as employee_grade
      FROM crm_interactions i
      LEFT JOIN employees e ON e.id = i.employee_id
      WHERE i.client_id = ?
      ORDER BY i.created_at DESC
    `)
    .all(req.user.id);

  res.json({ client, accounts, manager, interactions, transactions });
});

authRouter.patch('/client-profile', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.user || req.user.accountKind !== 'client') {
    res.status(403).json({ error: 'Client access only' });
    return;
  }

  const { firstName, lastName, phone, city } = req.body as {
    firstName?: string;
    lastName?: string;
    phone?: string;
    city?: string;
  };

  const existing = db.prepare('SELECT first_name, last_name, phone, city FROM clients WHERE id = ?').get(req.user.id) as
    | { first_name: string; last_name: string; phone: string; city: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Client not found' });
    return;
  }

  const nextFirst = firstName?.trim() || existing.first_name;
  const nextLast = lastName?.trim() || existing.last_name;
  const nextFull = `${nextFirst} ${nextLast}`;
  const nextPhone = phone?.trim() || existing.phone;
  const nextCity = city?.trim() || existing.city;

  db.prepare(
    'UPDATE clients SET first_name = ?, last_name = ?, full_name = ?, phone = ?, city = ? WHERE id = ?',
  ).run(nextFirst, nextLast, nextFull, nextPhone, nextCity, req.user.id);

  writeAudit(nextFull, 'Updated client profile details', 'client', req.user.id, req.ip);
  res.json({ updated: true, fullName: nextFull, phone: nextPhone, city: nextCity });
});

authRouter.post('/client-message', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.user || req.user.accountKind !== 'client') {
    res.status(403).json({ error: 'Client access only' });
    return;
  }

  const { summary, channel = 'Client Portal' } = req.body as { summary?: string; channel?: string };
  if (!summary?.trim()) {
    res.status(400).json({ error: 'Xabar matni boʻsh boʻlmasligi kerak' });
    return;
  }

  const client = db.prepare('SELECT id, manager_id, full_name FROM clients WHERE id = ?').get(req.user.id) as
    | { id: string; manager_id: string; full_name: string }
    | undefined;
  if (!client) {
    res.status(404).json({ error: 'Client not found' });
    return;
  }

  const now = new Date().toISOString();
  const id = `CRM-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

  db.prepare(
    'INSERT INTO crm_interactions (id, client_id, employee_id, channel, summary, outcome, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(
    id,
    client.id,
    client.manager_id,
    channel,
    summary.trim(),
    'Mijoz soʻrovi masʼul bank hodimiga yuborildi.',
    now,
  );

  db.prepare('UPDATE clients SET last_contact_at = ? WHERE id = ?').run(now.slice(0, 10), client.id);
  writeAudit(client.full_name, `Client sent message to manager ${client.manager_id}`, 'crm', id, req.ip);

  res.status(201).json({ id, createdAt: now });
});
