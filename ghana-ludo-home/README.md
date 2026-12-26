# Ghana Ludo, home page copy

A copy of `../ghana-ludo` with a new home page. The rules (`engine.js`) are the same. This copy can also be played from different phones.

- `home3d.js`: the 3D board on the home page. It plays moves from `engine.js`.
- `houses3d.js`: the star chooser as one 3D Ludo board (a house in each corner, the middle star at home).
- `rooms.js`: what a room is and what may happen to it. No screen, no network.
- `link-claude.js`: carries rooms between phones with the artifact's `db`. To move to our own server, replace only this file. The server should then also roll the die and check each play with `engine.js`; for now each phone rolls its own.
- `online.js`: the Join a Game screen, and keeping a phone level with its room.
- `vendor/`: three.js 0.159.0 (MIT licence, see `three-LICENSE.txt`).

Serve the folder and open `index.html`, for example with `python3 -m http.server`. Run `node --test` for the rules.
