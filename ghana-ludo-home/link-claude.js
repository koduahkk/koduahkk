/* How phones reach each other. This is the only file that knows about Claude: on our own website,
   write another Link with the same functions and leave everything else alone.
     open()              get ready; throws Error('none' | 'readonly' | 'slow')
     change(code, fn, create)  one phone at a time: fn(room) returns the new room, {gone: true}, or null for "no".
                         Resolves {ok, room}
     watch(code, fn)     calls fn(room), or fn(null) once the room is gone; returns a function that stops it
     shout(code, data)   tell the other phones at once. It may get lost: change() is what counts
     listen(code, fn)    calls fn(data) for every shout; returns a function that stops it
     sweep(before)       throws away rooms made before that time */
const Link = (() => {
  const PAGE = 'https://claude.ai/artifact/Kebww7VcsXS2xuVKAnWmPW', me = Math.random().toString(36).slice(2);
  const sleep = ms => new Promise(r => setTimeout(r, ms)), copy = d => JSON.parse(JSON.stringify(d));
  let db = null, air = null;
  const known = new Set();                                 // rooms this phone has been in: no need to ask first if they exist
  const within = (p, ms) => Promise.race([p, sleep(ms).then(() => { throw new Error('slow'); })]);
  const room = code => db.doc('rooms/' + code);

  async function open() {
    if (db) return;
    if (!window.claude?.use) throw new Error('none');
    const got = await within(window.claude.use('db'), 20000); if (!got) throw new Error('none');
    const user = await within(window.claude.use('user'), 8000).catch(() => null);
    if (user && await user.can('data.write') === false) throw new Error('readonly');
    db = got; air = window.claude.use('room').catch(() => null);
  }
  async function read(ref) {                               // the store's own answer, not an old copy
    for (let i = 0; ; i++) { const s = await within(ref.get(), 10000); if (!s.metadata?.fromCache || i > 4) return s.exists && s.data().v ? copy(s.data()) : null; await sleep(300); }
  }
  /* The lock is per phone, so changes made on this phone wait for each other here. */
  let line = Promise.resolve();
  const change = (code, fn, create) => { const p = line.then(() => alter(code, fn, create)).catch(e => { throw e.code === 'invalid_argument' ? new Error('readonly') : ['revoked', 'not_granted', 'capability_disabled'].includes(e.code) ? new Error('none') : e; }); line = p.catch(() => {}); return p; };
  async function alter(code, fn, create) {
    const ref = room(code);
    if (!create && !known.has(code) && !await read(ref)) return { ok: false, room: null };
    const take = () => within(ref.acquire({ holder: me, ttlMs: 1000 }), 10000);
    for (let i = 0; i < 25; i++) {
      let from = Date.now(); const lock = await take();
      if (lock.acquired) {
        let now = await read(ref);
        if (Date.now() - from > 600) {                       // slow network: make sure the lock is still ours, and look again
          from = Date.now(); if (!(await take()).acquired) continue;
          now = await read(ref);
        }
        const next = fn(now && copy(now));
        if (!next) return { ok: false, room: now };
        await within(next.gone ? ref.delete() : ref.set(next), 10000);
        if (next.gone) known.delete(code); else known.add(code);
        return { ok: true, room: next.gone ? null : next };
      }
      await sleep(Math.min(1000, Math.max(60, Date.parse(lock.expiresAt) - Date.now() || 250)) + Math.random() * 80);
    }
    throw new Error('slow');
  }
  function watch(code, fn) {
    let stop = null, over = false, heard = Date.now();
    const hear = s => { heard = Date.now(); if (over) return; if (s.exists) { if (s.data().v) fn(copy(s.data())); } else if (!s.metadata?.fromCache) fn(null); };
    const start = () => { if (!over) stop = room(code).onSnapshot(hear, () => { stop = null; setTimeout(start, 4000); }); };
    start();
    const poll = setInterval(() => { if (!document.hidden && Date.now() - heard > 8000) { heard = Date.now(); room(code).get().then(hear, () => {}); } }, 2000);
    return () => { over = true; clearInterval(poll); if (stop) stop(); };
  }
  function shout(code, data) { if (air) air.then(r => r && r.emit('play', Object.assign({ code }, data))).catch(() => {}); }
  function listen(code, fn) {
    let stop = null, over = false;
    if (air) air.then(r => { if (r && !over) stop = r.on('play', m => { if (!m.sameTab && m.data && m.data.code === code) fn(m.data); }, () => {}); }).catch(() => {});
    return () => { over = true; if (stop) stop(); };
  }
  async function sweep(before) {
    const old = await db.collection('rooms').where('made', '<', before).limit(20).get();
    for (const d of old.docs) await room(d.id).delete();
  }
  return { PAGE, open, change, watch, shout, listen, sweep };
})();
