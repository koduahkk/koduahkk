// The colour plan in the real scenes: the light and colours that the film plan gives to each part. List: engine/assets/moods.json
//   import { mood } from '/engine/lib/mood.js';
//   export const meta = mood('cold_sea', { dur: 6, soft: true, crisp: true });                   // lamps, sky colour and grade of that mood
//   export const meta = mood('cold_sea', { dur: 6, soft: true, place: true, crisp: true });      // place / outdoors sets the lamps: the mood only grades
//   MOODS.cold_sea.sky  -> outdoors.make(world, …, { sky }), .colours -> [dark, middle, light, the one strong colour]
import * as THREE from 'three';
export const MOODS = await fetch('/engine/assets/moods.json').then((r) => r.json());
export function mood(name, meta = {}) {
  const m = MOODS[name]; if (!m) throw new Error(`no mood "${name}": ${Object.keys(MOODS).join(' ')}`);
  const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex(), [c0, c1, c2] = m.colours, warm = m.warm > 0 ? '#ffb469' : '#8fb4ff', k = Math.abs(m.warm) * 0.55, inside = /interior|indoor/.test(m.style), b = m.bright;
  const light = { bg: mix(c0, inside ? c0 : c2, 0.8), sky: inside ? null : [mix(c1, c2, 0.35), mix(c1, c2, 0.85)], fog: inside ? 0.004 : 0.003, exposure: 1, flat: { hemi: 1, point: 0.7, exposure: 1 },
    hemi: [mix('#ffffff', warm, k * 0.6), mix(c0, c1, 0.7), (0.35 + 2.0 * b) * (1.15 - 0.75 * m.contrast)], key: [mix('#ffffff', warm, k), (0.9 + 1.5 * b) * (0.45 + 1.1 * m.contrast), m.contrast > 0.7 ? [-22, 14, 9] : m.warm > 0.3 ? [-30, 18, 20] : [-25, 45, 25]] };
  return { style: m.style, look: 'flat', ...meta, override: { ...(meta.place ? {} : light), ...(meta.override || {}), grade: { lift: 0, gamma: 1, grain: 0.02, ...m.grade, ...(meta.override?.grade || {}) } } };
}
