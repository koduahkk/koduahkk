// Low along the mud, the hull looming over us: no country has ever lifted anything like this.
import * as C from './_common.js';
export const meta = { dur: 6.5, style: 'deep', fov: 56, look: 'flat', shadowSize: 60, override: { fog: 0.011 } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world, { V } = C; const w = await C.wreck(); scene.add(w, sea.seabed({ size: 300, div: 200, area: 60, flat: [0, 0, 40, 14], color: 0x4c5a56, nodules: 900 })); const sn = sea.snow({ count: 1400, area: [40, 24, 40], size: 0.06 }); scene.add(sn);
  const l = sea.lamp({ intensity: 230, length: 44, angle: 0.62, beam: 0.05, shadow: true }), b = sea.lamp({ intensity: 420, length: 50, angle: 0.7, beam: 0.05 }); scene.add(l, b);
  return (t) => { const x = 34 - t * 3.6; camera.position.set(x, 2.1, 19 - t * 0.35); camera.lookAt(x - 17, 7.5, 0); fx.handheld(camera, t, 0.8); sn.userData.centre.copy(camera.position); l.userData.aim(V(x - 4, 14, 24), V(x - 17, 6, 0)); b.userData.aim(V(x - 40, 20, -18), V(x - 14, 9, 0)); return 24; };
}
