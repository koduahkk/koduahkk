// node thumbs.mjs [--only tape]   pictures first: /opt/bpy/bin/python scenes.py
import { thumbs } from '../../../.claude/skills/youtube-thumbnails/scripts/finish.mjs'; import path from 'path';
const here = path.dirname(new URL(import.meta.url).pathname), O = process.env.THUMB_OUT || here + '/out', to = process.env.THUMB_TO || here, p = n => ({ pic: `${O}/${n}.png`, mask: `${O}/${n}_mask.png` });
await thumbs(to, {
  'thumbnail-1-tape': { ...p('tape'), look: { bright: 1.12, contrast: 1.2, sat: 1.35, bloom: .3, vignette: .6, light: [[640, 260, 420, '#ffb347', .35]] } },
  'thumbnail-2-yard': { ...p('yard'), look: { bright: 1.12, contrast: 1.22, sat: .95, bloom: .12, vignette: .8, dark: [[60, 700, 420, .7], [1240, 720, 420, .7]] }, marks: [{ ring: [897, 420, 92], color: '#ff2a1f', w: 9 }] },
  'thumbnail-3-rhino': { ...p('rhino'), look: { bright: 1.15, contrast: 1.2, sat: 1.15, bloom: .22, vignette: .7 } },
});
