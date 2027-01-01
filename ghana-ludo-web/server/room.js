/* One room, alone on the server. It holds the only board that counts, throws the die and tells every phone. */
import Rooms from '../public/rooms.js';

const DAY = 864e5, IDLE = 3 * DAY, SEATS = 12, BIG = 2000, LETTER = 16000, BURST = 40, EVERY = 150, MIC = ['none', 'on', 'muted'];   // EVERY: ms for one more message after a burst
const copy = v => JSON.parse(JSON.stringify(v));
const die = () => { const b = new Uint8Array(1); do crypto.getRandomValues(b); while (b[0] >= 252); return b[0] % 6 + 1; };
const key = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join('');
/* The room knows people by a name made from their secret, so seeing the room is not enough to play for them. */
async function nameOf(secret) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ghana-ludo:' + secret));
  return Array.from(new Uint8Array(h).slice(0, 10), b => b.toString(16).padStart(2, '0')).join('');
}

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.room = null; this.alarmAt = 0; this.rate = new WeakMap();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));       // answered while the room sleeps
    ctx.blockConcurrencyWhile(async () => { this.room = await ctx.storage.get('room') || null; });
  }
  async fetch() {
    if (this.ctx.getWebSockets().length >= SEATS) return new Response('Full', { status: 503 });
    const { 0: phone, 1: here } = new WebSocketPair();
    this.ctx.acceptWebSocket(here); return new Response(null, { status: 101, webSocket: phone });
  }
  tooFast(ws, cost) {                                      // a person cannot tap this much; a script can
    const now = Date.now(), r = this.rate.get(ws) || { left: BURST, at: now };
    r.left = Math.min(BURST, r.left + (now - r.at) / EVERY) - cost; r.at = now; this.rate.set(ws, r); return r.left < 0;
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > LETTER) return ws.close(1008, 'No');
    let d; try { d = JSON.parse(raw); } catch (e) { d = null; }
    if (!d || typeof d !== 'object' || (raw.length > BIG && !d.sig) || this.tooFast(ws, d.sig ? .5 : 1)) return ws.close(1008, 'No');
    let me = ws.deserializeAttachment();
    if (!me) {                                             // first of all: who are you?
      if (typeof d.hello !== 'string' || !/^[a-f0-9]{32}$/.test(d.hello)) return ws.close(1008, 'No');
      ws.serializeAttachment({ id: '', in: false });       // the next message may already be waiting
      this.hello = this.hello || new WeakMap(); this.hello.set(ws, nameOf(d.hello));
      const id = await this.hello.get(ws), seated = !!this.room && !!Rooms.seatOf(this.room, id);
      const cid = /^[a-f0-9]{12}$/.test(d.cid) ? d.cid : '', twin = cid && this.ctx.getWebSockets().find(w => w !== ws && w.deserializeAttachment()?.cid === cid);
      if (twin) { if (twin.deserializeAttachment().id !== id) return ws.close(1008, 'No'); twin.serializeAttachment({ id: '', in: false }); twin.close(1000, 'Moved'); }   // the same page, back on a new connection
      ws.serializeAttachment({ id, in: seated, cid, mic: MIC.includes(d.mic) ? d.mic : 'none' });
      this.send(ws, { room: seated ? this.room : null }); this.voices(); return;
    }
    if (!me.id) { const wait = this.hello && this.hello.get(ws); if (!wait) return ws.close(1012, 'Again'); await wait; await null; me = ws.deserializeAttachment(); if (!me || !me.id) return ws.close(1012, 'Again'); }
    if (d.sig) return this.pass(ws, me, d);
    if (MIC.includes(d.mic)) { ws.serializeAttachment({ ...me, mic: d.mic }); return this.voices(); }
    if (!Number.isInteger(d.q)) return;
    if (d.what === 'ice') return this.send(ws, { q: d.q, ok: true, ice: me.in ? await this.ways() : null });
    const was = this.room, next = Rooms.act(was && copy(was), me.id, d.what, d, Date.now(), () => this.die(), key());
    if (next) await this.keep(next.gone ? null : next, ws);
    const seated = !!this.room && !!Rooms.seatOf(this.room, me.id);
    ws.serializeAttachment({ ...ws.deserializeAttachment(), in: seated });
    this.send(ws, { q: d.q, ok: !!next, you: me.id, here: !!was, room: seated ? this.room : null }); this.voices();
  }
  /* ---------- voice: the phones talk to each other, the room only introduces them ---------- */
  pages(but) { return this.ctx.getWebSockets().map(ws => [ws, ws.deserializeAttachment()]).filter(([ws, w]) => ws !== but && ws.readyState === 1 && w && w.in && w.cid); }
  voices(but) {
    const on = this.pages(but), list = on.map(([, w]) => ({ cid: w.cid, id: w.id, mic: w.mic })), now = JSON.stringify(list);
    if (now === this.listed) return; this.listed = now; for (const [ws] of on) this.send(ws, { voices: list });
  }
  pass(ws, me, d) { if (!me.in || !me.cid) return; const to = this.pages(ws).find(([, w]) => w.cid === d.to); if (to) this.send(to[0], { from: me.cid, sig: d.sig }); }
  /* How phones find a way to each other. Some mobile networks let nothing straight through: then the sound goes over
     Cloudflare's relay, if its key is set (wrangler secret put TURN_KEY_ID, and TURN_KEY_TOKEN). Phones only get a pass for a few hours. */
  async ways() {
    const plain = [{ urls: 'stun:stun.cloudflare.com:3478' }], { TURN_KEY_ID: k, TURN_KEY_TOKEN: t } = this.env; if (!k || !t) return plain;
    if (this.pass6h && this.pass6h.till > Date.now()) return this.pass6h.list;
    try {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${k}/credentials/generate-ice-servers`, { method: 'POST', headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: '{"ttl":21600}', signal: AbortSignal.timeout(4000) });
      const list = [].concat((await r.json()).iceServers || []).map(s => ({ ...s, urls: [].concat(s.urls).filter(u => !/:53(\?|$)/.test(u)) }));      // browsers refuse port 53, and waste time on it
      if (!r.ok || !list.length) throw new Error(r.status);
      this.pass6h = { list, till: Date.now() + 2 * 36e5 }; return list;
    } catch (e) { console.error('No voice relay:', e.message); return plain; }
  }
  die() { return die(); }
  async keep(room, from) {
    this.room = room;
    for (const ws of this.ctx.getWebSockets()) {
      const w = ws.deserializeAttachment(); if (ws === from || !w || !w.id) continue;
      const seated = !!room && !!Rooms.seatOf(room, w.id); if (!seated && !w.in) continue;
      this.send(ws, { room }); if (seated !== w.in) ws.serializeAttachment({ ...w, in: seated });      // somebody who lost their seat hears it once
    }
    if (!room) { this.alarmAt = 0; await this.ctx.storage.deleteAlarm(); return this.ctx.storage.deleteAll(); }
    this.ctx.storage.put('room', room);
    if (Date.now() + IDLE - this.alarmAt > DAY / 4) { this.alarmAt = Date.now() + IDLE; this.ctx.storage.setAlarm(this.alarmAt); }
  }
  send(ws, d) { try { ws.send(JSON.stringify(d)); } catch (e) { /* that phone has just gone */ } }
  webSocketClose(ws) { this.voices(ws); try { ws.close(); } catch (e) { /* closed already */ } }
  webSocketError(ws) { this.voices(ws); }
  async alarm() { if (this.room) await this.keep(null); }  // nobody has played here for days
}
