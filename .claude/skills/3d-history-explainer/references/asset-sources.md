# Where to find free 2D (and supporting) assets

Find first, adapt second, build last. Check each item's licence on its own page before use: many sites mix
licences. Allowed in our videos: CC0 / public domain, CC BY (credit it), site licences that permit commercial
video use. Avoid NC (non-commercial), ND (no derivatives) and anything AI-generated (this skill makes no use of
AI image or video generators). "Tool" = a script in this skill already searches it; "host" = the environment's
network must allow that host first.

## Flat illustrations, icons, objects (2D)

| Source | Link | Licence | Notes |
|---|---|---|---|
| Iconify sets (Fluent Emoji, Noto, Twemoji, game-icons, Maki/Temaki…) | https://icon-sets.iconify.design | MIT / Apache / CC0 / CC BY per set | **Tool:** `find_assets.py` (offline, via npm) |
| game-icons.net | https://game-icons.net | CC BY 3.0 | 4 000+ silhouettes (weapons, vehicles, buildings); in the tool |
| SVG Repo | https://www.svgrepo.com | per icon (many CC0/MIT) | 500k vectors; host www.svgrepo.com |
| Openclipart | https://openclipart.org | public domain | **Tool:** `--source openclipart` (RGBA PNG); old-fashioned clip art and engravings |
| Public Domain Vectors | https://publicdomainvectors.org | CC0 | **Tool:** `--source pdvectors` (PNG); many period/vintage objects. Its search page also shows paid stock results: the tool keeps only the site's own CC0 files |
| Noun Project | https://thenounproject.com | CC BY (free tier) | huge icon library; account + API key |
| Open Peeps | https://www.openpeeps.com | CC0 | hand-drawn mix-and-match people |
| Open Doodles | https://www.opendoodles.com | CC0 | sketchy people illustrations |
| Humaaans | https://www.humaaans.com | free for commercial use | mix-and-match flat people |
| unDraw | https://undraw.co | unDraw licence (free, commercial ok) | flat scene illustrations, recolourable |
| IRA Design | https://iradesign.io | free, commercial ok | gradient illustrations |
| DrawKit (free packs) | https://www.drawkit.com/free-icons | free packs, check per pack | |
| ManyPixels gallery | https://www.manypixels.co/gallery | free, commercial ok | |
| Pixabay (illustrations / vectors) | https://pixabay.com/illustrations/ | Pixabay Content Licence | no credit needed; filter out AI-generated |
| Freepik free tier | https://www.freepik.com | attribution required on free tier | many AI images now: avoid those |
| Magnific (free vectors) | https://www.magnific.com/free-photos-vectors | site licence, check per file | listed in the user's search |
| Vecteezy free tier | https://www.vecteezy.com/free-vector | attribution required | |
| DeviantArt | https://www.deviantart.com | per artist | only with the artist's stated permission |
| Behance | https://www.behance.net | per artist | only with the artist's stated permission |

## Game-art 2D (sprites, backgrounds, tilesets, characters)

| Source | Link | Licence | Notes |
|---|---|---|---|
| Kenney | https://kenney.nl/assets | CC0 | **Tool:** `--source kenney` (pack search + preview). Downloads are protected: download the zip by hand, then `find_assets.py import <zip> --source kenney:<slug>` |
| OpenGameArt | https://opengameart.org | per asset (filter CC0 / CC BY) | sprites, backgrounds, people |
| itch.io free assets | https://itch.io/game-assets/free | per pack | lots of CC0 packs; check each |
| CraftPix freebies | https://craftpix.net/freebies/ | CraftPix free licence | characters, backgrounds, tilesets |
| Game Art 2D freebies | https://www.gameart2d.com/freebies.html | CC0 | characters, tilesets |
| Sketchfab "2d" tag | https://sketchfab.com/tags/2d | per model | **Tool:** `find_models.py` (download needs token) |
| TurboSquid free | https://www.turbosquid.com/Search/3D-Models/free | TurboSquid royalty-free | account needed |
| CGTrader free | https://www.cgtrader.com/free-3d-models | per model | account needed |
| BlendSwap | https://www.blendswap.com | CC0 / CC BY per file | Blender files, some 2D rigs |

## Rigged 2D characters (Live2D / VTuber) — mostly not suitable

| Source | Link | Licence | Notes |
|---|---|---|---|
| Live2D sample data | https://www.live2d.com/en/learn/sample/ | Free Material Licence (restrictions) | learning samples, anime style |
| VTuber Nook free models | https://vtuber-nook.com | per creator | streaming avatars |
| r/Live2D | https://www.reddit.com/r/Live2D/ | per post | PSD bases |
Anime/VTuber style does not fit a history documentary; use only if a user asks for it.

## Historical / archival pictures (period-correct 2D, public domain)

| Source | Link | Licence | Notes |
|---|---|---|---|
| Wikimedia Commons | https://commons.wikimedia.org | per file (PD / CC) | **Tool:** `--source commons`; licence read per file, NC/ND dropped, BY-SA only with `--allow-sa`. Search sometimes answers "too busy": retry in a minute |
| Openverse | https://openverse.org | CC / PD search across museums | **Tool:** `--source openverse`. The anonymous quota runs out fast: register a free key at api.openverse.org and set `OPENVERSE_TOKEN` (or save it as a network secret) |
| Library of Congress "Free to use" | https://www.loc.gov/free-to-use/ | public domain sets | period photos, posters, maps |
| US National Archives catalog | https://catalog.archives.gov | US government works: public domain | WWII photos, documents |
| Smithsonian Open Access | https://www.si.edu/openaccess | CC0 | objects, aircraft, vehicles |
| The Met Open Access | https://www.metmuseum.org/art/collection | CC0 | |
| NYPL Digital Collections | https://digitalcollections.nypl.org | public domain filter | maps, engravings |
| Rijksmuseum | https://www.rijksmuseum.nl/en/rijksstudio | CC0 | |
| Old Book Illustrations | https://www.oldbookillustrations.com | public domain | engravings, good for the comic look |
Archival imagery of real people is still a real likeness: use it only as documentary evidence, credited and
graded `archival`, never re-drawn as a character.

## Supporting 3D, textures, skies (for baking into 2D)

| Source | Link | Licence | Notes |
|---|---|---|---|
| Poly Haven | https://polyhaven.com | CC0 | **Tool:** `find_models.py` (models, textures, HDRIs, `cutout`) |
| ambientCG | https://ambientcg.com | CC0 | textures, HDRIs; host ambientcg.com |
| Quaternius | https://quaternius.com | CC0 | **Tool:** `--source quaternius` (pack search + preview). Downloads are on Google Drive: download by hand, then `import` |
| Poly Pizza | https://poly.pizza | CC0 / CC BY | low-poly models with an API |
| Kenney 3D | https://kenney.nl/assets?q=3d | CC0 | |

## Not used (AI generators from the same search)

Dreamina, Adobe Firefly, Meshy, Tripo, ChatGPT image generation: these generate content with AI, which this
skill does not use.
