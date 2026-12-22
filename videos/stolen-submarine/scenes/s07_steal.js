// The torn sail, and the missile still standing in its tube. Push in; the cut to black is hard.
import * as C from './_common.js';
export const meta = { dur: 5, style: 'deep', fov: 40, look: 'flat', shadowSize: 70, override: { fog: 0.013 } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world, { V, smooth } = C; const w = await C.wreck(); scene.add(w);
  scene.add(sea.seabed({ size: 300, area: 60, flat: [0, 0, 40, 14], color: 0x4c5a56 })); scene.add(sea.snow({ count: 1500, area: [46, 26, 46], centre: [-10, 10, 8], size: 0.08 }));
  const l1 = sea.lamp({ intensity: 420, length: 34, angle: 0.4, beam: 0, shadow: true }), l2 = sea.lamp({ intensity: 240, length: 34, angle: 0.5, beam: 0 }); scene.add(l1, l2);
  return (t) => { const u = t / 5, k = u * u * (3 - 2 * u);
    camera.position.set(-36 + 12 * k, 12.5 + 2.6 * k, 27 - 11 * k); camera.lookAt(-11.8 + 0.4 * k, 9 + 3.2 * k, 0); fx.handheld(camera, t, 0.8);
    l1.userData.aim(V(-34, 24, 20), V(-12, 9 + 2 * k, 0)); l2.userData.aim(V(16, 18, 26), V(4, 5, 0)); return 28; };
}
