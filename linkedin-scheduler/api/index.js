// Vercel's entry point. vercel.json sends /api, /auth and /media here; the page itself is served from public/.
import { waitUntil } from '@vercel/functions';
import { boot } from '../lib/boot.js';
import { UserError } from '../lib/media.js';

let app;

export default async function handler(req, res) {
  try {
    app ??= boot({ later: waitUntil });
    return (await app).handler(req, res);
  } catch (e) {
    app = undefined; // Try again on the next request
    console.error(e);
    res.writeHead(500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error: e instanceof UserError ? e.message : 'The app could not start. Check that the database is connected, and see the logs in Vercel.' }));
  }
}
