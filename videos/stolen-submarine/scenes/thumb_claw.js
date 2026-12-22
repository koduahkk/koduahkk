// Thumbnail only: the open claw coming down on the wreck, huge and close. params.v picks the camera
import * as C from './_common.js'; import { set } from './grab_set.js';
export const meta = { dur: 2, style: 'deep', fov: 46, look: 'flat', shadowSize: 70, override: { fog: 0.006 } };
export async function build(a) {
  const { world, params = {} } = a, { camera, scene } = world, { V } = C, s = await set(a, { intensity: 620, fill: 170, beam: 0.06 }); s.puff(-1);
  const v = params.v || 0; s.c.userData.close(params.k ?? 0.25); s.G.position.y = [17, 16, 18][v];
  const rim = a.sea.lamp({ intensity: 420, length: 70, angle: 0.8, beam: 0 }); scene.add(rim);
  return () => { const [p, q] = [[V(31, 5, 33), V(-7, 10.5, 0)], [V(-37, 4, 33), V(-15, 9.5, 0)], [V(44, 9, 16), V(6, 11, 0)]][v]; camera.position.copy(p); camera.lookAt(q);
    s.sn.userData.centre.copy(p); s.l.userData.aim(V(p.x * 0.7, 32, 30), V(0, 6, 0)); s.l2.userData.aim(V(p.x * 1.1, 6, 40), V(2, 8, 0)); rim.userData.aim(V(-p.x, 26, -24), V(0, 8, 0)); return p.length(); };
}
