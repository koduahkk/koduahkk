import { createServer } from 'node:http';
import { boot } from './lib/boot.js';

let app;
try {
  app = await boot({ practice: process.argv.includes('--practice') });
} catch (e) { console.error(e.message); process.exit(1); }
const { cfg, db, scheduler, handler } = app;
const server = createServer(handler);

server.listen(cfg.port, cfg.host, () => {
  scheduler.start();
  console.log(`LinkedIn scheduler is running at ${cfg.baseUrl}${cfg.practice ? ' (practice mode: nothing is sent to LinkedIn)' : ''}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.once(sig, async () => {
    server.close();
    server.closeIdleConnections();
    await scheduler.stop();
    await db.close();
    process.exit(0);
  });
}
