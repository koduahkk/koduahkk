# Acting with the face in close-ups (new videos)

**Approved by the user on 2026-12-25 as the standard for close-ups in every new video** (seen in the six-shot reel). Finished films stay as they are.

`lib/faces.js` (`kit.faces`). For anyone of the cast (`cast.person`, `dress.person`, `character.company`). Example: `videos/animation-test/scenes/faces.js`
(six shots), one face close up for tests: `scenes/facetest.js`. Use it when the face fills more than a third of the picture; for people further away
`live.set({ mood, say, look })` is enough and costs less.

```js
await motion.actor(man, [{ clip: 'm_idle', at: -2, still: true }], { pos, turn });
faces.ready(man);                                 // smooth head, folds, wet eyes, lids round the eyeball. After motion.actor()
man.userData.live.set({ weight: 0, sway: 0.6, look: [[-1, letter], [4.5, window]] });
faces.play(man, [
  [0,   'thinking', { k: 0.35 }], [0, 'read', { dur: 2.2 }],
  [2.2, 'stare', { dur: 1.6 }], [2.3, 'worried', { k: 0.8, in: 0.35 }],       // the eyes stop first, then the face
  [3.5, { afraid: 0.35, sad: 0.5 }, { in: 0.8 }], [3.6, 'tears', { k: 0.8, in: 1.4 }],
  [4.3, 'swallow'],
]);
scene.add(faces.light(world, man, 'window', { k: 0.8 }));
const edit = cam.cuts(camera, [{ at: 0, shot: faces.shot(man, 'bust', { angle: 0.5 }) }, { at: 2.1, shot: faces.shot(man, 'big', { angle: 0.3, push: 0.12 }) }], { warm: (t) => man.userData.update(t), end });
```

| What | Words |
|---|---|
| Feelings | the 20 of `lib/cast.js` FEEL, or a mix `{ sad: 0.5, smile: 0.4 }`; `k` strength, `in` seconds to get there. It stays until the next one |
| Hiding something | `'mask'` `{ real, shown, hold, leak }`: the true feeling shows for `hold` seconds, then the mask, and `leak` stays round the eyes |
| Small acts | blink blinks shut wince swallow lick bite press clench sniff sigh gasp puff twitch raise smirk quiver nose (`k`, `dur`, `side`) |
| Eyes | meet search read dart drift stare (`dur`). Big turns of the head: `live.set({ look })` |
| Skin | tears `{ roll, both, fall }`, sweat, blush, pale (`k`, `in`) |
| Sizes | `faces.shot(man, 'bust' 'face' 'big' 'eyes' 'mouth', { angle, up, room, push })`; `faces.point(man, 'eyes')` for a focus or another camera |
| Light | window lamp below split fire screen. One of these, and the room dark behind it |

**A spoken line.** `python3 scripts/lines.py say "…" -o dir/name` makes the wav and the second of every word;
`live.set({ say: [{ at, ...line, words: line.words.map((w) => w + at) }] })` closes the lips on m, b and p. Play the wav at the same second
(`sound.cue({ at, what: 'name.wav' })`, the wav beside the cues file). **Only real, sourced words in a film.** The narrator is the only voice: use it for a line
the narrator quotes, never to make up what somebody said.

**Sound.** sniff, sigh, gasp and swallow are heard by themselves (`sound: false` turns one off). Beds: `breath`, `heart` (`rate: 1.6` faster).

## How to act a close-up

1. **One thought, one change.** A close-up is worth it when the person learns, decides or hides something. Write it down first: what is known before, what after.
2. **Order:** eyes, then brows, then mouth, then the head. The library staggers the parts; start the eyes 0.1 to 0.3 s before the feeling.
3. **Still is strong.** After a shock 1 to 2 s with `stare` and no blink; the blink comes with the new thought.
4. **Half strength.** `k` 0.4 to 0.7. Full strength only for one moment of a film. A small act (swallow, clench, press) says more than a bigger face.
5. **Cut in** to `big` just before the change, not after it. Hold at least 2 s after it.
6. `eyes` once or twice in a film. `mouth` nearly never.
7. Not more than one act per second; let the music and the narrator be quiet at the change.
8. Tears, sweat: only where the story gives a reason. Respect: no crying faces for real victims.
9. **Faces stay types, never likenesses of real people.** What a real person felt is not known: a face for a real person shows only what a source tells (tired, silent, waiting), and the narration does not claim more.

## Check

`render.mjs scene.js --check`, then stills at the change, 0.2 s later and 1 s later, then the moving clip: blinks, lips and the eyes only show errors in motion.

## Limits

- Costs more time per frame: at most two or three people `ready` in one shot.
- Teeth and tongue are simple: no wide open mouth larger than `big`, not longer than a second.
- `eyes`: for one or two pictures of a blink the edge of the lid can look a little jagged.
- Hair and skin have no fine down or pores of their own; from closer than `mouth` the drawing goes soft.
- Beards move with the skin, not hair by hair. A long beard hides folds round the mouth: act with the eyes.
- No hands on the face yet (wiping a tear, hand over the mouth).
