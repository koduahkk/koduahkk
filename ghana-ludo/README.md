# Ghana Ludo

Open `index.html` in a browser to play. 2 to 4 people on one screen, or against the computer.

| File | What it holds |
| --- | --- |
| `engine.js` | The board and the rules, numbered as in "Ghanaian Ludo: The Complete Rules". New rules go in `legalMoves()` or `applyMove()`. |
| `stars.js` | The celebrities, their photo credits and the default five on the board. |
| `game.js`, `style.css` | Drawing, panels, sound and turns. |
| `engine.test.js` | Tests for the board and rules. Run `node --test`. |

Photos come from Wikimedia Commons under the licences listed in `stars.js`, cropped and resized. They are free to reuse with credit, but a photo licence does not cover a person's right to control commercial use of their image. Get permission before selling the game with these faces on it.
