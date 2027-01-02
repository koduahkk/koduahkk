# Directing: decide everything while it is cheap

Between the approved script and the first real picture. A rough film of 1 minute takes about 1–1½ minutes to make, so
a boring stretch, an unclear cut or a wrong order is mended here, not after hours of rendering.

    direct.py new script.md -o videos/<slug>/plan.json    # a shot per sentence, empty
    (fill it in)
    direct.py voice plan.json                              # Daniel; the approved script only. Kept per passage, reused in the film
    direct.py check plan.json                              # reasons, questions, rhythm, light
    direct.py rough plan.json --only 4,5,6                 # a picture of these shots, seconds
    direct.py rough plan.json                              # the whole rough film with voice: out/rough.mp4
    direct.py sheet plan.json                              # out/plan.jpg
    direct.py check plan.json                              # again: now also what the camera saw

**Order of work.** 1. The film's `question` and where it is answered. 2. The tension of every shot, as one line: where is
the peak, where is the rest after it? 3. A mood for each part. 4. `feel`, `see`, `want` for every shot. 5. Only now the
size and the camera, because they follow from 2–4. 6. Rough film; watch it twice: once with sound, once without
(is the story still clear?). 7. Mend, check, send `rough.mp4` and `plan.jpg`, wait for approval.

## A shot

| field | meaning |
|---|---|
| `say` | its words (one idea). Consecutive lines are recorded in one breath until an `air`, a `hold`, a wordless shot or a new part |
| `feel` | one feeling (list: `direct.py moods`). Never "interested": name it |
| `see` | the `id` of the one thing to look at. Only that thing has colour in the rough film. If you cannot choose, it is two shots |
| `want` | the question in the viewer's head at the cut. About this story; "what happens next?" is refused |
| `answers` | ids of shots whose question this one answers; `"film"` for the big question. `must: true`: may not stay open |
| `tension` | 0 calm … 10 unbearable |
| `mood`, `turn` | the light, if other than the part's; `turn` says why it changes here |
| `air`, `hold` | seconds of silence before / after the words. `quiet`: the music stops. `hit`: a deep hit on the cut |
| `secs`, `text` | length of a wordless shot; words on the screen |
| `size`, `from`, `move` | `direct.py things`. `from` is seen from the subject's own front; or degrees. `place` -1 left … 1 right, `up` degrees, `sky` room above |
| `eye`, `eye2`, `look`, `look2` | instead: camera from here to there, in metres |
| `set`, `things` | rough scenery: `{"is": "man", "id": "x", "at": [x, z], "to": [x, z], "turn": 90, "pose": "point"}`; `name` is what the sheet prints |
| `box` + `ll` | `"set": "map"`: true coastlines of [west, south, east, north]; pins and arrows by [longitude, latitude] (`ll2`: the tip) |

`"excerpt": true` on the film: a piece only, the big question may stay open.

Since *The Impossible Vault* there is also a strongroom: set `vault` (`"open": 0.6` on the shot = share of doors torn open) and `boxes` (`size`, `open`), `vaultdoor` (`"open": [0, 95]` swings),
`gate`, `camera`, `cover`, `sensor`, `plates` (`tape`, `apart`), `cabinet`, `key`, `bag`, `tape`, `gems` (`n`, `w`, `r`), `gold`, `mess`, `puller`, `card` (torn, comes together; `"whole": true`: a whole one, such as a banknote), `vacuum`, `food`, `flash`.
Since *The Night They Took the President*: `mobile` (a phone with a lit screen, `text`), `city` (`dark: true`: its lights go out, `"all"`: they are out), `mountains`, `carrier`, `launcher`, `plan` (`grow`: the rooms rise), `dog`, `bottle`; `"night": true` on a shot outdoors: dark sky and little light.
Since *The Man in the Last Row*: set `cabin` (an airliner inside: last row at z = 0, nose at +z, rows every 0.88, aisle at x = 0, seats at x = ±0.5 / 0.96 / 1.42, tail door at z = -2.3, `"open": 1` opens it) and `jet` (`stairs`, `up`: wheels in), `pax`
(`rows`), `seats`, `dynamite`, `pack`, `chute`, `faller`, `fighter`, `glass`, `ashtray` (`n`, `smoke`), `tie`, `ramp`, `bills` (`n`, `old`). In the cabin always write `eye` and `look`: seat backs hide a sitting person from the front and low, so look across the aisle (eye x -0.95, y 1.35).
Since *The Man Who Bought a Country*: `motorbike` (`riders`), `clock` (`sec: [from, to]`), `scope` (a listening set; `still`: the line stands), `shelves` (`n`), `drawer` (`open: [0, 1]`, `gap`), `press`, `envelope`, `bullet`, `tyre`, `goal`, `football`,
Since *The Fourth Man*: prison sets. `cell` (one cell; on the shot `vent`: `shut` / `open` / `cement`, `holes`: drilled dots that `grow: [0, 1]`, `bars: false`, `side: false` leaves a wall out), `cells` (three floors of cells, `lit: false` after lights out), `pipes` (the gap behind the cells; `holes: false`), `loft` (top of the cell block with the roof shaft), `rooftop`. Things: `bunk` (`who`: a dummy or nobody), `head`, `vent`, `spoon`, `blades`, `vest`, `raft` (`fill`), `paddle`, `concertina`, `packet`, `brush`, `cup`, `hood`, `flowers`, `lighthouse`, `island`, `cutaway`, `bay` (San Francisco Bay with `flow` = tide, below 0 it runs in; `fleet`: many small rafts to `sea` / `land` / `back`). `clock` takes `time: [21, 37]`. Poses: `kick`, `crawl`, `climb`, `row`. A dark set still needs one wall that can be read; the night light inside is stronger than outside.
`floodlight` (`on`: when), `huts`, `houses`, `stage`, `hat`, `parliament`, `prison` (on its mountain; hill top at y = 0), `fogbank` (`h`, `rise`, `w`, `d`, `r`, `thick`), `barrier` (`open: [0, 80, 80, 0]`), `telescope`, `dollhouse`, `bones`, `plaster` (breaks; `whole`, `broken`), `fire`, `roof`, `holes` (a wall of light), `elephant`, `falling` (`fall`).
In the set `street` the houses stand from x = 6 outwards: keep `eye` within x ±4.5, otherwise the camera is inside a house and the picture is black. `night` with `danger` is very dark: give such a shot a coloured thing to look at.
In `vault`, `cabin`, `room` and `corridor` the camera stays between the walls. For a long film write the plan as a small script (`videos/antwerp-vault/build_plan.py`): it checks the words against `script.md` and names answers by the
first words of a shot, so that a shot can be split without breaking the numbers. Never run `rough --only` twice at once: they write the same file names.

## What size and camera say

- **vast**: he is alone, or it is hopeless. **wide**: where, and who stands where. **full**: what he does. **medium**: what he
  says. **close**: what he feels. **extreme**: the one detail everything hangs on; twice in a film, not ten times.
- **push**: it matters more every second. **pull**: he is left alone; the end. **still**: grief, shock, a joke. A camera that always
  moves says nothing. **low**: power. **above**: fate, plans, helplessness.
- Show the face *before* the thing it sees when the viewer should wonder; the thing first when they should know more than he does.
- Rising tension: shots get shorter and closer. Then stop: one long still shot after the peak is stronger than a tenth cut.
- Keep the eye where it was: the next thing to look at appears near the last one, unless the jump should hurt.
- Hold back. The dead, the attacker, the bomb: smaller, later or outside the picture.

## Light and colour

`engine/assets/moods.json`: eleven moods, each with four colours (dark, middle, light and **one strong colour**), light, and the
feelings it can carry. One mood per part; a change inside a part needs a reason. Use the strong colour only on what matters.
Keep one mood for one moment of the film (the strongest). In the real scenes: `export const meta = mood.mood('cold_sea',
{ dur, soft: true, crisp: true })` from `lib/mood.js`: lamps, sky colour and grade. With `place: true` the place or landscape sets its own lamps and the mood only grades, so choose lamps and hour in its card to fit; `MOODS.x.sky` names the sky for `outdoors.make`,
`.colours` the colours of clothes and walls. Night and weather of the place still come from its own card: if they disagree with the
mood (night in the script, golden sun in the plan), the facts win.

The lamps for these moods, and the colour strip of the film: `references/light.md`.

## What the check cannot see

Whether the story is good, whether a joke works, whether the question is one anybody would ask. Watch it. It also judges the rough
camera: in the real scene check again with `render.mjs --check`. `direct.py shots` writes the list of times, moods and notes to start
`shots.json` from; the voice passages are `assets/vo/*.mp3` with the time of every letter next to them.
The rough film's chord and hits only show where music and silence go; the music itself is the next step: `references/music.md`.

Approved by the channel owner on 2026-12-24 (the test in `videos/animation-test/directing/`): use this step for every new film.
