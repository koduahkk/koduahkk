# Acting, touching, clothes, camera, sound, check (new videos)

**Approved by the user on 2026-12-24 as the standard for every new video** (seen in "The call" and "The envelope"). Finished films stay as they are.
The approval is for the look and movement; each film's clothes, places and stills still need their own yes.

Set `crisp: true` beside `soft: true` in every new scene's `meta` (and `place: true` for places): smooth unbroken lines, faces that keep their
colour under strong light (`skinMax`, 0.3). It draws about as fast as before. Finished films never get it.

Order inside `build()`: people → `motion.actor` → `live.set` → `act.*` / `touch.*` → shots → sound. In the update: people first (a person whose
hand follows somebody else is updated again after them), then carried things, then the camera.

## 1. Acting: `act.*`
A person who is only recorded movement looks at nothing. For every line of the story ask: what does each one notice, and what does it do to them?

| call | what happens |
|---|---|
| `act.react(m, { at, to, feel, size, step, hands, then })` | eyes go there, everything stops, a jolt, and only then the feeling. `size` 0.2 a noise … 1 a shot; `step` metres back; `hands: 'chest' \| 'up' \| 'guard' \| null`; `then: [t, feeling]` |
| `act.gesture(m, name, at, dur, { side })` | surprised startled disgusted doubt think determined relief plead stop |
| `act.listen(m, from, to, { who, seed })` | nods, glances, small shifts. **Everybody who hears a line gets this** |
| `act.nod no breath glance look mood` | single beats; `look` and `mood` slot into what is already planned |

- Reactions come *after* what causes them, never on the same frame. Big news: hold the face 1.5 s before anybody speaks.
- One strong gesture per shot. Two people never do the same thing at the same moment: give them other clips, seeds and times.

## 2. Touching: `touch.*`
`carry(scene, thing, [[0, 'rest'], [1.5, a, 'r'], [3.9, b, 'l'], [6.4, { pos }]], { r, grip })` plans eyes, reach, fingers and the hand-over.
Also `door`, `shake`, `grab` (arm or shoulder), `lean`, `atEar` (receiver at the ear while the body turns), and `goal` for anything else.
- Stand near enough: feet 0.75–0.9 m apart to hand something over or shake hands, 0.6 m to take an arm, 0.45 m from a table edge or door.
  The check says "stand nearer" when a back has to bend too far.
- A thing already in the hand when the scene opens: first step at `-3`.

## 2b. Holding and using things: `hold.*` (lib/hold.js)

Approved by the user on 2026-12-24 (sheet and reel of `videos/animation-test/holdsfilm.sh`): use these holds in new videos.

The thing leads, the hands follow the grips on it. So one or two hands stay on it whatever the body does. Never glue a thing to a hand by hand-set numbers.

- `const c = await hold.prop('suitcase', { kg: 24 }); hold.rig(scene, man, c, [[0, { world: [0.4, 0, 0.3], turn: 0.4 }], [1.6, 'carry'], [6, { world: [2, 0, 1] }]])`.
  Things and poses: see the head of `hold.js`. Call it after `motion.actor`; update people first, then the thing.
- **Weight**: `kg` bends the body away from the load, lifts the free arm, slows the pick-up and the walk. Set it from the story (3 = empty case, 24 = full).
- **Using**: `hold.write`, `unlock`, `smoke`, `beam` (torch light), `between` (two people, one stretcher). A drag, a sip: about 1 s each way.
- **Rifles** `ready port aim`: `sling` exists but was not tested. Garand = US, Enfield = British, by country and year. The pistol model is a Makarov (Soviet, from 1951): find another for older or western stories.
- **Paper to be read by the viewer**: camera over the reader's shoulder and the pose `lens` with `lens: [camera position]`. From the front the viewer sees the back of the sheet.
- **Smoke, torch light**: smoke shows best before a dark wall (`color`, `thick`, `blow`). Point the torch so that its pool of light falls inside the picture, or it looks as if it lit nothing.
- **Keys and other tiny things**: a hand covers them. Give them their own close shot from the thumb side (view `lock` in the test scene), or cut to the thing before the hand arrives.
- Stand 0.35 to 0.4 m from a box on the floor; the check says when he must stand nearer.
- The check adds: a held thing through the face or the body, a flat thing seen edge-on in a shot about it, a hand that does not reach its grip.
- Found models are in `engine/assets/props/` (credits.json there; `find_models.py restore` brings them back). Copy those credits into the film.

## 3. Clothes of the time: `dress.person({ who, outfit, … })`
`dress.OUTFITS`: detective_1940s businessman_1950s gentleman_1930s worker_1930s worker_1950s docker_1940s officer_army officer_navy officer_air
soldier_1940s greatcoat woman_1940s secretary_1950s woman_1920s auxiliary_1940s. Every part can be changed beside it (jacket, trousers, shirt,
tie, buttons, pockets, cuffs, belt, coat, skirt, hat). These are **starting points, not research**: find photographs of the real country, year and
service, set the colours after them, and list what is a guess on the script page. No national signs or unit badges. Show the user a sheet
(`videos/animation-test/scenes/period.js`) of everybody in the film before the scenes are built.

**Soldiers, approved by the user on 2026-12-24** (`videos/animation-test/scenes/soldier.js`): `dress.person({ who, outfit: 'soldier_1940s' })` and
`cast.person({ who: 'm_soldier', wear: 'soldier' })`. Before a film uses them: research country, year and unit; give them their gear. Known flaws: the 1940s
jacket keeps a faint mark on the chest and the outline of the pack on the back (cover it with a pack or avoid close shots from behind); the
modern cap is desert-coloured on a green-grey uniform.

## 4. Camera: `cam.plan(beats, { side, end })` → `cam.cuts(camera, shots, { warm })`
Write what happens (`where`, `talk`, `react`, `do`, `thing`) and the planner picks size, side and cutting point; replace any shot by hand with
`shot:`. Why it looks edited: it cuts to a face just *before* the news arrives, cuts *into* a movement, stays on one side of two people, comes closer
each time somebody speaks again. More moves: `cam.arc`, `cam.two`, `cam.of(m, 'close')`, `cam.rack`. Sizes: extreme close medium cowboy full wide.
Rhythm: 2–4 s in tense scenes, one long shot (5–7 s) to breathe, never three shots of the same size in a row. Let one shot end on a *thing*.

## 5. Sound with the picture: `sound.*` + `scripts/foley.py`
`foley.py kit` once per session (real CC0 recordings, not in git). In the scene `sound.room`, `sound.bed`, `sound.cue`; footsteps, hand-overs and doors note
themselves. `foley.py names` lists everything. Rain and room noise sit 8–14 dB down so steps stay clear.

    node engine/render.mjs scene.js --check --cues out/s.cues.json
    python3 scripts/foley.py make out/s.cues.json -o out/s.wav --video out/s.mp4 -v out/s_sound.mp4

## 6. The check: before anybody is shown a scene
`render.mjs scene.js --check` runs every frame without drawing it (10–60 s) and names second, person and fault: feet that slide or sink, hands or things in a
face or wall, frozen people, jerks, necks, hands that do not arrive, bending too far, heads cut off, shots too short or long.
**Clean, or every line explained, before stills are sent.** It does not judge beauty: still look at a sheet of stills.

Examples: `videos/animation-test/scenes/phone.js` ("The call"), `envelope.js` (two people, planned edit), `touching.js`, `period.js`. `film3.sh` there renders a
scene: check first, then three parts at once, then sound. Run nothing else beside it: a big place needs 3-4 GB for each page, and a fourth page crashed.
