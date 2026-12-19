# Style bible

Measured from the reference: 842 s, 1920×1080 @ 60 fps, ~90 hard scene changes (avg ~9 s
between big changes; with camera moves and inserts the felt shot length is 4–7 s).

## Palette

| Role | Value | Use |
|---|---|---|
| Night base | `#0B0E1A` → `#1C2236` | backgrounds, 3D sky, shadows |
| Moonlight | `#7F8CC8` / `#AEB8E8` | key light on white walls (walls read lavender-blue) |
| Practical warm | `#E8A24A` | single lamps, doorways, explosions — sparingly |
| Signal red | `#E00014` (glow `#FF2A3A`) | THE accent: outlines, hexes, markers, boxes. Only on the subject |
| Hologram blue | `#3C64FF` on `#9DB4FF` lines | war-room table models, blueprint grids |
| Hologram green | `#5BE04A` | the "friendly" asset inside a hologram (vehicles, aircraft) |
| Text | `#FFFFFF`, kicker `#BFBFBF` | labels |
| Map land | satellite, desaturated to grey, brightness ~25 % | 2D maps |

Grade: cool, low saturation (≈0.7), crushed blacks, highlights rolled off, heavy oval vignette,
fine grain. Day-time flashbacks get a warm, hazy, slightly blown "memory" grade (`dusk`).

## Typography
Condensed bold caps: bundled **Oswald 700** (`assets/fonts/`, SIL OFL; Bebas Neue also bundled),
used by `make_graphic.py`, `hud.py` and the engine's `fx.textPlane` / `fx.measure`. Two-line label:
small grey kicker (`CITY OF`) over a big white name (`ABBOTTABAD`), tight tracking,
soft dark drop shadow. Numbers and dates the same way. No lower-thirds, no subtitles burned in.

## Shot catalogue

| ID | Shot | Look | Typical length |
|---|---|---|---|
| S1 | **Miniature establishing** | whole location as a tilt-shift diorama at night, slow orbit or push, shallow DOF | 5–9 s |
| S2 | **Aerial approach** | vehicles/aircraft over a dark landscape or city lights, camera follows from behind | 4–6 s |
| S3 | **Ground action** | low-poly soldiers/figures in corridors, over-the-shoulder, handheld drift, night-vision blues | 2–4 s |
| S4 | **War-room hologram** | blue translucent model of the site on a dark table, green hero asset, hands of planners at frame edge | 4–8 s |
| S5 | **Dark map callout** | grey satellite map, glowing red outline draws on around the area, kicker + name label, white icon(s) moving | 4–7 s |
| S6 | **Red region fill** | satellite map in colour, district/area filled in translucent red | 3–5 s |
| S7 | **Hex callout** | dark textured BG, red hexagon ring with a person/photo inside, red leader line enters from a side | 3–5 s |
| S8 | **Suspect board** | 3 silhouettes in red-bordered boxes on near-black, one lights up / gets crossed out | 3–6 s |
| S9 | **Flat icon diagram** | pink-red flat icons (laptops, phones, skulls) with thin arrows to a white outline icon; progress bar at bottom | 4–6 s |
| S10 | **Interior evidence** | dim room, desk, hard drives, papers; slow push onto the object | 3–6 s |
| S11 | **Face reveal** | stylised 3D face close-up or scan grid (RGB-split / bounding box) | 2–4 s |
| S12 | **Archival insert** | real photo/footage, warm, soft, slow push — used as punctuation, max ~5 % of runtime | 2–4 s |

| S13 | **Route map HUD** | near-black grunge terrain, dashed white route draws on with a yellow dot + 2 grey trail dots, big `319FT` counter over a small `(98M)` on a leader line, glowing red hexes (target, bomb, camera, radar) pop as the dot reaches them, dashed borders with RGB fringes, fine-print top right | 4–9 s |
| S14 | **Obstacle frame** | any 3D shot + `OBSTACLE 3` tag top left, bottom progress HUD (stage icons, current yellow, red hex `THREAT 2` at the end) | 3–7 s |
| S15 | **Studio hero / turntable** | object alone on a round platform in a black studio, spotlights, slow turn; red measurement lines with end ticks (`19.6 feet`), green outlined parts, X-ray blueprint version, isolated part in red, white clay mannequin for scale | 3–6 s each |
| S16 | **Stat row** | row of person icons over a dimmed top-down city, N turn red one by one, big number above | 3–5 s |
| S17 | **Portrait card** | square B&W photo, white border, big condensed name overlapping its bottom edge | 2–4 s |
| S18 | **Newsreel / colourised** | period material: hard B&W or low-sat tinted, flicker, gate weave, heavy grain. We never use real archive without rights: grade our own render `newsreel` / `colorised` and say it is an illustration | 2–5 s |
| S19 | **POV devices** | scope (black mask, circle, crosshair), in-car behind the driver, speed readout `45` with arrows | 2–4 s |
| S20 | **White clay crowd** | crowds as untextured white figures, red flags/accents the only colour | 3–5 s |

Transitions: mostly hard cuts on the narration beat; dissolves for time jumps; cut to
black (0.5–1 s) between chapters and right before the reveal. The opening is a cold open
of the climax (S2 → S7 → S2 → S6 → S4 → S1 → S3) before rewinding.

## Structure and pacing (measured on both references)
- **Cold open** of the most dramatic moment, then the title, then rewind.
- **Obstacle / chapter framing**: the story is a course of numbered obstacles or threats
  (`OBSTACLE 1…n`, `THREAT 2`); each gets a tag, a progress HUD and a route-map beat, so the viewer always
  knows where they are. Use it for any mission, escape, heist or plot story.
- 2nd reference (17 min): 152 shots, **median 3.7 s, mean 6.8 s**, about 9 cuts a minute; 13 shots under
  1 s (flash cuts on hits); longest about 60 s (a graphic that keeps evolving). About 86 % of shots are static
  or slow drift; about 13 % fast moves, saved for action.
- Mean brightness is low (luma about 64/255): dark frames, small bright accents.

## Camera
Always moving, always slow: 2–5 % push per shot, gentle orbits, no snap zooms. Lens feels
like a 50–85 mm on a miniature — strong foreground/background blur. Handheld only in S3.

## Sound
Low drone/pulse music bed at −20 to −24 dB under VO, swells into chapter breaks.
Sub-hits on reveals, soft whooshes on graphic draw-ons, distant rotor/room tones under 3D shots.
Both references measure about **−14 LUFS integrated with only ~2.8 LU loudness range**: heavily glued.
Narration is near-continuous (about one pause over 0.4 s per minute), so lines follow each other with only
0.2–0.4 s gaps. `assemble.py` gently compresses the mix bus (2:1) before loudnorm to land there; check with
`ffmpeg -i out/final.mp4 -af ebur128 -f null -` (aim for I ≈ −14, LRA 2.5–4).

## Narration voice
Calm, measured, slightly low; neutral and factual, never hype. Pattern:
- Hook: drop into the action with time and place. *"Just after midnight, two helicopters cross into Pakistan."*
- Stakes in one line. *"If this goes wrong, it starts a diplomatic crisis."*
- Rewind marker. *"To understand how they got here, we have to go back ten years."*
- Clue → consequence chains: *"That one name led to a phone. The phone led to a car. And the car led to a house."*
- Specific numbers and details (wall heights, dates, distances) — they carry authority.
- Chapter ends on a question or a turn. *"There was just one problem."*

## How each shot is made (all in code)
| ID | Tool |
|---|---|
| S1, S2, S3, S4, S10, S11 | 3D scene module → `engine/` (templates in `engine/scenes/`, see `engine.md`) |
| S5 map callout | `make_graphic.py map --kicker … --name … --poly … --marker …` |
| S6 red region | `make_graphic.py map … --fill` |
| S7 hex callout | `make_graphic.py hex --img <photo or a 3D still> --name …` |
| S8 suspect board | `make_graphic.py suspects --n 3 --highlight 2` |
| S9 clue chain | `make_graphic.py chain --nodes "NAME:person,PHONE:phone,CAR:car,HOUSE:house" --highlight-last` |
| S12 archival | user-supplied photo in shots.json with `move` + `grade: archival` |
| opening title (always the first shot) | `make_graphic.py opener --kicker "MAY 1, 2011" --name "HOW AMERICA FOUND BIN LADEN"` |
| chapter cards | `make_graphic.py title --kicker "CHAPTER 2" --name "THE COURIER"` |

For S7 without a photo, render a still of a generic `figure` close-up with the engine
(`--still`) and put it in the hexagon.

## Voice match (ElevenLabs)
Reference narrator measured: male, median pitch ~124 Hz, ~6.5-semitone range (measured, not
monotone, not theatrical), dark/warm tone, steady ~5 syllable-peaks/s. Twelve stock voices were
rendered on the same passage and scored on pitch, range, tone, warmth and pace:

| Rank | Voice | ID | Note |
|---|---|---|---|
| 1 | George | `JBFqnCBsd6RMkjVDRZzb` | closest by measurement. Same range, warmth and pace; ~2 semitones higher; British |
| 2 | Adam | `pNInz6obpgDQGcFmaJgB` | exact pitch, a little brighter; American |
| 3 | Daniel | `onwK4e9ZLuTAKqWW03F9` | **default (user's choice).** Steady newsreader feel; British, higher |
| — | Josh `TxGEqnHWrfWFTfGW9XjX`, Roger `CwhRBWXzGAHq8TQ4Fs17` | | close pitch but brighter (Josh) / faster (Roger) |

Settings: `eleven_multilingual_v2`, stability 0.55, similarity 0.75, style 0.15.
Pick Adam instead if the channel should sound American.
