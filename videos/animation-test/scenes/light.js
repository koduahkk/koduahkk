// Light and colour (lib/light.js) on actions of together.js: params.shot; params.off = true: the same scene as it was lit before.
import * as together from './together.js';
import { meta as lit } from '/engine/lib/light.js';
const O = {
  canister: { light: 'after_sunset', set: { from: [2.2, 3.2, 2.6], lamps: [[1.4, 3.4, -5.6]] } },
  plan: { light: 'table_lamp', set: { at: [0, 0, 0], from: [0, 2.05, 0.1], lamps: [[2.9, 1.7, -2.2]], wall: [0.2, 1.7, -2.9] } },
  shake: { light: 'office_day', set: { from: [2.6, 2.2, 1.6], wall: [-0.6, 1.8, -2.9] } },
  toast: { light: 'firelight', set: { from: [-1.5, 1.0, 1.5], lamps: [[2.9, 1.7, -2.2]], wall: [-0.4, 1.5, -2.9] } },
  escort: { light: 'grey_day', P: { sky: 'overcast', sun: [215, 38] }, set: {} },
  support: { light: 'moonlight', P: { sky: 'moon', sun: [70, 32] }, set: {} },
  hug: { light: 'sunset', P: {}, set: {} },
  comfort: { light: 'first_light', P: { sky: 'dawn', sun: [205, 12] }, set: {} },
  helpup: { light: 'burning', P: { sky: 'dusk', sun: [200, 8] }, set: { from: [-2.4, 1.2, 1.2] }, fire: [[-1.75, 0, -3.6]] },
};
export const meta = (P = {}) => { const o = O[P.shot || 'canister'], m = together.meta(P); if (P.off) return m; const l = lit(o.light, {}); return { ...m, ...l, dur: m.dur, fov: m.fov, shadowSize: m.shadowSize, override: { ...(m.override || {}), ...l.override } }; };
export async function build(kit) {
  const P = kit.params, o = O[P.shot || 'canister'], up = await together.build({ ...kit, params: { ...P, ...(o.P || {}) } }), more = [];
  if (o.fire) { const E = kit.effects.make(kit.world, { wind: [0.9, 0.1], night: true }); for (const at of o.fire) E.fire({ at, size: [1.7, 2.0, 1.0], smoke: 0.7, shadow: false }); more.push(E.update); }
  if (!P.off) kit.light.set(kit.world, o.light, { fresh: kit.light.SCENES[o.light].in === 'room', ...o.set });
  return (t, u) => { const r = up(t, u); more.forEach((f) => f(t)); return r; };
}
