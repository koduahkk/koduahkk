import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1']);

export function loadConfig(env = process.env) {
  if (env === process.env && existsSync('.env')) process.loadEnvFile('.env');
  const port = Number(env.PORT || 3000);
  const cfg = {
    port,
    host: env.HOST || '127.0.0.1',
    baseUrl: (env.BASE_URL || `http://localhost:${port}`).replace(/\/+$/, ''),
    password: env.APP_PASSWORD || '',
    dataDir: resolve(env.DATA_DIR || 'data'),
    practice: env.PRACTICE_MODE === '1',
    clientId: env.LINKEDIN_CLIENT_ID || '',
    clientSecret: env.LINKEDIN_CLIENT_SECRET || '',
    version: env.LINKEDIN_VERSION || '202611',
    apiBase: env.LINKEDIN_API_BASE || 'https://api.linkedin.com',
    authBase: env.LINKEDIN_AUTH_BASE || 'https://www.linkedin.com',
  };
  const publicSite = !LOOPBACK.has(cfg.host) || !LOOPBACK.has(new URL(cfg.baseUrl).hostname);
  if (publicSite && cfg.password.length < 10) {
    throw new Error('Set APP_PASSWORD (10+ characters) before exposing this app beyond your own computer. Without it, anyone who finds the address could post as you.');
  }
  return cfg;
}
