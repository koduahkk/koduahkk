// Run with: node --test
const test = require('node:test'), assert = require('node:assert');
const L = require('../public/engine.js');
const setup = (order, pieces, die) => {
  const g = L.newGame(order);
  for (const c in pieces) g.pieces[c] = pieces[c].concat(Array(4 - pieces[c].length).fill(null));
  if (die) { g.die = die; g.dice = [die]; g.phase = 'move'; }
  return g;
};
const moves = (order, pieces, die) => L.legalMoves(setup(order, pieces), order[0], die);

test('board: 52 different squares, each touching the next', () => {
  assert.equal(new Set(L.TRACK.map(String)).size, 52);
  L.TRACK.forEach(([c, r], i) => {
    const [x, y] = L.TRACK[(i + 1) % 52];
    assert.ok(Math.max(Math.abs(c - x), Math.abs(r - y)) === 1, `gap at ${i}`);
  });
  for (const c of L.COLOURS) {   // the lane begins beside the turning square
    const [a, b] = [L.cellKey(c, 50), L.cellKey(c, 51)].map(k => k.split(',').map(Number));
    assert.equal(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), 1);
  }
});
test('rule 3: 2 to 4 players, two sit opposite', () => {
  assert.throws(() => L.newGame(['red'])); assert.throws(() => L.newGame(['red', 'yellow']));
  L.newGame(['red', 'green']); L.newGame(['yellow', 'blue']);
});
test('rules 4 and 5: only a six counts from the house', () => {
  for (let d = 1; d < 6; d++) assert.equal(moves(['red', 'green'], {}, d).length, 0);
  assert.deepEqual(moves(['red', 'green'], {}, 6).map(m => m.kind), ['enter']);
  const g = L.newGame(['red', 'green']); L.roll(g, 3); assert.equal(L.current(g), 'green');
});
test('rules 2 and 12: roll again before counting the six, or count it and give up the roll', () => {
  let g = L.newGame(['red', 'green']);
  L.roll(g, 6); assert.equal(g.phase, 'six');
  L.applyMove(g, L.countNow(g)[0]); assert.equal(L.current(g), 'green'); assert.equal(g.pieces.red[0], 0);
  g = L.newGame(['red', 'green']);
  L.roll(g, 6); L.roll(g, 6); const m = L.roll(g, 3);
  assert.deepEqual(g.dice, [6, 6, 3]); assert.ok(m.every(x => x.die === 6 && x.kind === 'enter'));
  L.applyMove(g, m[0]); assert.deepEqual(g.dice, [6, 3]); assert.equal(L.current(g), 'red');
  assert.deepEqual(L.allMoves(g).map(x => x.kind + x.die), ['forward6', 'enter6', 'forward3']);
  L.applyMove(g, L.allMoves(g).find(x => x.die === 3)); L.applyMove(g, L.allMoves(g).find(x => x.kind === 'enter'));
  assert.deepEqual(g.pieces.red.slice(0, 2), [3, 0]); assert.equal(L.current(g), 'green');
});
test('rule 6: towers block everyone, the owner may join', () => {
  // green 0 = track 0; red 26 = track 0
  assert.equal(moves(['red', 'green'], { red: [24], green: [0, 0] }, 3).length, 0);
  assert.equal(moves(['red', 'green'], { red: [24], green: [0, 0] }, 2).length, 0);
  assert.equal(moves(['red', 'green'], { red: [24], green: [0] }, 3).length, 1);
  const own = moves(['red', 'green'], { red: [5, 8, 8] }, 4).filter(m => m.from === 5);
  assert.equal(own.length, 0);
  assert.equal(moves(['red', 'green'], { red: [5, 8, 8] }, 3).filter(m => m.from === 5).length, 1);
});
test('rule 7: kicking sends the piece to its house', () => {
  const g = setup(['red', 'green'], { red: [24], green: [0] }, 2);
  const m = L.legalMoves(g, 'red', 2).find(x => x.kind === 'forward');
  assert.deepEqual(L.applyMove(g, m).kicked, { colour: 'green', piece: 0 });
  assert.equal(g.pieces.green[0], null); assert.equal(g.pieces.red[0], 26);
});
test('rule 8: backward only to kick', () => {
  assert.ok(!moves(['red', 'green'], { red: [28] }, 2).some(m => m.kind === 'back'));
  const b = moves(['red', 'green'], { red: [28], green: [0] }, 2).find(m => m.kind === 'back');
  assert.ok(b.kicks && b.optional && b.to === 26);
});
test('rule 9: the example in the document', () => {
  // yellow on its start (track 39), red one square behind (track 38 = red 12)
  const got = moves(['yellow', 'red', 'green'], { yellow: [0], red: [12] }, 3).find(m => m.cut);
  assert.equal(got.kind, 'back'); assert.equal(got.path.at(-1), -3);
  assert.equal(L.cellKey('yellow', got.to), L.cellKey('red', 12)); assert.equal(got.to, -1);
  // a piece on the middle square closes it (track 37 = red 11)
  assert.ok(!moves(['yellow', 'red', 'green'], { yellow: [0], red: [12, 11] }, 3).some(m => m.cut));
});
test('rule 10: a rival enters a middle lane only to kick, on the exact roll', () => {
  // green's turning square is track 50 = red 24; green 52 is two squares up its lane
  const at = (red, green, die) => moves(['red', 'green'], { red: [red], green }, die).find(m => m.raid);
  assert.ok(at(23, [52], 3)); assert.ok(!at(23, [52], 2)); assert.ok(!at(23, [52], 4)); assert.ok(!at(23, [], 3));
  assert.equal(at(26, [52], 4).kind, 'back');
  assert.ok(!at(23, [51, 51, 52], 3)); assert.ok(!at(23, [52, 52], 3));     // towers
  const g = setup(['red', 'green'], { red: [23], green: [52, 10] }, 3), m = at(23, [52], 3);
  L.applyMove(g, m);
  assert.equal(g.pieces.green[0], null); assert.equal(L.cellKey('red', g.pieces.red[0]), L.cellKey('green', 52));
  assert.deepEqual(L.legalMoves(g, 'red', 1).map(x => x.to), [23.9]);        // walks back out
  assert.deepEqual(L.legalMoves(g, 'red', 5).filter(x => !x.kicks).map(x => x.to), [27]);
  assert.ok(L.legalMoves(setup(['green', 'red'], { green: [51], red: [23.8] }), 'green', 1)[0].kicks);
  // a third colour may not go in after the raider
  assert.ok(!L.legalMoves(setup(['blue', 'green', 'red'], { blue: [36], red: [23.8] }), 'blue', 3).some(x => x.raid));
});
test('rule 11: the Laborer', () => {
  const g = setup(['red', 'green'], { red: [24], green: [0] }, 2);
  assert.equal(L.applyMove(g, L.legalMoves(g, 'red', 2).find(x => x.kind === 'forward')).laborer, 'green');
  assert.equal(g.owner.green, 'red'); assert.equal(L.current(g), 'green');
  const m = L.roll(g, 4); assert.equal(g.phase, 'count'); assert.equal(L.mover(g), 'red');
  L.applyMove(g, m[0]); assert.equal(g.pieces.red[0], 30); assert.equal(L.current(g), 'red');
  L.applyMove(g, L.roll(g, 1)[0]);
  L.roll(g, 3); L.forget(g); assert.deepEqual(L.penaltyPieces(g), [0]); L.punish(g, 0);
  assert.equal(g.pieces.red[0], null); assert.equal(L.current(g), 'red');
  assert.equal(g.owner.green, undefined);          // the kick ends the Owner's right to count
  const h = L.newGame(['red', 'green']); h.pieces.green[0] = 5; h.owner.red = 'green';
  assert.equal(L.roll(h, 6)[0].kind, 'enter'); assert.equal(h.owner.red, undefined); assert.equal(L.current(h), 'red');
});
test('rule 11: keeping another piece on the field avoids it', () => {
  const g = setup(['red', 'green'], { red: [24], green: [0, 9] }, 2);
  assert.equal(L.applyMove(g, L.legalMoves(g, 'red', 2).find(x => x.kind === 'forward')).laborer, null);
});
test('rule 13: the lazy way', () => {
  // red kicks 3 back from its start: it is now on the far side of its own arm and finishes from there
  const back = moves(['red', 'green'], { red: [0], green: [23] }, 3).find(m => m.kind === 'back' && !m.cut);
  assert.equal(back.to, 49); assert.equal(L.cellKey('red', 49), L.cellKey('green', 23));
  // a shortcut from the entry side to the far side: red 2 + 1 = 3, far side is red 45
  const cut = moves(['red', 'green'], { red: [2], green: [19] }, 1).find(m => m.cut);
  assert.equal(cut.to, 45); assert.equal(L.cellKey('red', 45), L.cellKey('green', 19));
  // 49 + 3 goes up the lane; past the lane only to kick (green 26 stands on red's start)
  assert.deepEqual(moves(['red', 'green'], { red: [49] }, 3).map(m => m.to), [52]);
  const two = moves(['red', 'green'], { red: [49], green: [26] }, 3);
  assert.deepEqual(two.map(m => [m.to, m.kicks, m.optional]), [[52, false, false], [0, true, true]]);
  for (const c of [0, -1]) assert.equal(L.settle(c), c);
});
const play = (order, pieces, dice) => Object.assign(setup(order, pieces, dice[0]), { dice });
test('sixes join with the last roll to kick', () => {
  const kicks = (red, green, dice) => L.allMoves(play(['red', 'green'], { red, green }, dice)).filter(m => m.kicks);
  // green is 7 ahead of red, with a rival standing on neither stop
  assert.deepEqual(kicks([0], [33], [6, 1]).map(m => [m.die, m.kind, m.dice]), [[7, 'forward', [6, 1]]]);
  assert.deepEqual(kicks([20], [39], [6, 1]).map(m => [m.die, m.kind]), [[7, 'back']]);
  assert.deepEqual(kicks([0], [41], [6, 6, 3]).map(m => m.die), [15]);
  assert.equal(kicks([0], [33, 29, 29], [6, 1]).length, 0);                       // a tower in the way
  assert.ok(!L.allMoves(play(['red', 'green'], { red: [0] }, [6, 1])).some(m => m.die === 7));
  const g = play(['red', 'green'], { red: [0], green: [33, 40] }, [6, 1]);
  L.applyMove(g, L.allMoves(g).find(m => m.die === 7)); assert.equal(g.pieces.green[0], null); assert.equal(L.current(g), 'green');
});
test('back kick out of the own middle lane', () => {
  const m = moves(['red', 'green'], { red: [52], green: [22] }, 4).find(x => x.kicks);      // red 48
  assert.equal(m.kind, 'back'); assert.equal(m.to, 48);
});
test('playing more than can be moved forfeits everything', () => {
  let g = L.newGame(['red', 'green']); g.pieces.red = [53, 56, 56, 56];
  L.roll(g, 6); assert.equal(L.roll(g, 2).length, 0);
  assert.equal(L.current(g), 'green'); assert.equal(g.pieces.red[0], 53);
  g = L.newGame(['red', 'green']); g.pieces.red = [53, null, 56, 56];             // the six can bring a piece out
  L.roll(g, 6); assert.ok(L.roll(g, 2).length); assert.equal(g.phase, 'move');
});
test('a piece that kicks does not move again in the same turn', () => {
  const g = play(['red', 'green'], { red: [0, 10], green: [32, 45] }, [6, 2]);
  L.applyMove(g, L.allMoves(g).find(m => m.die === 6 && m.kicks));
  assert.ok(L.allMoves(g).length && L.allMoves(g).every(m => m.piece !== 0));
  L.applyMove(g, L.allMoves(g)[0]); assert.deepEqual(g.spent, []);
});
test('home needs the exact count, all four home wins', () => {
  assert.equal(moves(['red', 'green'], { red: [54] }, 3).filter(m => m.kind === 'forward').length, 0);
  const g = setup(['red', 'green'], { red: [56, 56, 56, 53] }, 3);
  assert.ok(L.applyMove(g, L.legalMoves(g, 'red', 3)[0]).won); assert.equal(g.winner, 'red');
});
test('computer games finish and never break the board', () => {
  let s = 7; const die = () => (s = (s * 48271) % 2147483647) % 6 + 1;
  const wins = {}, lengths = [];
  for (let n = 0; n < 160; n++) {
    const order = [['red', 'green'], ['yellow', 'blue'], ['red', 'yellow', 'green'], L.COLOURS][n % 4];
    const g = L.newGame(order); let t = 0;
    while (g.phase !== 'over' && t++ < 20000) {
      if (g.phase === 'six' && !L.chooseRoll(g)) L.countNow(g); else L.roll(g, die());
      if (g.phase === 'move' || g.phase === 'count') while (g.phase === 'move' || g.phase === 'count') { const m = L.chooseMove(g, n % 8 > 3); 
        if (g.phase === 'count' && die() === 1) { L.forget(g); L.punish(g, L.penaltyPieces(g)[0]); }
        else m ? L.applyMove(g, m) : L.skipMove(g); }
      const at = {};
      for (const c of order) for (const p of g.pieces[c]) if (L.inPlay(p)) {
        assert.ok(p >= -1);
        const k = L.cellKey(c, p); assert.ok(!at[k] || at[k] === c, 'two colours on one square'); at[k] = c;
      }
    }
    assert.equal(g.phase, 'over', 'stuck game'); wins[g.winner] = (wins[g.winner] || 0) + 1; lengths.push(t);
  }
  lengths.sort((a, b) => a - b);
  console.log('wins', wins, 'median rolls', lengths[80], 'longest', lengths[159]);
});

test('rule 18, heaven way: a six comes out and kicks straight across the arm', () => {
  for (const c of L.COLOURS) {
    const foe = L.COLOURS[(L.COLOURS.indexOf(c) + 2) % 4], [x, y] = L.TRACK[(L.START[c] + 48) % 52];
    const p = (L.START[c] + 48 - L.START[foe] + 52) % 52;                     // where the rival stands, in its own count
    const g = setup([c, foe], { [foe]: [p] }, 6), heaven = L.legalMoves(g, c, 6).filter(m => m.cut);
    assert.equal(L.cellKey(foe, p), `${x},${y}`); assert.equal(heaven.length, 1); assert.equal(heaven[0].to, 48);
    assert.ok(L.legalMoves(g, c, 6).some(m => m.kind === 'enter' && m.to === 0));   // coming out the plain way stays possible
    const res = L.applyMove(g, heaven[0]);
    assert.equal(res.kicked.colour, foe); assert.equal(g.pieces[c][0], 48); assert.equal(g.pieces[foe][0], null);
    assert.ok(g.owner[foe] === c);                                            // it was their last piece on the field
  }
});
test('rule 18 is closed by a piece in the middle, by a tower, and to any roll but a six', () => {
  const cut = (pieces, die = 6) => L.legalMoves(setup(['green', 'red'], pieces), 'green', die).filter(m => m.cut);
  const p = (L.START.green + 48 - L.START.red + 52) % 52;
  assert.equal(cut({ red: [p] }).length, 1);
  assert.equal(cut({ red: [p], green: [null, 51] }).length, 0);               // own piece on the middle square
  assert.equal(cut({ red: [p, p] }).length, 0);
  assert.equal(cut({ red: [p - 1] }).length, 0);
  for (const d of [1, 2, 3, 4, 5, 12]) assert.equal(cut({ red: [p] }, d).length, 0);
});

test('rules can be switched off, and a game with every rule on is the same as ever', () => {
  const L = require('../public/engine.js'), all = L.newGame(['red', 'yellow', 'green', 'blue']);
  assert.ok(!('off' in all)); assert.ok(!('off' in L.newGame(['red', 'green'], []))); assert.ok(!('off' in L.newGame(['red', 'green'], ['tower'])));
  const kinds = { home: m => m.raid, back: m => m.kind === 'back', side: m => m.cut };
  const seen = { home: 0, back: 0, side: 0, laborer: 0, heaven: 0 };
  let seed = 11; const rnd = n => { seed = seed * 16807 % 2147483647; return seed % n; };
  for (const off of [[], ['home'], ['back'], ['side'], ['laborer'], ['home', 'laborer', 'back', 'side']]) for (let round = 0; round < 6; round++) {
    const g = L.newGame(['red', 'yellow', 'green', 'blue'], off);
    for (let n = 0; n < 700 && g.phase !== 'over'; n++) {
      if (g.phase === 'roll' || g.phase === 'six') { L.roll(g, rnd(6) + 1); continue; }
      const full = JSON.parse(JSON.stringify(g)); delete full.off;
      const got = L.allMoves(g), want = L.allMoves(full).filter(m => !off.some(r => kinds[r] && kinds[r](m)));
      assert.deepEqual(got.map(m => [m.piece, m.to, m.kind, m.cut, m.die].join()).sort(), want.map(m => [m.piece, m.to, m.kind, m.cut, m.die].join()).sort());
      if (!off.length) { for (const k in kinds) if (got.some(kinds[k])) seen[k]++; if (got.some(m => m.cut && m.kind === 'enter')) seen.heaven++; }
      const m = L.chooseMove(g, true); if (m) L.applyMove(g, m); else L.skipMove(g);
      if (Object.keys(g.owner).length) { assert.ok(!off.includes('laborer')); seen.laborer++; }
    }
  }
  for (const k in seen) assert.ok(seen[k] > 0, k + ' came up');
});

test('with three or four players the game goes on until only one is left', () => {
  const H = L.HOME, near = () => [55, H, H, H];
  const g = L.newGame(['red', 'yellow', 'green', 'blue']);
  g.pieces = { red: near(), yellow: near(), green: [3, null, null, null], blue: near() }; g.owner = { green: 'red' };
  g.pieces.green = [null, null, null, null];
  const finish = () => { L.roll(g, 1); const r = L.applyMove(g, L.allMoves(g)[0]); assert.ok(r.won); };
  finish(); assert.deepEqual(g.done, ['red']); assert.equal(g.phase, 'roll'); assert.equal(g.winner, null);
  assert.equal(L.current(g), 'yellow'); assert.deepEqual(g.owner, {});          // the Laborer is free
  finish(); assert.equal(L.current(g), 'green');
  L.roll(g, 2); assert.equal(L.current(g), 'blue'); L.roll(g, 3); assert.equal(L.current(g), 'green');   // red and yellow are passed over
  L.roll(g, 2); finish(); assert.equal(g.phase, 'over'); assert.equal(g.winner, 'red');
  assert.deepEqual(L.ranking(g), ['red', 'yellow', 'blue', 'green']);
  const two = L.newGame(['red', 'green']); two.pieces.red = near(); L.roll(two, 1); L.applyMove(two, L.allMoves(two)[0]);
  assert.equal(two.phase, 'over'); assert.equal(two.winner, 'red');
});
test('a six that finishes with rolls still to count hands the turn on', () => {
  const H = L.HOME, g = L.newGame(['red', 'yellow', 'green']); g.pieces.red = [50, H, H, H]; g.phase = 'move'; g.die = 6; g.dice = [6]; 
  assert.ok(L.applyMove(g, L.allMoves(g).find(m => m.to === H)).won); assert.equal(L.current(g), 'yellow'); assert.deepEqual(g.dice, []);
});

test('giving up: the pieces go, the others play on, and the places are right', () => {
  const H = L.HOME, g = L.newGame(['red', 'yellow', 'green', 'blue']); g.pieces.red = [5, 5, H, null]; g.owner = { blue: 'red', red: 'green' };
  L.giveUp(g, 'red'); assert.deepEqual(g.pieces.red, [null, null, H, null]); assert.equal(L.current(g), 'yellow'); assert.deepEqual(g.owner, {});
  assert.throws(() => L.giveUp(g, 'red'));
  L.giveUp(g, 'green'); assert.equal(L.current(g), 'yellow'); L.roll(g, 2); assert.equal(L.current(g), 'blue');
  g.pieces.blue = [55, H, H, H]; L.roll(g, 1); assert.ok(L.applyMove(g, L.allMoves(g)[0]).won);
  assert.equal(g.phase, 'over'); assert.deepEqual(L.ranking(g), ['blue', 'yellow', 'green', 'red']); assert.equal(g.winner, 'blue');
  const w = L.newGame(['red', 'green', 'blue'].slice(0, 2)); L.giveUp(w, 'red'); assert.equal(w.winner, 'green'); assert.equal(w.phase, 'over');
  const k = L.newGame(['red', 'yellow', 'green']);                                // the only move was a kick on whoever leaves
  k.pieces.red = [10, H, H, H]; k.pieces.yellow = [null, null, null, null]; k.phase = 'count'; k.owner = { red: 'yellow' }; k.die = 3; k.dice = [3];
  L.giveUp(k, 'yellow'); assert.equal(k.phase, 'roll'); assert.equal(L.current(k), 'green');
});
test('random games with people giving up always end, and always pass the room check', () => {
  const R = require('../public/rooms.js'); let s = 5; const rnd = n => (s = s * 48271 % 2147483647) % n;
  for (let n = 0; n < 120; n++) {
    const g = L.newGame([['red', 'green'], ['red', 'yellow', 'green'], L.COLOURS][n % 3]); let t = 0;
    while (g.phase !== 'over' && t++ < 20000) {
      if (rnd(120) === 0) { const p = L.playing(g); L.giveUp(g, p[rnd(p.length)]); }
      else if (g.phase === 'roll' || g.phase === 'six') L.roll(g, rnd(6) + 1);
      else if (g.phase === 'penalty') L.punish(g, L.penaltyPieces(g)[0] ?? null);
      else if (g.phase === 'count' && rnd(6) === 0) L.forget(g);
      else { const m = L.chooseMove(g, true); if (m) L.applyMove(g, m); else L.skipMove(g); }
      assert.deepEqual(R.cleanGame(JSON.parse(JSON.stringify(g))), JSON.parse(JSON.stringify(g)));
    }
    assert.equal(g.phase, 'over'); assert.equal(new Set(L.ranking(g)).size, g.order.length); assert.equal(L.ranking(g)[0], g.winner);
  }
});

test('every number must be counted: no kick that leaves one stuck', () => {
  const at = (pieces) => { const g = L.newGame(['red', 'green']); Object.assign(g.pieces, pieces); L.roll(g, 6); L.roll(g, 6); L.roll(g, 3); return g; };
  const twelve = L.cellKey('red', 14), foe = [...Array(51).keys()].find(p => L.cellKey('green', p) === twelve);
  let g = at({ red: [2, 56, 56, 56], green: [foe, null, null, null] });            // one piece, the double six lands on green
  assert.equal(g.phase, 'move'); assert.ok(!L.allMoves(g).some(m => m.kicks && m.to === 14));
  assert.ok(L.blockedKicks(g).some(m => m.to === 14));
  while (g.phase === 'move') L.applyMove(g, L.allMoves(g)[0]);                     // 6 + 6 + 3, but the 12 is walked over
  assert.equal(g.pieces.red[0], 17); assert.equal(g.pieces.green[0], foe);
  g = at({ red: [2, 20, 56, 56], green: [foe, null, null, null] });                // a second piece can count the 3
  assert.ok(L.allMoves(g).some(m => m.kicks && m.to === 14 && m.dice.length === 2)); assert.equal(L.blockedKicks(g).length, 0);
});
test('every number must be counted: once counting starts, nothing is ever left over', () => {
  for (let n = 0; n < 60; n++) {
    const g = L.newGame(['red', 'yellow', 'green', 'blue']); let total = 0;
    for (let i = 0; i < 400 && g.phase !== 'over'; i++) {
      if (g.phase === 'roll' || g.phase === 'six') { L.roll(g, g.dice.length > 3 ? 1 + Math.floor(Math.random() * 5) : Math.random() < .35 ? 6 : 1 + Math.floor(Math.random() * 6)); continue; }
      if (g.phase === 'move') {
        const ms = L.allMoves(g), m = ms[Math.floor(Math.random() * ms.length)], left = g.dice.length - m.dice.length, me = L.current(g); assert.throws(() => L.skipMove(g));
        L.applyMove(g, m); total++;
        if (left) assert.ok(g.phase === 'move' && L.current(g) === me && g.dice.length === left);
      } else { const m = L.allMoves(g)[0]; L.applyMove(g, m); }
    }
    assert.ok(total);
  }
});
