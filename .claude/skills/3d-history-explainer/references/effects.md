# Water, smoke, fire and breaking things (new videos)

`engine/lib/effects.js`. One system for everything that splashes, burns, blows up or breaks, drawn with the same light, haze and ink line as
the set. Finished films keep their older effects (`fx.js`, `sea.js`, `raid_set.js`).

**Approved by the user (2026-12-25)** as the look for new films. Examples: `videos/animation-test/scenes/effects.js` (eight shots with sound), `fxtest.js` (each effect alone).

## In a scene

```js
const E = effects.make(world, { ground: at, wind: [1.2, 0.2] });        // on land: the height function of outdoors.make
const E = effects.make(world, { sea, wind: [2, 0.4] });                 // at sea: the water of vehicles.sea. Splashes and foam ride its waves
E.fire({ at: [0, 1.2, -3], size: [2.6, 2.4, 1.6] });
E.explode({ at: [0, 0, -30], t: 1.3, size: 12, kind: 'fuel' });
return (t) => { …people, vehicles, camera…; E.update(t); return focus; };      // LAST: it also shakes the camera
```

| wanted | call |
|---|---|
| a column of smoke, steam or dust | `E.smoke({ at, from, to, size, colour, rise, thick, heat, wisp })`; `at` may be an object or `(t) => [x, y, z]` |
| flames with their light, sparks, smoke | `E.fire({ at, size: [wide, high, deep], grow: [[0, 0], [3, 1]], smoke, light, shadow })`; `shadow: true` for the one main fire of a shot, or things near it seem to float |
| explosion | `E.explode({ at, t, size, kind })`: `fuel` rolling fire and black smoke · `bomb` · `shell` a fountain of earth · `grenade` flash, grey puff, splinters |
| something falls into water | `E.splash({ at, t, size, speed })`: `size` = its width in metres. A puddle on land: `colour: '#8d7c62'` |
| shell or depth charge in the sea | `E.plume({ at, t, size })`: `size` = height of the column |
| jet, leak, hose, bucket | `E.pour({ from, dir, speed, at, until, width, floor })` |
| bubbles under water | `E.bubbles({ at, from, to, area, top })` |
| a bullet or stone strikes | `E.hit({ at, t, on, normal })`: earth stone wood metal glass water |
| a window breaks | `E.glass({ w, h, pos, turn, t, point, push, speed })`: some pieces stay in the frame |
| a wall is blown open | `E.wall({ w, h, d, pos, turn, t, hole: [x, y, radius], push, mat, inside })`: use it as that piece of wall from the start of the shot |
| a crate falls and breaks | `E.crate({ size, pos, t, drop })`; without a fall: `drop: 0` |
| any other object | `E.shatter(object, { t, n, speed, dust })` |
| lumps thrown out | `E.debris({ at, t, n, size, speed, colours, dir })` |
| marks of wheels | `E.tracks(vehicle, { kind: 'tyre' \| 'chain' \| 'skid', from, to, before })` after `vehicles.road` |

The pieces fall by gravity, bounce, slide and stay lying. Every picture is worked out from the second alone, so stills and parallel renders agree.

## What it must look like

- **Size first.** Take it from the source (what exploded, how big was the thing), never from what looks impressive. Rough guide, not a source:
  hand grenade 1.5–2.5 m, mortar or field gun 3–6 m, a car's fuel 5–7 m, a fuel dump 10–20 m. Big things are slow: the same height of water takes the
  same time to fall in every film. `size` sets that; do not speed anything up.
- A hand grenade is a flash and grey dust, **not a ball of fire**. Only fuel burns like that. A shell in soft ground throws mostly earth.
- **Sound comes late**: 343 metres in a second. `foley.py` delays explosions by their distance by itself; the picture shakes at the same moment.
- People react after the flash, not on it (`act.react`). Nobody stands in the fire or the blast: `--check` says so.
- One big effect in a shot, and the camera holds still for it. Before it: a second of quiet. After it: smoke that stays, light that flickers, things
  lying on the ground. The next shots in the same place must still show them.
- Fire at night is the lamp of the scene: put people where it lights the face. By day it hardly lights anything (done by itself).
- Water in air is white, water in shade is blue-grey. The ring and the foam stay for some seconds after a splash.
- **Restraint.** Nobody is seen hit, burned or hurt: cut to the smoke, a face, the empty place. A real disaster is not shown bigger than it was.
- Never more than three flashes in one second: dangerous for viewers with epilepsy; `--check` counts them.

## Sound

Each effect notes its own: blast rubble splash glass shards wood chip clang, and the long ones fire and pour. `sound: false` on small extra fires, so
that three fires do not play three recordings. Recordings: Freesound, CC0 (`python3 scripts/foley.py kit`, then `credits`).

## Limits

- Smoke and flames are flat shapes turned to the camera: do not fly through them; keep 1.5 m away.
- Smoke does not go round walls or ceilings. For a room full of smoke: low `rise`, `wind: 0`, wisps.
- Broken pieces fall on the ground, not on each other: a heap looks flat from close by.
- `wall` and `glass` are pre-cut: a building of the kit does not break by itself; put one of these in the place of its wall or window.
- No waves breaking over a deck and no water rising in a room yet. `make(world, { max: 900 })` puffs at once; the check says when it is too few.
