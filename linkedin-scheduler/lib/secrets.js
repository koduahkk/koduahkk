import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SESSION_MS = 30 * 864e5;
const sha = (s) => createHash('sha256').update(s).digest();

/** On your computer the key is a private file. Hosted, it comes from the LinkedIn client secret, which is never stored in the database. */
function loadKey(cfg) {
  if (cfg.hosted) return Buffer.from(hkdfSync('sha256', cfg.clientSecret || cfg.databaseUrl, '', 'linkedin-scheduler', 32));
  const file = join(cfg.dataDir, 'secret.key');
  mkdirSync(cfg.dataDir, { recursive: true, mode: 0o700 });
  if (!existsSync(file)) writeFileSync(file, randomBytes(32), { mode: 0o600 });
  return readFileSync(file);
}

export function openSecrets(cfg) {
  const { password } = cfg;
  const key = loadKey(cfg);
  // Including the password means changing it signs everyone out.
  const sign = (s) => createHmac('sha256', key).update(`${password}\0${s}`).digest('base64url');
  const same = (a, b) => timingSafeEqual(sha(a), sha(b));

  const cronKey = createHmac('sha256', key).update('cron').digest('base64url');

  return {
    cronKey,
    cronOk: (header = '') => same(header, `Bearer ${cronKey}`),
    encrypt(text) {
      const iv = randomBytes(12);
      const c = createCipheriv('aes-256-gcm', key, iv);
      const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
      return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
    },
    decrypt(blob) {
      const b = Buffer.from(blob, 'base64');
      const d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
      d.setAuthTag(b.subarray(12, 28));
      return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
    },
    passwordOk: (given) => same(String(given), password),
    newSession() {
      const exp = String(Date.now() + SESSION_MS);
      return `${exp}.${sign(exp)}`;
    },
    sessionOk(value = '') {
      const [exp, mac = ''] = value.split('.');
      return Number(exp) > Date.now() && same(mac, sign(exp));
    },
  };
}
