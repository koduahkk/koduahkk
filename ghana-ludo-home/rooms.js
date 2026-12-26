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
      if ((g.phase === 'count' || g.phase === 'penalty') && !owner[order[g.turn]]) return null;
      return out;
    } catch (e) { return null; }
  }
  function clean(d) {
    if (!d || d.v !== 1 || !d.seats || !['lobby', 'play'].includes(d.status) || !int(d.seq, 0, 1e9) || !int(d.rev, 0, 1e9) || !int(d.round, 0, 1e9)) return null;
    const seats = {};
    for (const c of L.COLOURS) {
      const s = d.seats[c];
      seats[c] = s ? { id: text(s.id, 40), name: text(s.name, 14) || NAME[c], star: text(s.star, 40), cpu: !!s.cpu, away: !!s.away } : null;
    }
    const g = d.status === 'play' ? cleanGame(d.g) : null;
    if (d.status === 'play' && (!g || g.order.some(c => !seats[c]))) return null;
    return { v: 1, made: +d.made || 0, rev: d.rev, host: text(d.host, 40), status: d.status, round: d.round, seq: d.seq, seats, g,
      ev: (Array.isArray(d.ev) ? d.ev : []).filter(e => e && int(e.n, 1, 1e9)).slice(-KEEP) };
  }

  const person = s => !!s && !s.cpu && !!s.id;
  const seatOf = (r, id) => L.COLOURS.find(c => person(r.seats[c]) && r.seats[c].id === id) || null;
  const people = r => L.COLOURS.filter(c => person(r.seats[c]));
  /* Whose phone plays for the computer: the first person who is still there. */
  const driver = r => people(r).find(c => !r.seats[c].away) || null;
  const done = r => { r.rev++; return r; };

  const make = (id, name, star, now) => join({ v: 1, made: now, rev: 0, host: id, status: 'lobby', round: 0, seq: 0, seats: { red: null, yellow: null, green: null, blue: null }, g: null, ev: [] }, id, name, star);
  const taken = (r, star, id) => L.COLOURS.some(c => r.seats[c] && r.seats[c].id !== id && r.seats[c].star === star);
  function join(r, id, name, star) {
    if (seatOf(r, id)) return done(r);                     // coming back
    const c = r.status === 'lobby' && FILL.find(x => !r.seats[x]); if (!c) return null;
    r.seats[c] = { id, name: text(name, 14) || NAME[c], star: star && !taken(r, star, id) ? star : '', cpu: false, away: false };
    return done(r);
  }
  function sit(r, id, c) {
    const from = seatOf(r, id); if (r.status !== 'lobby' || !from || !(c in r.seats) || r.seats[c]) return null;
    r.seats[c] = r.seats[from]; r.seats[from] = null; return done(r);
  }
  function star(r, id, s) { const c = seatOf(r, id); if (r.status !== 'lobby' || !c || taken(r, s, id)) return null; r.seats[c].star = text(s, 40); return done(r); }
  function computer(r, id, c) {                            // the host fills an empty seat, or empties it again
    if (r.status !== 'lobby' || r.host !== id || !(c in r.seats) || person(r.seats[c])) return null;
    r.seats[c] = r.seats[c] ? null : { id: '', name: NAME[c], star: '', cpu: true, away: false }; return done(r);
  }
  function missing(r) {                                    // '' when the game can start
    const on = L.COLOURS.filter(c => r.seats[c]);
    if (on.length < 2) return 'few';
    return on.length === 2 && Math.abs(L.COLOURS.indexOf(on[0]) - L.COLOURS.indexOf(on[1])) !== 2 ? 'opposite' : '';
  }
  function start(r, id) {
    if (r.status !== 'lobby' || r.host !== id || missing(r)) return null;
    const k = L.COLOURS.indexOf(seatOf(r, id)), order = [0, 1, 2, 3].map(i => L.COLOURS[(Math.max(0, k) + i) % 4]).filter(c => r.seats[c]);
    r.g = L.newGame(order); r.status = 'play'; r.round++; r.ev = []; return done(r);
  }
  /* Plays made on one phone, on top of play number `base`. Anything that came in first wins. */
  const lastKey = r => (r.ev.length ? r.ev[r.ev.length - 1].k : '');
  function play(r, id, round, base, evs, g, after) {       // after: the key of the play these follow, if known
    if (r.status !== 'play' || r.round !== round || r.seq !== base || !seatOf(r, id)) return null;
    if (after !== undefined && after !== lastKey(r)) return null;
    r.ev = r.ev.concat(evs.map((e, i) => Object.assign({}, e, { n: base + i + 1 }))).slice(-KEEP);
    r.seq += evs.length; r.g = g; return done(r);
  }
  function away(r, id, c, seq) {                           // someone went quiet: the computer takes over for now
    if (r.status !== 'play' || r.seq !== seq || !seatOf(r, id) || !person(r.seats[c]) || r.seats[c].id === id || r.seats[c].away) return null;
    r.seats[c].away = true; return done(r);
  }
  function back(r, id) { const c = seatOf(r, id); if (!c) return null; r.seats[c].away = false; return done(r); }
  function again(r, id) {
    if (r.status !== 'play' || r.g.phase !== 'over' || !seatOf(r, id)) return null;
    r.status = 'lobby'; r.g = null; r.ev = [];
    if (!people(r).some(c => r.seats[c].id === r.host)) r.host = id;
    return done(r);
  }
  function leave(r, id) {
    const c = seatOf(r, id); if (!c) return null;
    r.seats[c] = r.status === 'play' ? { id: '', name: r.seats[c].name, star: r.seats[c].star, cpu: true, away: false } : null;
    const rest = people(r); if (!rest.length) return { gone: true };
    if (r.host === id) r.host = r.seats[driver(r) || rest[0]].id;
    return done(r);
  }

  const api = { lastKey, NAME, code, readCode, clean, cleanGame, seatOf, person, people, driver, make, join, sit, star, computer, missing, start, play, away, back, again, leave };
  if (node) module.exports = api; else root.Rooms = api;
})(typeof self !== 'undefined' ? self : this);
