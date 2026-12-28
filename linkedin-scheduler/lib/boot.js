import { loadConfig } from './config.js';
import { openDb } from './db.js';
import { openSecrets } from './secrets.js';
import { linkedIn } from './linkedin.js';
import { readMedia } from './media.js';
import { createTimer } from './timer.js';
import { createScheduler } from './scheduler.js';
import { createApp } from './app.js';

/** Wires the app together, for both server.js and Vercel. */
export async function boot({ env, later, practice, log } = {}) {
  const cfg = loadConfig(env);
  if (practice) cfg.practice = true;
  const secrets = openSecrets(cfg);
  const db = await openDb(cfg);
  const api = linkedIn(cfg, (id) => readMedia(db, id));
  const timer = createTimer({ cfg, db, secrets, log });
  const scheduler = createScheduler({ cfg, db, secrets, api, timer, log });
  return { cfg, db, secrets, scheduler, timer, handler: createApp({ cfg, db, secrets, api, scheduler, timer, later }) };
}
