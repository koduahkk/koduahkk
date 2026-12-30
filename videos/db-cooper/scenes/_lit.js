// The light of this film: which preset each state of the cabin and of the airfield uses, and the lamps of the cabin's ceiling.
import * as light from '/engine/lib/light.js';
const G = (sat, gain = 1.03, vig = 0.85) => ({ grade: { sat, gain, vig } });
export const STATE = {
  day: ['office_day', { blur: 0.5, shadowSize: 6, override: G(0.6) }], tense: ['office_night', { blur: 0.6, shadowSize: 5, override: G(0.66, 1.05, 0.95) }], night: ['torchlight', { blur: 0.5, shadowSize: 6, override: G(0.55, 1.08, 0.95) }],
  field_day: ['grey_day', { shadowSize: 40, inkFar: 120, override: G(0.55) }], field_night: ['street_night', { shadowSize: 40, inkFar: 120, override: G(0.6, 1.1, 0.95) }] };
export const lit = (s, o = {}) => light.meta(STATE[s][0], { ...STATE[s][1], ...o, override: { ...STATE[s][1].override, ...(o.override || {}), grade: { ...STATE[s][1].override.grade, ...(o.override?.grade || {}) } } });
/** inside: ceiling light all along the cabin, the reading lamp over row 18, cold air from the open tail. o: { at, from, door, lamp, exposure, power, people, meter } */
export function inside(kit, state, { at = [-0.7, 0, 0], from = [0, 2.05, 1.2], door = 0, lamp = state !== 'day', all = 1, ...o } = {}) {
  const { place, world } = kit, L = (p, x) => { const l = place.lamp(p, { halo: 0, shadow: false, ...x }); world.scene.add(l); return l; }, c = { day: [0xfff1d8, 5.2], tense: [0xffcf93, 3.0], night: [0x7f9cc8, 1.7] }[state];
  for (const z of [-1.2, 1.6, 4.4, 7.0, 9.6, 12.4]) L([0, 1.98, z], { color: c[0], power: c[1] * all, reach: 4.6 });
  if (lamp) L([-0.42, 1.56, 0.42], { color: 0xffd79c, power: state === 'night' ? 1.3 : 2.2, reach: 2.2 }); if (door) { L([0, 1.0, -3.6], { color: 0x86aee8, power: 7 * door, reach: 5 }); L([0, 1.9, -1.9], { color: 0xff5a40, power: 0.9 * door, reach: 2.6 }); }
  return light.set(world, STATE[state][0], { at, from, ...o });
}
export const outside = (kit, state, o = {}) => light.set(kit.world, STATE[state][0], o);
