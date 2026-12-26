---
name: youtube-thumbnails
description: Make YouTube thumbnails that make people want to know what happens, in the class of the big 3D documentary channels. Finds the question in the story, sketches several very different ideas, renders them as real 3D pictures with studio light (Blender Cycles, in code), sets at most three words behind the subject, and tests them at phone size among real rivals. Use when the user wants a thumbnail, thumbnail options, a YouTube package, a better or more clickable thumbnail, or a title that goes with one.
---

# YouTube thumbnails

A thumbnail is a question nobody can leave alone. It is not a summary, not a poster and not a film still with a caption.

**Work in this order. Do not start with a picture.** The full method, with what was measured and seen on real channels: `references/method.md`. Read it before the first idea.

1. **Find the question.** Read the script. Write one line: *what is strange here?* Usually two things that do not belong together ($100 million and a rubbish bag). If there is no such line, the thumbnail will not save the video.
2. **Study the shelf.** `scripts/study.py @channel ... -o SCRATCH` shows what works for the channels next to this one, best and weakest. Output stays outside the repository; learn from it, copy nothing.
3. **Write 10 ideas, each in one sentence**, from at least five of the types in the method. Throw away every idea that needs explaining. Keep 4 or 5 that are different ideas, not one idea in different colours.
4. **Draft in 3D.** `scripts/setup.sh` once, then a scene file with `scripts/stage.py` (`--draft`: about 10-20 s a picture). Look at every draft and change it: three rounds are normal. At full size check hands, feet, contact with the ground, and corners: faults that a draft hides.
5. **Finish.** `scripts/finish.mjs`: words behind the subject, glow, colour, one mark at the most.
6. **Test.** `scripts/check.py *.jpg --title "..." --rivals SCRATCH -o sheet.png`. Then look at the sheet and answer the six questions of the method honestly. Drop the weak ones. Three strong options beat six.
7. **Full quality**, then show the user the thumbnails, the phone-size sheet, and one sentence on why each works. Say which one you would choose.

## Rules

- One subject. One accent colour, taken from the story. Everything else dark and quiet.
- No words is the first choice; three words is the limit. Title and picture each tell one half; only a name may stand in both.
- Nothing bottom right (the time stamp covers it).
- **It must be true.** The viewer has to meet that thing in the film. Invented scenes stand for something real in the story; no fake quotes, numbers or evidence. A promise the film breaks costs more than the click earns.
- No likeness of a real person made in 3D, no realistic changes to real photos of people, no gore, no extremist symbols, no logos. People are types: from behind, hooded, a silhouette.
- Found models: Sketchfab (CC0 or CC BY) and Poly Haven through the finder of `3d-history-explainer`; people and movements from Microsoft Rocketbox (MIT, `person()`). Credit every one in the video description.
- Do not copy a rival's picture or a channel's signature look. Take the principle, find our own image.
- Not used any more: two photos split by a bar, a big caption in two halves with a red box.

## Files

| file | what it does |
|---|---|
| `references/method.md` | the method: the question, the types of idea, light and layout, words, titles, the honest test, what the numbers say |
| `scripts/setup.sh` | Blender's renderer in `/opt/bpy`, outside the repository (needed again in every new container) |
| `scripts/study.py` | videos of a channel by views against its own middle, with their thumbnails |
| `scripts/stage.py` | the studio: materials, gems, boxes, found models, people in recorded poses, a hand that really holds a thing (`hold`), lamps, fog, camera, `shoot()` |
| `scripts/finish.mjs` | words behind the subject, glow, colour, arrow or ring, 1920x1080 under 2 MB |
| `scripts/check.py` | numbers and a YouTube page on computer and phone, dark and light, with rivals |

Example of a whole set: `videos/antwerp-vault/youtube/` (`scenes.py`, `thumbs.mjs`).
