import { loadConfig } from './lib/config.js';
import { openDb } from './lib/db.js';
import { openSecrets } from './lib/secrets.js';
import { linkedIn } from './lib/linkedin.js';
import { createScheduler } from './lib/scheduler.js';
import { createApp } from './lib/app.js';

let cfg;
try {
  cfg = loadConfig();
  if (process.argv.includes('--practice')) cfg.practice = true;
} catch (e) { console.error(e.message); process.exit(1); }

const db = openDb(cfg.dataDir);
const secrets = openSecrets(cfg.dataDir, cfg.password);
const api = linkedIn(cfg);
const scheduler = createScheduler({ cfg, db, secrets, api });
const server = createApp({ cfg, db, secrets, api, scheduler });

server.listen(cfg.port, cfg.host, () => {
  scheduler.start();
  console.log(`LinkedIn scheduler is running at ${cfg.baseUrl}${cfg.practice ? ' (practice mode: nothing is sent to LinkedIn)' : ''}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.once(sig, async () => {
    server.close();
    server.closeIdleConnections();
    await scheduler.stop();
    db.close();
    process.exit(0);
  });
}
