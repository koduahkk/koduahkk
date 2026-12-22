// "There was just one problem." Up, away from the wreck, and up, until its light is a speck in the black.
import * as C from './_common.js';
export const meta = { dur: 5.5, style: 'deep', fov: 46, look: 'flat', shadowSize: 120, override: { fog: 0.0045 } };
export async function build({ THREE, world, sea }) {
  const { scene, camera } = world, { V, lerp } = C; const w = await C.wreck(); scene.add(w); scene.add(sea.seabed({ size: 700, div: 220, area: 90, flat: [0, 0, 40, 14], color: 0x4c5a56 })); const sn = sea.snow({ count: 2600, area: [46, 60, 46], size: 0.12 }); scene.add(sn);
  const l1 = sea.lamp({ intensity: 9000, length: 60, angle: 0.62, beam: 0 }), l2 = sea.lamp({ intensity: 4000, length: 60, angle: 0.6, beam: 0 }); scene.add(l1, l2);
  return (t) => { const u = t / 5.5, k = u * u * u; camera.position.set(-20 + 18 * u, 24 + 560 * k, 34 - 30 * u); camera.up.set(0, 1, 0); camera.lookAt(-3, 3, 0); camera.rotation.z += 0.25 * u; sn.userData.centre.copy(camera.position).add(V(0, -18, 0)); l1.userData.aim(V(-30, 46, 30), V(-4, 3, 0)); l2.userData.aim(V(34, 40, 22), V(6, 3, 0)); const f = 1 - C.smooth(t, 4.6, 5.4); l1.userData.light.intensity = 1500 * f; l2.userData.light.intensity = 700 * f; return 60; };
}
