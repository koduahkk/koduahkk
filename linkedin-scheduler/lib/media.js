import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';

export const LIMITS = { image: 10 * 2 ** 20, document: 100 * 2 ** 20, images: 20 };
/** Files travel and are stored in pieces this big, because Vercel refuses requests over 4.5 MB. */
export const PART = 4_000_000;

const TYPES = {
  '.jpg': ['image', 'image/jpeg', 'ffd8ff'],
  '.jpeg': ['image', 'image/jpeg', 'ffd8ff'],
  '.png': ['image', 'image/png', '89504e47'],
  '.gif': ['image', 'image/gif', '47494638'],
  '.pdf': ['document', 'application/pdf', '25504446'],
  '.pptx': ['document', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', '504b0304'],
  '.docx': ['document', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '504b0304'],
  '.ppt': ['document', 'application/vnd.ms-powerpoint', 'd0cf11e0'],
  '.doc': ['document', 'application/msword', 'd0cf11e0'],
};
const typeOf = (name) => TYPES[extname(name).toLowerCase()];

export class UserError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

export async function startUpload(db, { name: rawName, size }) {
  const name = String(rawName || '').replace(/[\x00-\x1f/\\]/g, '_').slice(-200);
  const type = typeOf(name);
  if (!type) throw new UserError('That file type is not supported. Use JPG, PNG or GIF for images, or PDF, PowerPoint or Word for documents.', 415);
  const [kind, mime] = type;
  if (!Number.isInteger(size) || size < 1) throw new UserError(`"${name}" is empty.`);
  if (size > LIMITS[kind]) throw new UserError(`That ${kind} is too large. The limit is ${LIMITS[kind] / 2 ** 20} MB.`, 413);
  const id = randomUUID();
  await db.run('INSERT INTO media (id, name, mime, kind, size, created_at) VALUES (?,?,?,?,?,?)', id, name, mime, kind, size, Date.now());
  return { id };
}

export async function putPart(db, id, n, data) {
  const m = await db.get('SELECT name, size FROM media WHERE id = ? AND ready = 0', id);
  if (!m) throw new UserError('That upload is no longer open. Add the file again.', 404);
  const want = Math.min(PART, m.size - n * PART);
  if (!(n >= 0) || data.length !== want) throw new UserError(`"${m.name}" did not arrive in full. Add it again.`);
  if (n === 0 && !data.subarray(0, 4).toString('hex').startsWith(typeOf(m.name)[2])) {
    throw new UserError(`"${m.name}" is damaged, or is not really a ${extname(m.name).slice(1).toUpperCase()} file.`, 415);
  }
  await db.run('INSERT INTO media_parts (media_id, n, data) VALUES (?,?,?) ON CONFLICT (media_id, n) DO UPDATE SET data = excluded.data', id, n, data);
  return { ok: true };
}

export async function finishUpload(db, id) {
  const m = await db.get('SELECT id, name, mime, kind, size FROM media WHERE id = ?', id);
  const got = await db.get('SELECT COUNT(*) AS n FROM media_parts WHERE media_id = ?', id);
  if (!m || got.n !== Math.ceil(m.size / PART)) throw new UserError('The file did not arrive in full. Add it again.');
  await db.run('UPDATE media SET ready = 1 WHERE id = ?', id);
  return m;
}

export async function readMedia(db, id) {
  const parts = await db.all('SELECT data FROM media_parts WHERE media_id = ? ORDER BY n', id);
  return Buffer.concat(parts.map((p) => p.data));
}

/** Deletes uploads no post uses, once they are two days old. */
export async function sweepMedia(db) {
  const old = await db.all('SELECT id FROM media WHERE created_at < ?', Date.now() - 2 * 864e5);
  if (!old.length) return;
  const used = new Set((await db.all('SELECT media FROM posts')).flatMap((p) => JSON.parse(p.media).map((m) => m.id)));
  for (const { id } of old) {
    if (used.has(id)) continue;
    await db.run('DELETE FROM media WHERE id = ?', id);
    await db.run('DELETE FROM media_parts WHERE media_id = ?', id);
  }
}
