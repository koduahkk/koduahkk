# Getting the place right

For every new film (the finished ones stay as they are). A place is planned, built, checked and **approved by the
user before any scene is filmed in it**. Four steps:

**The look is approved** (2026-12-24, after `office.js`, `desert.js` and `phone.js`): use it for the places of all new videos. Each
new place still needs its own board and its own yes. Learned from those tests: keep lamps weak near faces (they burn out to white),
let people react with the body when something happens, and let the rain show in close-ups too.

## 1. The place card – `scripts/place.py new videos/<slug> <id> "<name>"`

One JSON per place in `videos/<slug>/places/`. Fill it from real sources before building anything:

| field | what goes in |
|---|---|
| `facts` | what the place really looked like, each with a link and `sure: true/false`. Photos, plans, reports, satellite pictures. From at least two sites |
| `unknown` | what no source tells, and what we show instead. This also goes into the on-screen "approximate" note where it matters |
| `when`, `zone`, `lat`, `lon`, `weather` | the hour of the event. `place.py sun <card>` gives the height and direction of the sun and the light presets that fit |
| `size_m` | real width, height, depth |
| `light` | the preset, and **every source you could point at** (window, lamp, fire). No light without a source |
| `surfaces` | floor, walls, ceiling or ground, each with a found texture |
| `things` | 8 or more kinds of object, each with *why it is there*: who uses it, what it tells about the person |
| `wear` | dirt, damage, stains, and what made them |
| `life` | what moves although nobody acts: 2 or more |
| `contact` | what people touch, lean on, leave behind: footprints, dust, a warm cup |
| `avoid` | what did not exist yet, brands, seals, wrong plants |

`real: false` for an invented room: then no facts are needed, but say so on the board.

## 2. Find, then build

`place.py library [word]` lists every model the project already has; `place.py find <card>` searches for what is still
missing. Then build with `lib/place.js` (`place.*` in the scene kit). The scene needs `soft: true, place: true` in
`meta`; `place: true` lets light fall off softly on walls and floors instead of in three steps.

| | |
|---|---|
| light | `light(world, preset, { sun: sunAt(utc, lat, lon), north, fill, key, fog })`, `lamp(pos, { color, power, down })`, `shaft(window)` (real shadows of frame and blinds, beam in the air), `flicker(lamp)`, `air()` (drifting dust) |
| rooms | `room({ w, d, h, walls, floor, openings, grime })` with real windows, blinds and doors, skirting, dirt, dark corners; `material(textureDir, { metres })` = texture in real size |
| things | `part(file, /name/, { height })` takes one object out of a pack; `put(scene, thing, pos, turn)` sets it down with the dark patch under it; `papers()`, `pinned()`, `cable()`, `steam()` |
| outside the window | `cityNight()`, `carPasses(shaft)`, `frosted(door.glass)` (somebody walks past behind it) |
| outdoors | `land()` (relief, two textures), `ridges()` (hills in haze), `strew()` (stones, grass in clumps, `sway` for wind), `tuft()` (dry grass, shrub), `steps(person)` → `prints()` and `puffs()` |

| rain | `fx.rain()`, `splashes()`, `wet(camera, lights)` (long broken reflections on a wet road; call `.userData.show(t)` after the camera is set) |

Worked examples in `videos/animation-test/scenes/`: `office.js` (night, indoors), `desert.js` (sunrise, outdoors), `phone.js` (street in the rain).

What went wrong while making them, so look for it:
- A night room needs a weak lamp behind the camera (`shadow: false`, no halo), or the lower half of the picture is black.
- Close-up surfaces need a calm texture. Coarse ones (wood chips, bark) turn into noise under the ink.
- Stones under 10 cm become black blobs in the ink pass: use few, or let the texture carry them.
- Poly Haven plants lose their cut-out (JPG without alpha) and turn into black cards: use `tuft()` or a Sketchfab plant.
- Each lamp with a shadow costs time; two or three per scene, the rest `shadow: false`.
- Too dark at night is often a black surface, not weak light: repaint the car, brighten the asphalt, then add a soft lamp from the camera side.
- A street front is a `room()` with only the back wall and no ceiling.
- A phone at the ear: fix the handset to the head bone, not to the recorded hand (`phone.js`, `seat()`).
- These scenes are heavier in memory: at most two renders at once next to other work.

## 3. Check

- `place.py check <card>` – missing fields, facts without a source, licence, and light that contradicts the sun.
- `place.py look still.jpg …` – large empty areas, one colour everywhere, flat light, too dark, burnt out, too colourful.
- `place.py look --clip film.mp4` – a few seconds with a still camera and the person standing still: does anything else move?

The numbers only find the obvious. Look at every still yourself and ask: where does the light come from, what stands on
the floor and does it touch it, who was here an hour ago, what would a person who worked there say is wrong?

## 4. Approval board

`place.py board <card> --shots wide.jpg medium.jpg close.jpg -o board.jpg` puts the pictures and the card on one sheet.
Send it. When the user approves, write the date into `approved`; `place.py check <card> --final` must pass before scenes
are filmed there.
