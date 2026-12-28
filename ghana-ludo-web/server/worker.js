/* The front door. The pages in public/ are served without coming here; only /ws/CODE does. */
import Rooms from '../public/rooms.js';
export { Room } from './room.js';

export default {
  async fetch(req, env) {
    const url = new URL(req.url), m = /^\/ws\/([A-Z]{4})$/.exec(url.pathname);
    if (!m || Rooms.readCode(m[1]) !== m[1]) return new Response('Not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Open the game instead', { status: 426 });
    const from = req.headers.get('Origin');                // only our own page may open a room from a browser
    if (from && new URL(from).host !== url.host) return new Response('No', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  }
};
