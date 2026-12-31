# UGC video generator

Turns product facts and your own photos or clips into vertical (1080x1920) TikTok
videos with an AI voice, word-by-word captions and disclosure labels.

## Setup

1. Install Python 3.10+ and [ffmpeg](https://ffmpeg.org/download.html).
2. `pip install -r requirements.txt`
3. For the voice, set your ElevenLabs key as the `ELEVENLABS_API_KEY` environment
   variable. The `--silent` option works without one.

## Make videos

1. `python ugc.py new garlic-press`
2. Fill in `projects/garlic-press/product.json`, and put photos (JPG, PNG, WebP) or
   clips (MP4, MOV, WebM) in its `media` folder.
3. `python ugc.py script garlic-press` writes three angles: problem, reasons, demo.
4. Edit the files in `scripts/`. For each scene you can change the headline, the
   spoken line and which photo or clip is shown.
5. `python ugc.py render garlic-press --silent` makes free drafts with estimated timing.
6. `python ugc.py render garlic-press` makes the final videos in `output/`.

Add `--only demo` to render one script. Voice lines are cached, so only changed
lines use ElevenLabs credits.

## Good to know

- Film vertically with HDR off, or iPhone clips can look washed out.
- Clips play from their start and loop if they are shorter than the line. Clip sound
  is not used.
- To use clips from an AI video tool, put them in `media` and list their file names
  under `ai_media` in `product.json`, so the on-screen label is right.
- Leave `i_used_it` as `false` unless you really used the product. Lines such as
  "I love it" are then blocked.
- The claim check catches common risky phrases, not everything. Check every fact
  against the listing yourself.
- The on-screen labels do not replace TikTok's own AI-generated content and
  commercial content settings. Turn those on when you post.

Run the tests with `python test_ugc.py`.
