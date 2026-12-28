import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

export function openDb(dataDir) {
  mkdirSync(join(dataDir, 'media'), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(dataDir, 'scheduler.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      text TEXT NOT NULL DEFAULT '',
      kind TEXT NOT NULL DEFAULT 'none',          -- none | images | document
      media TEXT NOT NULL DEFAULT '[]',           -- [{id, alt}]
      doc_title TEXT NOT NULL DEFAULT '',
      visibility TEXT NOT NULL DEFAULT 'PUBLIC',
      status TEXT NOT NULL DEFAULT 'draft',       -- draft | scheduled | publishing | published | failed
      step TEXT NOT NULL DEFAULT '',              -- upload | create, while publishing
      scheduled_at INTEGER,
      next_try_at INTEGER,
      attempts INTEGER NOT NULL DEFAULT 0,
      published_at INTEGER,
      urn TEXT,
      practice INTEGER NOT NULL DEFAULT 0,
      error TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS posts_due ON posts (status, next_try_at);
    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, mime TEXT NOT NULL, kind TEXT NOT NULL,
      size INTEGER NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS account (
      one INTEGER PRIMARY KEY CHECK (one = 1),
      sub TEXT NOT NULL, name TEXT NOT NULL, picture TEXT, token TEXT NOT NULL, expires_at INTEGER NOT NULL
    );
  `);
  return db;
}
