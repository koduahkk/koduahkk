# Made-in-code 2D assets: descriptions

The search order is still: find (Poly Haven, Openclipart, Public Domain Vectors, Commons, Kenney…), then adapt.
This file lists what the search could *not* supply for the Hitler remake (no free, licence-clean, period-correct
version existed), described first so the drawing follows a written spec. Each is drawn as SVG in
`src/objects/*.tsx` and rendered by Remotion to a transparent PNG sequence (`render.mjs`).

## Shared style (matches the engine's "flat" comic look)
- Side or three-quarter view, ground line at the bottom edge of the frame; the object faces **right** (like the
  engine's vehicles at yaw 0) so `flip` gives the other direction.
- Ink: near-black `#121318`, outer outline 7 px, inner detail lines 3 px, round joins.
- Flat colour fills, one shadow tone (multiply of the base, ~60 %) with a halftone dot pattern over it, one
  highlight tone as hard-edged slivers on top-facing surfaces. No gradients except glass and lamps.
- Palette: limo black-blue `#2c3240`, army green `#4c5146`, field grey `#55584f`, chrome `#c9ced6`,
  tyre `#17181b`, olive drab `#4d5236`, banner red `#b3121c`, warm lamp `#fff2d6`.
- No insignia, no swastikas or other symbols, no brand badges or number plates with real text.
- Transparent background; 30 fps; loops where it makes sense (wheels, banners).

## 1. Parade limousine (`limo`)
A long, black, open-sided-cab 1930s state limousine seen from the side, facing right: long bonnet with vertical
louvres, tall upright radiator grille in chrome, big round headlamps on the wings, sweeping front and rear wings
joined by a running board, a closed rear passenger cabin with three side windows and a folded-down fabric hood
behind, spare wheel on the rear wing, two small plain red pennants on short chrome staffs at the front wings.
Spoked chrome-hub wheels with fat whitewall-free black tyres. Animation: wheels turn, pennants flutter.

## 2. Open touring car (`touring`)
Escort car: the same era, shorter, field grey, open top with the canvas hood folded back, a flat windscreen,
four dark seated figures shown as simple head-and-shoulder silhouettes (no faces), spare wheel at the back.
Animation: wheels turn.

## 3. Army truck (`truck`)
Late-1930s 3-ton cargo truck, army green: rounded cab with a split windscreen, long bonnet with a flat
radiator, canvas tilt over the cargo bed stretched on hoops (the hoops show as ridges), twin rear wheels.
Animation: wheels turn, a slight canvas ripple.

## 4. Pram (`pram`)
A 1930s–40s high-bodied coach-built pram: deep boat-shaped body in dark red with a cream stripe, folding black
hood with visible ribs, curved chrome handle, four large thin-spoked wheels on C-springs. Animation: wheels turn,
the body bobs on its springs.

## 5. Buried anti-tank mine, cut-away (`mine`)
A cross-section through a road: asphalt skin, gravel bed, brown soil with stones. A squat round olive-drab
mine (wider than tall, ribbed top, a smaller pressure plate in the middle) sits just under the gravel. A pulsing
red ring marks it. Animation: the ring pulses; grit trickles.

## 6. Parade banner pole (`banner`)
A tall brass flagpole with a ball finial and a long plain red vertical banner hanging from a cross-bar, the
bottom edge cut straight. No emblem. Animation: the cloth waves gently.

## 7. Delivery van, back doors open (`van`)
A 1930s boxy delivery van seen from behind at three-quarter: wooden-panel box body painted dark brown, two rear
doors swung open showing a dark interior with a few sacks, small rear lamps, plain sides (no lettering).
Still, or the doors swing open.

## 8. Garage ceiling lamp (`lamp`)
An industrial enamel dome lamp on a short rod: dark green shade, white inside, a bright bulb, a soft cone of
light below. Animation: flickers on (off, two blinks, on).
