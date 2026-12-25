# People doing things together (new videos)

**Approved by the user on 2026-12-25 as the standard for shared actions in every new video** (seen in the eleven-clip reel).
Known weak points to avoid: two men pushing seen exactly from the side (one hides the other), a hug filmed from behind him (her hand stops about 8 cm short),
the plain yard ground of the example (use a real surface from `references/outdoors.md`).

`engine/lib/together.js` (`kit.together`). For the cast (`cast.person`, `dress.person`, `character.company`). Examples:
`videos/animation-test/scenes/together.js` (eleven shots in real places), every action on a bare floor for tests: `scenes/togethertest.js`
(`params.what`). Finished films stay as they are.

**Two rules.** The recording or the path decides how each one moves. Then every hand that touches is locked to the real surface it touches:
sleeve, shoulder, other hand, handle. Nobody grabs air, nobody goes through anybody. `render.mjs --check` tells which hand does not arrive,
who bends too far to reach, and whose arm or leg is inside somebody else.

## Which call for which action

| In the script | Call |
|---|---|
| They shake hands | `pair('shake', a, b, { at, to: 1.8 })` (walk up and shake); standing already: `touch.shake` |
| He pulls him to his feet | `pair('help_up', helper, sitter, …)` + a seat from `p.seat('b')` |
| He comforts him | `pair('kneel_comfort', sitter, friend)`, `pair('shoulder', a, b)` (b lays a hand on a's shoulder), `pair('shoulders')` (both hands) |
| They sit on a bench and talk | `pair('join_seat', a, b)` + seats from `p.seat('a')`, `p.seat('b')` |
| They fall into each other's arms | `hug(a, b, { at, until })`, standing at `facing(0.85, { side: 0.13 })` |
| Arrest, prisoner led away | `escort(man, [guard1, guard2], path, { at, until, cuffed: 'front' or 'back' })` |
| He is dragged off | `pair('drag_off')` (by the elbow), `pair('tug')` (by the hand, he resists), `pair('lead')` (through a crowd) |
| A hurt man is helped along | `support(helper, hurt, path, { at, until, side })` |
| He shields her | `pair('shelter')`; he stumbles into him: `pair('stumble')` |
| A quarrel | `pair('quarrel')` 15 s, walking about; `pair('quarrel2')` 8 s, close |
| Two to six carry a heavy thing | `bearers(scene, thing, men, path, { lift, until, kg, handles })`: bend, lift together, carry, set down. Two men, stretcher or ladder: `ends: true` |
| They push a heavy case, a boat, a gun | `push(scene, thing, men, { pos, turn, at })`: it moves only while they push |
| Boxes from hand to hand | `chain(scene, things, people, { at, every })`, people from `row(n, { gap: 0.86 })` |
| One small thing changes hands | `touch.carry` (cup, letter, file); thrown: `toss(scene, keys, a, b, { at })` |
| Several talk | `talk({ name: man }, [[from, 'name', seconds, { to, mood, text }]], { at: spots })`: one talks, the others look at him a moment later, nod, look at the one he means |
| Round a map | `around(n, { w, d, pos })` for the places, `talk`, `point(man, { at, until, to, others })`, `onTable(man, edge)` |
| They walk side by side | `walk(people, path, { at, until, spots: [[side, back, out of step]] })`: same pace for tall and small. Marching: `clip: 'pair_march_a'` or all out of step 0 |
| They drink to it | `toastAt([[a, 'r'], [b, 'r']], { at })` gives the places for `hold.rig(… { world, origin: true, touch: true })` |
| Salute | `salute(junior, { at, style: 'british' or 'us', to: senior, back: senior })` |

Not in the list: put it together from `stick(a, 'r', b, { part, at, until })` (a hand stays on a person: `uparm_l` `forearm_r` `elbow_l` `wrist_l`
`shoulder_r` `back` `chest`; without `part` the recording decides), `clasp(a, 'r', b, 'r', { at, until, how: 'shake' 'wrist' 'side' })`,
`thing(scene, obj, place)` + `hold(man, 'l', obj, { p, palm, fingers, from, until })` (any number of hands on one thing that moves on its own plan).

```js
const men = [driver, planner, fisherman, soldier], c = together.canister();          // left front, right front, left back, right back
const W = motion.path([[-2, 0, 0], [2.5, 0, 0], [7, 0, 1.6]]);
const B = await together.bearers(scene, c, men, W, { lift: 1, until: 8, kg: 200, handles: c.userData.handles });
return (t) => { for (const m of men) m.userData.update(t); c.userData.update(t); … };   // things after people
```

## Rules

1. **Distance first.** Most errors are people who stand too far apart or too near. Use `circle`, `row`, `facing`, `around`, or the recording itself.
   Two people who touch: 0.45 to 0.8 m between the hips. A hug or a man who is held up: they step in, see `hug`.
2. **Who leads?** In every shared action one starts and the other answers 0.1 to 0.4 s later. Never both at once, except a lift: there one gives the sign
   (a nod or a look, then all bend).
3. **They look at what they do, then at each other.** At the thing before the grip, at the face once the hand is there. Who pulls somebody along looks ahead.
4. **Weight shows in the knees and the pace**, not in the face. A load of more than 25 kg a man: slow walk, knees bent, no talk.
5. **Order of calls:** the movement (`pair`, `walk`, `bearers`), then `act`, `faces`, `stick`. People in one group are moved together by themselves.
6. **Feet:** starts and stops are real steps (`steps(man, t0, t1)`); use it for own clips that begin or end with a walk.
7. **Respect.** The dead and the hurt are shown covered, from behind or at a distance, never handled like luggage. No real person's likeness: types only.
8. **Period.** The salute of the British Army and RAF shows the palm (`'british'`); the Royal Navy and the Americans salute palm down (`'us'`). In 1943 men took off hats indoors, shook hands with the right glove off.
   Check gestures like props when a real event is shown.
9. **Camera.** The touch is the story: let the wide picture show who does what, then cut to the hands (`what: 'do'`) at the moment they meet.
   The one who acts nearer to the lens must not cover the one who receives.

Seats: `p.seat('a')` gives place, direction and height of the seat the recorded person sat on (a high stool, about 0.7 m): use a crate, a wall, a table
edge, not a low armchair.

A chain needs something under its first and last place: `const Q = chain(…)`, then a crate under `Q.point[0]` and `Q.point[n]`. A paper map in a lit room
burns out: multiply its material colour by about 0.3 (see `scenes/together.js`, `plan`).

Recordings: `pair_<name>_a/_b` in `engine/assets/motion/`, both people recorded together (CMU, credit line in `CREDITS.md` there). A new pair: both
files of the pair with `"pair": true` and the same `t0`, `t1` in `tools/mocap_bake.py bake`, then a line in `PAIRS` (what touches what, from when to when).

Sounds noted by themselves: cloth at each touch, effort at a lift, scrape while something is pushed, setdown, clink, catch, tap.
