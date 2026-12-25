# Maps, words and numbers in the new look

**Approved by the user (2026-12-25)**: living land, printed map on a table, one style for words and numbers.

For every new film (the finished ones stay as they are). Example: `videos/animation-test/scenes/maps.js` (one story in six shots), `scenes/graphics.js`
(every kind of number). `hud.py geomap` and `make_graphic.py map` are the old look: no longer for new films.

    atlas.py kit                         # once per session: borders, coasts, rivers, cities (100 MB, stays out of git)
    atlas.py make maps/europe_land.json  # card -> folder with the painted map, its heights and its states. 10-35 s
    atlas.py check | names card.json     # places outside the map, unknown states …  | names of the states for map.area
    atlas.py years                       # which borders there are

## 1. Which map?
| The story says | Use |
|---|---|
| how large, how far, who holds what, an army moves | **living land**: flight over real mountains and sea, colour spreads, arrows |
| people are planning, guessing, searching | **paper on a table**: printed map, pins, string, wooden pieces, a hand that moves them |
| exactly here, this bay, this valley | land with an `inside` card: a finer map exactly in its place, to fly down to |
| one street, one house | no map: the place itself, from above (`references/buildings.md`, `outdoors.md`) |

A map is a shot like any other: one thought, a reason to move, 5 to 9 seconds. At most one map in two minutes, and after each one a person or a place.
First the whole, then the detail. Let the thing the voice names happen as it is named, 0.2 s after the word begins.

## 2. The card
```json
{ "title": "Europe", "center": [8, 45.5], "width_km": 5000, "aspect": 1.6, "pixels": 6144, "year": 1943, "borders": "1943", "style": "land", "palette": "south",
  "places": [{ "name": "Huelva", "lon": -6.95, "lat": 37.26, "kind": "town", "source": "Natural Earth" }] }
```
- `style`: `land` | `paper`. `palette` (land): `south north dry night`. `kind`: `city town point sea`. Every place needs a `source`; `"approx": true` if the spot is not exactly known.
- `borders`: `now 1938 1943 cold_war`. They are put together from today's states and provinces: say so (`g.note('Borders simplified')`). No set for the year? Do not
  show a wrong one: use no borders, or build one from provinces and check it against a map of the time. Front lines: `map.zone`, marked as simplified.
- Finer map: `{ "inside": "europe_land", "title": …, "center": …, "width_km": 560 }`, then `await map.inset(url)`. It takes over by itself as the camera comes down.
- Make the map larger than the flight needs: about 1.5 times the widest view. The edge must never be seen on land; on the table it should be.

## 3. The scene
```js
import { look, tableLook } from '/engine/lib/atlas.js';
export const meta = look('day', { dur: 8 });                 // day evening night storm      table: tableLook({ dur: 8 })
const map = await atlas.make(world, '/fs/…/maps/europe_land', { width: 100 }), g = graphic.layer(world), P = (n) => map.at(...map.place(n));
map.area(['Germany', 'Italy'], { at: 1.4, dur: 2.6, from: [13.4, 52.5], color: '#a33a2c' });      // colour runs over the land from a point
map.arrow('Tunis', 'Sicily', { at: 1.2, dur: 1.3, color: '#2f6fa8' });   map.route([[lon, lat], …], { at, dur, thing: map.token('sub', { base: false }) });
g.tag('Sicily', { on: P('Sicily'), at: 2.4, key: true, ring: true });    g.place('EUROPE', 'April 1943', { at: 0.4 });    g.note('Route simplified');
const fly = map.fly([[0, map.view(8, 47, { span: 4300, tilt: 8 })], [7, map.view(9, 45, { span: 3300, tilt: 34 })]]);
return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };       // this order
```
Table: `await atlas.desk(world, { w: 2.05, d: 1.45 })`, map with `{ width: 1.45, y: 0.8 }` (metres), `map.pin`, `map.string`, `map.token('ship'|'sub'|'plane'|'tank'|'man'|'crate')`.
A hand that pushes a piece: `const way = map.route(…, { thing })`, then `touch.goal(man, { side: 'r', point: (t) => way.at(t).add(…) })`. The man stands at the edge
where the way begins, at most 60 cm from everything he touches; his idle hands lean on the table.

Ways over mountains ride on the peaks; a flight gets `{ air: 0.2 }`: an arc with its shadow on the land. Give a way another colour than the borders (white).
Ships on the living map: `map.token('sub', { base: false, size: 2 })` is a small real submarine with a wake that stops when it stops. Judge its size in the finished frame.

**Colours mean something, all film long:** one side red `#a33a2c`, one blue `#2f6fa8`, gold `#d0a53a` = what somebody believes or wants. No green or yellow (that is land).
An arrow across red land: nearly black. Camera: `tilt` 0 to 35 for whole countries, 45 to 62 near the ground; never under 200 km span without an `inside` map.

## 4. Words and numbers: `graphic`
`place` where and when · `tag` a name on a spot · `callout` a line to an explanation · `number` counts up · `count` people, some of them red · `bars` compare up to 5 ·
`timeline` · `chain` who led to whom · `quote` typed out · `note` small print at the top.
- **One idea on the screen.** At most three new texts at once. What the voice says in full is not written as well: show the number, the name, the place.
- **People are people:** `count` for up to about 50, a `number` above that. The dead are never bars.
- Numbers and quotes need `source: '…'` (not shown; the check insists, and it goes into the fact list). Quotes word for word, or not at all.
- Unsure? "about", "at least", or both figures. A number that is disputed is shown as disputed.
- Always one red thing (`key: true`), the one that counts.
- Pins, arrows and paper strips make their own sounds (`foley.py make`). `silent: true` turns one off.

## 5. Check, then look
`render.mjs scene.js --check` finds letters that are too small for a phone, too near the edge, over each other, gone before they can be read, and figures without a source.
Then stills at the beginning, at the fullest moment and at the end, seen at the size of a phone. Ask: could one tell the story from this without sound? Is any
neighbour mistaken for sea? Is every place where it really is? Credits (always): Natural Earth; the height data as in `videos/animation-test/CREDITS.md`.
Time: about 2.5 s a picture at 1080p alone, 3 to 4 s with two or three renders side by side; 8 seconds of map take about 10 minutes.
