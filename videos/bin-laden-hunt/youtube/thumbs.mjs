// node thumbs.mjs [--only tape]   pictures first: /opt/bpy/bin/python scenes.py
import { thumbs } from '../../../.claude/skills/youtube-thumbnails/scripts/finish.mjs'; import path from 'path';
const here = path.dirname(new URL(import.meta.url).pathname), O = process.env.THUMB_OUT || here + '/out', to = process.env.THUMB_TO || here, p = n => ({ pic: `${O}/${n}.png`, mask: `${O}/${n}_mask.png`   // second set: scenes2.py
  'thumbnail-4-eyes': { ...p('eyes'), look: { bright: 1.15, contrast: 1.2, sat: 1.15, bloom: .28, vignette: .5 } },
  'thumbnail-5-crash': { ...p('crash'), look: { bright: 1.12, contrast: 1.22, sat: 1.05, bloom: .15, vignette: .7 } },
  'thumbnail-6-window': { ...p('window'), look: { bright: 1.2, contrast: 1.28, sat: 1.1, bloom: .3, vignette: .7 } },
});
await thumbs(to, {
  'thumbnail-1-tape': { ...p('tape'), look: { bright: 1.0, contrast: 1.28, sat: 1.3, bloom: .1, vignette: .75, dark: [[120, 60, 170, 1]] } },
  'thumbnail-2-yard': { ...p('yard'), look: { bright: 1.12, contrast: 1.22, sat: .95, bloom: .12, vignette: .8, dark: [[60, 700, 420, .7], [1240, 720, 420, .7]] } },
  'thumbnail-3-rhino': { ...p('rhino'), look: { bright: 1.15, contrast: 1.2, sat: 1.15, bloom: .18, vignette: .75, dark: [[340, 400, 330, .62]] } },
  // second set: scenes2.py
  'thumbnail-4-eyes': { ...p('eyes'), look: { bright: 1.15, contrast: 1.2, sat: 1.15, bloom: .28, vignette: .5 } },
  'thumbnail-5-crash': { ...p('crash'), look: { bright: 1.12, contrast: 1.22, sat: 1.05, bloom: .15, vignette: .7 } },
  'thumbnail-6-window': { ...p('window'), look: { bright: 1.2, contrast: 1.28, sat: 1.1, bloom: .3, vignette: .7 } },
});
