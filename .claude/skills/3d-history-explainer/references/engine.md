# 3D engine reference

three.js 0.170, rendered deterministically: `renderFrame(t)` is called for every frame, so all
motion must be a pure function of `t` (no `Date.now()`, no `Math.random()` — use `props.rng(seed)`).

## Commands

```bash
node engine/render.mjs scene.js --still 3 -o frame.jpg        # one frame at t=3 s (check this first)
node engine/render.mjs scene.js -o clip.mp4 [--dur 6] [--fps 30] [--size 1920x1080] [--params '{"a":1}']
node engine/render.mjs scene.js --preview -o clip.mp4          # 960x540 @ 15 fps
```
A scene error fails immediately with `[scene error] …`.

## Scene module

```js
// videos/<slug>/scenes/my_shot.js
export const meta = {
  dur: 6,                 // default length (shots.json dur overrides)
  style: 'night',         // night | dusk | day | indoor | interior | hologram  (lighting + grade preset)
                          // indoor = any interior by day (museum, house, office, stairwell): warm, neutral
                          // interior = dim, cool night / ops room. Don't use interior for daytime rooms (goes purple)
  fov: 32,                // lens: 28–40 for dioramas, 40–45 for action
  dof: { aperture: 0.002, maxblur: 0.009 },  // false to disable; bigger aperture = shallower
  shadowSize: 40,         // half-size of the shadow box in metres; shrink for small sets (sharper shadows)
};
export function build({ THREE, world, props, fx, params }) {
  const { scene, camera } = world;
  // ...add objects...
  const move = fx.moves.orbit(camera, { target: [0, 3, 0], radius: 60, height: 30, from: 30, to: 55 });
  return (t, u) => move(u);   // u = t/dur. Return a number = focus distance (keeps subject sharp)
}
```
Objects with `userData.update(t)` (helicopter rotors, walking figures, markers) animate themselves.

## world
`scene, camera, renderer, key` (moon/key DirectionalLight), `hemi`, `setFocus(d, aperture?)`,
`aimKey(x,y,z)` (moves the shadow box onto the action — call it when the action is away from
the origin), `style`. Adjust a preset per scene with e.g. `scene.fog.density = 0.002` or
`world.key.intensity = 0.5`.

## props (all sizes in metres, all return THREE.Group unless noted)
| Builder | Notes |
|---|---|
| `ground({size, color, relief, seed, repeat})` | textured ground plane |
| `terrain({size, height, scale, color, seed, flatRadius, flatCentre})` | hills/mountains for aerials; flat patch for a town |
| `cityLights({count, radius, centre, size, color, roads})` | Points: lit town at night |
| `house({floors, w, d, floorH, windows, balcony, tank, seed, base})` | flat-roof concrete house |
| `annex({w, d, h})` | single-storey outbuilding |
| `wall(points, {height, thickness, closed, wire})` | perimeter wall through `[[x,z],…]` |
| `compound({seed})` | ready-made walled compound (main house, annex, shed, trees); `userData.poi` |
| `tree({h, seed, color})` | low-poly tree |
| `helicopter({color, scale})` | nose = +x; rotors spin via update |
| `blackhawk({color, scale, doorOpen, light})` | Black Hawk-type utility helicopter (faceted panels, open cabin door, nav lights, optional nose light); nose = +x |
| `car({color})` | nose = +x, headlights on |
| `figure({kind, pose, nvg, color, seed, speed})` | cheap low-poly stand-in for crowds/distant figures only; use `humans.human` for visible people |
| `room({w, d, h, base, floor, door})` | interior box open toward +z |
| `corridor({len, w, h})` | runs toward −z with a door at the end |
| `stanchions([[x,z],...], {height, rope, post, sag})` | brass rope posts with weighted bases and a sagging velvet rope (museums, cordons, queues) |
| `staircase({steps, rise, run, width, down, rail, material})` | a straight flight: treads with nosing, risers, stringers, handrail on balusters (`left right both`) or a wall rail (`wall`) |
| `table`, `monitor({on})`, `laptop`, `hardDrive`, `papers(n)` | evidence/office props |
| `lamp({color, intensity, distance})` | warm practical light with a bulb |
| `rng(seed)`, `noise2`, `fbm` | deterministic randomness |
| `mat.clay / concrete / dark / metal / flat / glow` | house materials |

- `studio({radius, intensity, lights})` — black studio, round turntable with glowing rim, spotlights.
  Add the subject to `g.userData.platform`, rotate `g.userData.turntable`. Override the style to neutral
  greys (see `videos/bin-laden-obstacles-demo/scenes/d3_studio.js`).

## humans (realistic people — use these for anyone the camera can see)
### Library people (first choice)
```js
const agent = await humans.human({ person: 'citizen04', pose: 'stand' });        // black suit, teal tie
const pax = await humans.human({ person: 'citizen13', walk: true, speed: 0.9, seed: 3 });
const lib = await humans.peopleLibrary();   // { citizen01: { sex, height, look, era, pack, file }, ... }
```
Ready-dressed scanned people (`engine/assets/people/`, credits in `packs.json`). They have no rig of their own:
`lib/people.js` rigs each one on load onto the MakeHuman skeleton of the same sex. It does this in four steps:
1. It points the donor's arms at the person's hands and its legs at the person's feet.
2. It copies skin weights from the nearest donor surface that faces the same way.
3. Points inside an arm's capsule only take weights from that arm, and the webbing under the arm gets a blend of arm and torso weights.
4. Finger weights are folded into the hand.

Everything that takes `body` also takes `person`: `pose`, `walk`, `speed`, `seed`, `upper`, `hat`, `rifle`,
`setPose` and `mixPose`. `height` overrides the default height of about 1.80 m for men and 1.65 m for women.
`outfit`, `clothes`, `colours`, `facial` and `hairColor` are ignored, because their clothes are their own.
The first call per person takes about 0.5 s; later calls reuse the fit.

Checks:
- `people_sheet.js` with `{"debug":true}` shows each person's wireframe (red) over the donor (blue) in the matched pose.
- Test a new pack with walk, sit, point and crossed before using it.

Known limits:
- `handsup` stretches the shoulders.
- The hands are mittens.
- Skirts follow the thighs: fine for walking, too stiff for running.

Add a pack (FBX/GLB/OBJ, A- or T-pose, facing the camera):
`scripts/import_people.py pack.zip --pack NAME --credit "..."`. Then look at its sheet and fill in `sex`, `height`
and `look` in `index.json`.

### Men: one mannequin body, dressed by the wardrobe
Every man (`body: 'man'`, alias `'male'`) is the same plain mannequin body rigged onto the MakeHuman man's skeleton,
wearing ONE textured face (`lib/heads.js`, `assets/people/heads/male_head.glb` + `male_skin.jpg`, user-supplied).
Men are told apart by clothes, hair, facial hair, hair colour, skin tone and hats:
```js
const a = await humans.human({ body: 'man', clothes: 'tee_shorts' });                     // grey tee, shorts
const b = await humans.human({ body: 'man', clothes: 'suit', hat: 'fedora', walk: true });
const c = await humans.human({ body: 'man', outfit: 'uniform', hat: 'beret' });
const d = await humans.human({ body: 'man', clothes: [['shirt', {color: 0x6a7f99}], ['trousers', {hem: 'shorts'}]],
                               hair: 'cropped', hairColor: 0x5a3a20, beard: 'full' });
const e = await humans.human({ body: 'man', clothes: 'worker', ...humans.randomLook(12) });   // random face look
```
- No `clothes`/`outfit` → `casual` (shirt + trousers). `outfit` `dark` → dark shirt + trousers; `suit`, `coat`,
  `civilian`, `uniform`, `operator` work as for the MakeHuman bodies.
- Shoes are always added (`shoes: 0x…`).
- The face: the textured head replaces the mannequin's blank one (cut off at the neck, skinned to `neck_01`/`Head`,
  so it turns and bends with the pose). A pose's `neck: [side, up, forward]`: `side` TURNS the head (+ = the
  character's left: 0.25 a glance ~19°, 0.5 ~36°, 0.75 ~50°, capped at 60°), `forward` nods it; it never leans over. Hair, brows and facial hair are shells grown from the head mesh itself, so
  they always fit the face; outside their shape they sink just under the skin, which keeps the edges clean.
  - Size: life-size, not the scanned mannequin's oversized skull. Stature = eye height / 0.936 and the head
    (chin to crown) is 1/7.5 of it (≈0.235 m on a 1.76 m man). The neck is centred front-to-back on the body's own
    neck, and the body is cut 1 cm above the wardrobe's neckline (`neck_01`).
  - Neckline: a fitted collar tube (measured ring by ring from the head's neck and the body's neck) covers the
    join, its bottom under the shirt. It takes the colour of the `collar` garment (a stand collar), else `shirt`,
    else `jacket` (a crew neck); bare torsos get none. Skinned chest→neck, so it stretches as the head bends.
  - `hair`: `none buzz cropped short side slick quiff curly long receding balding` (default `short`; under a hat
    the longer styles flatten to `cropped`)
  - `beard`: `none stubble moustache handlebar goatee chinstrap short full long muttonchops` (old `facial:`
    values still work: `moustache`, `handlebar`, `beard` → `full`); `beardColor` (default: `hairColor`)
  - `hairColor` (hair, brows, beard): `heads.HAIR_COLORS` has black darkbrown brown lightbrown auburn ginger blond
    sandy grey saltpepper white
  - `skinTint` multiplies the face texture and the body together (`heads.SKIN`: 7 tones, light → dark; keep the
    tint low in red, or dark skin turns orange in the comic grade)
  - `humans.randomLook(seed)` → `{hair, beard, hairColor, skinTint, colorName}`: a varied, plausible man per seed.
    Spread it into `human({...randomLook(7), clothes})` for crowds, juries, gangs, crews.
  - `face: 'blank'` keeps the old featureless head (and the old cap hair / facial hair).
- Arms (`lib/arms.js`): a scanned arm, shoulder to clenched fist, replaces the mannequin's arms and hands on every
  man with the new face. It is laid along his arm bones (wrist, elbow, shoulder), sized slice by slice to the
  mannequin arm and kept inside its outline, so sleeves still cover it, and it takes the skin weights of the arm it
  replaces: it bends at shoulder, elbow and wrist exactly as his sleeves do. Every pose (standing, sitting,
  walking, aiming, pushing, pointing…) now uses a scanned open hand (`lib/hands.js`, `assets/people/hands/`) whose
  fingers are rigged and curled per pose: its cuff follows the scanned forearm's own cross-section angle by angle,
  laps 1 cm over its end and carries the arm's skin weights there, so wrist and forearm read as one piece. The
  finger bones are moved onto the scan's own finger centrelines (phalanx proportions 0.47/0.28/0.25, thumb
  0.36/0.36/0.28) with weights that blend across each knuckle's plane, so fingers bend at their creases without
  tearing. `grip` in a pose sets the curl: a number 0..1 (0.3 relaxed, 0.7 holding a handle, 1 a fist with the
  thumb wrapped over the fingers), one value per finger (`{index:0, middle:1, ring:1, pinky:1, thumb:0.9}` is
  `point`), or one per hand (`{r: …, l: …}`). Curls cascade (pinky tighter than index) and close slightly toward
  the middle finger; the thumb reaches for the curled fingers. Defaults: 0.3 when a pose sets none (`stand`, walking), `handsup` 0.08, `sit` 0.25,
  `crossed` 0.55, `push` 0.7, `aim`/`lowready` 0.8, `think` 0.75 (right), `fist` 1. Any pose object can set
  `open: false | 'l' | 'r' | ['l','r']` to show the sculpted clenched fists instead (all hands are open by
  default), e.g. `{...humans.POSES.stand, grip: {r: 0.9, l: 0.3}}`; `model.userData.arms.setOpen()` does it by
  hand. Arm and hand share one skin: both are vertex-coloured to the neck's skin tone and take `skinTint`.
  The join to the body is half-way down the upper arm (under any sleeve), not at the shoulder: the mannequin's
  arm is clipped off there on a plane, the scan's top is pressed onto that plane at the stump's own outline and
  takes the stump's skin weights, so the two meet within millimetres in every pose (the scan is fitted in the
  posed body, then un-skinned to the bind pose, `unskin()` in `lib/hands.js`). `arms: 'mannequin'` keeps the old arms and
  open hands (for a shot that must show fingers). Tuning: `ARMS` in `lib/arms.js` (roll of the fist, fist size,
  fit). The asset was prepared offline: `tools/arm_prep.py` (decimate, bake colours, straighten along the
  centreline) and `tools/arm_write.py` (recolour, smooth, landmarks) → `assets/people/arms/male_arm.{glb,json}`;
  `tools/hand_bake.py` bakes the hand's texture to vertex colours recoloured like the arm (seams welded, colour
  smoothed) → `assets/people/hands/male_hand.glb`.
- The first call takes about 2 s (the body is fitted and cached); the head adds ~0.3 s a man.
- New presets for him: `tee_shorts`, `tee` (tee + trousers), `casual`. New garments: `['shoes', {color}]`,
  `['hair', {style, color}]`, `['trousers', {hem: 'shorts'|'knee'}]`.
- **Real garments** (`lib/garments.js`, `assets/people/garments/`): textured clothing models (a knitted sweater,
  a leather jacket with jeans, an open jacket over a shirt, a two-piece suit) fitted onto him at run time. Presets:
  `sweater` (red), `sweater_navy`, `sweater_green`, `sweater_grey`, `sweater_cream`; `open_jacket` (pale pink),
  `jacket_khaki`, `jacket_navy`, `jacket_olive`; `leather`; `suit2` (black), `suit_grey`, `suit_navy`, `suit_brown`.
  Or as a garment in a list: `['garment', {id: 'sweater_zip', color: 0x2e4433}]` — `color` recolours the main
  cloth only (texels near the texture's median colour are shifted to it; a shirt, zip or stitching keeps its
  colour). A `top` covers the shell `shirt` (and `jacket`), so give it `trousers`; an `outfit` replaces shirt,
  trousers (and shoes or jacket) — the `covers` list in `index.json`. Prefer them to the shell `suit`/`casual`
  for modern men close to camera; the shells stay for period dress (worker, gentleman, uniform, coat…).
  - Poses: all four hold up in stand, walk, sit, crossed arms, point, aim and think. A figure made with
    `pose: 'aim' | 'lowready' | 'point' | 'crossed' | 'think' | 'push' | 'handsup'` (and not walking) wears a fit made
    for that pose (`<id>@<pose>.fit.bin`, ~20–40 s the first time): bent into the pose from the garment's modelled
    arms in 15° steps, then settled (sleeves stay on the arms, the rest may fold but not stretch or sink into the
    skin), so no web hangs between a lifted arm and the ribs. Switching such a figure to another pose with `setPose`
    mid-shot keeps the first pose's fit: make a second figure instead. The open jacket's double cuff is ragged in an
    extreme wrist close-up.
  - How it fits (once per garment, ~8–15 s, then cached in `<id>.fit.bin` next to the GLB — delete it and the `<id>@*.fit.bin` after
    changing the GLB, the body or `garments.js`): the garment is scaled and placed by a grid search so its outer
    surface lies just outside the skin; its sleeves and legs are swung onto his arms and legs; a garment modelled with
    its arms out more than 25° is draped down in 15° steps; sleeves are found along the cloth (grown from the forearm, nearer the arm's
    skin than the trunk's) and take the arm's weights, the rest takes the nearest skin's (smoothed over ~10 cm of
    cloth); each piece is pushed out of all skin but the hands, inner pieces (a shirt under a jacket) 3 mm under
    outer ones; trunk cloth below the armpits standing more than `loose` off the body is drawn in (so a side panel
    left outside a lowered arm does not flap); bridge triangles (sleeve to trunk) and cloth buried inside the arm
    below the armpit are dropped; sleeve cloth hanging more than `sleeve` (3 cm) off the arm's skin is drawn in;
    then it is un-skinned to the bind pose. At run time `cover()` hides body skin, shell clothes and inner pieces where
    a garment covers them.
  - Adding one: `python3 -I tools/garment_prep.py IN OUT.glb [--texture IMG] [--zup] [--flipv] [--subdivide 1]`
    (IN: .glb/.gltf/.obj/.dae/.blend; one mesh out, y up, facing +z, texture embedded; `--subdivide` for low-poly
    models), then an `index.json` entry: `file`, `kind` (`top` | `outfit`), `covers`, `look`, `era`, optional
    `off` (skin clearance, default 0.008 m), `pull` (loose cloth over an arm is drawn in to this distance),
    `loose` (trunk cloth further than this off the body is drawn in, default 0.05 m), `sleeve` (default 0.03 m) and `smooth` (Taubin passes
    that iron anatomy sculpted into the back panel flat — the open jacket uses 20; check the back view).
    Check it with a pose sheet (stand, sit, crossed, point, walk, aim, think) front and back. Debug:
    `globalThis.GARMENT_DEBUG = 1` logs the fit; `GARMENT_RANKS = 1` colours pieces by layer, `'sleeve'` by sleeve
    weight (delete the `.fit.bin` before and after, it stores those colours).
  - Credit/licence: user-supplied, source not recorded; two were made with an AI 3D generator (see
    `assets/people/CREDITS.md`). Confirm before a public release.
- The old MakeHuman man (own baked clothes and face) is `body: 'mh_man'`; library people use it as their rig donor.
- Credit "Male Tshirt and Shorts - Plain Texture" by kanesk06 (Sketchfab), CC BY 4.0, in every video that shows him.
- Base bodies go in `assets/people/index.json` with `"base": true` (one closed skin, welded with
  `convert.mjs --weld --keep <mesh>`), then a `BODIES` entry with `base: '<id>'` in `lib/humans.js`.
  Their arms are separated from the torso by mesh connectivity, so hands resting on thighs don't drag them.

### MakeHuman bodies (period clothes, uniforms, kit)
```js
const op = await humans.human({ body: 'man', outfit: 'operator', walk: true, speed: 0.8, seed: 1 });
const boss = await humans.human({ body: 'man', outfit: 'suit', pose: 'think' });
scene.add(op, boss);          // build() must be async; movement: set op.position each frame
```
Crowds: call `humans.human()` once per person (the model loads once; each call is cheap). Never `.clone()` a
human: the copy stays bound to the original's skeleton, so every clone collapses onto the first one's spot.
About 60 people render fine at 1080p; vary `body`, `hat`, `coatColor` and `seed`.
Rigged MakeHuman bodies (CC0) with fingers and 51 face expression controls.
- `body`: `man` (the mannequin above), `mh_man` (1.77 m, own baked clothes), `woman` (long hair, sports top: use with `casual`/`dark` only),
  `heavy` (older, heavy-set), `woman2` (ponytail, fully covered: use for suits/uniforms)
- `outfit`: `operator` (fatigues + helmet, NVG, plate carrier, pack, rifle), `uniform`, `suit`,
  `coat`, `civilian` (knee-length tunic over trousers, skull cap), `dark`, `casual`.
  **`casual` is the model's own modern clothes (sweatshirt with a logo, jeans, trainers): never use it before ~1980.**
- **Clothes (`lib/wardrobe.js`)**: `clothes: '<preset>'` dresses anyone in real garments that are skinned to the
  skeleton, so they bend at the elbows, knees and hips and coat tails swing with the stride instead of the legs
  poking through. Presets: `worker` (collarless shirt, waistcoat, wool trousers), `smock` (knee-length work smock,
  buttoned), `labourer` (shirt, work jacket, trousers), `gentleman` (three-piece suit, white stand collar), `suit`,
  `coat` (overcoat over a suit), `tunic`, `uniform`, `blouse_skirt` (1900s woman: blouse, ankle-length skirt), `dress`.
  `colours: { shirt, jacket, waistcoat, trousers, skirt, collar, buttons }` recolours parts; `shoes: 0x…`.
  Or build your own list: `clothes: [['shirt', {color}], ['trousers', {}], ['jacket', {length:'hip', vneck:0.3}],
  ['skirt', {length:'thigh'|'knee'|'shin'|'ankle', flare, open}], ['collar', {}], ['buttons', {count}]]`.
  The outfits `suit`, `coat`, `civilian` and `uniform` use the wardrobe automatically. Avoid pure white/black
  cloth: the cel shader clips them to flat white/black (use ~0xbcb5a5 for "white", ~0x26262a for "black").
- Faces: for `body: 'man'` see "Men" above (`hair`, `beard`, `hairColor`, `skinTint`, `randomLook`). For the other
  bodies: `facial: 'moustache' | 'handlebar' | 'beard'`, `hairColor`. Most men before ~1930 wore moustaches; vary
  hair, beard and colour so a crowd is not one man repeated.
- `pose`: `stand aim lowready sit point crossed think handsup fist` (in `humans.POSES`)
- `walk: true` walks in place with a code-driven gait (heel strike, roll, toe push-off, swing; planted feet
  held still by leg IK, pelvis dips in double support, upright trunk, arms swinging opposite the legs). Move the
  group at `p.userData.groundSpeed` m/s (1.15 × `speed`) and the planted foot stays fixed on the ground;
  `p.userData.cycle` is one full stride in seconds (~1 s for a man). Operators walk at low ready, others with free arms;
  `upper: '<pose>'` overrides the upper body while walking.
- `seed` varies the idle breathing and tie colour; `skinTint: 0xRRGGBB` multiplies skin colour.
- `p.userData.setPose(name | poseObject)` switches pose mid-shot; `p.userData.bones` exposes the skeleton.
- `humans.mixPose(a, b, k)` blends two poses (names or objects): animate a gesture smoothly with
  `p.userData.setPose(humans.mixPose('sit', reach, THREE.MathUtils.smoothstep(t, 1, 2)))`. Custom poses are
  `{ ...humans.POSES.sit, upperarm_l: [x, y, z], ... }` (directions in the character frame, +z forward, +x = its left).
- To attach a prop to a hand (a note, a bag, a briefcase), call `p.userData.update(t)` and `p.updateWorldMatrix(true, true)`
  in the frame function, then read `p.userData.bones.middle_01_r.getWorldPosition(...)`. update(t) is idempotent per
  frame, so the engine's own call afterwards changes nothing.
- Seated: `pose: 'sit'` lowers the body; put a chair behind it.
- Period dress: `outfit: 'coat'` (knee-length overcoat, `coatColor`), `hat: 'flatcap' | 'cloche' | 'fedora' | 'bowler' | 'beret'`
  (hats are fitted to each model's hair, so they sit on the head from every angle)
  (`hatColor`). `rifle: 'bolt'` gives anyone a scoped wooden-stock rifle (`'carbine'` the modern one) held in the
  `aim` / `lowready` poses. Pose `push` (both hands forward at waist height) is for prams and carts:
  `walk: true, upper: 'push'`. Turn an aiming figure side-on to the camera, or the rifle points at the lens.
- **Main characters of a new video: `lib/character.js`, see `references/characters.md`.**
- **A face close up: `lib/faces.js`, see `references/faces.md`.**
- **People doing things together: `lib/together.js`, see `references/together.md`.**
- **Light and colour: `lib/light.js`, see `references/light.md`.**
- **More than about 10 people in a new video: `lib/crowd.js`, see `references/crowds.md`.** (What follows is for the older parts.)
- Each person is ~12k vertices; 10–15 per scene renders fine. For crowds or tiny distant
  figures use the cheap `props.figure` instead.
- Credits: see `engine/assets/humans/CREDITS.md` (one CC BY line to put in the description).

## The cast (`cast.*`, lib/cast.js): the people for new videos

Real-looking people (Microsoft Rocketbox, MIT) with 52 face shapes and full fingers. **Use these for anybody near the camera in a new
video**; `humans.human` stays for the finished films. Period dress for the cast: `dress.*`; acting, touching, camera plan, sound, check: `references/acting.md`. Needs `meta.soft: true`.

- `const m = await cast.person({ who: 'dan', wear: 'suit' })`. `who`: `dan`, `rose` (the leads) or any head: `m_shirt m_suit m_casual
  m_police m_vest m_soldier m_doctor m_blue m_worker`, `f_cardigan f_suit f_soldier f_doctor f_police f_pilot f_casual`.
  `wear`: the same names without `m_` / `f_`. Any man's head fits any man's clothes, women likewise; hands take the face's colour.
  `without: ['hat', 'pistol']`, `height` (m), `tint` (multiplied into the clothes). In one shot give each person another head.
- Same handles as living people below: `userData.live.set`, `userData.hands`, `motion.actor`, `cam.*`. `userData.face.raw({ CheekPuff: 1 })`
  reaches the 52 shapes directly.
- Feelings by name, for face **and** body: `userData.live.set({ mood: [[0, 'calm'], [2, 'afraid', 0.3], [5, 'relief']] })`: calm happy laugh
  proud surprised shocked worried afraid terrified sad crying angry furious disgusted doubt thinking determined tired pain relief (`cast.FEEL`:
  face, posture, trembling, fists, breath; add new ones there). `cast.clipFor('afraid', 'f')` is a movement that goes with it. The posture
  is added on top of any movement: somebody can run afraid or sit crying. Never leave a person on screen without a mood.
- about 125 movements with recorded fingers: `m_…` and `f_…` in `engine/assets/motion/index.json` (walk, run, talk in six moods, listen, phone,
  drink, papers, sit, get up, crouch, knock, turn, photograph …). The older clips (climb, stumble, hang, crouch_walk) work too.
  Setting `opts.grip` or `hands.set` replaces the recorded fingers. Walks and runs move forward by themselves; `still: true` stops that.
- More people: `tools/cast_bake.mjs`, then `tools/cast_textures.py`. More movements: `tools/cast_motion.mjs`. Take flags, unit patches and
  names off uniforms. Credit line: `engine/assets/cast/CREDITS.md`, in every description.
- Test scenes: `videos/animation-test/scenes/reel.js` (movement), `acting.js` (every feeling), `actions.js` (props, climbing, falling), `parade.js` (outfits, close-ups); `film.sh` joins them.

## Living people (`live: true`): faces, life, recorded movement, tailored clothes, camera

Test scene with everything in use: `videos/animation-test/scenes/rooffall.js`; hands, different people and soft
light: `scenes/briefing.js`. All of it is opt-in, so older films keep their look.

- **Life** (`lib/life.js`): `const m = await humans.human({ clothes: 'police_vest', live: true })`, then
  `m.userData.live.set({ look: [[0, 'ahead'], [1.2, otherMan], [3, V(5, 2, 0)]], mood: [[0, 'calm'], [2, 'shocked', 0.15]],
  say: [{ at: 4, dur: 1.3, text: 'Someone is up there', loud: 1.2 }], effort: 0.6 })`. Blinking, breath, weight shifts and
  small eye jumps come by themselves. Moods: calm worried shocked afraid angry effort focus sad smile, or your own channels.
  Look at things in front of him: a target behind is let go of.
- **Recorded movement** (`lib/motion.js`): `await motion.actor(m, [{ clip: 'run_stop', at: 0, to: 1.6 }, { clip: 'wait', at: 1.6,
  blend: 0.4 }], { turn, ground: 0 })`. Clips and what each shows: `engine/assets/motion/index.json` (walk, run, stop, sit, stand
  up, ladder, hang and drop, stumble, cower, explain, phone, wait ...). `hips`, `upright`, `hands`, `warp`, `still` bend a clip to
  the set. More clips: `tools/mocap_bake.py sheet` to look, `bake` to add. Credit line: `engine/assets/motion/CREDITS.md`.
  Football: `kick` (strikes at 1.73 s), `kick_run` (1.47), `kick_pass` (1.37); read `ball_r` at that second to place the ball (example: shot 103 of
  `videos/pablo-escobar/scenes/hill_p3.js`). `jog` and `sprint` run on the spot: with `along` he never gets anywhere; use `m_run` for people who cover ground.
  Prefer this to hand-made poses for anything that moves.
- **Clothes** (`lib/tailor.js`): presets `dress_suit shirt_trousers shirt_tie police_shirt police_vest fatigues`, or a list of
  `t_shirt t_tie t_trousers t_belt t_jacket t_field t_vest t_boots`. Mid-tone colours: dark ones go black in the comic look.
- **Camera** (`lib/camera.js`): `cam.cuts(camera, [{ at, shot, fov, shake, push }], { jolts: [[t, 1.2]] })` with `cam.at`, `cam.ots`
  (over the shoulder), `cam.close`, `cam.follow`, `cam.passBy`. Tense scene: a cut every 1 to 2.5 s; let a fall play in one shot.
- **Different people** (`lib/shape.js`): `human({ live: true, sex: 'f', who: 'heart', age: 0.15, weight: -0.2, build, height, hair: 'bun' })`.
  `who` for men: plain square long round sharp broad hawk boyish; for women: oval heart strong soft. `age` 0 young to 1 old,
  `weight` -1 thin to 1.2 heavy. Women's hair: `bob shoulder bun ponytail`. A woman is 1.65 m unless `height` says otherwise. Give everybody
  in one shot a different `who`, age and weight. Row of all of them: `videos/animation-test/scenes/people.js`.
- **Hands** (`lib/grasp.js`): `const h = m.userData.hands; h.set({ r: [[0, 'relaxed'], [2, 'point'], [4, 'fist', 0.4]] })`; shapes:
  relaxed talk flat desk point tap fist tense claw pen phone two wide. `h.hold('r', cup, { r: 0.04 })` closes the fingers until they
  touch it (`kind: 'pen'`, `from`/`to` for picking up and putting down). `h.wrist('r', point, { palm, fingers, by: 'index' })` gives the
  wrist place for a fingertip, palm or grip to be exactly at a point; feed it to the `hands` of `motion.actor`.
  Close-ups of a hand on an object need a still of their own: check that the object can be seen between the fingers.
- **Soft light** (`meta.soft: true`, tune with `rim`, `rimColor`, `blur`): smooth shading on skin and cloth, dark cloth keeps its folds,
  light edge round people, background a little out of focus. Films without it look as before. Keep walls and clothes pale in colour.
- **Rendering in pieces**: give `cam.cuts` a `warm: (t) => people.forEach((m) => m.userData.update(t))`, or a close-up jumps where a
  piece starts in the middle of a shot.
- **Check for jerks** before rendering: `--params '{"probe":1}'` in the test scene lists the biggest frame-to-frame jumps of every
  joint (metres per frame squared); above about 0.2 is a visible snap.

## period (1930s–40s, `period.*`; generic: no badges, flags are plain colour)
- `vintageCar({kind: 'limo'|'open'|'truck'|'jeep', flags, passengers, speed})` — nose +x; wheels turn at `speed` m/s
  (move the car yourself). Very dark paint vanishes in the comic look, so "black" cars are painted blue-grey.
- `convoy([...kinds], {speed})`, `pram()` (handle at +x, `userData.handle`), `birds({from, dir, speed})`
- `pines({count, area, h, ground, avoid})` — hundreds of conifers as ONE merged mesh (fast); `ground(x,z)` sets heights
- `bush({size, color, berries})` — merged leafy bush, optional red berries (foreground cover)
- `alpine({peak, valley, road, snowLine})` — snowy peaks round a flat valley with an optional winding road ribbon
  along x; `g.userData.h(x, z)` gives ground height (in the group's own frame: rotate the group, map coordinates)
- style `day`: overcast alpine/forest daylight (use for exteriors in the 2nd reference's look)

## fx
- `moves.orbit(cam, {target, radius, height, from, to, rise})` — degrees; slow by default
- `moves.dolly(cam, {from, to, lookFrom, lookTo})`, `moves.push(cam, {pos, target, amount})`
- `moves.path(cam, [{pos, look}, …])` — smooth spline through keyframes
- `moves.follow(cam, obj, {offset, look})` — chase cam in the object's local frame
- `handheld(cam, t, amt)` — add after a move, ground action (S3) only
- `seg(t, a, b, ease)` — 0→1 progress between times a and b, for timing actions
- `hologram(group, {color, edge, strength})` — turn any model into the blue (or green) hologram
- `holoGrid(size, div)`, `marker(radius)` (pulsing red ring), `lightCone({length, radius})`
- `ease.linear / inOut / out / in / sine`
- `textPlane(text, {color, height})` — flat Oswald text in the world
- `rain({count, size: [x,y,z], speed, wind: [x,z], len, opacity})` — falling streaks (deterministic in t); add it and
  call `rain.update(t, centreOrCamera)` each frame. `wind` = slant; for a fast jet give a big wind along the airflow.
  Thin bright lines on the sky stay bright in the comic look (only the darker side of a colour edge gets ink there).
- `measure(a, b, {label, up, tick, textH, onTop})` — red measurement line with end ticks and a label lying
  along it; `g.setProgress(k)` draws it on. The label turns itself to stay readable from any camera.
- `xray(obj, {color, wire})` — blueprint: translucent blue body, bright edges, faint full wireframe
- `highlight(obj, {color})` — outline a part's edges (green armour edges in the reference)
- `clay(obj, color)` — one flat material: white clay crowds / mannequins, or a part isolated in red

## Templates (engine/scenes/)
| File | Catalogue | What |
|---|---|---|
| `compound_night.js` | S1 | diorama of the compound + neighbourhood, slow orbit |
| `heli_approach.js` | S2 | two helicopters over hills toward a lit town, chase cam |
| `raid_hover.js` | S1+S2 | helicopter hovering over the compound, team moving in the yard |
| `hologram_table.js` | S4 | blue hologram of the compound on a planning table, green helicopter |
| `corridor_breach.js` | S3 | operators stacking down a corridor, handheld |
| `evidence_desk.js` | S10 | desk with old computer, drives, papers; push-in |
| `briefing_room.js` | decision | officials round a desk in a dark office; push-in |

## Places (`place.*`, lib/place.js)

For new videos. Rooms, windows, lamps, dirt, clutter, background life and outdoor ground; needs `soft: true, place: true`
in `meta`. Process, table of functions and pitfalls: `references/places.md`.

## Making a new location
Build it from `house`/`annex`/`wall`/`tree` at real-world scale (look up the real layout:
wall heights, floors, distances), keep the camera high and far with a long lens (fov 28–35)
so it reads as a miniature, and let depth of field blur the foreground and background.
The same layout turned into `fx.hologram(...)` gives the planning-table shot for free.

## Look checklist (check every still)
- Walls read pale lavender-grey, ground mid-dark; nothing pure black except windows.
- One warm practical light at most in night scenes; red only on the subject of attention.
- Subject in focus, foreground/background soft. No floating or intersecting objects.
- Camera always moving, slowly.

## Comic look (`--look flat`)

Any scene renders as a 2D comic-book illustration with no scene changes:
`node render.mjs scenes/compound_night.js --look flat --still 3 -o f.jpg` (or `meta.look = 'flat'` in the scene,
or `"look": "flat"` on a shot in shots.json).

How it works (all in `lib/world.js`):
- Lit materials become cel-shaded (`MeshToonMaterial`, 3 tone bands). Basic/emissive materials (screens, holograms, city lights) are kept.
- Procedural noise textures are replaced by their average colour, so walls and ground read as flat fills. Model textures (skin, hair, labels) stay.
- Ink lines come from a second geometry pass (normals + depth): silhouettes where depth jumps, creases where the surface turns, plus strong colour edges. Line width scales with output size (about 1.6 px at 1080p).
- Brightness is posterised (hue kept), with halftone dots in the shadows and a light paper texture. No depth of field or film grain.
- Lighting is rebalanced per style through `style.flat = { hemi, point, exposure }`: ambient ×hemi, point and spot lamps ×point (hard rings on cel-shaded walls otherwise), exposure ×exposure. Defaults: night {hemi 2.4}, interior {hemi 4.2, point 0.4, exposure 1.15}, hologram {hemi 2.5, exposure 0.75}, others {hemi 1.5, point 0.45, exposure 0.95}. A scene can override it: `createWorld({ override: { flat: {...} } })` or set `meta.override`.
- Costs about 1.7 s a frame at 1080p on the software renderer, from the extra geometry pass.
- Debug: `--inkdebug 1` shows the normal buffer, `--inkdebug 2` the depth bands.

Keep one look for the whole video: don't mix comic and 3D shots, except that 2D graphics (maps, chains, titles) sit fine with either.

Worked example: `videos/bin-laden-comic-30s/` remakes the first 30 s of the reference in the comic look
(8 shots, narration timed to the original's speech slots, ambience built from `sound.py rotor` + brown-noise wind).

## Baking sprites for 2D shots

`engine/scenes/sprite.js` frames one object (`params.make` = `period.vintageCar`, `period.pram`, `humans.human`,
`props.helicopter`…) on a flat background with a fill light from the camera side. `scripts/bake_sprite.py`
renders it on magenta and on green and recovers an exact alpha matte from the difference, so the PNG has no
key fringes. `--frames N` bakes an animation (humans' `userData.cycle` gives the walk-cycle length) with one
shared crop box, for `collage.py` sprites with `"frames"` and `"frame_fps"` = N / cycle.
Orientation: period vehicles face right at yaw 0; humans face left at yaw 90 (flip in the collage).
Library people bake the same way and keep their pack's credit in `credits.json`:
`bake_sprite.py assets/2d/agent.png --make humans.human --args '{"person":"citizen04","walk":true}' --yaw 90 --frames 8`

## Drawn objects in 3D (`found.flipbook`)
A Remotion PNG sequence (`remotion/render.mjs`) as a flat animated cut-out in a 3D scene:
```js
const limo = await found.flipbook(A('remotion/limo'), { frames: 30, height: 2.5, ground: 498 / 520, rate: 1.5 });
scene.add(limo);   // faces +z; frames advance by themselves (userData.update), userData.frame = frame on screen
```
Works where the camera sees the object side-on: convoys crossing the frame, a pram walked past, a cut-away face,
banners, ceiling lamps (`blend: true` keeps a soft light cone, `anchor: 'top'` hangs it). Seen from behind it
mirrors, which suits vehicles; head-on it vanishes, so keep 3D models for nose-on and orbiting shots. Frames of
the same folder are loaded once however many copies there are. `videos/hitler-found-60s/scenes/_found.js` has a
`sprite(found, id)` table of heights and ground lines for every drawn object.

## Found models (`found.model`)

`await found.model(absPath, { length | height | width | size, yaw, paint: {'<part regex>': 0xhex}, tint, hide: '<regex>',
flatColours, anim, names })` loads a glTF fetched by `scripts/find_models.py`, scales it to real size, stands it
on y=0 centred, and adapts it: `paint` recolours matching meshes/materials (drops their texture), `hide` removes
parts (modern plates, logos, extra props), `flatColours` swaps every texture for its average colour (clean comic
fills), `anim` plays the model's own clip through `userData.update(t)`. `names: true` prints the part names
(as `MODEL_PARTS` on stderr) so you know what to paint or hide. Orientation differs between sources: render a
still and set `yaw` so vehicles face +x like the engine's own. Photoscans (Poly Haven) keep their textures and
cel-shade into a gritty printed look; prefer models under ~150k faces.

Lessons from found Sketchfab models (Antwerp test, `videos/antwerp-heist-60s`):
- Older exports use `KHR_materials_pbrSpecularGlossiness`; the loader maps it back (diffuse texture + alpha), else
  they render blank or as white triangles.
- Fully metallic materials go black (nothing to reflect): set `metalness ≈ 0.15`, `roughness 0.6` and lift
  `color` (×1.5–2.5) after loading. `flatColours` on such a model also goes black.
- Parts are often merged into one mesh (a vault door baked open with its frame): a door can't then be closed;
  use it for the open shot only. To line a model up with scene geometry, raycast it on a grid to find holes.
- Trees: alpha-card pines work as a forest when each mesh is scattered as a variant with a hard alpha cut
  (`alphaTest 0.5`, not blended) and tinted for the light (night ≈ `0x5a8098`); see `found.forest()`.

`found.sky(world, jpg, { yaw, fog, fogRow })` — panorama as background (dome hidden), fog coloured from the
panorama's row `fogRow`/32 (17 = ground just below the horizon). `grounded: { height = 1.7, radius = 40, shadow }`
projects it onto a ground-flattened dome instead (three's GroundedSkybox): the photo's floor is the ground. Check
the panorama first with `scripts/sky_sheet.py` (eight views labelled with the same yaw). `found.surface(dirOrJpg, { repeat })` — tiling
colour map from a Poly Haven texture folder. `found.cards(pngs, { count, area, h, seed, avoid, ground, cross })`
— cut-outs as crossed vertical cards in one mesh (MeshBasicMaterial, alphaTest; excluded from the ink pass, so
the sprite's own ink is what shows); sunk 3 % into the ground to hide root discs.
