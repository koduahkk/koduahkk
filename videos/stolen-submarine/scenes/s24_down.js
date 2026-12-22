// The wreck, tiny under a very dark sea: one lamp sweeping over it.
import * as C from './_common.js';
export const meta = { dur: 4.5, style: 'deep', fov: 44, look: 'flat', shadowSize: 90, override: { fog: 0.0075 } };
export async function build({ THREE, world, sea }) {
  const { scene, camera } = world, { V } = C; const w = await C.wreck(); scene.add(w, sea.seabed({ size: 460, area: 110, flat: [0, 0, 40, 14], color: 0x4c5a56 })); const sn = sea.snow({ count: 1800, area: [90, 50, 80], centre: [0, 24, 40], size: 0.12 }); scene.add(sn);
  const l = sea.lamp({ intensity: 2600, length: 60, angle: 0.5, beam: 0.05, shadow: true }), l2 = sea.lamp({ intensity: 1300, length: 60, angle: 0.6, beam: 0 }); scene.add(l, l2);
  return (t) => { const x = -30 + t * 10; l.userData.aim(V(x * 0.7, 46, 26), V(x, 3, 0)); l2.userData.aim(V(-30, 40, 40), V(0, 3, 0)); camera.position.set(40 - t * 1.6, 17 + t * 2, 58 + t * 2.4); camera.lookAt(-2, 7, 0); return 80; };
}
