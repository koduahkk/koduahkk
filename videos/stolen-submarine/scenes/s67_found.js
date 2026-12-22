// It is the submarine: the camera sled's lamp crawls along the mud and up over the torn steel.
import * as C from './_common.js';
export const meta = { dur: 4.5, style: 'deep', fov: 52, look: 'flat', shadowSize: 60, override: { fog: 0.012 } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world, { V, smooth, lerp } = C; const w = await C.wreck(); scene.add(w, sea.seabed({ size: 300, div: 200, area: 60, flat: [0, 0, 40, 14], color: 0x4c5a56, nodules: 900 })); const sn = sea.snow({ count: 1300, area: [44, 26, 44], size: 0.06 }); scene.add(sn); const l = sea.lamp({ intensity: 520, length: 48, angle: 0.5, beam: 0.05, shadow: true }), l2 = sea.lamp({ intensity: 170, length: 48, angle: 0.8, beam: 0 }); scene.add(l, l2);
  return (t) => { const u = smooth(t, 0, 4.5); camera.position.set(-34 + 10 * u, 17 - 1 * u, 26 - 3 * u); camera.lookAt(-14 + 8 * u, 6.5, 0); fx.handheld(camera, t, 0.9); sn.userData.centre.copy(camera.position); l.userData.aim(camera.position.clone().add(V(4, 7, 0)), V(lerp(-30, -4, smooth(t, 0, 3)), lerp(1, 8, u), lerp(10, 0, smooth(t, 0, 2)))); l2.userData.aim(V(8, 26, 24), V(-4, 6, 0)); return 30; };
}
