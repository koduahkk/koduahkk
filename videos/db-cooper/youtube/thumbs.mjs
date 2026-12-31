// node thumbs.mjs [--only jump]   pictures first: /opt/bpy/bin/python scenes.py
import { thumbs } from '../../../.claude/skills/youtube-thumbnails/scripts/finish.mjs'; import path from 'path';
const here = path.dirname(new URL(import.meta.url).pathname), O = process.env.THUMB_OUT || here + '/out', to = process.env.THUMB_TO || here, p = n => ({ pic: `${O}/${n}.png`, mask: `${O}/${n}_mask.png`   // second set: scenes2.py
  'thumbnail-4-runway': { ...p('runway'), look: { bright: 1.22, contrast: 1.2, sat: 1.1, bloom: .16, vignette: .5 } },
  'thumbnail-5-aisle': { ...p('aisle'), look: { bright: 1.2, contrast: 1.16, sat: 1.05, bloom: .2, vignette: .5 } },
  'thumbnail-6-fall': { ...p('fall'), look: { bright: 1.25, contrast: 1.2, sat: 1.1, bloom: .12, vignette: .6 } },
});
await thumbs(to, {
  'thumbnail-1-jump': { ...p('jump'), look: { bright: 1.15, contrast: 1.2, sat: 1.12, bloom: .14, vignette: .7 } },
  'thumbnail-2-row': { ...p('row'), look: { bright: 1.25, contrast: 1.2, sat: 1.12, bloom: .16, vignette: .6 } },
  'thumbnail-3-sand': { ...p('sand'), look: { bright: 1.18, contrast: 1.2, sat: 1.02, bloom: .08, vignette: .75 } },
  // second set: scenes2.py
  'thumbnail-4-runway': { ...p('runway'), look: { bright: 1.22, contrast: 1.2, sat: 1.1, bloom: .16, vignette: .5 } },
  'thumbnail-5-aisle': { ...p('aisle'), look: { bright: 1.2, contrast: 1.16, sat: 1.05, bloom: .2, vignette: .5 } },
  'thumbnail-6-fall': { ...p('fall'), look: { bright: 1.25, contrast: 1.2, sat: 1.1, bloom: .12, vignette: .6 } },
});
