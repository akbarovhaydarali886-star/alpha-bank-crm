import fs from 'node:fs';
import path from 'node:path';

/**
 * Loads backend/.env into process.env.
 * Must be the FIRST import of server.ts: ES module imports are evaluated in order,
 * so anything that reads process.env at module load (JWT secret, mailer) sees these values.
 */
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      let v = trimmed.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

export const IS_PRODUCTION = process.env.NODE_ENV === 'production';

/** Demo sign-in buttons: on by default in development, opt-in (ALLOW_DEMO_LOGIN=true) in production. */
export function isDemoEnabled(): boolean {
  const flag = (process.env.ALLOW_DEMO_LOGIN || '').trim().toLowerCase();
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return !IS_PRODUCTION;
}
