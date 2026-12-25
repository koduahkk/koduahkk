# Animation test: the roof fall

`scenes/rooffall.js` is the test for the new people (faces, recorded movement, tailored clothes, camera cuts): film second
498.27 to 520.43 of "102 Warnings", same words and sound. The film itself is unchanged.

`scenes/briefing.js` (20 s, invented people, no sound) is the test for the second upgrade: hands that hold things, different faces and
bodies, women, soft light. `--params '{"old":1}'` shows the same scene without them. `people.js` is a row of different people,
`hands.js` the hand shapes.

`bash film.sh` makes the cast test (lib/cast.js, about 100 s, no sound) from `scenes/reel.js` (movement), `acting.js` (20 feelings) and
`actions.js` (physical actions); `faces.sh` shows the faces close up; `parade.js` shows outfits and close-ups, `cast.js` and
`cast_sheet.py` made the approval sheets (they need the downloaded library in `cand/`, not kept in git).

`library.sh` films every recorded movement as a 4 s clip with its name (`captions.json` for the wording).

`scenes/office.js` and `scenes/desert.js` are the tests for places (lib/place.js, cards in `places/`): `bash places.sh` films both, the
office also the old way (`{"old":true}`). `parts.js` is a shelf to look at found objects. Credits: `CREDITS.md`.

- `sheet.sh name t1,t2,…` stills in one sheet · `probe.sh` looks for jerks · `draft.sh name 640x360 4` renders the moving scene
  (`S=briefing N=600 PR='{"old":1}'` for another scene, length and parameters)
- `scenes/clip.js` shows one recorded clip on one man; `close.js`, `face.js`, `two.js` are the clothes, face and dialogue tests
- `out/` is not kept in git. 3D models: see `../102-warnings/CREDITS.md`. Recorded movement: "The data used in this project
  was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."

## Acting, touching, clothes, camera, sound, check

How to use them: `references/acting.md` in the skill. Scenes here: `phone.js` ("The call", 12 s), `envelope.js` ("The envelope", 14 s, two people, planned
edit), `touching.js` (`{"what": "carry|shake|door|grab|gestures|react"}`), `period.js` (clothes line-up). Film one with check and sound:
`bash film3.sh scenes/phone.js 12 out/call`. Recordings: `assets/foley/CREDITS.md` in the skill (all CC0). Clothes are generic, not yet researched.

## Holding and using things

`scenes/holds.js` shows every hold of `lib/hold.js` (`{"what": "garand", "view": "close"}`; names and views are at the top of the scene).
`bash hs.sh garand:5:close key:3:lock …` stills in one sheet, `bash hcheck.sh garand key …` the movement check, `bash holdsfilm.sh` the reel.
`propview.js` looks at found objects from all sides.

## Buildings

`scenes/buildings.js` shows one building of the kit (`lib/building.js`), `bash bs.sh 'london_terrace|three|moon|{"lit":0.5}' …` several in one sheet
(style, view front/three/close/door, light, options). `scenes/street.js`: a London street in 1943, up the steps and into the room in one shot;
`bash film3.sh scenes/street.js 17.4 out/street_walk`. Guide: `references/buildings.md` in the skill.
Get the surfaces back in a new session: `find_models.py restore .claude/skills/3d-history-explainer/engine/assets/surfaces`.

## Outdoors

`scenes/outdoors.js` shows one landscape of the kit (`lib/outdoors.js`), `bash os.sh 'english_country|6|day|{"man":[1.2,1,170]}' …` several in one sheet (style, month, sky, settings).
`scenes/country_road.js`: a car at dawn, England 1943; `scenes/beach.js`: a man at the tide line near Huelva. `bash film3.sh scenes/beach.js 7 out/tide_line`. Guide: `references/outdoors.md` in the skill.

## Vehicles

`scenes/vehicle.js` shows one vehicle of the fleet (`lib/vehicles.js`); `bash vs.sh '{"name":"van"}' …` several in one sheet, `bash vt.sh '{"shot":"heli"}' 1,3,5` moments of a shot.
`scenes/drives.js`: eight shots, one for each way of moving; `bash drives.sh` renders and joins them -> `out/on_the_move.mp4`, `bash fleet.sh` the sheet of the fleet. Guide: `references/vehicles.md` in the skill.

## Directing

`directing/plan.json`: a 54-second test of the directing step (a reason, a question and a light for each of 13 shots), on the story of Operation Mincemeat.
Not a film script. `python3 .claude/skills/3d-history-explainer/scripts/direct.py voice|check|rough|sheet videos/animation-test/directing/plan.json` makes `out/rough.mp4` and `out/plan.jpg`.
Guide: `references/directing.md` in the skill. Facts used: https://www.nationalww2museum.org/war/articles/secret-agents-secret-armies-operation-mincemeat, https://www.iwm.org.uk/history/the-war-on-paper-operation-mincemeat, https://www.history.com/articles/what-was-operation-mincemeat

## Moving clothes and hair

`scenes/sway.js` shows one person (or old beside new: `twin`), `bash ss.sh` a sheet of moments, `bash clothesfilm.sh out/clothes` the demonstration film. All of it is code, no new assets. Guide: `references/clothes.md` in the skill.

## Crowds

`scenes/crowds.js`: five places (`street`, `march`, `shelter`, `square`, `today`); `bash crowdshots.sh outdir 2,5 street march` stills, `bash crowdfilm.sh out/crowds` the demonstration film with sound. `scenes/crowdtest.js`: any crowd on a bare floor. Guide: `references/crowds.md` in the skill.

## Main characters

`company/characters.json` is a made-up company of six (planner, naval officer, chief, secretary, driver, fisherman): nobody real. Guide:
`references/characters.md` in the skill. Cast sheet: `python3 <skill>/scripts/characters.py sheet company/characters.json -o out/company`.
Scene: `scenes/company.js` (line, room, street); film: `bash companyfilm.sh out/company` (background, about 15 minutes). All heads are from
the Microsoft Rocketbox library (MIT), reshaped and repainted by `lib/character.js`; no new downloads. The map on the wall is drawn by us and only approximate.

## Music for the picture

`directing/score.json` (the man in the water, with voice), `company/score/score.json` (cuts on the beat, no voice), `music/moods.json` (one tune, eight moods;
`python3 musicmoods.py music/moods.json out/music/moods.mp4`). Guide: `references/music.md` in the skill. All notes are ours; instruments: VSCO 2 Community Edition, CC0.
