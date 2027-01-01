# Ad Studio

Runs the `ugc-ad-mirror` SKILL.md workflow on fal.ai instead of Arcads. It makes the images and
videos that workflow asks for, then does its edit. Nothing else.

Needs Python 3 with `requests` and `Pillow`, `ffmpeg`, the Inter font, and a fal.ai key
(`FAL_KEY`, or saved as a network secret for `queue.fal.run` in a Claude cloud session).

| Skill step | Command |
|---|---|
| 2 Breakdown | `studio.py new NAME`, then `studio.py breakdown NAME tiktok.mp4` |
| 4 Cut the reference per Part | `studio.py trim IN START END OUT` |
| 5 Actor | `studio.py image NAME --prompt actor.txt --ref frame.png --out actor` |
| 6 Lock the actor | `studio.py video NAME --prompt lock.txt --image actor.png --seconds 5 --no-audio --out lock`, then `studio.py frame CLIP TIME OUT` |
| 8 Start frames | `studio.py image NAME --prompt start.txt --ref actor.png --ref product.png --ref shot.png --out start2` |
| 9 Parts | `studio.py video NAME --prompt part1.txt --image start.png --image product.png --video piece.mp4 --seconds 18 --out part1` |
| 9 Bridge frame | `studio.py frame CLIP TIME OUT` |
| 11-12 Edit and export | `studio.py autocut NAME CLIPS...` (talking ads), adjust `edit.json`, then `studio.py edit NAME` |

- `image` and `video` only print their price until you add `--yes`. Prices are estimates from fal's list prices.
- Settings are fixed to the skill's: 9:16, 2K images, 1080p video. `--draft` makes a 480p test of a risky Part.
- References are numbered in the order given: the first `--image` is `@Image1`, `--video` is `@Video1`.
- If a job is interrupted, `studio.py resume NAME` collects it without paying again.
- Projects live in `projects/`, which git ignores.

`edit.json`:

```json
{"clips": [{"src": "clips/part1.mp4", "in": 0.4, "out": 2.1, "zoom": 1.0, "push": 0.03}],
 "captions": [{"text": "okay so", "start": 0, "end": 0.8, "y": 0.7, "size": 70}],
 "music": {"src": "refs/song.mp3", "start": 25.8, "volume": 0.15},
 "clip_audio": true}
```

Test without spending anything: `python3 test_studio.py`

## The page

`page/index.html` is a private claude.ai artifact ("Ad studio"). It collects references, prompts and
settings, shows the price, and queues jobs. It cannot reach fal.ai, so Claude runs the queue when the
owner says "run it":

1. List `jobs` where `status` is `queued`, and check each price with a dry run. Stop if it is above `est`.
2. Download the job's `images` and `clip` assets, trim the clip to `from`-`to`, set `status: running`.
3. Run `studio.py image` or `studio.py video` with the job's settings and `--yes`.
4. Upload the outputs as assets, then set `status: done` and `results: [{id, kind}]`, where `kind` is
   `image` or `video`. On an error set `status: failed` and `error`.

A finished ad is added as its own job with `final: true` and `mode: video`.
