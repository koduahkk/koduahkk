import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

// This SQL runs unchanged on SQLite (your computer) and Postgres (hosted).
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY,
    text TEXT NOT NULL DEFAULT '',
    kind TEXT NOT NULL DEFAULT 'none',          -- none | images | document
    media TEXT NOT NULL DEFAULT '[]',           -- [{id, alt}]
    doc_title TEXT NOT NULL DEFAULT '',
    visibility TEXT NOT NULL DEFAULT 'PUBLIC',
    status TEXT NOT NULL DEFAULT 'draft',       -- draft | scheduled | publishing | published | failed
    step TEXT NOT NULL DEFAULT '',              -- upload | create, while publishing
    scheduled_at BIGINT,
    next_try_at BIGINT,
    wake_at BIGINT,                             -- the next_try_at a timer has been set for
    attempts BIGINT NOT NULL DEFAULT 0,
    published_at BIGINT,
    urn TEXT,
    practice BIGINT NOT NULL DEFAULT 0,
    error TEXT,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS posts_due ON posts (status, next_try_at);
  CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, mime TEXT NOT NULL, kind TEXT NOT NULL,
    size BIGINT NOT NULL, ready BIGINT NOT NULL DEFAULT 0, created_at BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS media_parts (
    media_id TEXT NOT NULL, n BIGINT NOT NULL, data BYTEA NOT NULL, PRIMARY KEY (media_id, n)
  );
  CREATE TABLE IF NOT EXISTS account (
    one BIGINT PRIMARY KEY CHECK (one = 1),
    sub TEXT NOT NULL, name TEXT NOT NULL, picture TEXT, token TEXT NOT NULL, expires_at BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v BIGINT NOT NULL);
  CREATE TABLE IF NOT EXISTS logins (slot BIGINT PRIMARY KEY, n BIGINT NOT NULL);
`;

async function openSqlite(dataDir) {
  const { DatabaseSync } = await import('node:sqlite');
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(dataDir, 'posts.db'));
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; ${SCHEMA}`);
  return {
    all: async (sql, ...args) => db.prepare(sql).all(...args),
    get: async (sql, ...args) => db.prepare(sql).get(...args),
    run: async (sql, ...args) => Number(db.prepare(sql).run(...args).changes),
    close: async () => db.close(),
  };
}

async function openPostgres(url) {
  const { default: pg } = await import('pg');
  pg.types.setTypeParser(20, Number); // BIGINT: every value here fits a JS number
  const pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 5000, connectionTimeoutMillis: 15_000 });
  pool.on('error', (e) => console.error(`Database connection dropped: ${e.message}`));
  // The lock stops two instances that start together from both creating tables.
  await pool.query(`SELECT pg_advisory_xact_lock(727001); ${SCHEMA}`);
  const query = (sql, args) => { let n = 0; return pool.query(sql.replace(/\?/g, () => `$${++n}`), args); };
  return {
    all: async (sql, ...args) => (await query(sql, args)).rows,
    get: async (sql, ...args) => (await query(sql, args)).rows[0],
    run: async (sql, ...args) => (await query(sql, args)).rowCount,
    close: () => pool.end(),
  };
}

export async function openDb(cfg) {
  const db = cfg.databaseUrl ? await openPostgres(cfg.databaseUrl) : await openSqlite(cfg.dataDir);
  db.getMeta = async (k) => (await db.get('SELECT v FROM meta WHERE k = ?', k))?.v ?? 0;
  db.setMeta = (k, v) => db.run('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v', k, v);
  return db;
}
