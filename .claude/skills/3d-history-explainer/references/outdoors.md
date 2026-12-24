# Outdoors: ground, plants, roads, sky, sea, weather

The land tells the viewer country, month and hour before a word is said. Tools: `scripts/outdoors.py` (card, sun, check, sheet),
`engine/lib/outdoors.js` (the kit), landscapes in `engine/assets/nature/landscapes.json`.

The look (sheet of nine places, car at dawn, tide line) was approved by the user on 2026-12-24. Keep it; each film's own
landscapes still get a card and an approval sheet.

## The steps

1. **Where, which day, which hour.** `outdoors.py new videos/<slug> <id> "<place>" --style … --utc … --lat … --lon …` works out the sun and
   names the skies that fit. `outdoors.py styles --country ES` lists the landscapes.
2. **Look it up:** ground (sand, clay, chalk), which trees and bushes, how big the fields were, hedges or fences, the weather of that day,
   and what was planted or built later. Look at photos from that time; they are for looking only. Each fact with its source,
   `"sure": false` when seen in one weak place only.
3. **Horizon:** write down what stands in the distance. Never leave it empty.
4. **No landscape fits?** Write a new one in landscapes.json from facts. It is numbers and words, no code: ground, second ground, trees with
   shares, grasses, field colours, lane, hills, what changes by month.
5. `outdoors.py check <card>`, stills at eye height and from above, `outdoors.py board`, wait for the user, `"approved"`, `check --final`.

## In a scene

Meta: `soft: true, place: true, crisp: true, inkFar: 60, blur: 0.5, paper: 0.35, override: { sky: null, … sat: 0.66 }`.

```js
const L = await outdoors.make(world, 'english_country', { month: 5, year: 1943, sky: 'dawn', sun: { az: 65, el: 8 }, wind: 0.6,
  eye: [[3.6, 4]], road: { points: [[-2, 45], [0, 5], [8, -40]], hedge: [[-1], [1, null, [[10, 30]]]], poles: { side: -1 } }, mist: { low: 1.5, k: 0.014 } });
scene.add(L); const at = L.userData.at;          // at(x, z) = height of the ground: everything stands on it
return (t) => { L.userData.update(t); … };       // wind, clouds, waves, mist
```

| wanted | option |
|---|---|
| hour | `sky`: day summer dawn golden overcast storm haze dusk moon; `sun` from the card (for `moon`: where the moon stands); `cover` 0…1 clouds |
| month | `month`: leaves, bare trees, autumn colour, spring green, stubble; `snow: 0…1`, `snowing: true` |
| detail where the camera is | `eye: [[x, z], …]`: grass is thick and trees are fine there, simple far away. One entry for each camera place |
| road | `kind`: track gravel tarmac mud sand path; `width`, `sunk` (sunken lane), `bank`, `hedge: [[side, distance, gaps in metres]]`, `standards` (a tree each n m), `fence: { kind: 'rail' / 'wire' / 'paling' }`, `poles` |
| room to film | `clear: [[x, z, r]]` nothing grows (under a house, a camp), `open: [[x, z, r]]` no trees, grass stays, `flat: [x, z, r]` level ground |
| air | `mist: { low: m, k: thickness, banks: n }`, `haze` factor |
| sea | style `spanish_coast`, or `shore: { d, dune }` in any; `waves` 0…1 |
| river, lake | `outdoors.water({ at, level, flow: [x, z] })` with a `shape(x, z)` that lowers the ground |
| parts | `trees`, `hedge`, `fence`, `wall`, `poles`, `grass`, `stones`, `birds`, `leaves`, `snowfall`, `mistBanks` |
| a car | `const D = outdoors.drive(car, L.userData.roads[0], { from, speed, back, wheels: /name/ })`: wheels turn, front wheels steer, it nods and leans |
| walk | `motion.path(points)` with `y = at(x, z)`; footprints: `place.steps(man, 0, 7, { at })` and `place.prints(…, { at })` |

- **House on the land:** `clear` its footprint and `flat` it, then stand it on `at(x, z)`.
- **Shadows:** the shadow box follows `world.aimKey(x, y, z)`; `shadowSize` 14 to 34 close, 50 to 110 from above. A straight edge in a shadow = too small.
- **One landscape per scene file:** the air is built into every material of the page. Another place = another scene, joined in the edit.
- **Sound:** `sound.bed('dawnbirds' | 'breeze' | 'waves' | 'crickets' | 'jungle' | 'oldcar')`; `rate` for a faster engine, `curve` for a car that passes.
- Examples: `videos/animation-test/scenes/country_road.js`, `beach.js`; `outdoors.js` + `os.sh` for single landscapes.
- New session: `find_models.py restore` for `engine/assets/surfaces` and `engine/assets/nature`, `foley.py kit` for the sounds.

## Rules

- Low camera with grass in front, something in the middle, haze behind: three depths in every picture.
- Something always moves: grass, leaves, cloud, birds, water.
- Loud green is the first thing that looks fake. Keep `sat` under 0.7.
- Read the `avoid` list: rapeseed, round bales, pylons, plastic, wrong palms.
- Never claim the weather of a day without a source.

## Time

About 4.5 s a picture for a road between trees at 1280x720 (three pages at once: 16 s of film in about 14 minutes), the beach about half.
Shadows are a third of it, trees another third. Plan long landscape shots for the final render only.

## Known limits

Trees are types, not portraits. No rocky cliffs, waterfalls, towns in the distance or city parks yet; jungle is an edge, not the inside.
Water has no splashes round people or boats, and nobody leaves tracks in the grass. Deep snow has no drifts.
