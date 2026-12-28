/* What a room is and what may happen to it. No screen and no network in here, so it moves to any server as it is.
   Every action takes a room and returns the changed room, or null when it is not allowed (any more). */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const L = node ? require('./engine.js') : root.Ludo;
  const NAME = { red: 'Red', yellow: 'Yellow', green: 'Green', blue: 'Blue' };
  const FILL = ['red', 'green', 'yellow', 'blue'];         // the second person sits opposite the first
  const KEEP = 30;                                         // how many of the last plays a room remembers
  const LETTERS = 'BCDFGHJKLMNPRSTVWXZ';                   // no vowels: no accidental words, no O or I to misread
  const text = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const code = rnd => Array.from({ length: 4 }, () => LETTERS[Math.floor(rnd() * LETTERS.length)]).join('');
  const readCode = v => { const c = String(v).toUpperCase().replace(/[^A-Z]/g, ''); return c.length === 4 && [...c].every(x => LETTERS.includes(x)) ? c : ''; };
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

  /* Rooms are written by other people's phones: rebuild everything, trust nothing. */
  function cleanGame(g) {
    try {
      const order = g.order.slice(), is = c => order.includes(c);
      if (order.length < 2 || order.length > 4 || new Set(order).size !== order.length || !order.every(c => L.COLOURS.includes(c))) return null;
      if (!int(g.turn, 0, order.length - 1) || !['roll', 'six', 'move', 'count', 'penalty', 'over'].includes(g.phase)) return null;
      if (!(g.die === null || int(g.die, 1, 6)) || g.dice.length > 200 || !g.dice.every(d => int(d, 1, 6)) || !g.spent.every(i => int(i, 0, 3))) return null;
      if (!(g.winner === null || is(g.winner)) || (g.phase === 'over') !== (g.winner !== null)) return null;
      const pieces = {}, owner = {};
      for (const c of order) {
        if (g.pieces[c].length !== 4) return null;
        pieces[c] = g.pieces[c].map(p => { if (p !== null && !(typeof p === 'number' && p >= -1 && p <= L.HOME && typeof L.cellKey(c, p) === 'string')) throw 0; return p; });
        if (g.owner && g.owner[c]) { if (!is(g.owner[c]) || g.owner[c] === c) return null; owner[c] = g.owner[c]; }
      }
      const out = { order, turn: g.turn, pieces, phase: g.phase, die: g.die, dice: g.dice.slice(), spent: g.spent.slice(), winner: g.winner, owner };
      for (const k of ['done', 'out']) if (g[k] && g[k].length) {      // who is home, and who gave up
        if (new Set(g[k]).size !== g[k].length || !g[k].every(c => is(c) && pieces[c].every(p => p === L.HOME || (k === 'out' && p === null)))) return null;
        out[k] = g[k].slice();
      }
      const left = L.playing(out);
      if ((out.done || []).some(c => (out.out || []).includes(c)) || left.some(c => pieces[c].every(p => p === L.HOME))) return null;
      if (g.phase === 'over' ? left.length > 1 || g.winner !== L.ranking(Object.assign({}, out, { winner: null }))[0] : left.length < 2 || !left.includes(order[g.turn])) return null;
      if (L.offList(g.off).length) out.off = L.offList(g.off);
      if ((g.phase === 'count' || g.phase === 'penalty') && !owner[order[g.turn]]) return null;
      return out;
    } catch (e) { return null; }
  }
  function clean(d) {
    if (!d || d.v !== 5 || !d.seats || !['lobby', 'play'].includes(d.status) || !int(d.seq, 0, 1e9) || !int(d.rev, 0, 1e9) || !int(d.round, 0, 1e9)) return null;
    const seats = {};
    for (const c of L.COLOURS) {
      const s = d.seats[c];
      seats[c] = s ? { id: text(s.id, 40), name: text(s.name, 14) || NAME[c], star: text(s.star, 40), cpu: !!s.cpu, away: !!s.away, ok: !!s.ok, auto: !s.cpu && !!s.auto } : null;
    }
    const g = d.status === 'play' ? cleanGame(d.g) : null;
    if (d.status === 'play' && (!g || g.order.some(c => !seats[c]))) return null;
    return { v: 5, off: L.offList(d.off), made: +d.made || 0, rev: d.rev, host: text(d.host, 40), status: d.status, round: d.round, seq: d.seq, seats, g,
      ev: (Array.isArray(d.ev) ? d.ev : []).filter(e => e && int(e.n, 1, 1e9)).slice(-KEEP) };
  }

  const person = s => !!s && !s.cpu && !!s.id;
  const seatOf = (r, id) => L.COLOURS.find(c => person(r.seats[c]) && r.seats[c].id === id) || null;
  const people = r => L.COLOURS.filter(c => person(r.seats[c]));
  /* Whose phone plays for the computer: the first person who is still there. */
  const driver = r => people(r).find(c => !r.seats[c].away) || null;
  const done = r => { r.rev++; return r; };

  const make = (id, name, star, now) => join({ v: 5, off: [], made: now, rev: 0, host: id, status: 'lobby', round: 0, seq: 0, seats: { red: null, yellow: null, green: null, blue: null }, g: null, ev: [] }, id, name, star);
  const taken = (r, star, id) => L.COLOURS.some(c => r.seats[c] && r.seats[c].id !== id && r.seats[c].star === star);
  function join(r, id, name, star) {
    if (seatOf(r, id)) return done(r);                     // coming back
    const c = r.status === 'lobby' && FILL.find(x => !r.seats[x]); if (!c) return null;
    r.seats[c] = { id, name: text(name, 14) || NAME[c], star: star && !taken(r, star, id) ? star : '', cpu: false, away: false, ok: false };
    return done(r);
  }
  const facing = c => L.COLOURS[(L.COLOURS.indexOf(c) + 2) % 4];
  function sit(r, id, c) {                                 // a computer in that seat makes room
    const from = seatOf(r, id); if (r.status !== 'lobby' || !from || !(c in r.seats) || c === from || person(r.seats[c])) return null;
    [r.seats[c], r.seats[from]] = [r.seats[from], r.seats[c]];
    const rest = L.COLOURS.filter(x => x !== c && r.seats[x]), f = facing(c);
    if (rest.length === 1 && rest[0] !== f && r.seats[rest[0]].cpu) { r.seats[f] = r.seats[rest[0]]; r.seats[rest[0]] = null; }   // two players sit opposite
    return done(r);
  }
  function star(r, id, s) { const c = seatOf(r, id); if (r.status !== 'lobby' || !c || taken(r, s, id)) return null; r.seats[c].star = text(s, 40); return done(r); }
  function computer(r, id, c) {                            // the host fills an empty seat, or empties it again
    if (r.status !== 'lobby' || r.host !== id || !(c in r.seats) || person(r.seats[c])) return null;
    r.seats[c] = r.seats[c] ? null : { id: '', name: NAME[c], star: '', cpu: true, away: false, ok: false }; return done(r);
  }
  /* The host chooses the rules, and everybody else has to agree to them. A change asks them all again. */
  function rule(r, id, k, on) {
    if (r.status !== 'lobby' || r.host !== id || !L.RULES.includes(k) || on !== r.off.includes(k)) return null;
    r.off = L.offList(on ? r.off.filter(x => x !== k) : r.off.concat(k));
    for (const c of people(r)) r.seats[c].ok = false;
    return done(r);
  }
  function agree(r, id, seen) {                            // seen: the rules that were on their screen
    const c = seatOf(r, id); if (r.status !== 'lobby' || !c || seen !== r.off.join()) return null;
    r.seats[c].ok = true; return done(r);
  }
  const agreed = (r, c) => !person(r.seats[c]) || r.seats[c].id === r.host || r.seats[c].ok;
  function remove(r, id, c) {                              // somebody who is not coming back must not hold up the table
    if (r.status !== 'lobby' || r.host !== id || !(c in r.seats) || !person(r.seats[c]) || r.seats[c].id === id) return null;
    r.seats[c] = null; return done(r);
  }
  function missing(r) {                                    // '' when the game can start
    const on = L.COLOURS.filter(c => r.seats[c]);
    if (on.length < 2) return 'few';
    return on.length === 2 && Math.abs(L.COLOURS.indexOf(on[0]) - L.COLOURS.indexOf(on[1])) !== 2 ? 'opposite' : on.every(c => agreed(r, c)) ? '' : 'agree';
  }
  function start(r, id, now) {
    if (r.status !== 'lobby' || r.host !== id || missing(r)) return null;
    const k = L.COLOURS.indexOf(seatOf(r, id)), order = [0, 1, 2, 3].map(i => L.COLOURS[(Math.max(0, k) + i) % 4]).filter(c => r.seats[c]);
    r.g = L.newGame(order, r.off); r.status = 'play'; for (const c of people(r)) r.seats[c].auto = false; r.round++; r.at = now; r.ev = []; return done(r);
  }
  const lastKey = r => (r.ev.length ? r.ev[r.ev.length - 1].k : '');
  /* Whose phone acts for a colour: the person there, or the first person present if a computer sits there. */
  const HOLD = 10000, QUIET = 25000, SLACK = 1500;         // Rule 11: ten seconds to count. SLACK: phones and server never agree to the millisecond
  function hand(r, c) {
    const s = r.seats[c]; if (!s) return '';
    const d = s.cpu || s.away ? driver(r) : c; return d ? r.seats[d].id : '';
  }
  const turn = g => (g.phase === 'penalty' ? L.current(g) : L.mover(g));
  /* One play, asked for by a phone and carried out here, on the server's own board. The server throws the die.
     p: {round, base: the play number it follows, after: that play's key, e: {t, k, m, i}} */
  function play(r, id, p, now, die) {
    if (r.status !== 'play' || !p || !p.e || typeof p.e !== 'object' || !seatOf(r, id)) return null;
    const key = String(p.e.k); if (!/^[a-z0-9]{4,12}$/.test(key)) return null;
    if (r.ev.some(x => x.k === key)) return r;              // it did arrive, only the answer was lost
    if (r.round !== p.round || r.seq !== p.base || p.after !== lastKey(r)) return null;
    const g = r.g, t = p.e.t, e = { t, k: key }, mine = c => hand(r, c) === id, at = v => Number.isInteger(v) ? v : -1;
    try {
      if (t === 'roll') { if (!['roll', 'six'].includes(g.phase) || !mine(L.current(g))) return null; e.d = die(); L.roll(g, e.d); }
      else if (t === 'stop') { if (g.phase !== 'six' || !mine(L.current(g))) return null; L.countNow(g); }
      else if (t === 'move') {
        if (!['move', 'count'].includes(g.phase) || !mine(L.mover(g)) || !Array.isArray(p.e.m)) return null;
        const tag = x => [x.piece, x.die, x.to, x.kind, +x.cut, +x.raid, +x.past], m = L.allMoves(g).find(x => String(tag(x)) === String(p.e.m)); if (!m) return null;
        e.m = tag(m); L.applyMove(g, m);
      }
      else if (t === 'skip') { if (!mine(L.mover(g))) return null; L.skipMove(g); }
      else if (t === 'forget') { if (g.phase !== 'count' || !mine(g.order[L.nextSeat(g)]) || now - r.at < HOLD - SLACK) return null; L.forget(g); }
      else if (t === 'punish') { if (g.phase !== 'penalty' || !mine(L.current(g))) return null; e.i = p.e.i === null ? null : at(p.e.i); L.punish(g, e.i); }
      else return null;
    } catch (x) { return null; }                           // the engine says no
    return happened(r, e, now);
  }
  function happened(r, e, now) { r.seq++; r.at = now; r.ev = r.ev.concat(Object.assign(e, { n: r.seq })).slice(-KEEP); return done(r); }
  function away(r, id, seq, now) {                         // the one everybody waits for went quiet: the computer takes over for now
    if (r.status !== 'play' || r.seq !== seq || !seatOf(r, id) || now - r.at < QUIET - SLACK || r.g.phase === 'over') return null;
    const c = L.COLOURS.find(x => person(r.seats[x]) && r.seats[x].id === hand(r, turn(r.g))); if (!c || r.seats[c].id === id || r.seats[c].away) return null;
    r.seats[c].away = true; return done(r);
  }
  function back(r, id) { const c = seatOf(r, id); if (!c) return null; r.seats[c].away = false; return done(r); }
  function auto(r, id, on) {                               // the computer plays for you, on your own phone, until you take over again
    const c = seatOf(r, id); if (r.status !== 'play' || !c || !L.playing(r.g).includes(c) || r.seats[c].auto === on) return null;
    r.seats[c].auto = on; r.seats[c].away = false; return done(r);
  }
  function giveUp(r, id, key, now) {                            // counts as a play, so every board does it in the same order
    const c = seatOf(r, id); if (r.status !== 'play' || !c || r.g.phase === 'over' || !L.playing(r.g).includes(c)) return null;
    L.giveUp(r.g, c); r.seats[c].auto = false; return happened(r, { t: 'quit', c, k: key }, now);
  }
  function again(r, id) {
    if (r.status !== 'play' || r.g.phase !== 'over' || !seatOf(r, id)) return null;
    r.status = 'lobby'; r.g = null; r.ev = [];
    if (!people(r).some(c => r.seats[c].id === r.host)) r.host = id;
    return done(r);
  }
  function leave(r, id) {
    const c = seatOf(r, id); if (!c) return null;
    r.seats[c] = r.status === 'play' ? { id: '', name: r.seats[c].name, star: r.seats[c].star, cpu: true, away: false, ok: false } : null;
    const rest = people(r); if (!rest.length) return { gone: true };
    if (r.host === id) r.host = r.seats[driver(r) || rest[0]].id;
    return done(r);
  }

  /* Everything a phone may ask for, by name. The server calls this with its own copy of the room. */
  function act(r, id, what, a, now, die, key) {
    const c = L.COLOURS.includes(a.c) ? a.c : '', on = a.on === true;
    switch (what) {
      case 'make': return r ? null : make(id, a.name, a.star, now);
      case 'join': return r && join(r, id, a.name, a.star);
      case 'back': return r && back(r, id);
      case 'leave': return r && leave(r, id);
      case 'sit': return r && c ? sit(r, id, c) : null;
      case 'star': return r && star(r, id, text(a.star, 40));
      case 'computer': return r && c ? computer(r, id, c) : null;
      case 'remove': return r && c ? remove(r, id, c) : null;
      case 'rule': return r && rule(r, id, a.k, on);
      case 'agree': return r && agree(r, id, a.seen);
      case 'start': return r && start(r, id, now);
      case 'again': return r && again(r, id);
      case 'auto': return r && auto(r, id, on);
      case 'away': return r && away(r, id, a.seq, now);
      case 'giveUp': return r && giveUp(r, id, key, now);
      case 'play': return r && play(r, id, a.play, now, die);
      default: return null;
    }
  }

  const api = { act, lastKey, NAME, code, readCode, clean, cleanGame, seatOf, person, people, driver, make, join, sit, star, computer, rule, agree, agreed, remove, missing, start, play, away, back, auto, giveUp, again, leave };
  if (node) module.exports = api; else root.Rooms = api;
})(typeof self !== 'undefined' ? self : this);
