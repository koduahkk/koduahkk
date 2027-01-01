# Ghana Ludo, our own website

The game from `../ghana-ludo-home`, played through our own server instead of a Claude link. No accounts: a name and a four-letter code.

- `public/`: the pages, as the browser gets them.
  - `engine.js`: the rules of the game. `rooms.js`: what a room is and what may happen to it. Both also run on the server.
  - `link.js`: one WebSocket to one room. `online.js`: the Join a Game screen, and keeping a phone level with its room.
  - `voice.js`: talking to each other. The sound goes straight from phone to phone (WebRTC), never through our server, which only introduces them.
- `server/room.js`: one room (a Cloudflare Durable Object). It keeps the only board that counts, throws the die, checks every play and tells all the phones. Empty rooms disappear at once, forgotten ones after three days.
- `server/worker.js`: sends `/ws/CODE` to the right room.
- `test/`: `npm test` for the rules and the room. `test/worker.js` is the server with a side door for browser tests; it is never uploaded.

Each phone keeps a secret in its own browser. The room only knows a name made from it, so nobody can play for somebody else.
The phone of the first person present still chooses the moves for computer players; the server checks those too.

Some mobile networks block phones from reaching each other directly. Their sound then needs Cloudflare's relay: make a TURN key in Cloudflare, then `npx wrangler secret put TURN_KEY_ID` and `npx wrangler secret put TURN_KEY_TOKEN`. Without them voice only works where a direct way exists.
Browsers open the mic only on https (or on this computer).

`npm install`, then `npm run dev` to play here. `npm run deploy` puts it on the internet, and needs a Cloudflare account.
