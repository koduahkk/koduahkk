/* Ghana Ludo rules engine. No drawing in here: only the board, the dice and the rules.
   Rule numbers match the document "Ghanaian Ludo: The Complete Rules".
   To add a rule: change legalMoves() (what may be played) or applyMove() (what happens). */
(function (root) {
  'use strict';

  // Rule 3: this is the order round the board, clockwise. Red faces green, yellow faces blue.
  const COLOURS = ['red', 'yellow', 'green', 'blue'];

  /* The 52 outer squares as [column, row], clockwise, starting on green's start square (left arm). */
  const TRACK = [];
  const run = (c, r, dc, dr, n) => { for (let i = 0; i < n; i++) TRACK.push([c + dc * i, r + dr * i]); };
  run(1, 6, 1, 0, 5); run(6, 5, 0, -1, 6); run(7, 0, 0, 0, 1);
  run(8, 0, 0, 1, 6); run(9, 6, 1, 0, 6); run(14, 7, 0, 0, 1);
  run(14, 8, -1, 0, 6); run(8, 9, 0, 1, 6); run(7, 14, 0, 0, 1);
  run(6, 14, 0, -1, 6); run(5, 8, -1, 0, 6); run(0, 7, 0, 0, 1); run(0, 6, 0, 0, 1);

  // Clockwise from the left arm: green, blue, red, yellow.
  const START = { green: 0, blue: 13, red: 26, yellow: 39 };
  const LANE = {
    green: [1, 2, 3, 4, 5].map(i => [i, 7]), blue: [1, 2, 3, 4, 5].map(i => [7, i]),
    red: [13, 12, 11, 10, 9].map(i => [i, 7]), yellow: [13, 12, 11, 10, 9].map(i => [7, i])
  };

  /* A piece is one number, counted from its own start square:
       null = in the house, 0..50 = outer track, 51..55 = own coloured lane, 56 = home.
     Below 0 = it was moved back behind its own start and must come round again.
     In a rival's lane (Rule 10) it is the rival's turning square less a tenth per step inside,
     so 24 is the turning square and 23.8 is two squares up that lane. */
  const LAST = 50, HOME = 56;
  const mod = n => ((n % 52) + 52) % 52;
  const onTrack = p => Number.isInteger(p) && p <= LAST;
  const inPlay = p => p !== null && p < HOME;
  const gate = p => Math.ceil(p), depth = p => Math.round((gate(p) - p) * 10);
  const inside = (gatePos, steps) => (steps ? Math.round(gatePos * 10 - steps) / 10 : gatePos);
  const laneAt = (colour, p) => COLOURS.find(c => mod(START[c] + LAST) === mod(START[colour] + p));
  function cellKey(colour, p) {
    if (p === null) return null;
    if (p >= HOME) return 'home-' + colour;
    if (!Number.isInteger(p)) return LANE[laneAt(colour, gate(p))][depth(p) - 1].join();
    return (onTrack(p) ? TRACK[mod(START[colour] + p)] : LANE[colour][p - LAST - 1]).join();
  }

  /* Rule 9: for each side square of an arm, the middle square and the far side of the same row. */
  const ROW = {};
  for (let i = 0; i < 6; i++) for (const e of [i, 14 - i]) {
    const pair = (a, mid, b) => { ROW[a] = { mid, far: b }; ROW[b] = { mid, far: a }; };
    pair(`${e},6`, `${e},7`, `${e},8`);
    pair(`6,${e}`, `7,${e}`, `8,${e}`);
  }
  const TRACK_INDEX = {};
  TRACK.forEach((c, i) => { TRACK_INDEX[c.join()] = i; });

  function newGame(colours) {
    if (colours.length < 2 || colours.length > 4) throw new Error('Ludo takes 2 to 4 players');
    if (colours.length === 2 && Math.abs(COLOURS.indexOf(colours[0]) - COLOURS.indexOf(colours[1])) !== 2)
      throw new Error('Two players must sit opposite each other');
    const pieces = {};
    colours.forEach(c => { pieces[c] = [null, null, null, null]; });
    return { order: colours.slice(), turn: 0, pieces, phase: 'roll', die: null, winner: null, owner: {} };
  }
  const current = g => g.order[g.turn];
  // Rule 11: while a Laborer's roll is being counted, the Owner is the one who moves
  const mover = g => (g.phase === 'count' ? g.owner[current(g)] : current(g));

  /* Who stands on every square: key -> {colour, n}. Leaves out one piece if asked. */
  function occupancy(g, skipColour, skipIndex) {
    const at = {};
    for (const colour of g.order) g.pieces[colour].forEach((p, i) => {
      if (!inPlay(p) || (colour === skipColour && i === skipIndex)) return;
      const k = cellKey(colour, p);
      (at[k] = at[k] || { colour, n: 0 }).n++;
    });
    return at;
  }

  /* Every way a piece can walk `die` squares: the squares it touches, in order. */
  function routes(colour, p, die) {
    const out = [], steps = n => Array.from({ length: n }, (_, i) => i + 1);
    const foreign = !Number.isInteger(p), g = foreign ? gate(p) : p, d = foreign ? depth(p) : 0;
    for (const dir of [1, -1]) {
      if (dir < 0 && foreign && die <= d) continue;      // still walking out: same as forward
      out.push({ dir, path: steps(die).map(s => (s <= d ? inside(g, d - s) : g + dir * (s - d))) });
    }
    if (foreign) {                                       // Rule 10, already in a rival's lane: go deeper to kick
      if (d + die <= 5) out.push({ dir: 1, raid: laneAt(colour, g), path: steps(die).map(s => inside(g, d + s)) });
      return out;
    }
    if (p > LAST) return out;
    for (const dir of [1, -1]) for (let a = dir > 0 ? 0 : 1; a < die; a++) {   // Rule 10: turn into a rival's lane
      const t = p + dir * a, host = t <= LAST && laneAt(colour, t);
      if (host && host !== colour && die - a <= 5)
        out.push({ dir, raid: host, path: steps(die).map(s => (s <= a ? p + dir * s : inside(t, s - a))) });
    }
    return out;
  }

  /* All plays for one die. kind: enter | forward | back; `cut` marks a shortcut kick, `raid` a home kick;
     `optional` marks kicks a player may decline (Rules 8, 9 and 10 say "may" and "can"). */
  function legalMoves(g, colour, die) {
    const moves = [], seen = new Set();
    g.pieces[colour].forEach((p, i) => {
      if (p === HOME) return;
      const at = occupancy(g, colour, i);
      const tower = k => at[k] && at[k].n >= 2;
      const enemy = k => at[k] && at[k].colour !== colour;
      const add = m => {
        const key = [p, m.kind, m.to, m.cut].join();     // stacked pieces give the same play once
        if (seen.has(key)) return;
        seen.add(key); moves.push(Object.assign({ piece: i, from: p, kicks: false, cut: false, raid: false, optional: false }, m));
      };

      if (p === null) {                                  // Rule 4: a six brings a piece out
        const k = cellKey(colour, 0);
        if (die === 6 && !(enemy(k) && tower(k))) add({ kind: 'enter', to: 0, path: [0], kicks: !!enemy(k) });
        return;
      }

      for (const { dir, raid, path } of routes(colour, p, die)) {
        const land = path[die - 1], kind = dir > 0 ? 'forward' : 'back';
        if (land > HOME) continue;                       // home needs the exact count
        if (path.slice(0, -1).some(s => tower(cellKey(colour, s)))) continue;   // Rule 6: nobody passes a tower
        const k = cellKey(colour, land);
        if (enemy(k) && tower(k)) continue;              // Rule 6: a tower cannot be kicked
        if (raid) {                                      // Rule 10: only onto the lane owner's own piece
          if (enemy(k) && at[k].colour === raid) add({ kind, to: land, path, kicks: true, raid: true, optional: true });
          continue;
        }
        if (dir > 0 || enemy(k)) add({ kind, to: land, path, kicks: !!enemy(k), optional: dir < 0 });   // Rules 7, 8

        const row = onTrack(land) && ROW[k];             // Rule 9: cut across the empty middle square
        if (row && !enemy(k) && !at[row.mid] && enemy(row.far) && !tower(row.far)) {
          let d = mod(TRACK_INDEX[row.far] - TRACK_INDEX[k]);
          if (d > 26) d -= 52;
          let to = land + d;
          if (to > LAST) to -= 52;                       // cut past the own home turning: one more lap
          add({ kind, to, path, kicks: true, cut: true, optional: true });
        }
      }
    });
    return moves;
  }

  /* Rule 2: one roll a turn; a six earns another. */
  function roll(g, die) {
    if (g.phase !== 'roll' && g.phase !== 'extra') throw new Error('Not time to roll');
    g.die = die;
    const me = current(g);
    if (die === 6) delete g.owner[me];                   // Rule 11: a six sets the Laborer free
    if (g.owner[me]) {
      const count = legalMoves(g, g.owner[me], die);
      if (count.length) g.phase = 'count'; else nextTurn(g);
      return count;
    }
    const moves = legalMoves(g, me, die);
    if (moves.length) g.phase = 'move'; else afterMove(g);
    return moves;
  }
  function afterMove(g) {
    if (g.die === 6) g.phase = 'extra'; else nextTurn(g);
  }
  function nextTurn(g) { g.turn = (g.turn + 1) % g.order.length; g.phase = 'roll'; g.die = null; }

  const canSkip = moves => moves.length > 0 && moves.every(m => m.optional);
  const moving = g => g.phase === 'move' || g.phase === 'count';
  function skipMove(g) {
    if (!moving(g) || !canSkip(legalMoves(g, mover(g), g.die))) throw new Error('You must move');
    afterMove(g);
  }
  function declineExtra(g) {                             // Rule 2: the extra roll is optional
    if (g.phase !== 'extra') throw new Error('No extra roll to decline');
    nextTurn(g);
  }

  /* Rule 11: the Owner did not count the roll in time. The Laborer may kick one of the Owner's pieces home. */
  function forget(g) {
    if (g.phase !== 'count') throw new Error('Nothing to forget');
    g.phase = 'penalty';
  }
  const penaltyPieces = g => g.pieces[g.owner[current(g)]].map((p, i) => (inPlay(p) ? i : -1)).filter(i => i >= 0);
  function punish(g, piece) {                            // null: let it go
    if (g.phase !== 'penalty' || (piece !== null && !penaltyPieces(g).includes(piece))) throw new Error('Not allowed');
    if (piece !== null) g.pieces[g.owner[current(g)]][piece] = null;
    nextTurn(g);
  }

  /* Plays a move from legalMoves(); returns what happened. */
  function applyMove(g, m) {
    const colour = mover(g);
    if (!moving(g) || !legalMoves(g, colour, g.die).some(x => x.piece === m.piece && x.to === m.to && x.kind === m.kind && x.cut === m.cut))
      throw new Error('Not a legal move');
    const k = cellKey(colour, m.to), out = { kicked: null, laborer: null, home: false, won: false, tower: false };
    for (const c of g.order) if (c !== colour) g.pieces[c].forEach((p, i) => {
      if (inPlay(p) && cellKey(c, p) === k) { g.pieces[c][i] = null; out.kicked = { colour: c, piece: i }; }  // Rule 7
    });
    if (out.kicked && !g.pieces[out.kicked.colour].some(inPlay)) {      // Rule 11: last piece on the field kicked
      g.owner[out.kicked.colour] = colour; out.laborer = out.kicked.colour;
    }
    g.pieces[colour][m.piece] = m.to;
    out.home = m.to === HOME;
    const here = occupancy(g)[k];
    out.tower = !!here && here.n >= 2;
    if (g.pieces[colour].every(p => p === HOME)) {       // Rule 1
      g.winner = colour; g.phase = 'over'; out.won = true;
    } else afterMove(g);
    return out;
  }

  /* Computer player: scores every play and takes the best. Returns null to decline an optional kick.
     Friendly runs for home and keeps out of trouble; fierce hunts for kicks (stronger, longer games). */
  function chooseMove(g, fierce = false) {
    const colour = mover(g), moves = legalMoves(g, colour, g.die);
    const risk = (state, p) => {                         // enemy pieces 1-6 squares away in either direction
      if (!onTrack(p)) return 0;
      const at = occupancy(state), here = at[cellKey(colour, p)];
      if (here && here.n >= 2) return 0;
      const i = mod(START[colour] + p);
      let n = 0;
      for (let d = 1; d <= 6; d++) for (const s of [d, -d]) {
        const o = at[TRACK[mod(i + s)].join()];
        if (o && o.colour !== colour) n += s < 0 ? 1 : 0.7;
      }
      return n;
    };
    const danger = s => s.pieces[colour].reduce((t, p) => t + risk(s, p) * (12 + Math.max(0, p || 0) * 0.6), 0) * (fierce ? 0.35 : 1.5);
    const worth = p => (p === null ? 0 : fierce ? 14 + Math.max(-20, p) : 14 + p * 2);
    let best = null, top = -Infinity;
    for (const m of moves) {
      const copy = JSON.parse(JSON.stringify(g));
      let score = danger(g);
      const res = applyMove(copy, m);
      score += worth(m.to) - worth(m.from) - danger(copy);
      if (res.kicked) { const w = worth(g.pieces[res.kicked.colour][res.kicked.piece]); score += fierce ? 20 + w : 0.2 * w; }
      if (res.laborer) score += 10;
      if (res.home) score += 25;
      if (res.tower) score += 8;
      if (m.kind === 'enter') score += 12;
      if (score > top) { top = score; best = m; }
    }
    return canSkip(moves) && top < 0 ? null : best;
  }

  const api = { COLOURS, TRACK, START, LANE, HOME, LAST, ROW, newGame, current, cellKey, onTrack, inPlay, occupancy,
    legalMoves, roll, applyMove, skipMove, declineExtra, canSkip, chooseMove, mover, forget, penaltyPieces, punish };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Ludo = api;
})(typeof self !== 'undefined' ? self : this);
