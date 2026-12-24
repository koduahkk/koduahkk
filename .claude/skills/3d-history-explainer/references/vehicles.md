# Vehicles: cars, bicycles, trains, planes, helicopters, ships, submarines

Viewers who know one vehicle check the whole film by it. Tools: `scripts/vehicle.py` (list, card, check, sheet), `engine/lib/vehicles.js`
(the kit), the fleet in `engine/assets/vehicles/vehicles.json`.

The look and movement (sheet of 14 vehicles, eight test shots) were approved by the user on 2026-12-24. Keep them; each film's own
vehicles still get a card and an approval sheet.

## The steps

1. **Which one was it really?** Type, year, colour, markings, who drove it, from a source. `vehicle.py list --country GB --year 1943` shows what the kit has.
2. `vehicle.py new videos/<slug> <id> "<what it was>" --vehicle … --country … --year …` writes the card. Facts with source; `"that_one": true` on the
   fact that says this type was really there. Seen in one weak place only: `"sure": false`.
3. **The right type is not in the kit?** `vehicle.py models "<name>"` (CC0 and CC BY only, no game or film rips). Nothing free: use the nearest one and write in
   `stand_in` how the real one differed. The narration then says "a submarine", never its name. Far away or as a silhouette is better than wrong up close.
4. `vehicle.py check <card>`; stills; `vehicle.py board`; wait for the user; `"approved"`; `check --final`.

## In a scene

Every vehicle: nose to +z, wheels or keel on y = 0, real size. Same meta as outdoors.

```js
const car = await vehicles.get('van', { mirror: true, dirt: 0.4, paint: '#5b6a58' }); scene.add(car);     // mirror: right-hand drive (Britain)
vehicles.road(car, L.userData.roads[0], { from: 20, speed: [[0, 11], [2.6, 10], [4.5, 0]], side: -0.8, dust: 0.6, lamps: 1, smoke: 0.5 });
await vehicles.seat(man, car);
return (t) => { car.userData.update(t); … };         // moves riders, dust and lamps too
```

| wanted | call |
|---|---|
| road | `road(v, road or line, { from, speed, back, side, rough, dust, lamps, smoke })`. `speed`: m/s or `[[second, m/s], …]`. It nods when it brakes, leans out of the bend, bounces on bad ground, steers |
| bicycle, motorbike | the same `road`, then `ride(man, bike)`: feet on pedals or pegs, hands on the bars; they lean into the bend |
| driver | `seat(man, car)`: hands on the wheel, which they turn (van only; in other cars the hands are not placed) |
| door | `open(van, 'l' or 'r', [[2, 0], [2.8, 1]])` |
| plane | `fly(plane, [[x, y, z], …], { speed, from, gearUp })`: banks as far as that turn needs at that speed; blades become a disc |
| helicopter | `hover(h, [[second, [x, y, z], heading], …], { dust, ground: at })`: nose down to go, up to stop. Keep changes of speed under 4 m/s each second, else it tips over |
| open sea | `sea(world, { name: sky, sun, swell: metres, near, haze })`, then `sail(ship, sea, line, { speed, depth })`: rides the swell, bow wave, wake. `depth: [[1, 0], [30, 9]]` dives a submarine |
| train | `track(line)`, `rail(engine, line, { speed })`: rods, wheels, steam |
| in a boat | `passenger(man, boat, { at: [x, y, z] })` |
| own line | `line([[x, z], …], at)` |
| look closer | `spin`, `lights`, `puffs` (dust, smoke, spray) alone |

**A new one:** `find_models.py get <id> --out engine/assets/vehicles --name <name>`, then an entry in vehicles.json: `nose`, real `size` (length in m), wheels
`[x, y, z, radius, half width, steers]`, `props`, `rotor`, `steer`. All in metres in its own frame. Loose pieces inside such a shape become that part. No code.
Look at it with `videos/animation-test/vs.sh`.

**Sound:** `sound.bed('oldcar' | 'lorry' | 'motorbike' | 'bicycle' | 'propplane' | 'helicopter' | 'steam' | 'ship' | 'dive', { curve })`; the curve follows the distance (see `near` in `drives.js`).

## Rules

- Believable speed: a man cycles 4 to 5 m/s, a lane 9 to 12, a Dakota cruises about 72, a Liberty ship 5.6.
- Which side of the road, in that year. Mirroring also turns letters round: hide them and put them on again.
- Hide unit signs, number plates, emblems and names unless you know them. No brand logos, no extremist symbols.
- Dirt always: nothing in a war is clean. Low sun from the side or front, or a dark vehicle becomes a black hole.
- A dive filmed in 8 seconds is faster than life (about 30 seconds for a Type VII): cut, or let it run.

## Known limits

- **No British S class submarine, no British van, no tank, no tram, no jet yet.** The U-boat is a German one, the van an American type, the car Latvian.
- Nobody gets in or out in one shot: door, cut, seated. Only the van has loose doors.
- Tyres leave no tracks; no splashes in puddles; ships have no crew; the sail does not move in the wind.
- The train is one engine and tender, with the markings of a preserved engine. No carriages.
- The Liberty ship has a name on its bow. The Dakota has post-war markings under its war colour.
