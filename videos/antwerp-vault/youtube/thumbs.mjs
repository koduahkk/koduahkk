// node thumbs.mjs [--only trail]   pictures first: /opt/bpy/bin/python scenes.py
import { thumbs } from '../../../.claude/skills/youtube-thumbnails/scripts/finish.mjs'; import path from 'path';
const here = path.dirname(new URL(import.meta.url).pathname), O = process.env.THUMB_OUT || here + '/out', to = process.env.THUMB_TO || here, p = n => ({ pic: `${O}/${n}.png`, mask: `${O}/${n}_mask.png` });
await thumbs(to, {
  'thumbnail-1-trail': { ...p('trail'), look: { bright: 1.35, contrast: 1.25, sat: 1.2, bloom: .4, vignette: .75 } },
  'thumbnail-2-hundred-million': { ...p('bag'), words: [{ t: '$100M', x: 640, y: 215, size: 330, behind: true, glow: 26, track: -.045 }], look: { bright: 1.25, contrast: 1.15, bloom: .3 } },
  'thumbnail-3-mistake': { ...p('door'), words: [{ t: 'THE', x: 113, y: 118, size: 92, glow: 14 }, { t: 'MISTAKE', x: 222, y: 208, size: 92, glow: 14 }], marks: [{ arrow: [205, 285, 425, 530], bend: .25, color: '#ffffff', w: 12 }], look: { bright: 1.2, contrast: 1.25, sat: 1.1, bloom: .4, vignette: .7 } },
});
