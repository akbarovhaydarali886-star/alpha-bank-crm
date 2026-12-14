// Must stay the first import: loads .env before any module reads process.env.
import { IS_PRODUCTION, isDemoEnabled } from './env.js';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { seedDatabaseIfEmpty, seedLedgerIfEmpty } from './db/seed.js';
import { HttpError } from './middleware/auth.js';
import { accountsRouter } from './routes/accounts.js';
import { aiRouter } from './routes/ai.js';
import { authRouter } from './routes/auth.js';
import { clientsRouter } from './routes/clients.js';
import { crmRouter } from './routes/crm.js';
import { dashboardRouter } from './routes/dashboard.js';
import { employeesRouter } from './routes/employees.js';
import { meRouter } from './routes/me.js';
import { payrollRouter } from './routes/payroll.js';
import { transactionsRouter } from './routes/transactions.js';

seedDatabaseIfEmpty();
seedLedgerIfEmpty();

const app = express();
const PORT = Number(process.env.PORT || 4000);

// Number of proxies in front of the app: 1 on Render alone, 2 when Vercel rewrites /api to Render.
// Rate limiting keys on req.ip, so this must match the real hop count.
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 1);
app.set('trust proxy', Number.isInteger(trustProxyHops) && trustProxyHops >= 0 ? trustProxyHops : 1);
app.disable('x-powered-by');

// In production the API and the SPA share one origin, so CORS is only opened for explicit origins.
const allowedOrigins = (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim()).filter(Boolean);
app.use(cors(IS_PRODUCTION ? { origin: allowedOrigins.length ? allowedOrigins : false } : undefined));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (IS_PRODUCTION) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

app.use(express.json({ limit: '100kb' }));

app.get('/api/v1/health', (_req, res) => {
  res.json({ status: 'ok', service: 'Alpha Bank CRM & Payroll Core', timestamp: new Date().toISOString() });
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/ai', aiRouter);
app.use('/api/v1/dashboard', dashboardRouter);
app.use('/api/v1/employees', employeesRouter);
app.use('/api/v1/payroll', payrollRouter);
app.use('/api/v1/clients', clientsRouter);
app.use('/api/v1/accounts', accountsRouter);
app.use('/api/v1/transactions', transactionsRouter);
app.use('/api/v1/crm', crmRouter);
app.use('/api/v1/me', meRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint topilmadi' });
});

// Serve built frontend in production when ../frontend/dist exists
const candidateDistPaths = [
  path.resolve(process.cwd(), '../frontend/dist'),
  path.resolve(process.cwd(), 'frontend/dist'),
];
const frontendDist = candidateDistPaths.find((p) => fs.existsSync(path.join(p, 'index.html')));

if (frontendDist) {
  app.use(express.static(frontendDist, { maxAge: '1h', index: false }));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      res.sendFile(path.join(frontendDist, 'index.html'));
    } else {
      next();
    }
  });
}

// Central error handler: known HttpErrors keep their status, everything else is a 500 without internals.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof SyntaxError && 'body' in (err as object)) {
    res.status(400).json({ error: 'Soʻrov formati notoʻgʻri (JSON)' });
    return;
  }
  console.error('[Alpha Bank] Unhandled error:', err);
  res.status(500).json({ error: 'Ichki server xatosi' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Alpha Bank Server listening on http://0.0.0.0:${PORT} (demo login: ${isDemoEnabled() ? 'on' : 'off'})`);
});
