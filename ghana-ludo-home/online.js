/* Playing from different phones: the Join a Game screen, and keeping this phone level with the room.
   rooms.js says what is allowed, link-claude.js carries it, game.js shows it. */
function Online(game) {
  'use strict';
  const $ = id => document.getElementById(id), { esc, stars } = game, COL = Ludo.COLOURS;
  const QUIET = 25000, SPOT = 'ghana-ludo-room-1', WHO = 'ghana-ludo-player-1';
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* private window */ } return ''; };
  const tab = v => { try { if (v === undefined) return sessionStorage.getItem(SPOT); if (v) sessionStorage.setItem(SPOT, '1'); else sessionStorage.removeItem(SPOT); } catch (e) { /* private window */ } return ''; };
  let id = store(WHO); if (!/^[a-z0-9]{12,40}$/.test(id)) { id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => (b % 36).toString(36)).join(''); store(WHO, id); }

  let room = null, code = '', stop = null, working = false;      // room: the last one the store told us about
  let seq = 0, inbox = [], owe = false, from = 0, sending = false, later = null, lost = false, since = Date.now(), opening = null;
  let key = '', stored = { rev: -1, seq: 0 }, deaf = null;       // key: the play this board stands at; it may be ahead of the store for a moment

  const shown = new Map();                                 // play number -> key, for what this board has shown
  const mark = () => { shown.set(seq, key); shown.delete(seq - 210); };
  let tail = [];                                           // the last plays this board has shown, with the board after each: what the store may still be missing
  const keep = e => { tail.push({ e, n: seq, g: Rooms.cleanGame(game.now()) }); if (tail.length > 200) tail.shift(); };

  /* ---------- words ---------- */
  const WHY = {
    none: 'Online play only works when this page is open on claude.ai and you are signed in.',
    readonly: 'You can look, but you cannot join yet. The person who shared this game must open Share and change you to Editor. Then reload this page.',
    slow: 'That took too long. Check your internet and try again.'
  };
  const tell = t => { $('on-msg').textContent = t || ''; };
  const why = e => tell(WHY[e.message] || WHY.slow);
  const myName = () => $('on-name').value.replace(/\s+/g, ' ').trim();

  /* ---------- in and out ---------- */
  async function busily(text, f) {
    if (working) return; working = true; tell(text); draw();
    try { opening = opening || Link.open(); await opening; await f(); } catch (e) { opening = null; why(e); }
    working = false; draw();
  }
  function enter(c, r) {
    code = c; store(SPOT, c); tab(1); store(SPOT + '-name', r.seats[Rooms.seatOf(r, id)].name);
    okd = null; tapped.clear(); room = null; later = null; owe = false; tail = []; inbox = []; lost = false; stored = { rev: -1, seq: 0 }; tell('');
    game.enter(); take(r); if (stop) stop(); if (deaf) deaf(); stop = Link.watch(c, take); deaf = Link.listen(c, hear);
  }
  function out(text) {
    if (stop) stop(); if (deaf) deaf(); stop = deaf = null; room = null; later = null; code = ''; owe = false; tail = []; inbox = []; lost = false; store(SPOT, ''); tab(''); bar();
    game.exit(); tell(text); draw();
  }
  const join = c => busily('Looking for the room…', async () => {
    let full = false;
    const r = await Link.change(c, d => { const now = Rooms.clean(d); if (!now) return null; const n = Rooms.join(now, id, myName(), game.wish()); full = !n; return n; });
    if (r.ok) enter(c, r.room); else tell(full ? 'That game has already started, or all four seats are taken.' : `There is no room called ${c}. Check the code.`);
  });
  const make = () => busily('Making a room…', async () => {
    for (let i = 0; i < 6; i++) {
      const c = Rooms.code(Math.random), r = await Link.change(c, d => (d ? null : Rooms.make(id, myName(), game.wish(), Date.now())), true);
      if (!r.ok) continue;
      enter(c, r.room); Link.sweep(Date.now() - 3 * 864e5).catch(() => {}); return;
    }
    throw new Error('slow');
  });
  /* The page was closed or reloaded: go back to the seat, if it is still there. */
  const resume = () => { const c = store(SPOT); if (!c || room || working) return; busily('Going back to your room…', async () => {
    const r = await Link.change(c, d => { const now = Rooms.clean(d); return now && Rooms.seatOf(now, id) ? Rooms.back(now, id) : null; });
    if (r.ok) enter(c, r.room); else { store(SPOT, ''); tab(''); tell('Your last room has closed. Start a new one, or type a code.'); }
  }); };
  function leave(text) {
    const c = code; if (c) Link.change(c, d => { const now = Rooms.clean(d); return now && Rooms.leave(now, id); }).catch(() => {});
    out(text || 'You left the room.');
  }
  /* Something done on the waiting screen, or to a seat. */
  async function ask(f) {
    const c = code;
    try { const r = await Link.change(c, d => { const now = Rooms.clean(d); return now && f(now); }); if (c === code && r.room) take(r.room); return r.ok; } catch (e) { if (view() === 'online') why(e); return false; }
  }

  /* ---------- keeping level ---------- */
  const view = () => game.view();
  function take(raw) {
    if (raw === null) { if (code) out('The room has closed.'); return; }
    const r = Rooms.clean(raw); if (!r) return; if (r.rev > stored.rev) stored = { rev: r.rev, seq: r.seq };
    if (room && r.rev <= room.rev) return;
    if (sending || owe) { if (!later || r.rev > later.rev) later = r; return; }      // ours first; then look again
    if (!Rooms.seatOf(r, id)) return out('You are no longer in that room.');
    const old = room; room = r;
    const seats = !old || JSON.stringify(old.seats) !== JSON.stringify(r.seats);
    if (!old || old.seq !== r.seq || seats) since = Date.now();
    if (r.status === 'lobby') { seq = r.seq; inbox = []; game.lobby(); draw(); return; }
    if (!old || old.status !== 'play' || old.round !== r.round) return adopt(true);
    if (seats) game.seats();
    if (r.seq >= seq) {                                    // below that, the store has yet to hear what we already saw
      const mine = r.ev.find(e => e.n === seq); if (mine && mine.k !== key) return adopt();      // our last play is not the one that counted
      const next = r.ev.filter(e => e.n > seq);
      if (next.length !== r.seq - seq || next.length > 8 || (next.length && view() !== 'play')) return adopt();
      if (r.seq === seq && !level()) return adopt();
      if (next.length >= inbox.length || next.some((e, i) => e.k !== inbox[i].k)) inbox = next;
    }
    else if (shown.has(r.seq) && shown.get(r.seq) !== Rooms.lastKey(r)) return adopt();      // another play got there first: ours never counted
    bar(); if (inbox.length || seats) game.poke();
  }
  const level = () => JSON.stringify(Rooms.cleanGame(game.now())) === JSON.stringify(room.g);
  /* Straight from the other phone, before the store has it. The store has the last word: see take() and the watch below. */
  function hear(d) {
    if (!room || room.status !== 'play' || d.round !== room.round || view() !== 'play') return;
    const was = inbox.length;
    for (const x of (Array.isArray(d.past) ? d.past.slice(-8) : []).concat(d)) {      // the plays before it come along, in case one got lost on the way
      if (!x || !x.e || x.n !== seq + inbox.length + 1) continue;
      if (x.a !== undefined && x.a !== (inbox.length ? inbox[inbox.length - 1].k : key)) break;      // it follows a play that did not count
      inbox.push(Object.assign({}, x.e, { n: x.n }));
    }
    if (inbox.length > was) game.poke();
  }
  function shout() {
    const line = tail.slice(-8).map(x => ({ n: x.n, a: shown.get(x.n - 1), e: x.e })), last = line.pop();
    if (last) Link.shout(code, { round: room.round, n: last.n, a: last.a, e: last.e, past: line });
  }
  setInterval(() => { if (room && room.status === 'play' && room.seq < seq && Date.now() - since > 1000) shout(); }, 1500);      // again, until the store has it
  /* The safety net: a board that stays different from the room for three seconds, with nothing under way, takes the room's. */
  let odd = 0;
  setInterval(() => {
    const quiet = room && room.status === 'play' && view() === 'play' && !sending && !owe && !inbox.length;
    odd = quiet && (room.seq > seq || (room.seq === seq && !level())) ? odd + 1 : 0;
    if (odd > 2) { odd = 0; adopt(); }
  }, 1000);
  /* The store is behind this board: the phone that made the last play has a slow or broken connection. The board never goes
     back for that. This phone saves the missing plays instead. */
  setInterval(() => { if (room && room.status === 'play' && room.seq < seq && !sending && !owe && Date.now() - since > 5000) { owe = true; from = room.seq; send(); } }, 1000);
  function adopt(fresh) { key = Rooms.lastKey(room); seq = room.seq; shown.clear(); mark(); tail = []; inbox = []; since = Date.now(); bar(); game.adopt(JSON.parse(JSON.stringify(room.g)), fresh); }
  const took = () => {                                      // a play from another phone is now on this board too
    const e = inbox.shift(); seq = e.n; key = e.k; mark(); keep(e); since = Date.now();
    if (!inbox.length && room && seq === room.seq && !level()) setTimeout(() => { if (room && room.status === 'play' && seq === room.seq && !owe && !sending) adopt(); });
  };
  function did(e) {
    const play = Object.assign({ k: Math.random().toString(36).slice(2, 10) }, e);
    if (!owe) { owe = true; from = seq; } seq++; key = play.k; mark(); keep(play); since = Date.now();
    shout(); send();
  }
  /* Brings the store level with this board: whatever it is missing, from this phone or another, in the order it was played. */
  async function send() {
    if (sending) return; sending = true;
    await null;                                            // plays made in one go travel together
    while (owe && room) {
      const c = code, round = room.round;
      for (let i = 0; stored.seq < from && i < 25 && c === code; i++) await new Promise(f => setTimeout(f, 100));      // the play before ours is probably on its way
      if (c !== code) { sending = false; return; }
      owe = false; const top = seq, last = key, was = JSON.stringify(room.seats); let had = false;
      for (;;) {
        try {
          const r = await Link.change(c, d => {
            const now = Rooms.clean(d); had = false; if (!now || now.round !== round) return null;
            if (now.ev.some(e => e.k === last)) { had = true; return null; }      // it is there: sent by another phone, or only the answer was lost
            const more = tail.filter(x => x.n > now.seq && x.n <= top), key = Rooms.lastKey(now);
            if (shown.get(now.seq) !== key || more.length !== top - now.seq) return null;
            const next = Rooms.play(now, id, round, now.seq, more.map(x => x.e), more[more.length - 1].g, key);
            if (next) next.rev = Math.max(next.rev, room.rev + 1, stored.rev + 1);      // newer than anything a phone has seen
            return next;
          });
          if (c !== code) { sending = false; return; }
          lost = false; const now = r.room && Rooms.clean(r.room); if (now && now.rev > stored.rev) stored = { rev: now.rev, seq: now.seq };
          if (!now) { sending = owe = false; return out('The room has closed.'); }
          if (r.ok) room = now;
          else if (had) { if (!later || now.rev > later.rev) later = now; }
          else { const best = later && later.rev > now.rev ? later : now; owe = false; later = null; sending = false; seq = -1; room.rev = -1; return take(best); }     // somebody was first: theirs counts
          if (JSON.stringify(room.seats) !== was) game.seats();
          break;
        } catch (e) { if (c !== code) { sending = false; return; } lost = true; bar(); await new Promise(f => setTimeout(f, 2000)); }
      }
    }
    sending = false; bar(); if (later) { const r = later; later = null; take(r); }
  }
  /* Waits until the store has every play shown here. */
  async function settled() {
    for (let i = 0; i < 80 && room && room.status === 'play' && (room.seq < seq || sending || owe); i++) { if (!sending && !owe) { owe = true; from = room.seq; send(); } await new Promise(f => setTimeout(f, 150)); }
  }

  /* ---------- who does what ---------- */
  const mine = () => room && Rooms.seatOf(room, id);
  function role(c) {                                       // me, cpu (this phone plays for the computer) or wait (another phone does)
    const s = room && room.seats[c]; if (!s) return 'wait';
    if (s.auto && !s.away) return s.id === id ? 'cpu' : 'wait';      // asked for, and played by their own phone
    if (s.cpu || s.away) return Rooms.driver(room) === mine() ? 'cpu' : 'wait';
    return s.id === id ? 'me' : 'wait';
  }
  function bar() {                                         // the strip under the die: lost connection, or somebody went quiet
    const el = $('stall'), g = room && room.g; let t = '', b = '';
    if (room && room.status === 'play' && g && g.phase !== 'over') {
      const my = mine(), c = game.turn(), won = my && game.place(my), quit = won === 'Gave up';
      if (lost) t = 'No connection. Trying again…';
      else if (my && room.seats[my].away && !won) { t = 'The computer is playing for you.'; b = 'I am back'; }
      else if (c && role(c) === 'wait' && Date.now() - since > QUIET) {
        const s = room.seats[c], quiet = s.cpu || s.away ? Rooms.driver(room) : c;
        if (quiet && quiet !== my) { t = `${room.seats[quiet].name} has gone quiet.`; b = `Let the computer play for ${room.seats[quiet].name}`; el.dataset.c = quiet; }
      }
      if (!t && won) t = quit ? 'You gave up. You can still watch the others.' : `${won === '3rd' ? 'You came 3rd' : `You are the ${won.toLowerCase()}`}. Stay and watch the others finish.`;
    }
    el.hidden = !t; if (el.firstElementChild.textContent !== t) el.firstElementChild.textContent = t;
    const k = el.lastElementChild; k.hidden = !b; if (k.textContent !== b) k.textContent = b;
  }
  setInterval(() => { if (room) bar(); }, 1000);
  $('stall').lastElementChild.onclick = () => { const c = $('stall').dataset.c, at = seq, my = mine(); if (my && room.seats[my].away && !game.place(my)) ask(r => Rooms.back(r, id)); else ask(r => Rooms.away(r, id, c, at)); };

  /* ---------- the Join a Game screen ---------- */
  function pics() {                                        // every house shows a different face, also the empty ones
    const p = { centre: DEFAULT_PICS.centre }, used = new Set([p.centre]), ok = s => stars.some(x => x.id === s) && !used.has(s);
    const put = (c, s) => { p[c] = s; used.add(s); };
    for (const c of COL) { const s = room && room.seats[c]; if (s && ok(s.star)) put(c, s.star); }
    for (const c of COL) if (!p[c]) put(c, ok(DEFAULT_PICS[c]) ? DEFAULT_PICS[c] : stars.find(s => ok(s.id)).id);
    return p;
  }
  const tapped = new Map();                                // switches the host has tapped and the room has yet to hear about
  let okd = null;                                          // the rules this phone last agreed to, to show what changed since
  function draw() {
    if (view() !== 'online') return;
    const inside = !!room; $('on-form').hidden = inside; $('on-room').hidden = !inside;
    $('on-join').disabled = $('on-make').disabled = working; game.frame();
    if (!inside) return;
    const my = mine(), hosting = room.host === id, p = pics(), hostName = host().name, tiles = [...code].map(x => `<i>${x}</i>`).join('');
    if ($('on-code-big').innerHTML !== tiles) $('on-code-big').innerHTML = tiles;
    const focus = document.activeElement?.dataset?.k, others = {};
    for (const c of COL) if (c !== my && Rooms.person(room.seats[c])) others[c] = room.seats[c].name;
    $('on-colour').innerHTML = Settings.colours(COL, my, others, 'sit');
    $('on-seats').innerHTML = COL.map(c => {
      const s = room.seats[c], face = stars.find(x => x.id === p[c]), man = Rooms.person(s), ok = s && Rooms.agreed(room, c);
      const what = !s ? 'Empty seat' : s.cpu ? 'Computer' : s.id === room.host ? 'Host, chooses the rules' : ok ? 'Agreed to the rules' : 'Reading the rules';
      const b = !hosting || c === my ? '' : !s ? `<button type="button" data-k="cpu-${c}">Add the computer</button>` : `<button type="button" data-k="${man ? 'out' : 'cpu'}-${c}" aria-label="Remove ${esc(s.name)}">Remove</button>`;
      return `<div class="pl${s ? '' : ' free'}" data-c="${c}">${Settings.photo(face, c === my ? `data-k="star-${c}"` : '', 'Change your picture')}<div><b>${s ? esc(s.name) + (c === my ? ' (you)' : '') : NAMES[c]}</b><span${man && ok ? ' class="ok"' : ''}>${what}</span>${b}</div></div>`;
    }).join('');
    const okay = Rooms.agreed(room, my), now = Ludo.RULES.filter(k => (tapped.has(k) ? !tapped.get(k) : room.off.includes(k))); if (okay && !hosting) okd = now.slice();
    const moved = hosting || okay || !okd ? [] : Ludo.RULES.filter(k => okd.includes(k) !== now.includes(k));
    Settings.rules($('on-rules'), now, { locked: !hosting, changed: moved });
    const rp = hosting ? 'You choose the rules. Everybody else agrees to them before you start.' : moved.length ? `${hostName} changed the rules. Look again, then agree.` : okay ? `You agreed to these rules. If ${hostName} changes one, you will be asked again.` : `${hostName} chose these rules. Look through them, then agree.`;
    if ($('on-rules-p').textContent !== rp) $('on-rules-p').textContent = rp;
    $('on-agree').hidden = hosting || okay;
    if (focus) document.querySelector(`#on-room [data-k="${focus}"]`)?.focus();
    const m = Rooms.missing(room), slow = COL.filter(c => !Rooms.agreed(room, c)).map(c => room.seats[c].name), who = slow.length > 1 ? slow.slice(0, -1).join(', ') + ' and ' + slow[slow.length - 1] : slow[0];
    $('on-start').hidden = !hosting; $('on-start').disabled = !!m || tapped.size > 0; $('on-see').hidden = hosting || okay;
    const t = !okay ? (moved.length ? 'The rules have changed.' : 'Agree to the rules to play.')
      : m === 'few' ? (hosting ? 'Waiting for someone to join. You can also add the computer.' : 'Waiting for more players.')
      : m === 'opposite' ? 'Two players must sit opposite: red with green, or yellow with blue.'
      : m === 'agree' ? `Waiting for ${who} to agree to the rules.` : hosting ? 'Everybody is ready.' : `Waiting for ${hostName} to start.`;
    if ($('on-wait').textContent !== t) $('on-wait').textContent = t;
  }
  const NAMES = Rooms.NAME;
  const host = () => { const s = room && Object.values(room.seats).find(x => Rooms.person(x) && x.id === room.host); return { mine: !!room && room.host === id, name: s ? s.name : '' }; };
  $('on-colour').onclick = $('on-seats').onclick = e => {
    const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; const [what, c] = k.split('-'); tell('');
    if (what === 'star') return game.pick(c);
    if (what === 'sit') for (const b of $('on-colour').children) b.setAttribute('aria-pressed', b.dataset.v === c);   // shown at once; the room follows
    ask(r => (what === 'sit' ? Rooms.sit(r, id, c) : what === 'out' ? Rooms.remove(r, id, c) : Rooms.computer(r, id, c))).then(draw);
  };
  $('on-rules').onclick = e => {
    const b = e.target.closest('[data-rule]'); if (!b || !room || room.host !== id) return;
    const on = b.getAttribute('aria-checked') !== 'true', k = b.dataset.rule; tell(''); tapped.set(k, on); draw();   // at once here; the room follows
    ask(r => Rooms.rule(r, id, k, on)).then(() => { if (tapped.get(k) === on) tapped.delete(k); draw(); });
  };
  $('on-agree').onclick = () => { const seen = room.off.join(); tell(''); ask(r => Rooms.agree(r, id, seen)).then(ok => { if (ok) $('on-rules-h').scrollIntoView({ block: 'nearest' }); }); };
  $('on-see').onclick = () => $('on-rules-h').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  /* Four painted squares show what is typed; a whole pasted invitation works too. */
  const showCode = () => { const v = $('on-code').value; [...document.querySelectorAll('.code .tiles i')].forEach((t, i) => { t.textContent = v[i] || ''; t.classList.toggle('at', i === v.length); }); };
  $('on-code').oninput = () => { const v = $('on-code').value, inv = /code is ([a-z]{4})/i.exec(v); $('on-code').value = (inv ? inv[1] : v).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); showCode(); };
  showCode();
  $('on-form').onsubmit = e => {
    e.preventDefault(); const c = Rooms.readCode($('on-code').value);
    if (!myName()) { tell('Type your name first.'); return $('on-name').focus(); }
    if (!c) { tell('The code has four letters. Ask your friend for it.'); return $('on-code').focus(); }
    join(c);
  };
  $('on-make').onclick = () => { if (!myName()) { tell('Type your name first.'); return $('on-name').focus(); } make(); };
  $('on-start').onclick = () => ask(r => Rooms.start(r, id));
  $('on-leave').onclick = () => leave();
  $('on-copy').onclick = async () => {
    const t = `Come and play Ghana Ludo with me. Open ${Link.PAGE} then tap Join a Game. The code is ${code}.`;
    try { await navigator.clipboard.writeText(t); $('on-copy').textContent = 'Copied. Paste it in a chat.'; setTimeout(() => { $('on-copy').textContent = 'Copy the invitation'; }, 2500); }
    catch (e) { $('on-inv').hidden = false; $('on-inv').value = t; $('on-inv').select(); }       // not allowed here: let them copy it by hand
  };
  $('on-name').value = store(SPOT + '-name');

  return {
    get on() { return !!room; }, get code() { return code; }, remembered: () => !!store(SPOT), stay: () => tab(''), here: () => !!tab(),
    role, did, took, peek: () => inbox[0], fix: () => { inbox = []; if (!room || room.status !== 'play') return; if (room.seq >= seq) adopt(); else game.poke(); }, resume, draw, leave, pics,
    colours: () => COL.filter(c => room && room.seats[c]), mySeat: mine, seats: () => (room ? room.seats : {}),
    auto: on => ask(r => Rooms.auto(r, id, on)), giveUp: () => settled().then(() => ask(r => Rooms.giveUp(r, id, Math.random().toString(36).slice(2, 10)))),
    off: () => (room ? room.off : []), host, star: s => ask(r => Rooms.star(r, id, s)), again: () => ask(r => Rooms.again(r, id))
  };
}
