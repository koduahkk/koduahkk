import { createWriteStream } from 'node:fs';
import { open, readdir, rm, stat } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { extname, join } from 'node:path';

export const LIMITS = { image: 10 * 2 ** 20, document: 100 * 2 ** 20, images: 20 };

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

export class UserError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

export const mediaPath = (cfg, id) => join(cfg.dataDir, 'media', id);

/** Streams an upload to disk and checks that the bytes match the file name. */
export async function saveUpload(cfg, db, req, rawName) {
  const name = String(rawName || '').replace(/[\x00-\x1f/\\]/g, '_').slice(-200);
  const type = TYPES[extname(name).toLowerCase()];
  if (!type) throw new UserError('That file type is not supported. Use JPG, PNG or GIF for images, or PDF, PowerPoint or Word for documents.', 415);
  const [kind, mime, magic] = type;
  const max = LIMITS[kind];
  const tooBig = () => new UserError(`That ${kind} is too large. The limit is ${max / 2 ** 20} MB.`, 413);
  if (Number(req.headers['content-length']) > max) throw tooBig();

  const id = randomUUID();
  const path = mediaPath(cfg, id);
  let size = 0;
  const meter = new Transform({
    transform(chunk, _enc, cb) { size += chunk.length; cb(size > max ? tooBig() : null, chunk); },
  });
  try {
    await pipeline(req, meter, createWriteStream(path, { mode: 0o600 }));
    const fh = await open(path);
    const head = Buffer.alloc(4);
    await fh.read(head, 0, 4, 0);
    await fh.close();
    if (!head.toString('hex').startsWith(magic)) throw new UserError(`"${name}" is damaged, or is not really a ${extname(name).slice(1).toUpperCase()} file.`, 415);
  } catch (e) {
    await rm(path, { force: true });
    throw e;
  }
  const row = { id, name, mime, kind, size };
  db.prepare('INSERT INTO media (id, name, mime, kind, size, created_at) VALUES (?,?,?,?,?,?)').run(id, name, mime, kind, size, Date.now());
  return row;
}

/** Deletes uploads no post uses, once they are two days old. */
export async function sweepMedia(cfg, db) {
  const used = new Set();
  for (const p of db.prepare('SELECT media FROM posts').all()) for (const m of JSON.parse(p.media)) used.add(m.id);
  const cutoff = Date.now() - 2 * 864e5;
  for (const file of await readdir(join(cfg.dataDir, 'media'))) {
    if (used.has(file) || (await stat(mediaPath(cfg, file))).mtimeMs > cutoff) continue;
    db.prepare('DELETE FROM media WHERE id = ?').run(file);
    await rm(mediaPath(cfg, file), { force: true });
  }
}
