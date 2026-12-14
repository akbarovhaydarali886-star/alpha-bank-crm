import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../db/database.js';
import { IS_PRODUCTION } from '../env.js';

const DEV_FALLBACK_SECRET = 'alpha_everest_bank_dev_only_secret';
const WEAK_SECRETS = new Set(['', 'change_me_in_production', DEV_FALLBACK_SECRET]);

function resolveSecret(): string {
  const configured = (process.env.JWT_SECRET || '').trim();
  if (IS_PRODUCTION && (WEAK_SECRETS.has(configured) || configured.length < 24)) {
    throw new Error('JWT_SECRET must be set to a strong value (24+ chars) in production.');
  }
  return configured || DEV_FALLBACK_SECRET;
}

export const JWT_SECRET = resolveSecret();

export type UserRole = 'director' | 'hr' | 'manager' | 'client';

export interface AuthUser {
  id: string;
  accountKind: 'employee' | 'client';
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

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function signToken(user: AuthUser): string {
  return jwt.sign(user, JWT_SECRET, { expiresIn: '12h' });
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' });
    return;
  }
  try {
    const decoded = jwt.verify(header.slice(7), JWT_SECRET) as AuthUser & { iat?: number; exp?: number };
    delete decoded.iat;
    delete decoded.exp;
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Sessiya muddati tugagan. Qaytadan kiring.' });
  }
}

export function requireStaff(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.accountKind !== 'employee') {
    res.status(403).json({ error: 'Faqat bank xodimlari uchun' });
    return;
  }
  next();
}

export function requireClient(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.accountKind !== 'client') {
    res.status(403).json({ error: 'Faqat mijozlar uchun' });
    return;
  }
  next();
}

/** Restricts a route to the given staff roles (e.g. payroll → director, hr). */
export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Bu amal uchun ruxsatingiz yoʻq' });
      return;
    }
    next();
  };
}

/** Small in-memory fixed-window rate limiter (per IP + route key). */
export function rateLimit(opts: { windowMs: number; max: number; key?: (req: Request) => string }) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = `${req.ip}|${opts.key ? opts.key(req) : ''}`;
    const entry = hits.get(key);
    if (!entry || entry.resetAt < now) {
      hits.set(key, { count: 1, resetAt: now + opts.windowMs });
      if (hits.size > 5000) {
        for (const [k, v] of hits) if (v.resetAt < now) hits.delete(k);
      }
      next();
      return;
    }
    entry.count += 1;
    if (entry.count > opts.max) {
      const wait = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(wait));
      res.status(429).json({ error: `Juda koʻp urinish. ${wait} soniyadan keyin qayta urinib koʻring.` });
      return;
    }
    next();
  };
}

export function writeAudit(actor: string, action: string, targetType: string, targetId: string, ip = '127.0.0.1'): void {
  db.prepare(
    'INSERT INTO audit_logs (actor, action, target_type, target_id, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(actor, action, targetType, targetId, ip || '127.0.0.1', new Date().toISOString());
}
