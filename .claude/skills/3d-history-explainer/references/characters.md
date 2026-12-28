# Main characters nobody mixes up

For every new film (the finished ones stay as they are). A viewer must know within half a second who is in the picture: from far,
from behind, in other clothes, after five minutes without that person. So the main characters are designed **together**, before the
first scene, and **approved by the user on one sheet**. The rest of the people come from `crowd.*` or are plain `cast.person`s.

**Approved by the user** (2026-12-25, after the cast sheet and `company.js`): use it for all new videos. Each new film's own cast sheet still needs its own yes.

## 1. The cast list – `videos/<slug>/characters.json`

One entry for each person of the story, at most about five who matter. `company/characters.json` in `videos/animation-test/` is the
worked example (six made-up types for a story in 1943).

| field | what |
|---|---|
| `name`, `role` | as the viewer hears it; one line on what this person does in the story |
| `real`, `known`, `guess` | a real person: `real: true`, then `known` = documented **general** traits with a link (age, tall or short, rank, uniform, wore glasses); `guess` = everything we chose ourselves |
| `head` | one of the 40 heads (`cast.WHO`, `cast.MORE`); every main character another one |
| `height` | metres. Spread them: 7 cm is the smallest difference one sees |
| `outfit`, `over`, `wear` | clothes, see acting.md 1b |
| `wardrobe` | `{ coat: { outfit, over } }` other clothes of the same person |
| `face` | sliders −1 … 1: `jaw chin chinOut nose noseWide bridge cheeks face brow forehead ears lips neck`. Between 0.4 and 1 is seen; three or four are enough |
| `hair` | `{ color, grey }`; grey comes at the temples first |
| `beard` | `moustache pencil walrus goatee chops short full stubble`, or `{ style, color, grey, long }` |
| `age` | 0 … 1: lines, tired eyes (not on a young smooth face above 0.6) |
| `glasses` | `round square half`, or `{ type, color, thick }` |
| `build` | `belly broad thin` 0 … 1; the clothes grow with it |
| `bearing` | `slump` (− = chest out), `lean`, `chin`, `tilt`, on top of every movement |
| `moves` | own `walk`, `idle`, `talk`, `listen` clip |
| `mask` | a colour: knitted mask, only the eyes free; no lamp is given to this face. `over.gloves`: colour of thin gloves |
| `seen` | `back`: his face is never shown; the sheet turns him round |
| `marks` | `freckles`, `scar` (only if it matters) |

## 2. Rules

- **Three signs each**, one of which survives a change of clothes: outline (height, hat, build), one colour that nobody else wears, one
  sign on the head (beard, glasses, bald, hair). Give the strongest differences to the two who share most scenes.
- **Two uniforms of the same kind** is the hard case: separate them by height, age, beard or glasses, and cap on / cap off.
- **Introduce**: name caption at the first appearance, alone in the picture for 2 s or more, doing what they do in the story. Again a short
  caption when somebody returns after about three minutes.
- **Always from the list**: `co.get('planner')`, never a second description in a scene. Changes go into the list, then look at the sheet again.
- Pick the head for age and hair first. Dyeing blond over black hair looks painted: small steps, or another head.
- Skin colour comes with the head; do not repaint it.
- **Real people**: types, no portraits. Never set the sliders from a photo or a film, never use the sheet to get closer to somebody's
  face. The name caption, the uniform and a properly licensed **real photo** beside the scene tell who it is. Description: "People are dramatised
  figures, not likenesses." The rules for presidents, attackers and victims stay stricter (no face at all where that was decided).
- No limp, scar, stoutness or stoop as a sign for "villain", and none for a real person without a source.

## 3. In the scene

```js
const co = await character.company('/fs/…/videos/<slug>/characters.json');
const m = await co.get('planner', { wardrobe: 'coat' }); scene.add(m);
await motion.actor(m, [{ clip: co.clip('planner', 'walk'), at: 0 }], { along: motion.path([...]) });
m.userData.live.set({ look: […], mood: […], talk: […] });          // everything else as with cast.person
```

In a crowd: `keep: [{ r: 0.85, follow }]` for the lead, two or three more of these on the line from the lead to the camera (or passers-by hide the face, see `scenes/company.js`), and no crowd clothes in the lead's own colour nearby.

## 4. Check, then ask

- `python3 scripts/characters.py check characters.json` says what is too alike: from far two of height, hat, cut, colour, build, bearing, walk
  must differ; in a close-up two of head, beard, glasses, hair, face, age.
- `… sheet characters.json -o dir` makes `cast_sheet.jpg`: whole, faces, outlines only, and small as in a wide shot (also compares the
  outlines). About half a minute. Look at the small picture first: that is what a phone shows. **Send the sheet and wait for the yes.**
- `render.mjs … --check` also warns when two people in one scene have the same head.

## 5. Limits

- 40 heads, about 10 with their own strong mark. Hair can change colour, not its cut. Beards are thin layers: good from 1 m, not closer.
- A big belly pushes arms outwards a little; hands on hips or in pockets may cut into it. Bending is not adapted.
- Sliders do not make a child, and no very old skin.
- A character costs 1–2 s of loading and no extra time per picture.

## Real gear: helmets and vests (`lib/gear.js`)

In the cast list, on the entry or in a wardrobe (`"gear": null` takes it off):
`"gear": { "helmet": { "file": "/fs/…/scene.gltf", "width": 27, "tint": "#ffe9c4", "lift": 2.6 }, "vest": { "file": "…", "height": 52, "up": 3.6, "forward": 0.8, "grow": [1.1, 1.2] } }`.
Any found model works; the helmet turns with the head, the vest goes with the chest. Centimetres. Example: `videos/caracas-raid/characters.json`.

- The head `m_soldier` wears a cap with a readable name on it: with a real, unnamed soldier take another head and `wear: "soldier"`.
- `over.clean: true` paints straps and buckles of the old water pack out of the field uniform; `over.even: true` (with `plain`) makes cloth of two colours one colour (hoodie → tracksuit).
- `hold.prop('mobile')`: a telephone to hold, poses `read low lens`.

## Clothes and hats of Pakistan and Afghanistan

- `wear: "kurta"`: long shirt, wide trousers, sandals; any colour through `over.jacket` and `over.trousers`. The head `m_kurta` has its own small cap.
- Hats: `turban`, `pakol`, `sun` (wide soft brim); `drop: 2.6` sets a hat lower, over a cap. A pale head gives pale or red hands: `over.gloves` in the colour of the skin.
- Example: `videos/bin-laden-hunt/characters.json`.
