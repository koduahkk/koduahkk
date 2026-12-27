# Crowds (new videos): `engine/lib/crowd.js`

Streets, stations, queues, audiences, soldiers marching, people running away. 20 to 600 people, each with own face, clothes, height, walk.
Finished films stay as they are.

**Approved by the user** (2026-12-25, after `crowds.js`): use it for all new videos.

## The step for every film: who is there?
Before a place with people is built, write a **crowd card** in the film's plan (four lines), then make the `look`:
1. **Where, when, weather, hour.** Look at two or three real photos of that street or event (Commons, IWM, Library of Congress).
2. **Who.** Men and women, workers, office people, uniforms, old and young. Who would *not* be there?
3. **What they wear.** Hats, coats, skirt length, colours, bags. Facts with a source; everything else marked `guess` in the look's `about`.
4. **What they do, and how many.** People on a pavement are not an audience. Give each group one reason to be there.

Looks ready (`assets/crowds/looks.json`): `britain_1943`, `soldiers_1940s`, `office_1955`, `today`, `pakistan_2011`. A new place or year gets a new look:
copy the nearest one, change `heads`, clothes, hats and colours, write `about` (when, known, guess). Clothes: any outfit of `lib/dress.js` or any body of the cast (`wear`).

## Use
```js
const c = await crowd.make(world, { look: 'britain_1943', seed: 4, from: 0, to: 8, ground: (x, z) => 0,
  keep: [{ x: 3, z: 1, r: 0.3 }, { box: [x0, z0, x1, z1] }, { r: 0.55, follow: (t) => [x, z] }],   // lamp post, doorsteps, the lead who walks
  groups: [ … ], scare: { at: 1.4, from: [-24, 0], reach: 80, to: [[40, 0]] } });
```
| group | what | main options |
|---|---|---|
| `walk` | both ways along a path, alone, in twos and threes | `path, width, n, keep: 'left', oneway, speed` |
| `stand` | small rings that talk in turn, people who wait | `area: [x0, z0, x1, z1], n` |
| `watch` | an audience; heads follow `at` (a point or `(t) => [x, y, z]`) | `area, n, at, do: [[0, 'quiet'], [3, 'cheer'], [6, 'clap']]` |
| `queue` | a line that moves up | `path, n, every, to` |
| `march` | in step, in ranks | `path, cols, rows, start, speed, look` |
| `sit` | rows of seats | `seats: [[x, z, yaw, height]], do` |

`do`: quiet wait cheer clap photo laugh angry worried sad phone. Everybody joins in at an own moment, one in eight late. `scare`: everybody within `reach` runs, the nearest first.
A group may have its own `look` and share of `women`. Voices, cheering, applause and steps come by themselves (`sounds: false` turns them off).

## Rules
- **Nearer than about 4 metres: a real `dress.person`** (faces act, coats swing). Crowd people have still faces and stiff cloth. Give the lead a place with `keep: follow`.
- Numbers: a quiet street 0.05 people on a square metre, a busy pavement 0.2 to 0.4, a rally 1 to 2, more than 3 is a crush. A low camera needs a quarter of the people a high one does.
- Path ends must be out of sight: walkers go off one end and come in at the other. People who walk towards the camera: lead the path on well behind it and say with `fill: [0, 0.7]` which part of the path is full at the start. `--check` counts who vanishes or appears in the picture.
- Kerbs, doorsteps, lamp posts, cars go into `keep`, or people walk through them. `ground` gives the height.
- **No waving in the 1940s**: one arm straight up can look like a salute in a still picture. Cheer or clap.
- Real events: numbers and behaviour come from sources. Do not show a crowd cheering, fleeing or angry if nobody reports it. No party signs, flags or slogans in anyone's hands.
- Panic: people run, nobody falls, nobody is trampled.

## Check
`render.mjs scene --check` adds: two people in one another, twins side by side, no room for some, too full to walk, somebody too near the camera, waving in the 1940s.
Another `seed` deals other people and other ways.

## What it costs, what it cannot do
About 6 to 12 s to build; at 1280 × 720 roughly 0.6 s a picture for 26 people on a bare floor, 1 to 2 s for 100 people in a street or 560 in a square.
Worked out once, the same in a still and in the film. No children, no acting faces, no moving cloth, no carrying things other than a case or a bag, nobody sits down or stands up.

## Facts used for the looks, and what is a guess
- Women's headscarves, turbans, berets, small hats: [Maidstone Museum, 1940s](https://museum.maidstone.gov.uk/1940s); clothes rationing from June 1941: [IWM](https://www.iwm.org.uk/history/how-clothes-rationing-affected-fashion-in-the-second-world-war).
- About a quarter of Britons were entitled to wear some uniform: [IWM, clothes rationing](https://www.iwm.org.uk/history/8-facts-about-clothes-rationing-in-britain-during-the-second-world-war). (Entitled: fewer wore it at any one moment.)
- Men's hats went out of everyday use from the late 1950s: [Country Life](https://www.countrylife.co.uk/luxury/curious-questions-when-and-why-did-we-stop-wearing-hats-and-is-it-time-to-start-again-266025).
- Walking pace of about 1.2 to 1.4 m/s: [US Federal Highway Administration](https://www.fhwa.dot.gov/publications/research/safety/pedbike/98107/section2.cfm).
- Guesses: the share of every hat, coat and bag; gas mask boxes left out (they were carried by many in 1939, no number found for 1943); black boots and plain battledress of `soldiers_1940s` (helmet is a general 1940s shape, not the exact British one). Check the look against photos of the real place for each film.

Examples: `videos/animation-test/scenes/crowds.js` (five places), `bash crowdshots.sh outdir 2,5 street march`, `bash crowdfilm.sh out/crowds`.
