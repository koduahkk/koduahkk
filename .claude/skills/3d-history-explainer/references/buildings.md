# Buildings

Every building is decided before it is built: which one, where, which year. A wrong roof or window tells a viewer
who knows the place that nobody looked. Tools: `scripts/building.py` (facts, card, check, approval sheet),
`engine/lib/building.js` (kit of parts), styles in `engine/assets/buildings/styles.json`.

The look (sheet of building types, street and walk into the house) was approved by the user on 2026-12-24. Keep it; each film's own
buildings still get a card and an approval sheet.

## The steps

1. **What does the shot need?** A famous building, one of its kind, or a row in the background.
2. **Look it up.** `building.py facts "<name>" -o <scratch folder>` prints sentences with sizes, storeys, materials, years,
   and gets reference photos. Look at the photos, then write down what you see: windows in a row, storeys, roof, door,
   colour. Photos are for looking only: never commit them, never use them as texture.
3. **Card.** `building.py new videos/<slug> <id> "<name>" --style … --year …`. Fill in `real_m`, `facts` (with source, `sure: false`
   when only one weak source says it), `changed_since` (what is there today but was not then), `unknown`.
   A type nobody knows by name: `--invented`.
4. **Choose**, in this order:
   - a famous building: a good free model (`building.py models`), licence CC0 or CC BY;
   - else the nearest style, with `opts` set from the card until `building.compare(b, card)` returns nothing;
   - no style fits the country and year (`building.py styles --country DE --year 1943`): write a new one in styles.json from
     facts, not from memory. It is all numbers and words, no code.
5. **Check** `building.py check <card>`, then stills: whole front, from the side, door close up.
6. **Approval sheet** `building.py board <card> --shots …`, wait for the user, then `"approved": "<date>"` and `check --final`.
   Say on the sheet what is not certain.

## In a scene

Meta: `soft: true, place: true, crisp: true, inkFar: 30` (thin lines fade with distance; 30 to 35 for streets).

```js
const h = await building.make('london_terrace', { bays: 2, door: '0x4c5a70', seed: 3 }); scene.add(h);
```

| wanted | option |
|---|---|
| size | `bays` `bay` `storeys` `depth`, or `floors` / `roof` / `entry` in the style's own words |
| hour | `time: 'day' / 'dusk' / 'night'`, `lit: 0.4`; `building.lights(h, [[2, 5, 1], [4.5, 5, 0]])` switches window 5 on and off |
| war | `blackout: true` (night: no light at all; day: tape on the panes), `damage: 0…1` with `hole: -1…1`, `street({ era: { white: true } })`, `sandbags()` |
| life | `smoke: true`, `hanging: 'THE ANCHOR'`, `shops: { 0: 'BOULANGERIE' }` (invented names only) |
| dirt | `age: 0…1` |
| corner house | `corner: true` / `'left'` / `'right'` |
| walk in | `inside: { w, d, walls, floor, openings, lining }`: a `place.room` behind the front door, seen through the ground floor windows too |

- `building.street({ far, near, start, end, road, pavement, lamps, era })` runs along x. `[null, 30]` in a row is a gap: leave one
  where the camera stands. Vary door colours, seeds and widths; one damaged or different house in ten.
- Houses with a basement area (`pit`) need a pavement of 4 m or more.
- **People to the door**: `motion.path([[x, y, z] …])` + `actor(man, segs, { along, floorAt: building.floorAt(house) })`, then
  `path.arrive(actor, second, distance)`. Real walking clips, feet on the steps. `touch.door(man, door.pivot, { handle: door.handle })`.
- Example: `videos/animation-test/scenes/street.js` (street, steps, door, room in one shot).
- Doors are 1 m wide: camera on the middle of the opening, eye height, no faster than the person.

## Rules

- No brands, real coats of arms, seals or extremist signs on any wall; shop names are invented.
- Read the style's `avoid` list for the year.
- Never call an approximate building exact. In the description: "reconstruction, details approximate".
- Give the user a person in every sheet: it shows the size.
- Dead walls: a front needs depth (sills, frames, gutters) and one sign of use (curtain, smoke, bill, bicycle).

## Known limits

Straight fronts only (no round towers or bays), one door per building, damage only from above, back rooms are not modelled
beyond the one behind the door. Domes and statues: found models.
