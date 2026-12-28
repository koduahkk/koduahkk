/* The real server with a side door for the browser tests: look into a room, set it, cut its phones off, delay it.
   Used only by `wrangler dev test/worker.js`; the site itself never contains it. */
import worker from '../server/worker.js';
import { Room as Real } from '../server/room.js';
export class Room extends Real {
  async fetch(req) {
    const m = /^\/test\//.test(new URL(req.url).pathname); if (!m) return this.refuse > Date.now() ? new Response('No', { status: 503 }) : super.fetch(req);
    const d = await req.json();
    if (d.set) { d.set.at = d.at || Date.now(); await this.keep(d.set, null); }
    if (d.refuse) this.refuse = Date.now() + d.refuse;
    if (d.cut) for (const ws of this.ctx.getWebSockets()) ws.close(1012, 'cut');
    return Response.json({ room: this.room, phones: this.ctx.getWebSockets().length });
  }
}
export default { fetch(req, env) {
  const m = /^\/test\/([A-Z]{4})$/.exec(new URL(req.url).pathname);
  return m ? env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req) : worker.fetch(req, env);
} };
