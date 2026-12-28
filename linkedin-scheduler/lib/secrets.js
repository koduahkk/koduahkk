import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SESSION_MS = 30 * 864e5;
const sha = (s) => createHash('sha256').update(s).digest();

export function openSecrets(dataDir, password) {
  const file = join(dataDir, 'secret.key');
  if (!existsSync(file)) writeFileSync(file, randomBytes(32), { mode: 0o600 });
  const key = readFileSync(file);
  // Including the password means changing it signs everyone out.
  const sign = (s) => createHmac('sha256', key).update(`${password}\0${s}`).digest('base64url');
  const same = (a, b) => timingSafeEqual(sha(a), sha(b));

  return {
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
