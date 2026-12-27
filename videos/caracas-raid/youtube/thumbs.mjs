// node thumbs.mjs [--only walk]   pictures first: /opt/bpy/bin/python scenes.py
import { thumbs } from '../../../.claude/skills/youtube-thumbnails/scripts/finish.mjs'; import path from 'path';
const here = path.dirname(new URL(import.meta.url).pathname), O = process.env.THUMB_OUT || here + '/out', to = process.env.THUMB_TO || here, p = n => ({ pic: `${O}/${n}.png`, mask: `${O}/${n}_mask.png` });
await thumbs(to, {
  'thumbnail-1-walk': { ...p('walk'), look: { bright: 1.2, contrast: 1.18, sat: 1.1, bloom: .3, vignette: .75 } },
  'thumbnail-2-bet': { ...p('bet'), look: { bright: 1.35, contrast: 1.15, sat: 1.15, bloom: .4, vignette: .7, dark: [[60, 640, 420, .85], [1230, 640, 330, .9]] } },
  'thumbnail-3-chair': { ...p('chair'), look: { bright: 1.25, contrast: 1.12, sat: 1.1, bloom: .35, vignette: .6, dark: [[800, 700, 300, .75]] } },
});
