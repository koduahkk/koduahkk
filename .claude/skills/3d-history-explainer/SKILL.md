---
name: 3d-history-explainer
description: Make a narrated 3D documentary explainer in the "miniature war-room" style — moody night-lit 3D dioramas, holographic blueprint tables, dark satellite maps with glowing red outlines, red hexagon callouts on people, silhouette suspect boards and slow drifting cameras under a calm investigative voiceover. Use when the user wants to "remake this video", make a video "like Atrium / like that Bin Laden video", turn a true-crime, military-operation, heist, espionage or history story into a 3D animated explainer, or asks for the shot list, graphics, voiceover or edit of such a video.
---

# 3D History Explainer

A style skill distilled from a 14-minute, 1080p60 documentary ("How America Found Bin Laden").
It does **not** copy that video. It reproduces its *grammar* — look, pacing, graphics and
narration — so you can tell any true story the same way.

Read `references/style-bible.md` before planning shots. It holds the exact palette,
the shot catalogue, pacing numbers and the narration voice.

## Pipeline

Work in a project folder `videos/<slug>/` with `script.md`, `shots.json`, `assets/`, `out/`.

1. **Story & research** — Get the topic. Research facts from real sources; note dates,
   places, names, numbers. The story is told as an investigation: *hook (the climax,
   mid-action) → rewind → each clue in order → the plan → the operation → aftermath*.
2. **Script** — 130–150 words per minute. Short declarative sentences, present-tense for
   action scenes, past tense for backstory. One idea per sentence; every sentence maps to a
   picture. See "Narration" in the style bible. Write to `script.md`, one paragraph per beat.
3. **Shot list** — Split the script into shots of 3–9 s (average ~6 s; action beats 2–4 s).
   Pick each shot from the catalogue (`S1`…`S12`) in the style bible. Never run more than
   3 shots of the same type in a row; alternate 3D diorama shots with 2D graphic shots.
   Write `shots.json` (format below).
4. **Visual assets** — For each 3D shot, produce a clip by one of:
   - AI video/image generator: use the prompt template in the style bible
     (`PROMPT:` block) — it locks the miniature/diorama look, the night palette and the camera.
   - Blender (if the user has it): low-poly models, 35–50 mm lens, f/2.8 depth of field,
     one cool moonlight key + warm practical lights, volumetric haze.
   - Stills: any image, animated with the Ken Burns move in `assemble.py`.
   For 2D graphic shots run `scripts/make_graphic.py` (map callout, hex callout,
   suspect board, title card, hologram grid). It renders animated MP4s in the house style.
5. **Voiceover** — `scripts/voiceover.sh script.md out/vo.mp3` (ElevenLabs; calm, low,
   documentary male or female voice, stability ~0.55, style 0.15). Or the user's own recording.
6. **Assemble** — `python3 scripts/assemble.py videos/<slug>/shots.json` grades every clip
   to the house look (cool blue-violet night grade, crushed blacks, vignette, fine grain),
   applies moves, crossfades, lays VO + music with ducking and loudness-normalises to
   -14 LUFS. Output: `out/final.mp4`, 1920×1080, 30 or 60 fps.
7. **QC** — Make a contact sheet
   (`ffmpeg -i out/final.mp4 -vf "fps=1/20,scale=480:-1,tile=6x4" out/sheet.jpg`), look at it,
   and check: no two neighbouring shots look alike, red appears only on the subject of
   attention, text is readable at phone size, VO never runs over a cut to black.

## shots.json

```json
{
  "fps": 30, "size": [1920, 1080],
  "voiceover": "out/vo.mp3", "music": "assets/music.mp3", "music_db": -20,
  "shots": [
    {"src": "assets/s01_heli_night.mp4", "dur": 5.5, "move": "push", "grade": "night"},
    {"src": "assets/s02_map.mp4", "dur": 4, "grade": "none"},
    {"src": "assets/s03_compound.jpg", "dur": 6, "move": "orbit_l", "grade": "night", "xfade": 0.5}
  ]
}
```
`move`: `none | push | pull | pan_l | pan_r | orbit_l | orbit_r | rise` (Ken Burns, used on
stills or to add drift to static clips). `grade`: `night | dusk | hologram | archival | none`
(use `none` on graphics from `make_graphic.py`; they are already in style). `xfade` is the
dissolve into this shot in seconds (default hard cut; use 0.3–0.8 for time jumps, dip to
black with `"black": 0.6` between chapters).

## Rules

- Real people may be shown as stylised 3D figures in factual, documentary context only.
  Don't invent quotes, and mark reconstructions as reconstructions when it matters.
- Don't reuse footage, music or the channel name/logo from the reference video; make new assets.
- Archival photos/footage: only what the user owns or has rights to; grade it `archival`.
