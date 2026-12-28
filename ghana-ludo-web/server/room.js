/* One room, alone on the server. It holds the only board that counts, throws the die and tells every phone. */
import Rooms from '../public/rooms.js';

const DAY = 864e5, IDLE = 3 * DAY, SEATS = 12, BIG = 2000, BURST = 40, EVERY = 150;   // EVERY: ms for one more message after a burst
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
  tooFast(ws) {                                            // a person cannot tap this much; a script can
    const now = Date.now(), r = this.rate.get(ws) || { left: BURST, at: now };
    r.left = Math.min(BURST, r.left + (now - r.at) / EVERY) - 1; r.at = now; this.rate.set(ws, r); return r.left < 0;
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > BIG || this.tooFast(ws)) return ws.close(1008, 'No');
    let d; try { d = JSON.parse(raw); } catch (e) { d = null; }
    if (!d || typeof d !== 'object') return ws.close(1008, 'No');
    let me = ws.deserializeAttachment();
    if (!me) {                                             // first of all: who are you?
      if (typeof d.hello !== 'string' || !/^[a-f0-9]{32}$/.test(d.hello)) return ws.close(1008, 'No');
      ws.serializeAttachment({ id: '', in: false });       // the next message may already be waiting
      this.hello = this.hello || new WeakMap(); this.hello.set(ws, nameOf(d.hello));
      const id = await this.hello.get(ws), seated = !!this.room && !!Rooms.seatOf(this.room, id);
      ws.serializeAttachment({ id, in: seated }); this.send(ws, { room: seated ? this.room : null }); return;
    }
    if (!me.id) { const wait = this.hello && this.hello.get(ws); if (!wait) return ws.close(1012, 'Again'); me = { id: await wait, in: false }; }
    if (!Number.isInteger(d.q)) return;
    const was = this.room, next = Rooms.act(was && copy(was), me.id, d.what, d, Date.now(), () => this.die(), key());
    if (next) await this.keep(next.gone ? null : next, ws);
    const seated = !!this.room && !!Rooms.seatOf(this.room, me.id);
    ws.serializeAttachment({ id: me.id, in: seated });
    this.send(ws, { q: d.q, ok: !!next, you: me.id, here: !!was, room: seated ? this.room : null });
  }
  die() { return die(); }
  async keep(room, from) {
    this.room = room;
    for (const ws of this.ctx.getWebSockets()) {
      const w = ws.deserializeAttachment(); if (ws === from || !w || !w.id) continue;
      const seated = !!room && !!Rooms.seatOf(room, w.id); if (!seated && !w.in) continue;
      this.send(ws, { room }); if (seated !== w.in) ws.serializeAttachment({ id: w.id, in: seated });      // somebody who lost their seat hears it once
    }
    if (!room) { this.alarmAt = 0; await this.ctx.storage.deleteAlarm(); return this.ctx.storage.deleteAll(); }
    this.ctx.storage.put('room', room);
    if (Date.now() + IDLE - this.alarmAt > DAY / 4) { this.alarmAt = Date.now() + IDLE; this.ctx.storage.setAlarm(this.alarmAt); }
  }
  send(ws, d) { try { ws.send(JSON.stringify(d)); } catch (e) { /* that phone has just gone */ } }
  webSocketClose(ws) { try { ws.close(); } catch (e) { /* closed already */ } }
  webSocketError() {}
  async alarm() { if (this.room) await this.keep(null); }  // nobody has played here for days
}
