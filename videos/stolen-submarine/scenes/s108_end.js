// Last picture: the flag, the casket, the empty sea. Then black.
import * as C from './_common.js'; import { set, look } from './funeral_set.js';
export const meta = { dur: 13, fov: 34, ...look, shadowSize: 30 };
export async function build(a) { const { THREE, world, humans, fx, sea } = a, { scene, camera } = world, { V, smooth, lerp } = C, s = await set(a); const cur = C.curtain(world), hide = [s.K];
  return (t) => { s.wind(t); s.o.userData.update?.(t); const A = t < 5.2; s.K.visible = A; if (A) { const u = smooth(t, -1, 5.4); camera.position.set(lerp(1.5, 0.5, u), s.D + lerp(3.55, 2.8, u), lerp(2.0, 3.2, u)); camera.lookAt(lerp(1.7, 0.5, u), s.D + lerp(3.2, 1.7, u), -2.6); } else { const u = smooth(t, 5.2, 13.5); camera.position.set(-6, 6.5 + 2.5 * u, 40 - 10 * u); camera.lookAt(-60, 13 + 5 * u, -300); } cur(Math.max(smooth(t, 4.9, 5.2) * (A ? 1 : 0), A ? 0 : 1 - smooth(t, 5.2, 5.6), smooth(t, 10.4, 12.6))); return A ? 6 : 300; }; }
