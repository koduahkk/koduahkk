# People library — credits

| pack | people | source | licence |
|---|---|---|---|
| citizen | citizen01 – citizen14 | "Citizen NPC Pack 1 Character Lowpoly Mobile" by 00amza, https://sketchfab.com/3d-models/citizen-npc-pack-1-character-lowpoly-mobile-711ee48bcf80426bbf98ad01e1b9da1c | CC BY 4.0 |
| mannequin | mannequin_m (the base body of every `body: 'man'`) | "Male Tshirt and Shorts - Plain Texture" by kanesk06, https://sketchfab.com/3d-models/male-tshirt-and-shorts-plain-texture-06b9009696a64e1f87b5400ddbab1cdd | CC BY 4.0 |
| heads | male_head (the face of every `body: 'man'`; `male_skin.jpg` is its diffuse texture) | supplied by the user (face.zip: OBJ + textures, Dec 2026); original source not recorded | unknown: confirm before public release |
| arms | male_arm (the arms and fists of every `body: 'man'` with the new face; straightened, recoloured scan) | supplied by the user (einscan-h-arm.zip: OBJ + texture, Dec 2026); original source not recorded | unknown: confirm before public release |
| hands | male_hand (the open hands of `body: 'man'` in pointing / open-hand poses; its texture baked to vertex colours recoloured to the arm's skin by `tools/hand_bake.py`, `male_hand.json` landmarks) | supplied by the user (human-left-hand-3d-model-free.zip, Dec 2026); original source not recorded | unknown: confirm before public release |
| garments | sweater_zip (red cable-knit quarter-zip), leather_jeans (biker jacket, jeans, boots), jacket_shirt (open jacket over a shirt), suit_2pc (two-piece suit) in `garments/`: real clothes for `body: 'man'` | supplied by the user (red-colour-sweaty-cloth, shirt-with-pants, cloth-jacket, mens-two-piece-suit zips, Dec 2026); original sources not recorded. sweater_zip and leather_jeans were made with an AI 3D generator (Tripo, per their glTF `generator` field) | unknown: confirm before public release |

Any video that shows one of these people must credit the pack in its description (the line in `packs.json` → `credit`).
The skeleton they are rigged onto comes from the MakeHuman donor bodies in `../humans/` (see its CREDITS.md).
