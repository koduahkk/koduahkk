# Light and colour (new videos)

**Approved by the user on 2026-12-25 as the standard for light and colour in every new video** (seen in the nine before/after clips and the sheet of set-ups).

`engine/lib/light.js` (`kit.light`), set-ups in `engine/assets/lights.json`, `scripts/light.py` for the whole film. Examples:
`videos/animation-test/scenes/light.js` (nine scenes lit again), `scenes/lighttest.js` (three people under every set-up: `params.light`).
Finished films stay as they are: everything here works only with `lit: true` in the meta, which `light.meta` sets.

## In a scene

```js
import { meta as lit } from '/engine/lib/light.js';
export const meta = lit('office_night', { dur: 6, fov: 30, mood: 'still_night' });      // look, grade and limits; mood = the one of the film plan
…
light.set(world, 'office_night', { at: [0, 0, 0], from: [-1.6, 2.1, 1.4], lamps: [[2.9, 1.7, -2.2]], wall: [0, 1.6, -2.8] });    // LAST thing in build(), after people and camera
```

| option | |
|---|---|
| `at` | the middle of the action, on the floor |
| `from` | where the main light stands: the window or lamp one can see or guess. Rooms always; outside only at night (street lamp, fire) |
| `window` | the same for a window, if `from` is not given |
| `lamps` | lamps in the picture: they glow, they light little |
| `wall` | a place on the back wall with some light on it, so that people stand out |
| `power` | factors `{ key, fill, back, lamp, wall }` |
| `face`, `mean`, `k: { name: 0.8 }` | other goals: for all faces, for the picture, for one person who should stay darker |
| `people` | who is measured; default is everybody whose face can be seen |
| `free: [[t0, t1]]` | no correction there: the light goes out, a bomb, a door opens |
| `fresh: true` | takes away lamps the scene had before |

Outside first `outdoors.make` or `outdoors.sky` with a sky that fits (`light.SCENES.sunset.sky[0]`), then `light.set`: it keeps that sun and only measures and grades.
Do not call `place.light` or `faces.light` as well. Exception: a very big close-up may still get `faces.light` (then `meter` sees it and gives less).

## The set-ups

`light.py list` (or `list still_night` for one mood of the plan).
Rooms: office_day office_night table_lamp corridor tubes (white tubes, no window) torchlight (`hold.beam(…, { raw: true })` for the torches) questioning firelight submarine red_alert. Outside: sun grey_day fog first_light sunset after_sunset moonlight
street_night burning. A new one is a line in `lights.json`: colours, strengths and goals, no code. `fog` only sets light and colour; the fog itself comes from
`outdoors` (`mist`).

## What the meter does

At every cut it draws the picture, looks at each face, at the whole, at black, and corrects up to nine times; during the shot only slowly, so nothing pumps.
In this order: exposure, more light in the shadows, a small lamp for the three nearest faces (always from the side of the main light), then the skin itself
(0.72 to 1.7, never more: nobody may change his skin colour). It costs a few pictures of render time at each cut.

- **Every skin has its own goal.** The brightness of the face in the head's own picture is read first. A dark face stays dark and gets shape, a light one is not whitewashed.
- Coloured light is partly taken off faces (`hue`), so a sunset does not make red men. Clothes and walls keep it.
- White paper, maps and walls roll off before they burn out. Dark wood keeps its drawing. Strong colours are held at `sat`; soft ones are not touched.
- A face behind a hand or a glass, in profile away from us, or smaller than 7 pixels at 640 wide is not measured.

## Checks

`render.mjs scene.js --light` measures three moments of every shot (`--light 1,2.5` own times, `--more` shows lamps and gains): face too dark or bright, black,
burnt out, colours too strong, flat. Do it before stills go to the user. A silhouette or a black picture on purpose may break the rule once in a film; say so in the shot's note.

## The whole film

1. After `direct.py`: `light.py plan plan.json` names the set-ups that fit each part's mood and says where nobody would see the change.
2. With the stills of each part, in order: `light.py film a.jpg b.jpg … -o strip.jpg`; with the film: `light.py film final.mp4 -o strip.jpg`. The strip shows
   pictures, main colours, brightness, warm and cold. Look for: one colour over the whole film, the strongest moment not standing out, white pages that burn.
3. Rules: danger colder and darker, safety warmer; the strong colour of the mood only on what matters; the most important scene is the darkest or the brightest of the film;
   the same light for more than about 75 s gets dull; the hour of the script wins over the mood.
4. Light comes from somewhere: before setting a lamp, say what it is. Between two shots of one scene the sun and the lamps stay where they are.
5. Paper cards and documents are not pure white: `#e9e2d0` at most.

## Learned

- A floor plane needs its texture in metres (multiply the uv by the size), else cobbles turn into blotches that look like bad light.
- For the war room the paper itself lights the faces (`bounce` in `table_lamp`).
- `power.fill` up is the cure for a dead black corner, not a lamp in the corner.
- People who walk into the shadow of a tree at night get too dark by the end: keep the path in the moonlight, or cut before. The meter follows only slowly inside a shot.
- A man who stands in the shadow of others by candle light turns brown: move `from` so that the light reaches every face that matters.
