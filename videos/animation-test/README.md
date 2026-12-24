# Animation test: the roof fall

`scenes/rooffall.js` is the test for the new people (faces, recorded movement, tailored clothes, camera cuts): film second
498.27 to 520.43 of "102 Warnings", same words and sound. The film itself is unchanged.

- `sheet.sh name t1,t2,…` stills in one sheet · `probe.sh` looks for jerks · `draft.sh name 640x360 4` renders the moving scene
- `scenes/clip.js` shows one recorded clip on one man; `close.js`, `face.js`, `two.js` are the clothes, face and dialogue tests
- `out/` is not kept in git. 3D models: see `../102-warnings/CREDITS.md`. Recorded movement: "The data used in this project
  was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
