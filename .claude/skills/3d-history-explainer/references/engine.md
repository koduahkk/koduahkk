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
  style: 'night',         // night | dusk | hologram | interior  (lighting + grade preset)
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
| `car({color})` | nose = +x, headlights on |
| `figure({kind, pose, nvg, color, seed, speed})` | `kind`: operator, civilian, suit · `pose`: stand, walk, aim, sit · faces +z |
| `room({w, d, h, base, floor, door})` | interior box open toward +z |
| `corridor({len, w, h})` | runs toward −z with a door at the end |
| `table`, `monitor({on})`, `laptop`, `hardDrive`, `papers(n)` | evidence/office props |
| `lamp({color, intensity, distance})` | warm practical light with a bulb |
| `rng(seed)`, `noise2`, `fbm` | deterministic randomness |
| `mat.clay / concrete / dark / metal / flat / glow` | house materials |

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
