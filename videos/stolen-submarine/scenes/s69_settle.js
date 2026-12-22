// Clementine comes down out of the dark and settles over the wreck; the legs bite into the bottom.
import * as C from './_common.js'; import { set } from './grab_set.js';
export const meta = { dur: 6, style: 'deep', fov: 46, look: 'flat', shadowSize: 70, override: { fog: 0.0105 } };
export async function build(a) { const { world, fx } = a, { camera } = world, { V, smooth, lerp } = C, s = await set(a); s.c.userData.close(0.08);
  return (t) => { const y = lerp(44, 11.2, smooth(t, -0.8, 4.4)), j = t > 4.35 ? Math.exp(-(t - 4.35) * 7) : 0; s.G.position.set(0, y, 0); s.puff(t - 4.2); camera.position.set(-42 + t * 1.8, 7 + t * 0.4, 46 - t * 0.7); camera.lookAt(0, lerp(24, 10, smooth(t, 0, 4.4)), 0); fx.handheld(camera, t, 0.8 + j * 6); s.sn.userData.centre.copy(camera.position); s.l.userData.aim(V(-26, 34, 34), V(-2, 6, 0)); s.l2.userData.aim(V(36, 40, 34), V(6, 8, 0)); return 62; }; }
