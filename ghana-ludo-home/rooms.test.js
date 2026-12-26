// Run with: node --test
const test = require('node:test'), assert = require('node:assert');
const L = require('./engine.js'), R = require('./rooms.js');
const two = () => R.join(R.make('a', 'Kofi', 'efya', 1), 'b', 'Ama', 'efya');

test('the second person sits opposite, and nobody shares a star', () => {
  const r = two();
  assert.equal(R.seatOf(r, 'a'), 'red'); assert.equal(R.seatOf(r, 'b'), 'green');
  assert.equal(r.seats.green.star, ''); assert.equal(R.star(r, 'b', 'efya'), null); assert.equal(R.missing(r), '');
});
test('a room holds four, and coming back keeps the seat', () => {
  let r = R.join(R.join(two(), 'c', 'Esi'), 'd', 'Yaw');
  assert.equal(R.join(r, 'e', 'Late'), null); assert.equal(R.seatOf(R.join(r, 'b', 'Ama'), 'b'), 'green');
});
test('only the host starts; two players must be opposite', () => {
  assert.equal(R.start(two(), 'b'), null);
  const side = R.sit(two(), 'b', 'blue'); assert.equal(R.missing(side), 'opposite'); assert.equal(R.start(side, 'a'), null);
  assert.equal(R.sit(two(), 'b', 'red'), null);
  assert.deepEqual(R.start(two(), 'a').g.order, ['red', 'green']);
});
test('the first of two plays on the same number wins', () => {
  const r = R.start(two(), 'a'), g = r.g; L.roll(g, 6);
  const next = R.play(r, 'a', 1, 0, [{ t: 'roll', d: 6 }], g);
  assert.equal(next.seq, 1); assert.equal(next.ev[0].n, 1);
  assert.equal(R.play(next, 'b', 1, 0, [{ t: 'forget' }], g), null);
  assert.equal(R.play(next, 'stranger', 1, 1, [{ t: 'forget' }], g), null);
});
test('leaving hands the seat to the computer and the room to someone else', () => {
  const r = R.leave(R.start(two(), 'a'), 'a');
  assert.ok(r.seats.red.cpu); assert.equal(r.host, 'b'); assert.equal(R.driver(r), 'green');
  assert.deepEqual(R.leave(r, 'b'), { gone: true });
});
test('a quiet player is stood in for, and can come back', () => {
  let r = R.start(two(), 'a'); assert.equal(R.away(r, 'b', 'red', 9), null);
  r = R.away(r, 'b', 'red', 0); assert.equal(R.driver(r), 'green'); assert.equal(R.driver(R.back(r, 'a')), 'red');
});
test('clean() keeps a real game as it is, all the way to the end', () => {
  const g = L.newGame(['red', 'yellow', 'green', 'blue']); let n = 0, seed = 7;
  const die = () => { seed = seed * 16807 % 2147483647; return seed % 6 + 1; };
  while (g.phase !== 'over' && n++ < 20000) {
    if (g.phase === 'roll' || g.phase === 'six') L.roll(g, die());
    else if (g.phase === 'penalty') L.punish(g, L.penaltyPieces(g)[0] ?? null);
    else if (g.phase === 'count' && n % 9 === 0) L.forget(g);
    else { const m = L.chooseMove(g, true); if (m) L.applyMove(g, m); else L.skipMove(g); }
    assert.deepEqual(R.cleanGame(JSON.parse(JSON.stringify(g))), JSON.parse(JSON.stringify(g)));
  }
  assert.equal(g.phase, 'over');
});
test('clean() refuses rooms that make no sense', () => {
  const ok = R.start(two(), 'a'), bad = f => { const r = JSON.parse(JSON.stringify(ok)); f(r); return R.clean(r); };
  assert.ok(R.clean(ok));
  for (const f of [r => { r.g.pieces.red[0] = 'x'; }, r => { r.g.pieces.red[0] = 12.5; }, r => { r.g.order = ['red', '<b>']; }, r => { r.g.turn = 7; }, r => { r.g.phase = 'count'; }, r => { r.seats.red = null; }, r => { r.v = 2; }]) assert.equal(bad(f), null);
  assert.equal(bad(r => { r.seats.red.name = 'x'.repeat(99); }).seats.red.name.length, 14);
  assert.equal(R.readCode(' kx-tr '), 'KXTR'); assert.equal(R.readCode('AB'), '');
});
