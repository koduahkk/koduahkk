# Moving clothes and hair (new videos): `engine/lib/sway.js`

**Approved by the user on 2026-12-25 as the standard for every new video.** Finished films stay as they are: their people come from older parts and are not touched.

## Use
- `dress.person({ who, outfit })`: coat, skirt, jacket tail and hair move by themselves. `sway: false` gives the old fixed cloth.
- `cast.person({ who })`: ask for it once, `sway.on(person)`.
- Wind indoors is zero. In a landscape of `outdoors.js` the clothes take the wind of the grass. Anywhere else:
  `sway.wind({ speed: 6, dir: [1, 0.3], gust: 0.6 })`: metres a second, where it blows TO. 3 a breeze, 6 the coast, 11 a hard day; from 13 the hats should be off.
- Drivers and passengers (`vehicles.seat`) get sheltered air by themselves; riders of bicycles and motorbikes get the wind of the ride. Any other closed, moving place: `sway.set(person, { shelter: true })`.
- `sway.on(person, { fabric: 'cotton' })`: wool, cotton, tweed. Heavy cloth lags, light cloth flutters.

## What moves
Coat below the belt (opens over a leg, falls back) · skirts · the lower edge of jackets and doctor's coats · ponytails · the bob of `rose`.
Does **not** move: short hair, ties, trousers, sleeves, hats. Do not promise it.

## How to stage it
- Let it be seen: a coat reads best in a walk or run from three-quarter front, hair from the side. A turn or a stop shows more than a steady walk.
- Wind needs a reason in the shot: sea, grass, smoke, a door. Coat, grass and flags must blow the same way.
- Sitting: the cloth knows legs, not chairs. A long coat on a seat with arms may go into the wood: frame above the seat, or `outfit` without a coat.
- The arms do not push the cloth: a hand hanging in a side wind can go behind the coat for a moment.

## Check
`render.mjs scene --check` reports `a leg shows through the skirt/coat` and `the … is pulled out of shape`. Look at the moment it names before going on; deep crouches in long coats are the usual cause.
The cloth is worked out in steps of film time; after a cut or in a still it first lives through the 1.5 seconds before. So a film rendered in parts joins without a visible jump (measured: under 1 cm, 3.6 cm at most for a long coat at full run). Extra drawing time: about a tenth per person or less.

Test scene: `videos/animation-test/scenes/sway.js`; sheet of moments `bash ss.sh out.jpg '{"outfit":"detective_1940s","clip":"m_walk"}' 1,1.2,1.4`.
