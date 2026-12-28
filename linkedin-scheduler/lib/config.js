import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { UserError } from './media.js';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1']);

export function loadConfig(env = process.env) {
  if (env === process.env && existsSync('.env')) process.loadEnvFile('.env');
  const hosted = Boolean(env.VERCEL);
  const port = Number(env.PORT || 3000);
  const site = env.BASE_URL || (hosted ? env.VERCEL_PROJECT_PRODUCTION_URL || '' : `http://localhost:${port}`);
  const cfg = {
    hosted,
    port,
    host: env.HOST || '127.0.0.1',
    baseUrl: (/^https?:\/\//.test(site) ? site : `https://${site}`).replace(/\/+$/, ''),
    password: env.APP_PASSWORD || '',
    dataDir: resolve(env.DATA_DIR || 'data'),
    databaseUrl: env.DATABASE_URL || env.POSTGRES_URL || '',
    qstashUrl: (env.QSTASH_URL || 'https://qstash.upstash.io').replace(/\/+$/, ''),
    qstashToken: env.QSTASH_TOKEN || '',
    practice: env.PRACTICE_MODE === '1',
    clientId: env.LINKEDIN_CLIENT_ID || '',
    clientSecret: env.LINKEDIN_CLIENT_SECRET || '',
    version: env.LINKEDIN_VERSION || '202611',
    apiBase: env.LINKEDIN_API_BASE || 'https://api.linkedin.com',
    authBase: env.LINKEDIN_AUTH_BASE || 'https://www.linkedin.com',
  };
  let name;
  try { name = new URL(cfg.baseUrl).hostname; } catch { throw new UserError('BASE_URL is not a valid web address.', 500); }
  if (hosted && LOOPBACK.has(name)) throw new UserError('Remove BASE_URL from the Vercel project settings, or set it to your site\'s address, then redeploy.', 500);
  if ((hosted || !LOOPBACK.has(cfg.host) || !LOOPBACK.has(name)) && cfg.password.length < 10) {
    throw new UserError('Set APP_PASSWORD (10 or more characters), then restart or redeploy. Without it, anyone who finds the address could post as you.', 500);
  }
  if (hosted && !cfg.databaseUrl) throw new UserError('Connect a Postgres database to this Vercel project (Storage tab), then redeploy.', 500);
  return cfg;
}
