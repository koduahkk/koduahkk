/* How this phone talks to our own server: one WebSocket to one room.
     me(secret)            who this phone is; sent when a connection opens
     ask(code, what, args) asks for something. Resolves {ok, room, here, you}; throws Error('slow') when there is no answer
     say(what)             the same, without waiting for the answer
     watch(fn, up)         fn(room) whenever the room changes, fn(null) once it is gone; up(true or false) as the connection comes and goes
     close()               done with this room
     line                  for voice.js: this page's own number, letters to another page in the room, the mic's state, ways through
     voices(list, letter)  list(who is connected) and letter(from, d) */
const Link = (() => {
  let ws = null, code = '', secret = '', n = 0, hear = null, alive = null, wanted = false, tries = 0, beat = 0, retry = 0, heard = 0, listed = null, post = null, last = null, mic = 'none', ways = null;
  const cid = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');
  const waiting = new Map();                               // question number -> how to answer it
  const drop = () => { for (const w of waiting.values()) w.no(new Error('slow')); waiting.clear(); };

  function open() {
    clearTimeout(retry); wanted = true;
    const s = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${code}`);
    s.onopen = () => { heard = Date.now(); tries = 0; s.send(JSON.stringify({ hello: secret, cid, mic })); };
    s.onmessage = m => {
      heard = Date.now(); if (s !== ws || m.data === 'pong') return;
      let d; try { d = JSON.parse(m.data); } catch (e) { return; }
      if (d.voices) { last = d.voices; if (listed) listed(last); return; }
      if (d.sig) { if (post) post(d.from, d.sig); return; }
      if (d.q) { const w = waiting.get(d.q); waiting.delete(d.q); if (w) w.yes(d); return; }
      if (alive) alive(true);                              // the first thing after hello is the room as it stands
      if (hear && 'room' in d) hear(d.room);
    };
    s.onclose = () => {
      if (s !== ws) return; ws = null; drop(); if (alive) alive(false);
      if (wanted) retry = setTimeout(open, Math.min(8000, 300 * 2 ** tries++) + Math.random() * 300);
    };
  }
  const ready = s => new Promise((yes, no) => {
    if (s.readyState === 1) return yes(); const t = setTimeout(() => no(new Error('slow')), 9000);
    s.addEventListener('open', () => { clearTimeout(t); yes(); }); s.addEventListener('close', () => { clearTimeout(t); no(new Error('slow')); });
  });
  async function ask(c, what, args) {
    if (c !== code) { close(); code = c; }
    if (!ws) open();
    const s = ws; await ready(s); if (s !== ws) throw new Error('slow');
    const q = ++n;
    return new Promise((yes, no) => {
      const t = setTimeout(() => { waiting.delete(q); no(new Error('slow')); if (s === ws) s.close(); }, 9000);
      waiting.set(q, { yes: d => { clearTimeout(t); yes(d); }, no: e => { clearTimeout(t); no(e); } });
      s.send(JSON.stringify(Object.assign({}, args, { q, what })));
    });
  }
  const say = what => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ q: ++n, what })); };
  function watch(fn, up) { hear = fn; alive = up; return () => { hear = alive = null; }; }
  function close() { wanted = false; clearTimeout(retry); const s = ws; ws = null; code = ''; last = ways = null; mic = 'none'; drop(); if (s) s.close(); }
  /* A phone that slept or changed network may think it is still connected. Ask now and then, and at once when it wakes. */
  const ping = () => {
    if (!ws) { if (wanted && !document.hidden) open(); return; }
    if (ws.readyState !== 1) return; const s = ws, at = Date.now(); s.send('ping'); clearTimeout(beat);
    beat = setTimeout(() => { if (s === ws && heard < at) { s.onclose(); s.close(); } }, 5000);
  };
  setInterval(() => { if (wanted && !document.hidden) ping(); }, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && wanted) ping(); });
  addEventListener('online', () => { if (wanted) ping(); });
  const tell = d => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(d)); };
  const line = {
    cid, sig: (to, d) => tell({ to, sig: d }), mic: m => { mic = m; tell({ mic: m }); },
    async ice() { if (!ways || ways.till < Date.now()) { const r = await ask(code, 'ice').catch(() => null); ways = { list: r?.ice || [{ urls: 'stun:stun.cloudflare.com:3478' }], till: Date.now() + (r ? 30 : 1) * 6e4 }; } return ways.list; }
  };
  const voices = (list, letter) => { listed = list; post = letter; if (last) list(last); };
  return { me: s => { secret = s; }, ask, say, watch, close, line, voices };
})();
