import { readFile } from 'node:fs/promises';
import { randomBytes, randomUUID } from 'node:crypto';
import { extname, join, normalize } from 'node:path';
import { LIMITS, PART, UserError, finishUpload, putPart, startUpload } from './media.js';

const PUBLIC = join(import.meta.dirname, '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' blob: data: https://media.licdn.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
};
const EDITABLE = "('draft','scheduled','failed')";

/** `later(promise)` keeps background work alive after the response where the host needs that. */
export function createApp({ cfg, db, secrets, api, scheduler, timer, later = () => {} }) {
  const base = new URL(cfg.baseUrl);
  const secure = base.protocol === 'https:' ? '; Secure' : '';
  const cookie = (name, value, age) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure}`;
  const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(/; */).map((c) => c.split(/=(.*)/s).slice(0, 2)));
  const signedIn = (req) => !cfg.password || secrets.sessionOk(cookies(req).session);

  const json = (res, status, body, headers = {}) => {
    res.writeHead(status, { ...SECURITY, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers });
    res.end(JSON.stringify(body));
  };
  const redirect = (res, to, headers = {}) => { res.writeHead(302, { ...SECURITY, Location: to, ...headers }); res.end(); };

  async function readBody(req, max) {
    let size = 0;
    const parts = [];
    for await (const c of req) {
      if ((size += c.length) > max) throw new UserError('That request is too large.', 413);
      parts.push(c);
    }
    return Buffer.concat(parts);
  }
  async function readJson(req) {
    try {
      const v = JSON.parse((await readBody(req, 512 * 1024)).toString('utf8'));
      if (v && typeof v === 'object') return v;
    } catch (e) { if (e instanceof UserError) throw e; }
    throw new UserError('The request could not be read.');
  }

  const FILE = 'SELECT id, name, mime, kind, size FROM media WHERE ready = 1';
  const getMedia = (id) => db.get(`${FILE} AND id = ?`, String(id));
  const getPost = async (id) => {
    const p = await db.get('SELECT * FROM posts WHERE id = ?', id);
    if (!p) throw new UserError('That post no longer exists.', 404);
    return p;
  };
  async function show(posts) {
    const files = new Map((await db.all(FILE)).map((f) => [f.id, f]));
    return posts.map(({ wake_at, ...p }) => ({ ...p, media: JSON.parse(p.media).map((m) => ({ name: 'Missing file', size: 0, ...files.get(m.id), id: m.id, alt: m.alt })) }));
  }
  const account = async () => (await db.get('SELECT sub, name, picture, expires_at FROM account')) || null;
  /** Sends whatever is due, then sets timers for what is not. */
  const kick = () => later(scheduler.tick());

  /** Validates a post from the browser. `action` is draft, schedule or now. */
  async function parsePost(b) {
    const text = String(b.text ?? '').replace(/\r\n/g, '\n').trimEnd();
    const kind = ['images', 'document'].includes(b.kind) ? b.kind : 'none';
    const media = kind === 'none' || !Array.isArray(b.media) ? [] : b.media.map((m) => ({ id: String(m?.id), alt: String(m?.alt ?? '').trim().slice(0, 4086) }));
    const visibility = b.visibility === 'CONNECTIONS' ? 'CONNECTIONS' : 'PUBLIC';
    const docTitle = String(b.doc_title ?? '').trim().slice(0, 200);
    const action = ['schedule', 'now'].includes(b.action) ? b.action : 'draft';

    if (text.length > 3000) throw new UserError(`LinkedIn allows 3,000 characters. This post has ${text.length.toLocaleString('en')}.`);
    const files = await Promise.all(media.map((m) => getMedia(m.id)));
    if (files.includes(undefined)) throw new UserError('An attached file is missing. Add it again.');
    if (files.some((f) => f.kind !== (kind === 'images' ? 'image' : 'document'))) throw new UserError('A post can have images or a document, not both.');
    if (kind === 'images' && media.length > LIMITS.images) throw new UserError(`LinkedIn allows up to ${LIMITS.images} images in one post.`);
    if (kind === 'document' && media.length > 1) throw new UserError('LinkedIn allows one document per post.');

    let at = null;
    if (action !== 'draft') {
      if (!text.trim() && !media.length) throw new UserError('Write something or attach a file first.');
      if (kind === 'document' && media.length && !docTitle) throw new UserError('Give the document a title. LinkedIn shows it above the pages.');
      if (!cfg.practice && !(await account())) throw new UserError('Connect LinkedIn first.', 409);
      at = action === 'now' ? Date.now() : Number(b.scheduled_at);
      if (!Number.isFinite(at)) throw new UserError('Pick a date and time.');
      if (action === 'schedule' && at < Date.now() - 60_000) throw new UserError('That time has already passed. Pick a later one.');
      if (at > Date.now() + 366 * 864e5) throw new UserError('Pick a time within the next year.');
    } else if (Number.isFinite(b.scheduled_at)) at = b.scheduled_at;
    return {
      text, kind: media.length ? kind : 'none', media: JSON.stringify(media), doc_title: docTitle, visibility,
      status: action === 'draft' ? 'draft' : 'scheduled', scheduled_at: at, next_try_at: at, wake_at: null, attempts: 0, error: null, step: '',
      practice: cfg.practice ? 1 : 0,
    };
  }

  const routes = {
    'GET /api/state': async (req, res) => {
      const [acc, rows, clock] = await Promise.all([
        account(), db.all('SELECT * FROM posts ORDER BY COALESCE(published_at, scheduled_at, updated_at)'), timer.status(),
      ]);
      if (rows.some((p) => p.status === 'scheduled' && p.next_try_at < Date.now())) kick();
      json(res, 200, {
        practice: cfg.practice, configured: Boolean(cfg.clientId && cfg.clientSecret), hasPassword: Boolean(cfg.password),
        hosted: cfg.hosted, timer: clock, part: PART, callback: `${cfg.baseUrl}/auth/callback`, account: acc, posts: await show(rows),
      });
    },
    'POST /api/cron': async (req, res) => { await timer.heard(); kick(); json(res, 202, { ok: true }); },
    'POST /api/media': async (req, res) => json(res, 201, await startUpload(db, await readJson(req))),
    'PUT /api/media/:id/:n': async (req, res, _url, id, n) => json(res, 200, await putPart(db, id, Number(n), await readBody(req, PART))),
    'POST /api/media/:id/done': async (req, res, _url, id) => json(res, 201, await finishUpload(db, id)),
    'POST /api/posts': async (req, res) => {
      const f = { id: randomUUID(), ...(await parsePost(await readJson(req))), created_at: Date.now(), updated_at: Date.now() };
      const k = Object.keys(f);
      await db.run(`INSERT INTO posts (${k}) VALUES (${k.map(() => '?')})`, ...Object.values(f));
      kick();
      json(res, 201, (await show([await getPost(f.id)]))[0]);
    },
    'PUT /api/posts/:id': async (req, res, _url, id) => {
      const f = { ...(await parsePost(await readJson(req))), updated_at: Date.now() };
      await getPost(id);
      const n = await db.run(`UPDATE posts SET ${Object.keys(f).map((k) => `${k} = ?`)} WHERE id = ? AND status IN ${EDITABLE}`, ...Object.values(f), id);
      if (!n) throw new UserError('This post is already going out, so it can no longer be changed here.', 409);
      kick();
      json(res, 200, (await show([await getPost(id)]))[0]);
    },
    'DELETE /api/posts/:id': async (req, res, _url, id) => {
      const n = await db.run("DELETE FROM posts WHERE id = ? AND status != 'publishing'", id);
      if (!n && await getPost(id)) throw new UserError('This post is going out right now, so it cannot be deleted.', 409);
      json(res, 200, { ok: true });
    },
    'POST /api/disconnect': async (req, res) => { await db.run('DELETE FROM account'); json(res, 200, { ok: true }); },
    'POST /api/logout': (req, res) => json(res, 200, { ok: true }, { 'Set-Cookie': cookie('session', '', 0) }),
    'GET /auth/linkedin': (req, res) => {
      if (!cfg.clientId || !cfg.clientSecret) return redirect(res, '/?notice=setup');
      const state = randomBytes(24).toString('base64url');
      redirect(res, api.authUrl(state), { 'Set-Cookie': cookie('oauth', state, 600) });
    },
    'GET /auth/callback': async (req, res, url) => {
      const done = (notice) => redirect(res, `/?notice=${notice}`, { 'Set-Cookie': cookie('oauth', '', 0) });
      const q = url.searchParams;
      const expected = cookies(req).oauth;
      if (!expected || q.get('state') !== expected) return done('state');
      if (q.get('error') || !q.get('code')) return done('denied');
      let who;
      try { who = await api.signIn(q.get('code')); } catch (e) { console.error(`Sign-in failed: ${e.message}`); return done('signin'); }
      const before = await account();
      await db.run(`INSERT INTO account (one, sub, name, picture, token, expires_at) VALUES (1,?,?,?,?,?) ON CONFLICT (one) DO UPDATE
        SET sub = excluded.sub, name = excluded.name, picture = excluded.picture, token = excluded.token, expires_at = excluded.expires_at`,
      who.sub, who.name, who.picture, secrets.encrypt(who.token), who.expiresAt);
      // Posts queued for one person must never go out under another.
      if (before && before.sub !== who.sub) {
        await db.run("UPDATE posts SET status = 'draft' WHERE status = 'scheduled'");
        return done('switched');
      }
      done('connected');
    },
  };

  const table = Object.entries(routes).map(([key, fn]) => {
    const [method, path] = key.split(' ');
    return { method, fn, re: new RegExp(`^${path.replace(/:\w+/g, '([\\w-]+)')}$`) };
  });
  function match(method, path) {
    for (const r of table) {
      const m = r.method === method && path.match(r.re);
      if (m) return [r.fn, ...m.slice(1)];
    }
    return [];
  }

  async function serveStatic(res, path) {
    const file = normalize(join(PUBLIC, path === '/' ? 'index.html' : path));
    const type = MIME[extname(file)];
    if (!file.startsWith(PUBLIC) || !type) return json(res, 404, { error: 'Not found.' });
    try {
      const body = await readFile(file);
      res.writeHead(200, { ...SECURITY, 'Content-Type': type, 'Cache-Control': extname(file) === '.woff2' ? 'max-age=31536000' : 'no-cache' });
      res.end(body);
    } catch { json(res, 404, { error: 'Not found.' }); }
  }

  const localHost = (h) => !cfg.password && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(h || '');

  return async function handler(req, res) {
    try {
      const url = new URL(req.url, cfg.baseUrl);
      const path = url.pathname;
      if (path === '/healthz') return json(res, 200, { ok: true });
      // Stops other websites reaching an unprotected local copy through a rebound DNS name.
      if (req.headers.host !== base.host && !localHost(req.headers.host)) return json(res, 421, { error: `Open this app at ${cfg.baseUrl}` });
      // Other sites cannot send this header without permission, which blocks cross-site requests.
      if (path === '/api/cron' && !secrets.cronOk(req.headers.authorization)) return json(res, 401, { error: 'Not allowed.' });
      if (path !== '/api/cron' && req.method !== 'GET' && req.headers['x-scheduler'] !== '1') return json(res, 403, { error: 'Request blocked.' });

      if (req.method === 'POST' && path === '/api/login') {
        const { password } = await readJson(req);
        // Counted in the database, so the limit holds however many copies of the app are running.
        const slot = Math.floor(Date.now() / 900_000);
        const { n } = await db.get('INSERT INTO logins (slot, n) VALUES (?, 1) ON CONFLICT (slot) DO UPDATE SET n = logins.n + 1 RETURNING n', slot);
        if (n > 20) throw new UserError('Too many sign-in attempts. Wait 15 minutes and try again.', 429);
        if (!cfg.password || !secrets.passwordOk(password ?? '')) throw new UserError('That password is not right.', 401);
        await db.run('DELETE FROM logins WHERE slot < ?', slot);
        return json(res, 200, { ok: true }, { 'Set-Cookie': cookie('session', secrets.newSession(), 30 * 86400) });
      }
      const priv = /^\/(api|auth|media)\//.test(path);
      if (priv && path !== '/api/cron' && !signedIn(req)) return path.startsWith('/auth/') ? redirect(res, '/') : json(res, 401, { error: 'Sign in first.' });

      const file = req.method === 'GET' && path.match(/^\/media\/([\w-]+)$/);
      if (file) {
        const m = await getMedia(file[1]);
        if (!m) return json(res, 404, { error: 'Not found.' });
        const inline = m.kind === 'image' || m.mime === 'application/pdf';
        res.writeHead(200, { ...SECURITY, 'Content-Type': m.mime, 'Content-Length': m.size, 'Cache-Control': 'private, max-age=86400',
          'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(m.name)}` });
        // Streamed piece by piece: hosts cap the size of a buffered response.
        for (let n = 0; n * PART < m.size; n++) {
          const row = await db.get('SELECT data FROM media_parts WHERE media_id = ? AND n = ?', m.id, n);
          if (!row || res.destroyed) return res.destroy();
          if (!res.write(row.data)) await new Promise((ok) => { res.once('drain', ok); res.once('close', ok); });
        }
        return res.end();
      }
      const [route, ...ids] = match(req.method, path);
      if (route) return await route(req, res, url, ...ids);
      if (req.method === 'GET' && !priv) return await serveStatic(res, path);
      json(res, 404, { error: 'Not found.' });
    } catch (e) {
      if (!(e instanceof UserError)) console.error(e);
      if (res.headersSent) return res.destroy();
      json(res, e.status || 500, { error: e instanceof UserError ? e.message : 'Something went wrong on the server. Check its log.' }, { Connection: 'close' });
    }
  };
}
