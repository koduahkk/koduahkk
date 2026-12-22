// The sled's own eye: black, then the strobe. Silt. Silt. A scrap of plate. A hull.
import * as C from './_common.js';
export const meta = { dur: 7, style: 'deep', fov: 58, look: 'flat', shadowSize: 60, override: { fog: 0.017, hemi: [0x5a6a70, 0x0c1214, 0.35] } };
export const FLASH = [0.5, 1.5, 2.5, 3.4, 4.2, 5.0];
export async function build({ THREE, world, sea, params }) {
  const { scene, camera } = world, { V, lerp } = C; const w = await C.wreck(); scene.add(w); scene.add(sea.seabed({ size: 300, div: 200, area: 70, flat: [0, 0, 40, 14], color: 0x525e5a, nodules: 1500 })); const sn = sea.snow({ count: 900, area: [30, 16, 30], size: 0.05 }); scene.add(sn);
  const l = sea.lamp({ intensity: 0, length: 40, angle: 0.75, beam: 0, shadow: true }); scene.add(l);
  const V0 = [[-78, 7, 12, -70, 0, 4], [-58, 6.5, 10, -50, 0, 3], [-41, 7, 11, -32, 0, 1], [-34, 8, 16, -23, 3.5, 0], [-22, 14, 19, -11, 9, 0], [20, 11, 20, 4, 6.5, 0]];
  return (t) => { if (params.photo !== undefined) t = FLASH[params.photo] + 0.02; let i = 0; while (i < FLASH.length - 1 && t >= FLASH[i + 1]) i++; const dt = t - FLASH[i], p = V0[i], on = dt >= 0 ? Math.max(0, dt < 0.05 ? 1 : Math.exp(-(dt - 0.05) * (i === 5 ? 0.55 : 2.6))) : 0;
    camera.position.set(p[0] + dt * 0.9, p[1], p[2]); camera.lookAt(p[3] + dt * 0.9, p[4], p[5]); camera.rotation.z += [0.05, -0.04, 0.06, -0.05, 0.03, -0.02][i]; l.userData.aim(camera.position.clone().add(V(2.5, 2.4, 1)), V(p[3], p[4], p[5])); l.userData.light.intensity = 520 * on; scene.fog.color.set(0x0d1d22).multiplyScalar(on); scene.background = scene.fog.color; sn.userData.centre.copy(camera.position); return 14; };
}
