# Handover: 3D History Explainer (documentary videos made entirely in code)

Read this first in a new chat. It says where everything is, how the system works, what state each video is in,
what the user asked for, and what to improve. The new chat's job: **improve the workflow and the system so the
output quality goes up a lot, and fix every problem it can find**, starting with the list in section 6 and 7.

---

## 1. Where everything is

| What | Path (repo-relative) | Absolute path in a cloud session |
|---|---|---|
| Repository | GitHub `koduahkk/koduahkk` (**public**) | `/home/user/koduahkk` |
| Working branch (all this work) | `claude/zen-newton-mdslvq` (not merged into `main`) | |
| The skill (engine, scripts, docs) | `.claude/skills/3d-history-explainer/` | `/home/user/koduahkk/.claude/skills/3d-history-explainer/` |
| Skill instructions | `.claude/skills/3d-history-explainer/SKILL.md` | |
| Style, engine and asset docs | `.claude/skills/3d-history-explainer/references/` (`style-bible.md`, `engine.md`, `asset-sources.md`) | |
| 3D engine (three.js, headless Chromium) | `.claude/skills/3d-history-explainer/engine/` (`render.mjs`, `lib/*.js`) | |
| Python tools | `.claude/skills/3d-history-explainer/scripts/` (`assemble.py`, `audio_kit.py`, `find_models.py`, `hud.py`, `make_graphic.py`, `voiceover.sh` …) | |
| People, faces, arms, hands, garments | `.claude/skills/3d-history-explainer/engine/assets/people/` and `.../humans/` | |
| Video projects | `videos/<slug>/` (`script.md`, `shots.json`, `scenes/`, `assets/`, `build_audio.py`, `CREDITS.md`, `out/`) | `/home/user/koduahkk/videos/` |
| **Current project** | `videos/bin-laden-3min/` | `/home/user/koduahkk/videos/bin-laden-3min/` |
| Previous test | `videos/antwerp-heist-60s/` | |
| Old review sheets (loose, should be tidied) | repo root `*.jpg`, `out_people/` | |

**Which folder to add to the new chat:** add the repository **`koduahkk/koduahkk`**, then tell the new chat to
check out branch **`claude/zen-newton-mdslvq`** (a new session clones `main` by default, and `main` does not have
this work). Everything lives in two folders inside it: `.claude/skills/3d-history-explainer/` (the system) and
`videos/` (the projects).

The repo is the user's **public** GitHub profile repo: never commit copyrighted reference material (the original
video, its frames, its transcript), secrets, or the user's email.

## 2. Environment and credentials (cloud environment "Default")

Saved as network secrets on the environment (the proxy injects them; never ask for keys in chat):

| Service | Host | Header | Notes |
|---|---|---|---|
| ElevenLabs (voice) | `api.elevenlabs.io` | `xi-api-key` | Use the literal value `proxy-injected` in scripts. The key has **no speech-to-text permission** (use local Whisper). |
| Sketchfab (3D models) | `api.sketchfab.com` | `Authorization: Token …` | Downloads work (account Koduahkk). |
| Freesound (real sound effects) | `freesound.org` | `Authorization: Token …` | **Working** (tested: search + HQ MP3 preview download). Previews come from `cdn.freesound.org` (allowed). See section 9. |

Allowed hosts include Poly Haven, Sketchfab media, Wikimedia, Openverse, Kenney, Quaternius, Hugging Face
(`huggingface.co`, `us.aws.cdn.hf.co`, for Whisper models).

## 3. Set up a fresh session (nothing below is committed)

```bash
cd /home/user/koduahkk && git checkout claude/zen-newton-mdslvq
cd .claude/skills/3d-history-explainer/engine && npm ci           # three.js for the engine
cd ../remotion && npm ci                                          # only if 2D Remotion objects are needed
pip install scipy cairosvg faster-whisper                         # audio/graphics + transcription
python3 ../scripts/find_assets.py setup                           # 2D art library (~90 MB), only if needed
cd /home/user/koduahkk/videos/bin-laden-3min && python3 ../../.claude/skills/3d-history-explainer/scripts/find_models.py restore assets/models
python3 ../../.claude/skills/3d-history-explainer/scripts/find_models.py restore assets/tex
```
Chromium + Playwright are pre-installed (do not reinstall Playwright). ffmpeg is present. No GPU: WebGL runs on
SwiftShader, so renders cost ~0.8 s per frame per job (4 CPU cores, 15 GB RAM; use `--jobs 2`).

Whisper: `HF_HUB_DISABLE_XET=1`, model `small.en`; decode audio with ffmpeg to float32 and pass a numpy array
(the bundled `av` breaks `decode_audio`).

Not in git and must be regenerated: `out/` (renders), `assets/models/*/` and `assets/tex/*/` (re-download with
`restore`), `assets/*.wav`, `assets/*.mp4` (graphics: rerun the commands in section 5), `voiceover.wav` /
`music.wav` / `fx.wav` (rerun `build_audio.py`). The Bin Laden voice lines are committed as MP3s in
`videos/bin-laden-3min/assets/vo/*.mp3`; convert to WAV (`ffmpeg -i X.mp3 -ac 1 -ar 44100 X.wav`) instead of
paying ElevenLabs again.

## 4. How the system works (pipeline)

1. **Script** (`script.md`): researched, own wording, facts checked; title card text (date line + title).
   **Show the script to the user and wait for approval.**
2. **Assets** (in this order of preference, a user rule):
   - **Sketchfab first** (`find_models.py search "<q>" --source sketchfab --sheet x.jpg`, then `get sketchfab:<uid>`),
     **Poly Haven second** (models, CC0 textures via `found.surface`, HDRI skies via `found.sky`),
     **code-built last**, and even then furnish code-built places with found objects matching the description.
   - The **environment must be found too**: trees (`found.forest`), ground textures, buildings, roads, sky.
   - Look at the contact sheet before picking; check licence (CC0 / CC BY only); credit in `CREDITS.md`.
3. **Scenes** (`scenes/*.js`): `export const meta = {dur, style, fov, look:'flat'}` and
   `build({THREE, world, found, humans, props, fx, params})` returning `(t,u) => focusDistance`.
   Render a still: `node engine/render.mjs <scene.js> --still T -o out.jpg --size 960x540 --params '{"mode":"x"}'`
   (run from the skill folder). One scene file can serve many shots through `params.mode`.
4. **2D graphics**: `make_graphic.py opener|title|steps|hex|chain|suspects|map`, `hud.py geomap spec.json`.
5. **Stills review**: first and last frame of every shot with its HUD → labelled sheet → **send to the user and
   wait for approval** ("When you are done rendering, ask for approval on all rendered things before making the video").
6. **Voice** (ElevenLabs, voice **Daniel** `onwK4e9ZLuTAKqWW03F9`, `eleven_multilingual_v2`, stability 0.55,
   similarity 0.75, style 0.15), one file per line; in bash loops read input on fd 3 and use `ffmpeg -nostdin`.
7. **Audio** (`build_audio.py` with `audio_kit`): line placement (`atempo` + `adelay`), synthesised score and SFX.
8. **Render**: `python3 <skill>/scripts/assemble.py shots.json --jobs 2` from the project folder → `out/final.mp4`
   (−14 LUFS). Tell the user the render time first and run it in the background; they dislike unrequested full renders.

Every video opens with the **title card** (`make_graphic.py opener --kicker "<DATE>" --name "<TITLE>"`).
Long videos (10–12 min): full script first, then build and review in **4 quarters**, one final render (see SKILL.md).

## 5. Project status

| Project | State |
|---|---|
| `videos/bin-laden-3min/` | **Current.** Remake of the first 3 minutes of the user's reference video "How America Found Bin Laden", mirroring the original line by line and shot by shot at the same timings (narration re-worded). Rendered (3:06, −14.4 LUFS) and sent. User: "close enough, but you can do better". Fixes in section 6. |
| `videos/antwerp-heist-60s/` | Test 4. Final rendered without the title card; title card added to `shots.json` but the re-render was stopped by the user. Optional: apply the "found environment" rule to its outdoor shots. |
| `train-robbery-60s`, `cooper-60s`, `mona-lisa-60s`, `hitler-*`, `bin-laden-comic-30s`, `bin-laden-obstacles-demo`, `collage-demo`, `model-test` | Earlier tests; reference only. |

Bin Laden 3-min graphics commands (from the skill folder, `P=/home/user/koduahkk/videos/bin-laden-3min/assets`):
```bash
python3 scripts/make_graphic.py opener -o $P/opener.mp4 --dur 3.8 --kicker "May 2, 2011" --name "How America Found Bin Laden"
python3 scripts/make_graphic.py steps -o $P/steps.mp4 --dur 12.8 --heading "Operation Neptune Spear" --items "Land undetected,Enter the compound,Capture or kill" --times 3.0,6.0,9.0
python3 scripts/make_graphic.py steps -o $P/hex1.mp4 --dur 2.0 --items "x" --only 1
python3 scripts/make_graphic.py title -o $P/eighteen.mp4 --dur 3.6 --kicker "TIME TO TARGET" --name "18 MINUTES"
python3 scripts/hud.py geomap $P/map_academy.json -o $P/map_academy.mp4
python3 scripts/hud.py geomap $P/map_backup.json -o $P/map_backup.mp4
```
The original reference video is **not** in the repo (copyright). Ask the user to upload it again if a close
frame-by-frame comparison is needed. Its beat list (what the original shows, by second): 0–4 sponsor (replaced by
our title card); 4–15 helicopters over night hills; 16–21 soldiers in the cabin; 22 evidence board; 26 situation
room; 28–33 helicopters; 36–46 "Operation Neptune Spear" hexes 1-2-3; 48 guards; 52–59 wall with "12 foot"
bracket; 60–68 drone camera view of the house; 70–74 city lights from the helicopter; 76 compound aerial; 84
"18 minutes" card; 88–92 President at desk; 98–104 satellite map with red area; 106–138 hologram planning table
(purple terrain, green helicopters, blue compound, roping figures); 140–144 Abbottabad map with helicopter icons;
146–154 situation room; 156 hex "1"; 158–178 compound miniature: crash, second landing, soldiers.

## 6. User feedback on the Bin Laden remake (fix all of these)

1. **Opening hook.** The first scene must be dramatic and make the viewer want to keep watching. Like the
   original: open on the mountains alone, no helicopters, with **howling goats / sheep** for a moment, then the
   rotor sound swells and the helicopters approach and burst into view. (`audio_kit.bleat()` exists; real
   recordings from Freesound will be far better.) Make "quiet place with natural sound → threat arrives" a skill rule.
2. **Helicopter speed** in the first scene is too slow (currently ~11 m/s; make it ~3x with banking, a close pass).
3. **Target board:** use a real photo of the person when one is available. Use a public-domain photo (e.g. the
   FBI Most Wanted poster photo, a US government work, from Wikimedia Commons; record source and licence in
   `CREDITS.md`) instead of the silhouette card. Update the skill's rule on archival photos accordingly
   (public-domain / properly licensed photos of public figures are allowed on boards and cards).
4. **President's office** did not read as American: add US colours (red/white/blue curtains or drapes, a US
   flag on a pole; no presidential seal), keep the man from behind.
5. **Top-secret briefing room:** some officials were merged into the chairs, and they should be in proper
   suits (jacket, shirt, tie). Seat each person by measuring the chair seat (bounding box), not by guessing.
6. **Last scene:** the SEALs should be shown **moving** (walking in a file along the wall with rifles up, then
   stacking at the door, hand signal), not standing still. `humans.human({walk:true, upper:'lowready'})` exists.

## 7. Known problems and improvement ideas (found by the previous session)

Quality, highest impact first:
- **Sound is all synthesised** and is the weakest layer. Add a Freesound search/download tool
  (`scripts/find_sounds.py`, mirror `find_models.py`: search with licence filter CC0 / CC BY only, never NC;
  download HQ MP3 previews; write `credits.json`; contact sheet = a text list with durations), then use real
  recordings in `build_audio.py` (rotors, goats/sheep, wind, crickets, crash, boots on gravel, room tone).
- **People animation is stiff** (hand-rigged in code). Search Sketchfab for CC BY rigged soldiers / office
  people with motion-captured animations (walk, crouch, aim, sit) and support `found.model(..., {anim})`
  playback; or retarget to the engine skeleton.
- **Review only looked at first/last frames**, which missed people sinking into chairs and slow helicopters.
  Build a motion review: render each shot at ~2 fps into a strip / short low-res preview clip, and run a
  checklist before showing the user: no intersections (people vs furniture/walls), the place reads at a glance
  (flags, signs, colours), believable speeds, every line's picture matches its words, a strong first 10 s.
- **Rotor blades** are static meshes (strobe when spinning): add a translucent motion-blur disc at speed.
- **Compound walls** read plain white even darkened: apply a found plaster/concrete texture (Poly Haven) or
  tint per material; add dirt and night lighting (a few lit windows, a lamp).
- **Crash shot** is a simple tween seen from high up; it can look like the helicopter is behind the compound.
  Lower camera, closer, shake, debris, dust that reads, the tail actually striking the wall.
- **Hologram compound** blooms into white blobs on dense geometry; foliage etc. are hidden by material name
  (see `s15_holo.js`). Generalise: hide tiny/dense meshes automatically, cap bloom.
- **Mountains** are one found model tiled; consider a found terrain/HDRI per scene, mist, a moon that shows.
- **Graphics**: `steps` captions/heading and the opener are good; maps could add the satellite look of the
  original (Poly Haven / Wikimedia public-domain imagery) where licence allows.
- **Voice/picture sync**: shot cuts were nudged by hand to the voice; use Whisper on the generated voiceover
  to place cuts and on-screen text exactly on words.

Housekeeping:
- Loose review JPGs and `out_people/` at the repo root: move into a `reviews/` folder or delete.
- Pending older tasks: men's faces (uploaded face texture on the mannequin, hair/beard variants) and fitting
  the uploaded real garments onto the men; garment back/fit polish.
- `assets/models/chinook` and `nvg` were downloaded but unused (the backup map uses icons).
- Antwerp final still needs the title-card re-render (only if the user asks).

## 8. The user's standing rules and preferences

- Voice: ElevenLabs **Daniel** only. No AI video or image generators; everything made in code (3D, graphics,
  voice via ElevenLabs, music and sound in code or from licensed recordings).
- Approval gates: script → stills review sheet → only then voice, sound, render. Ask before long renders.
- Assets: Sketchfab first, Poly Haven second, code-built last; environments as real as possible and found.
- Every video starts with the title card (black, grey date line, big metallic white title).
- Long videos: full script, then 4 quarters reviewed one by one, one final render.
- Comic "flat" look; Atrium-style war-room documentary grammar (see `references/style-bible.md`).
- No 3D likeness of real people (generic people, from behind for leaders); no presidential seals, brand logos,
  extremist symbols; no invented quotes; facts on screen checked and approximations marked.
- Credit every CC BY asset in `CREDITS.md`.
- Commit and push work to the working branch; no pull requests unless asked; no model names in commits/files.
- Never ask the user to paste secrets in chat; use the environment's network secrets.
- The user likes short status updates while work runs, and sees review sheets/videos sent as files.

## 9. Freesound (real sound effects) — set up and tested

Already done on the Default environment; steps kept for reference.


1. Log in at freesound.org (free account), then open `https://freesound.org/apiv2/apply` and create API
   credentials (any name/description, accept the terms). Copy the **Client secret / API key**.
2. Save it as a network secret on the cloud environment: host `freesound.org`, header `Authorization`,
   prefix `Token`. (In a session Claude can show the secure form; or in the environment settings → Network
   secrets.) Never paste it in chat.
3. Allow host `cdn.freesound.org` (where the MP3/OGG previews are served).
4. API use: `GET https://freesound.org/apiv2/search/text/?query=goat&filter=license:"Creative Commons 0"&fields=id,name,username,license,duration,previews`
   → download `previews["preview-hq-mp3"]`. Token auth covers search and previews; full-quality originals need
   OAuth2 (previews at ~128 kbps are fine for video). Allowed licences: CC0 and CC BY (credit:
   `"<name>" by <username> (freesound.org/s/<id>), CC BY 4.0`); never CC BY-NC.

## 10. Hard-won technical notes

- Fully metallic found models render black in the flat look: set `metalness≈0.15, roughness 0.6` and multiply
  colour (1.3–2.6). Spec-gloss Sketchfab exports are handled by the loader plugin in `found.js`.
- To find positions in a found model, raycast a grid from above and print heights (see the compound notes: main
  house x −6.5..0, z 4.5..14, ~8.5 m tall; south wall z≈15, 4 m tall; west yard x −20..−8; compound length 62 m).
- `found.surface()` needs the exact file name (`grass/grass_ground_diff_1k.jpg`).
- `fx.measure(a, b, {up})`: give `up` perpendicular to the segment or it lies flat.
- Rotors spin about the vertex centroid of the rotor mesh (`hubPivot` in `videos/bin-laden-3min/scenes/_common.js`).
- Hologram: `fx.hologram(obj, {strength})`; keep strength ≤0.6 and hide foliage to avoid white blobs.
- Chair models have arbitrary facing: test with a `chairYaw` param and look.
- Euler order: for banking aircraft use `rotation.order = 'YXZ'`.
- `audio_kit.bolt(d)` needs d ≥ 0.37.
- Paths: always pass absolute scene paths to `render.mjs`; run it from the skill folder.

## 11. Suggested first message for the new chat

> Read `HANDOVER.md` on branch `claude/zen-newton-mdslvq` of koduahkk/koduahkk, then the skill's `SKILL.md` and
> `references/`. Set up the session (section 3). Then: (1) fix the six points in section 6 for
> `videos/bin-laden-3min`, (2) add the Freesound tool and real sound effects, (3) improve the review process and
> the other issues in section 7. Show me the plan first, then the stills review before rendering.
