import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { randomBytes, randomUUID } from 'node:crypto';
import { extname, join, normalize } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { LIMITS, UserError, mediaPath, saveUpload } from './media.js';

const PUBLIC = join(import.meta.dirname, '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' blob: data: https://media.licdn.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
};
const EDITABLE = "('draft','scheduled','failed')";

export function createApp({ cfg, db, secrets, api, scheduler }) {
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

  async function readJson(req) {
    let size = 0;
    const parts = [];
    for await (const c of req) {
      if ((size += c.length) > 512 * 1024) throw new UserError('That request is too large.', 413);
      parts.push(c);
    }
    try {
      const v = JSON.parse(Buffer.concat(parts).toString('utf8'));
      if (v && typeof v === 'object') return v;
    } catch { /* fall through */ }
    throw new UserError('The request could not be read.');
  }

  const getMedia = (id) => db.prepare('SELECT id, name, mime, kind, size FROM media WHERE id = ?').get(String(id));
  const getPost = (id) => {
    const p = db.prepare('SELECT * FROM posts WHERE id = ?').get(id);
    if (!p) throw new UserError('That post no longer exists.', 404);
    return p;
  };
  const show = (p) => ({ ...p, media: JSON.parse(p.media).map((m) => ({ ...getMedia(m.id), id: m.id, alt: m.alt })) });
  const account = () => db.prepare('SELECT sub, name, picture, expires_at FROM account').get() || null;

  /** Validates a post from the browser. `action` is draft, schedule or now. */
  function parsePost(b) {
    const text = String(b.text ?? '').replace(/\r\n/g, '\n').trimEnd();
    const kind = ['images', 'document'].includes(b.kind) ? b.kind : 'none';
    const media = kind === 'none' || !Array.isArray(b.media) ? [] : b.media.map((m) => ({ id: String(m?.id), alt: String(m?.alt ?? '').trim().slice(0, 4086) }));
    const visibility = b.visibility === 'CONNECTIONS' ? 'CONNECTIONS' : 'PUBLIC';
    const docTitle = String(b.doc_title ?? '').trim().slice(0, 200);
    const action = ['schedule', 'now'].includes(b.action) ? b.action : 'draft';

    if (text.length > 3000) throw new UserError(`LinkedIn allows 3,000 characters. This post has ${text.length.toLocaleString('en')}.`);
    const files = media.map((m) => getMedia(m.id));
    if (files.includes(undefined)) throw new UserError('An attached file is missing. Add it again.');
    if (files.some((f) => f.kind !== (kind === 'images' ? 'image' : 'document'))) throw new UserError('A post can have images or a document, not both.');
    if (kind === 'images' && media.length > LIMITS.images) throw new UserError(`LinkedIn allows up to ${LIMITS.images} images in one post.`);
    if (kind === 'document' && media.length > 1) throw new UserError('LinkedIn allows one document per post.');

    let at = null;
    if (action !== 'draft') {
      if (!text.trim() && !media.length) throw new UserError('Write something or attach a file first.');
      if (kind === 'document' && media.length && !docTitle) throw new UserError('Give the document a title. LinkedIn shows it above the pages.');
      if (!cfg.practice && !account()) throw new UserError('Connect LinkedIn first.', 409);
      at = action === 'now' ? Date.now() : Number(b.scheduled_at);
      if (!Number.isFinite(at)) throw new UserError('Pick a date and time.');
      if (action === 'schedule' && at < Date.now() - 60_000) throw new UserError('That time has already passed. Pick a later one.');
      if (at > Date.now() + 366 * 864e5) throw new UserError('Pick a time within the next year.');
    } else if (Number.isFinite(b.scheduled_at)) at = b.scheduled_at;
    return {
      text, kind: media.length ? kind : 'none', media: JSON.stringify(media), doc_title: docTitle, visibility,
      status: action === 'draft' ? 'draft' : 'scheduled', scheduled_at: at, next_try_at: at, attempts: 0, error: null, step: '',
      practice: cfg.practice ? 1 : 0,
    };
  }

  const routes = {
    'GET /api/state': (req, res) => json(res, 200, {
      practice: cfg.practice, configured: Boolean(cfg.clientId && cfg.clientSecret), hasPassword: Boolean(cfg.password),
      callback: `${cfg.baseUrl}/auth/callback`, account: account(),
      posts: db.prepare('SELECT * FROM posts ORDER BY COALESCE(published_at, scheduled_at, updated_at)').all().map(show),
    }),
    'POST /api/media': async (req, res, url) => json(res, 201, await saveUpload(cfg, db, req, url.searchParams.get('name'))),
    'POST /api/posts': async (req, res) => {
      const f = { id: randomUUID(), ...parsePost(await readJson(req)), created_at: Date.now(), updated_at: Date.now() };
      const k = Object.keys(f);
      db.prepare(`INSERT INTO posts (${k}) VALUES (${k.map(() => '?')})`).run(...Object.values(f));
      scheduler.tick();
      json(res, 201, show(getPost(f.id)));
    },
    'PUT /api/posts/:id': async (req, res, _url, id) => {
      const f = { ...parsePost(await readJson(req)), updated_at: Date.now() };
      getPost(id);
      const r = db.prepare(`UPDATE posts SET ${Object.keys(f).map((k) => `${k} = ?`)} WHERE id = ? AND status IN ${EDITABLE}`).run(...Object.values(f), id);
      if (!r.changes) throw new UserError('This post is already going out, so it can no longer be changed here.', 409);
      scheduler.tick();
      json(res, 200, show(getPost(id)));
    },
    'DELETE /api/posts/:id': (req, res, _url, id) => {
      const r = db.prepare("DELETE FROM posts WHERE id = ? AND status != 'publishing'").run(id);
      if (!r.changes && getPost(id)) throw new UserError('This post is going out right now, so it cannot be deleted.', 409);
      json(res, 200, { ok: true });
    },
    'POST /api/disconnect': (req, res) => { db.exec('DELETE FROM account'); json(res, 200, { ok: true }); },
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
      const before = account();
      db.prepare('INSERT OR REPLACE INTO account (one, sub, name, picture, token, expires_at) VALUES (1,?,?,?,?,?)')
        .run(who.sub, who.name, who.picture, secrets.encrypt(who.token), who.expiresAt);
      // Posts queued for one person must never go out under another.
      if (before && before.sub !== who.sub) {
        db.exec("UPDATE posts SET status = 'draft' WHERE status = 'scheduled'");
        return done('switched');
      }
      done('connected');
    },
  };

  function match(method, path) {
    if (routes[`${method} ${path}`]) return [routes[`${method} ${path}`]];
    const m = path.match(/^(\/api\/posts)\/([\w-]+)$/);
    return m ? [routes[`${method} ${m[1]}/:id`], m[2]] : [];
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
  let loginGate = Promise.resolve();

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, cfg.baseUrl);
      const path = url.pathname;
      if (path === '/healthz') return json(res, 200, { ok: true });
      // Stops other websites reaching an unprotected local copy through a rebound DNS name.
      if (req.headers.host !== base.host && !localHost(req.headers.host)) return json(res, 421, { error: `Open this app at ${cfg.baseUrl}` });
      // Other sites cannot send this header without permission, which blocks cross-site requests.
      if (req.method !== 'GET' && req.headers['x-scheduler'] !== '1') return json(res, 403, { error: 'Request blocked.' });

      if (req.method === 'POST' && path === '/api/login') {
        const { password } = await readJson(req);
        // One guess at a time, each costing a second when wrong.
        const mine = loginGate.then(async () => {
          const ok = cfg.password && secrets.passwordOk(password ?? '');
          if (!ok) await sleep(1000);
          return ok;
        });
        loginGate = mine;
        if (!(await mine)) throw new UserError('That password is not right.', 401);
        return json(res, 200, { ok: true }, { 'Set-Cookie': cookie('session', secrets.newSession(), 30 * 86400) });
      }
      const priv = /^\/(api|auth|media)\//.test(path);
      if (priv && !signedIn(req)) return path.startsWith('/auth/') ? redirect(res, '/') : json(res, 401, { error: 'Sign in first.' });

      const file = req.method === 'GET' && path.match(/^\/media\/([\w-]+)$/);
      if (file) {
        const m = getMedia(file[1]);
        if (!m) return json(res, 404, { error: 'Not found.' });
        const inline = m.kind === 'image' || m.mime === 'application/pdf';
        res.writeHead(200, { ...SECURITY, 'Content-Type': m.mime, 'Content-Length': m.size, 'Cache-Control': 'private, max-age=86400',
          'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(m.name)}` });
        return createReadStream(mediaPath(cfg, m.id)).on('error', () => res.destroy()).pipe(res);
      }
      const [handler, id] = match(req.method, path);
      if (handler) return await handler(req, res, url, id);
      if (req.method === 'GET' && !priv) return await serveStatic(res, path);
      json(res, 404, { error: 'Not found.' });
    } catch (e) {
      if (!(e instanceof UserError)) console.error(e);
      if (res.headersSent) return res.destroy();
      json(res, e.status || 500, { error: e instanceof UserError ? e.message : 'Something went wrong on the server. Check its log.' }, { Connection: 'close' });
    }
  });
}
