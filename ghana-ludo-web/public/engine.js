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
     -1 = the one square behind its start on the same side of the arm: it must come round again.
     Further back than that it is on the far side of its own arm, so it counts as 44..50 (Rule 13).
     In a rival's lane (Rule 10) it is the rival's turning square less a tenth per step inside,
     so 24 is the turning square and 23.8 is two squares up that lane. */
  const LAST = 50, HOME = 56;
  const mod = n => ((n % 52) + 52) % 52;
  const onTrack = p => Number.isInteger(p) && p <= LAST;
  const inPlay = p => p !== null && p < HOME;
  const gate = p => Math.ceil(p), depth = p => Math.round((gate(p) - p) * 10);
  const inside = (gatePos, steps) => (steps ? Math.round(gatePos * 10 - steps) / 10 : gatePos);
  const laneAt = (colour, p) => COLOURS.find(c => mod(START[c] + LAST) === mod(START[colour] + p));
  const settle = p => (p < -1 ? Math.round((p + 52) * 10) / 10 : p);          // Rule 13: the lazy way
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

  /* Rules a table may switch off. g.off lists them, and is not there at all when every rule is on.
     The heaven way is a shortcut kick too, so it goes with the side kick. */
  const RULES = ['home', 'laborer', 'back', 'side'];
  const offList = v => RULES.filter(r => Array.isArray(v) && v.includes(r));
  const isOff = (g, rule) => !!g.off && g.off.includes(rule);
  const banned = (g, m) => !!g.off && ((m.raid && isOff(g, 'home')) || (m.kind === 'back' && isOff(g, 'back')) || (m.cut && isOff(g, 'side')));

  function newGame(colours, off) {
    if (colours.length < 2 || colours.length > 4) throw new Error('Ludo takes 2 to 4 players');
    if (colours.length === 2 && Math.abs(COLOURS.indexOf(colours[0]) - COLOURS.indexOf(colours[1])) !== 2)
      throw new Error('Two players must sit opposite each other');
    const pieces = {};
    colours.forEach(c => { pieces[c] = [null, null, null, null]; });
    const g = { order: colours.slice(), turn: 0, pieces, phase: 'roll', die: null, dice: [], spent: [], winner: null, owner: {} };
    if (offList(off).length) g.off = offList(off);
    return g;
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
    if (p + die > LAST && p >= 0)                        // Rule 13: past the own lane, only to kick
      out.push({ dir: 1, past: true, path: steps(die).map(s => (p + s > LAST ? p + s - 52 : p + s)) });
    for (const dir of [1, -1]) for (let a = dir > 0 ? 0 : 1; a < die; a++) {   // Rule 10: turn into a rival's lane
      const t = p + dir * a, host = t <= LAST && laneAt(colour, t);
      if (host && host !== colour && die - a <= 5)
        out.push({ dir, raid: host, path: steps(die).map(s => (s <= a ? p + dir * s : inside(t, s - a))) });
    }
    return out;
  }

  /* All plays for one die. kind: enter | forward | back; `cut` marks a shortcut kick, `raid` a home kick;
     `optional` marks kicks a player may decline (Rules 8, 9 and 10 say "may" and "can"). */
  function legalMoves(g, colour, die, resting = []) {
    const moves = [], seen = new Set();
    g.pieces[colour].forEach((p, i) => {
      if (p === HOME || resting.includes(i)) return;
      const at = occupancy(g, colour, i);
      const tower = k => at[k] && at[k].n >= 2;
      const enemy = k => at[k] && at[k].colour !== colour;
      const add = m => {
        if (banned(g, m)) return;
        const key = [p, m.kind, m.to, m.cut, m.past].join();     // stacked pieces give the same play once
        if (seen.has(key)) return;
        seen.add(key); moves.push(Object.assign({ piece: i, from: p, kicks: false, cut: false, raid: false, past: false, optional: false, die, dice: [die] }, m));
      };

      if (p === null) {                                  // Rule 4: a six brings a piece out
        const k = cellKey(colour, 0);
        if (die !== 6 || (enemy(k) && tower(k))) return;
        add({ kind: 'enter', to: 0, path: [0], kicks: !!enemy(k) });
        const row = ROW[k];                              // Rule 18, the heaven way: out and straight across the arm
        if (!enemy(k) && !at[row.mid] && enemy(row.far) && !tower(row.far))
          add({ kind: 'enter', to: settle(mod(TRACK_INDEX[row.far] - TRACK_INDEX[k]) - 52), path: [0], kicks: true, cut: true, optional: true });
        return;
      }

      for (const { dir, raid, past, path } of routes(colour, p, die)) {
        const land = path[die - 1], kind = dir > 0 ? 'forward' : 'back';
        if (land > HOME) continue;                       // home needs the exact count
        if (path.slice(0, -1).some(s => tower(cellKey(colour, s)))) continue;   // Rule 6: nobody passes a tower
        const k = cellKey(colour, land);
        if (enemy(k) && tower(k)) continue;              // Rule 6: a tower cannot be kicked
        if (raid) {                                      // Rule 10: only onto the lane owner's own piece
          if (enemy(k) && at[k].colour === raid) add({ kind, to: settle(land), path, kicks: true, raid: true, optional: true });
          continue;
        }
        const special = dir < 0 || !!past;               // these ways of counting are only for kicking
        if (!special || enemy(k)) add({ kind, to: settle(land), path, past: !!past, kicks: !!enemy(k), optional: special });   // Rules 7, 8, 13

        const row = onTrack(land) && ROW[k];             // Rule 9: cut across the empty middle square
        if (row && !enemy(k) && !at[row.mid] && enemy(row.far) && !tower(row.far)) {
          let d = mod(TRACK_INDEX[row.far] - TRACK_INDEX[k]);
          if (d > 26) d -= 52;
          let to = land + d;
          if (to > LAST) to -= 52;                       // cut past the own home turning: one more lap
          add({ kind, to: settle(to), path, past: !!past, kicks: true, cut: true, optional: true });
        }
      }
    });
    return moves;
  }

  /* Every play open now, for all the rolls still to be counted. They may be counted in any order,
     but every number must be counted: a play that leaves one stuck is not allowed. */
  function allMoves(g) {
    const seen = new Set();
    return rawMoves(g).filter(m => leavesRoom(g, m, seen));
  }
  /* The kicks that rule takes away, so that the player can be told why. */
  function blockedKicks(g) {
    const seen = new Set(), raw = rawMoves(g).filter(m => m.kicks), ok = raw.map(m => leavesRoom(g, m, seen));
    return raw.filter((m, i) => !ok[i]);
  }
  function leavesRoom(g, m, seen) {
    if (g.dice.length === m.dice.length) return true;
    const next = copyOf(g); place(next, m);
    return countable(next, seen);
  }
  function rawMoves(g) {
    const who = mover(g);                                                // g.spent: pieces that kicked rest until the next turn
    const single = [...new Set(g.dice)].flatMap(d => legalMoves(g, who, d, g.spent));
    const sixes = g.dice.filter(d => d === 6), other = g.dice.find(d => d !== 6), joined = [];
    for (let k = 1; k <= sixes.length; k++) {                            // sixes and the last roll may join up, to kick
      const six = sixes.slice(0, k);
      if (k > 1) joined.push(six);
      if (other) joined.push(six.concat(other));
    }
    return single.concat(joined.flatMap(set => legalMoves(g, who, set.reduce((a, b) => a + b), g.spent)
      .filter(m => m.kicks).map(m => Object.assign(m, { dice: set, optional: true }))));
  }

  const left = (g, m) => { const d = g.dice.slice(); m.dice.forEach(x => d.splice(d.indexOf(x), 1)); return d; };

  /* Can every roll be counted, in some order, with some pieces? If not, the player has played too much. */
  const canCountAll = g => countable(copyOf(g), new Set());
  function countable(s, stuck) {                         // stuck: positions already found to have no way out
    if (!s.dice.length) return true;
    const key = JSON.stringify([s.pieces, s.dice, s.spent]);
    if (stuck.has(key)) return false;
    if (rawMoves(s).some(m => { const next = copyOf(s); place(next, m); return countable(next, stuck); })) return true;
    stuck.add(key); return false;
  }
  const copyOf = g => JSON.parse(JSON.stringify(g));

  /* Rules 2 and 12: one roll a turn. After a six the player rolls again before counting it,
     or counts it at once and gives up the extra roll. */
  function roll(g, die) {
    if (g.phase !== 'roll' && g.phase !== 'six') throw new Error('Not time to roll');
    const me = current(g);
    g.die = die; g.dice.push(die);
    if (die === 6) {
      delete g.owner[me];                                // Rule 11: a six sets the Laborer free
      g.phase = 'six';
      return allMoves(g);
    }
    if (g.owner[me]) {
      const count = legalMoves(g, g.owner[me], die);
      if (count.length) g.phase = 'count'; else nextTurn(g);
      return count;
    }
    return countNow(g);
  }
  function countNow(g) {                                 // stop rolling and start counting: all of it, or nothing
    if (canCountAll(g)) return keepCounting(g);
    nextTurn(g);
    return [];
  }
  function keepCounting(g) {
    const moves = allMoves(g);
    if (moves.length) g.phase = 'move'; else nextTurn(g);
    return moves;
  }
  /* g.done lists who has all four home, first to last. It is not there until somebody has. */
  /* g.out lists who gave up, first to last. Same there. */
  const isDone = (g, c) => (!!g.done && g.done.includes(c)) || (!!g.out && g.out.includes(c));
  const playing = g => g.order.filter(c => !isDone(g, c));
  function nextSeat(g) { let t = g.turn; do t = (t + 1) % g.order.length; while (isDone(g, g.order[t]) && t !== g.turn); return t; }
  /* Everybody's place: those who are home in the order they came, then the rest, then those who gave up: the first to go is last. */
  const ranking = g => { const d = g.done || (g.winner ? [g.winner] : []); const o = g.out || []; return d.concat(g.order.filter(c => !d.includes(c) && !o.includes(c)), o.slice().reverse()); };
  /* Somebody gives up, at any moment of the game. Their pieces leave the field and the others play on. */
  function giveUp(g, c) {
    if (g.phase === 'over' || !g.order.includes(c) || isDone(g, c)) throw new Error('Not playing');
    const me = current(g), theirs = c === me || ((g.phase === 'count' || g.phase === 'penalty') && g.owner[me] === c);
    (g.out = g.out || []).push(c);
    g.pieces[c] = g.pieces[c].map(p => (p === HOME ? HOME : null));
    for (const k of g.order) if (k === c || g.owner[k] === c) delete g.owner[k];       // nobody works for them, or they for nobody
    if (playing(g).length < 2) { g.winner = ranking(g)[0]; g.phase = 'over'; }
    else if (theirs || (moving(g) && !allMoves(g).length)) nextTurn(g);
  }
  function nextTurn(g) { g.turn = nextSeat(g); g.phase = 'roll'; g.die = null; g.dice = []; g.spent = []; }

  /* Only an Owner may leave a kick alone: a player must count every number of their own. */
  const canSkip = (g, moves) => g.phase === 'count' && moves.length > 0 && moves.every(m => m.optional);
  const moving = g => g.phase === 'move' || g.phase === 'count';
  function skipMove(g) {
    if (!moving(g) || !canSkip(g, allMoves(g))) throw new Error('You must move');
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
    if (piece !== null) {
      g.pieces[g.owner[current(g)]][piece] = null;
      delete g.owner[current(g)];                        // the Owner loses the right to count
    }
    nextTurn(g);
  }

  /* Plays a move from legalMoves(); returns what happened. */
  function applyMove(g, m) {
    const colour = mover(g);
    if (!moving(g) || !allMoves(g).some(x => x.die === m.die && x.piece === m.piece && x.to === m.to && x.kind === m.kind && x.cut === m.cut))
      throw new Error('Not a legal move');
    const out = place(g, m);
    if (g.pieces[colour].every(p => p === HOME)) {       // Rule 1
      out.won = true; (g.done = g.done || []).push(colour);
      for (const c of g.order) if (g.owner[c] === colour) delete g.owner[c];       // nobody left to count for them
      if (playing(g).length > 1) nextTurn(g);                         // the others play on for the next place
      else { g.winner = ranking(g)[0]; g.phase = 'over'; }
    } else if (g.phase === 'count') nextTurn(g); else keepCounting(g);
    return out;
  }
  function place(g, m) {
    const colour = mover(g);
    const k = cellKey(colour, m.to), out = { kicked: null, laborer: null, home: false, won: false, tower: false };
    for (const c of g.order) if (c !== colour) g.pieces[c].forEach((p, i) => {
      if (inPlay(p) && cellKey(c, p) === k) { g.pieces[c][i] = null; out.kicked = { colour: c, piece: i }; }  // Rule 7
    });
    if (out.kicked && !isOff(g, 'laborer') && !g.pieces[out.kicked.colour].some(inPlay)) {      // Rule 11: last piece on the field kicked
      g.owner[out.kicked.colour] = colour; out.laborer = out.kicked.colour;
    }
    g.pieces[colour][m.piece] = m.to;
    out.home = m.to === HOME;
    const here = occupancy(g)[k];
    out.tower = !!here && here.n >= 2;
    g.dice = left(g, m);
    if (out.kicked) g.spent.push(m.piece);
    return out;
  }

  /* Computer player: scores every play and takes the best. Returns null to decline an optional kick.
     Friendly runs for home and keeps out of trouble; fierce hunts for kicks (stronger, longer games). */
  function chooseMove(g, fierce = false) {
    const colour = mover(g), moves = allMoves(g);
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
      const res = place(copy, m);
      score += worth(m.to) - worth(m.from) - danger(copy);
      if (res.kicked) { const w = worth(g.pieces[res.kicked.colour][res.kicked.piece]); score += fierce ? 20 + w : 0.2 * w; }
      if (res.laborer) score += 10;
      if (res.home) score += 25;
      if (res.tower) score += 8;
      if (m.kind === 'enter') score += 12;
      if (score > top) { top = score; best = m; }
    }
    return canSkip(g, moves) && top < 0 ? null : best;
  }

  /* After a six the computer rolls on, unless most rolls would leave it with more than it can count. */
  function chooseRoll(g) {
    if (!canCountAll(g)) return true;
    return [1, 2, 3, 4, 5].filter(d => canCountAll(Object.assign(copyOf(g), { dice: g.dice.concat(d) }))).length >= 3;
  }

  const api = { COLOURS, TRACK, START, LANE, HOME, LAST, ROW, nextSeat, ranking, playing, giveUp, RULES, offList, newGame, current, cellKey, onTrack, inPlay, occupancy,
    legalMoves, allMoves, blockedKicks, settle, roll, countNow, applyMove, skipMove, canSkip, chooseMove, chooseRoll, canCountAll, left, mover, forget, penaltyPieces, punish };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Ludo = api;
})(typeof self !== 'undefined' ? self : this);
