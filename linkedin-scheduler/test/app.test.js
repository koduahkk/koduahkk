import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { boot } from '../lib/boot.js';
import { loadConfig } from '../lib/config.js';
import { toLittleText } from '../lib/linkedin.js';
import { PART } from '../lib/media.js';
import { openSecrets } from '../lib/secrets.js';
import { nextSlot, preflight, spaceHook } from '../public/rules.js';

const PNG = Buffer.from('89504e470d0a1a0a0000', 'hex');
const PDF = Buffer.from('%PDF-1.7 test');
// Set TEST_DATABASE_URL to run the same tests on Postgres.
const PG = process.env.TEST_DATABASE_URL;
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));

/** A stand-in for LinkedIn that records what it is sent. */
async function setup(t, { env = {}, onPost, sub = 'abc' } = {}) {
  const li = { posts: [], puts: [], inits: [], wakes: [], sub };
  let n = 0;
  const fake = createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const send = (s, j, h = {}) => { res.writeHead(s, { 'Content-Type': 'application/json', ...h }); res.end(JSON.stringify(j)); };
    if (req.url === '/oauth/v2/accessToken') return send(200, { access_token: 'tok-secret', expires_in: 5184000 });
    if (/^\/v2\/(schedules|publish)\//.test(req.url)) { li.wakes.push({ url: req.url, h: req.headers }); return send(200, {}); }
    if (req.url === '/v2/userinfo') return send(200, { sub: li.sub, name: 'Test Person' });
    if (req.url.startsWith('/upload/')) { li.puts.push({ body, method: req.method }); return send(201, {}); }
    assert.equal(req.headers['linkedin-version'], '202611');
    assert.equal(req.headers.authorization, 'Bearer tok-secret');
    const kind = req.url.match(/^\/rest\/(image|document)s/)?.[1];
    if (kind && req.method === 'POST') {
      li.inits.push(JSON.parse(body)); n++;
      return send(200, { value: { uploadUrl: `http://127.0.0.1:${fake.address().port}/upload/${n}`, [kind]: `urn:li:${kind}:${n}` } });
    }
    if (kind) return send(200, { status: 'AVAILABLE' });
    li.posts.push(JSON.parse(body));
    const special = onPost?.(li.posts.length);
    if (special) return send(special, { message: 'nope' });
    send(201, {}, { 'x-restli-id': 'urn:li:share:1' });
  });
  const base = `http://127.0.0.1:${await listen(fake)}`;
  const dataDir = mkdtempSync(join(tmpdir(), 'sched-'));
  const jobs = [];
  const make = () => boot({
    log: { error() {} }, later: (p) => jobs.push(p),
    env: { BASE_URL: 'http://localhost:3000', DATA_DIR: dataDir, DATABASE_URL: PG, LINKEDIN_CLIENT_ID: 'id', LINKEDIN_CLIENT_SECRET: 's', LINKEDIN_API_BASE: base, LINKEDIN_AUTH_BASE: base, QSTASH_URL: base, ...env },
  });
  const { cfg, db, scheduler, handler } = await make();
  cfg.pollMs = 5;
  if (PG) for (const x of ['posts', 'media', 'media_parts', 'account', 'meta', 'logins']) await db.run(`DELETE FROM ${x}`);
  const app = createServer(handler);
  const port = await listen(app);
  t.after(async () => { app.close(); fake.close(); app.closeAllConnections(); fake.closeAllConnections(); await scheduler.stop(); await db.close(); rmSync(dataDir, { recursive: true }); });
  const go = async (method, path, body, headers = {}) => {
    const raw = Buffer.isBuffer(body);
    const r = await fetch(`http://localhost:${port}${path}`, { method, redirect: 'manual', headers: { 'X-Scheduler': '1', ...headers }, body: body && (raw ? body : JSON.stringify(body)) });
    return { status: r.status, headers: r.headers, body: await r.json().catch(() => null) };
  };
  const connect = async () => {
    const a = await go('GET', '/auth/linkedin');
    const state = new URL(a.headers.get('location')).searchParams.get('state');
    return go('GET', `/auth/callback?code=c&state=${state}`, null, { Cookie: `oauth=${state}` });
  };
  const only = () => db.get('SELECT * FROM posts');
  const upload = async (name, data) => {
    const a = await go('POST', '/api/media', { name, size: data.length });
    if (a.status !== 201) return a;
    for (let n = 0; n * PART < data.length; n++) {
      const r = await go('PUT', `/api/media/${a.body.id}/${n}`, data.subarray(n * PART, (n + 1) * PART));
      if (r.status !== 200) return r;
    }
    return go('POST', `/api/media/${a.body.id}/done`);
  };
  return { make, jobs, upload, port, li, cfg, db, scheduler, go, connect, only };
}

test('escapes reserved characters but keeps hashtags', () => {
  assert.equal(toLittleText('Hi (you) #data C# a_b @x'), 'Hi \\(you\\) #data C\\# a\\_b \\@x');
});

test('text post goes out with escaped text, and the token is encrypted on disk', async (t) => {
  const s = await setup(t);
  assert.equal((await s.connect()).headers.get('location'), '/?notice=connected');
  assert.equal((await s.go('POST', '/api/posts', { text: 'Hello (world)', action: 'now' })).status, 201);
  await s.scheduler.tick();
  assert.equal((await s.only()).status, 'published');
  assert.equal((await s.only()).urn, 'urn:li:share:1');
  assert.equal(s.li.posts[0].commentary, 'Hello \\(world\\)');
  assert.equal(s.li.posts[0].author, 'urn:li:person:abc');
  assert.ok(!JSON.stringify(await s.db.get('SELECT * FROM account')).includes('tok-secret'));
  assert.ok(!JSON.stringify((await s.go('GET', '/api/state')).body).includes('tok-secret'));
});

test('one image, several images and a document use the right content shape', async (t) => {
  const s = await setup(t);
  await s.connect();
  const img = async () => (await s.upload('a.png', PNG)).body.id;
  const [a, b] = [await img(), await img()];
  const doc = (await s.upload('deck.pdf', PDF)).body.id;
  await s.go('POST', '/api/posts', { kind: 'images', media: [{ id: a, alt: 'Chart' }], action: 'now' }); await s.scheduler.tick();
  await s.go('POST', '/api/posts', { kind: 'images', media: [{ id: a }, { id: b, alt: 'B' }], action: 'now' }); await s.scheduler.tick();
  await s.go('POST', '/api/posts', { kind: 'document', media: [{ id: doc }], doc_title: 'Deck', action: 'now' }); await s.scheduler.tick();
  assert.deepEqual(s.li.posts.map((p) => p.content), [
    { media: { id: 'urn:li:image:1', altText: 'Chart' } },
    { multiImage: { images: [{ id: 'urn:li:image:2' }, { id: 'urn:li:image:3', altText: 'B' }] } },
    { media: { id: 'urn:li:document:4', title: 'Deck' } },
  ]);
  assert.deepEqual(s.li.puts[3], { body: PDF, method: 'PUT' });
});

test('a future post waits, then goes out once even with overlapping ticks', async (t) => {
  const s = await setup(t);
  await s.connect();
  await s.go('POST', '/api/posts', { text: 'Later', scheduled_at: Date.now() + 3600e3, action: 'schedule' });
  await s.scheduler.tick();
  assert.equal(s.li.posts.length, 0);
  await s.db.run('UPDATE posts SET scheduled_at = ?, next_try_at = ?', Date.now() - 1000, Date.now() - 1000);
  await Promise.all([s.scheduler.tick(), s.scheduler.tick(), s.scheduler.tick()]);
  await s.scheduler.tick();
  assert.equal(s.li.posts.length, 1);
});

test('rate limits retry, but an unclear create error never double-posts', async (t) => {
  const s = await setup(t, { onPost: (n) => ({ 1: 429, 2: 500 })[n] });
  await s.connect();
  await s.go('POST', '/api/posts', { text: 'x', action: 'now' }); await s.scheduler.tick();
  assert.equal((await s.only()).status, 'scheduled');
  assert.ok((await s.only()).next_try_at > Date.now());
  await s.db.run('UPDATE posts SET next_try_at = 0'); await s.scheduler.tick();
  assert.equal((await s.only()).status, 'failed');
  assert.match((await s.only()).error, /may already be live/);
});

test('missed posts and crashes are flagged instead of guessed at', async (t) => {
  const s = await setup(t);
  await s.connect();
  await s.go('POST', '/api/posts', { text: 'x', scheduled_at: Date.now() + 1e6, action: 'schedule' });
  await s.db.run('UPDATE posts SET scheduled_at = ?, next_try_at = ?', Date.now() - 7200e3, Date.now() - 7200e3);
  await s.scheduler.tick();
  assert.match((await s.only()).error, /Missed/);
  await s.db.run("UPDATE posts SET status = 'publishing', step = 'create', updated_at = 1"); await s.scheduler.recover();
  assert.match((await s.only()).error, /may already be live/);
  await s.db.run("UPDATE posts SET status = 'publishing', step = 'upload', attempts = 1, updated_at = 1"); await s.scheduler.recover();
  await s.scheduler.tick();
  assert.equal((await s.only()).status, 'published');
  assert.equal(s.li.posts.length, 1);
});

test('connecting a different person turns the queue into drafts', async (t) => {
  const s = await setup(t);
  await s.connect();
  await s.go('POST', '/api/posts', { text: 'x', scheduled_at: Date.now() + 1e6, action: 'schedule' });
  s.li.sub = 'someone-else';
  assert.equal((await s.connect()).headers.get('location'), '/?notice=switched');
  assert.equal((await s.only()).status, 'draft');
});

test('bad input is refused', async (t) => {
  const s = await setup(t);
  assert.equal((await s.go('POST', '/api/posts', { text: 'x', action: 'now' })).status, 409);
  await s.connect();
  for (const b of [{ text: '', action: 'now' }, { text: 'a'.repeat(3001) }, { text: 'x', action: 'schedule', scheduled_at: 5 }, { text: 'x', kind: 'images', media: [{ id: 'nope' }] }]) {
    assert.equal((await s.go('POST', '/api/posts', b)).status, 400);
  }
  assert.equal((await s.upload('a.png', Buffer.from('<script>'))).status, 415);
  assert.equal((await s.upload('a.svg', PNG)).status, 415);
  assert.equal((await s.go('POST', '/api/posts', { text: 'x' }, { 'X-Scheduler': '' })).status, 403);
  assert.equal((await s.go('GET', '/auth/callback?code=c&state=forged', null, { Cookie: 'oauth=real' })).headers.get('location'), '/?notice=state');
  assert.equal((await s.go('GET', '/..%2fpackage.json')).status, 404);
});

test('a public address needs a password, and the password guards everything', async (t) => {
  assert.throws(() => loadConfig({ BASE_URL: 'https://posts.example.com' }), /APP_PASSWORD/);
  assert.throws(() => loadConfig({ HOST: '0.0.0.0' }), /APP_PASSWORD/);
  const s = await setup(t, { env: { APP_PASSWORD: 'correct horse', BASE_URL: 'https://posts.example.com' } });
  const ask = (method, path, headers = {}, body) => new Promise((done, bad) => {
    const r = request({ port: s.port, host: '127.0.0.1', method, path, headers: { Host: 'posts.example.com', 'X-Scheduler': '1', ...headers } }, (res) => { res.resume(); done(res); });
    r.on('error', bad); r.end(body);
  });
  for (const [m, p] of [['GET', '/api/state'], ['POST', '/api/posts'], ['POST', '/api/media'], ['GET', '/media/x']]) assert.equal((await ask(m, p)).statusCode, 401, p);
  assert.equal((await ask('GET', '/auth/linkedin')).headers.location, '/');
  assert.equal((await ask('GET', '/', { Host: 'evil.test' })).statusCode, 421);
  assert.equal((await ask('POST', '/api/login', {}, '{"password":"wrong"}')).statusCode, 401);
  const cookie = (await ask('POST', '/api/login', {}, '{"password":"correct horse"}')).headers['set-cookie'][0];
  assert.match(cookie, /HttpOnly; SameSite=Lax; .*Secure/);
  assert.equal((await ask('GET', '/api/state', { Cookie: cookie.split(';')[0] })).statusCode, 200);
});

test('practice posts never reach LinkedIn, even after practice mode ends', async (t) => {
  const s = await setup(t, { env: { PRACTICE_MODE: '1' } });
  await s.go('POST', '/api/posts', { text: 'one', action: 'now' }); await s.scheduler.tick();
  assert.equal((await s.only()).status, 'published');
  await s.db.run("UPDATE posts SET status = 'scheduled'");
  s.cfg.practice = false; await s.scheduler.recover(); await s.scheduler.tick();
  assert.equal((await s.only()).status, 'draft');
  assert.equal(s.li.posts.length, 0);
});

test('sessions: wrong password fails, forged cookie fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sec-'));
  const a = openSecrets({ dataDir: dir, password: 'pw-one-123' }), b = openSecrets({ dataDir: dir, password: 'pw-two-456' });
  const c = a.newSession();
  assert.ok(a.passwordOk('pw-one-123') && !a.passwordOk('nope'));
  assert.ok(a.sessionOk(c) && !a.sessionOk(`${c}x`) && !a.sessionOk('') && !b.sessionOk(c));
  assert.equal(a.decrypt(a.encrypt('héllo')), 'héllo');
  rmSync(dir, { recursive: true });
});

test('slots are 11:00 New York, Tuesday to Friday, across the clock change', () => {
  const mon = Date.UTC(2026, 11, 28, 17);
  assert.equal(nextSlot([], mon), Date.UTC(2026, 11, 29, 16));
  assert.equal(nextSlot([Date.UTC(2026, 11, 29, 20)], mon), Date.UTC(2026, 11, 30, 16));
  assert.equal(nextSlot([], Date.UTC(2027, 0, 1, 17)), Date.UTC(2027, 0, 5, 16)); // Friday noon -> Tuesday
  assert.equal(nextSlot([], Date.UTC(2027, 2, 13, 17)), Date.UTC(2027, 2, 16, 15)); // daylight time
});

test('pre-flight checks', () => {
  const good = 'I cut 40 hours to 2.\n\n\nHere is how.\n\nAgree or disagree?\n\n#data #sql';
  assert.ok(preflight(good, 'none').every((c) => c.ok));
  assert.equal(spaceHook('Hook\nBody'), 'Hook\n\n\nBody');
  assert.equal(preflight('Tips — https://x.co\n1. a\n2. b\n3. c', 'none').filter((c) => !c.ok).length, 6);
});

test('a large file survives being split into pieces', async (t) => {
  const s = await setup(t);
  await s.connect();
  const big = Buffer.alloc(PART * 2 + 123, 7); PDF.copy(big);
  const { id } = (await s.upload('big.pdf', big)).body;
  const back = Buffer.from(await (await fetch(`http://localhost:${s.port}/media/${id}`)).arrayBuffer());
  assert.ok(back.equals(big));
  await s.go('POST', '/api/posts', { kind: 'document', media: [{ id }], doc_title: 'Big', action: 'now' }); await s.scheduler.tick();
  assert.ok(s.li.puts[0].body.equals(big));
  const open = (await s.go('POST', '/api/media', { name: 'x.pdf', size: 50 })).body.id;
  assert.equal((await s.go('PUT', `/api/media/${open}/0`, PDF)).status, 400);
  assert.equal((await s.go('POST', `/api/media/${open}/done`)).status, 400);
  assert.equal((await s.go('POST', '/api/posts', { kind: 'images', media: [{ id: open }] })).status, 400);
});

test('two copies of the app sharing a database send a post once', async (t) => {
  const s = await setup(t);
  await s.connect();
  const other = await s.make();
  t.after(() => other.db.close());
  for (let i = 0; i < 5; i++) await s.db.run("INSERT INTO posts (id, text, status, scheduled_at, next_try_at, created_at, updated_at) VALUES (?, 'x', 'scheduled', ?, ?, 1, 1)", `p${i}`, Date.now(), Date.now());
  await Promise.all([s.scheduler.tick(), other.scheduler.tick()]);
  assert.equal(s.li.posts.length, 5);
});

test('repeated password guesses are cut off', async (t) => {
  const s = await setup(t, { env: { APP_PASSWORD: 'correct horse' } });
  const code = (password) => new Promise((done) => request({ port: s.port, method: 'POST', path: '/api/login', headers: { Host: 'localhost:3000', 'X-Scheduler': '1' } }, (r) => { r.resume(); done(r.statusCode); }).end(JSON.stringify({ password })));
  for (let i = 0; i < 20; i++) assert.equal(await code('nope'), 401);
  assert.equal(await code('correct horse'), 429);
});

test('hosted: refuses to start half set up', () => {
  const ok = { VERCEL: '1', VERCEL_PROJECT_PRODUCTION_URL: 'x.vercel.app', APP_PASSWORD: 'correct horse', DATABASE_URL: 'postgres://x' };
  assert.equal(loadConfig(ok).baseUrl, 'https://x.vercel.app');
  assert.throws(() => loadConfig({ ...ok, DATABASE_URL: '' }), /Postgres/);
  assert.throws(() => loadConfig({ ...ok, APP_PASSWORD: '' }), /APP_PASSWORD/);
  assert.throws(() => loadConfig({ ...ok, BASE_URL: 'http://localhost:3000' }), /BASE_URL/);
});

test('hosted: books exact wake-ups, and only the timer can use them', { skip: !PG && 'needs TEST_DATABASE_URL' }, async (t) => {
  const s = await setup(t, { env: { VERCEL: '1', BASE_URL: 'https://x.vercel.app', APP_PASSWORD: 'correct horse', QSTASH_TOKEN: 'q', PRACTICE_MODE: '1' } });
  let cookie = '';
  const ask = (method, path, body, headers = {}) => new Promise((done) => request({ port: s.port, method, path, headers: { Host: 'x.vercel.app', 'X-Scheduler': '1', Cookie: cookie, ...headers } }, async (r) => {
    let b = ''; for await (const c of r) b += c;
    await Promise.all(s.jobs); done({ status: r.statusCode, headers: r.headers, body: JSON.parse(b) });
  }).end(body && JSON.stringify(body)));
  cookie = (await ask('POST', '/api/login', { password: 'correct horse' })).headers['set-cookie'][0].split(';')[0];
  assert.equal((await ask('GET', '/api/state')).body.timer, 'starting');
  assert.equal(s.li.wakes[0].url, '/v2/schedules/https://x.vercel.app/api/cron');
  await s.db.run("UPDATE meta SET v = 1 WHERE k IN ('timer_first', 'timer_tried')");
  assert.equal((await ask('GET', '/api/state')).body.timer, 'stale'); // repaired, but still reported
  assert.equal(s.li.wakes.length, 2);

  const at = Date.now() + 3600e3;
  await ask('POST', '/api/posts', { text: 'soon', action: 'schedule', scheduled_at: at });
  await ask('POST', '/api/posts', { text: 'far', action: 'schedule', scheduled_at: at + 5 * 864e5 });
  const booked = s.li.wakes.slice(2);
  assert.deepEqual(booked.map((w) => [w.url, w.h['upstash-not-before']]), [['/v2/publish/https://x.vercel.app/api/cron', String(Math.ceil(at / 1000) + 1)]]);

  await s.db.run("UPDATE posts SET next_try_at = 5 WHERE text = 'soon'");
  assert.equal((await ask('POST', '/api/cron', null, { Authorization: 'Bearer wrong' })).status, 401);
  assert.equal((await ask('POST', '/api/cron', null, { Authorization: booked[0].h['upstash-forward-authorization'], Cookie: '', 'X-Scheduler': '' })).status, 202);
  assert.equal((await s.db.get("SELECT status FROM posts WHERE text = 'soon'")).status, 'published');
  assert.equal((await ask('GET', '/api/state')).body.timer, 'ok');
});
