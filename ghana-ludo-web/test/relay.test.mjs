import test from 'node:test'; import assert from 'node:assert';
import { Room } from '../server/room.js';
const room = env => Object.assign(Object.create(Room.prototype), { env });
const reply = (body, ok = true) => { const seen = []; globalThis.fetch = async (u, o) => { seen.push([u, o]); return { ok, status: ok ? 201 : 403, json: async () => body }; }; return seen; };
test('without a key the phones look for a direct way only', async () => {
  const seen = reply({}), w = await room({}).ways(); assert.equal(w.length, 1); assert.match(w[0].urls, /^stun:/); assert.equal(seen.length, 0);
});
test('with a key they get a relay pass, without port 53, and it is asked for once', async () => {
  const seen = reply({ iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:53'] }, { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turn:turn.cloudflare.com:53?transport=udp'], username: 'u', credential: 'c' }] });
  const r = room({ TURN_KEY_ID: 'kk', TURN_KEY_TOKEN: 'secret' }), w = await r.ways(); await r.ways();
  assert.equal(seen.length, 1); assert.match(seen[0][0], /\/keys\/kk\//); assert.ok(!JSON.stringify(w).includes(':53')); assert.equal(w[1].username, 'u'); assert.ok(!JSON.stringify(w).includes('secret'));
});
test('a relay that refuses does not stop the voice', async () => { reply({}, false); const w = await room({ TURN_KEY_ID: 'k', TURN_KEY_TOKEN: 't' }).ways(); assert.match(w[0].urls, /^stun:/); });
