// The helicopter circles the ship, pass after pass; the camera flies beside it.
import * as C from './_common.js';
export const meta = { dur: 7, style: 'sea', fov: 38, look: 'flat', shadowSize: 260, override: { fog: 0.0026, key: [0xf2f4ee, 2.4, [40, 60, -60]] } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world, { V } = C;
  const o = sea.ocean({ amp: 1.0, dir: 2.2, size: 620, div: 190 }); scene.add(o);
  const heli = await C.ka25(); scene.add(heli); const ship = await C.explorer(); scene.add(ship);
  scene.add(sea.fogBanks({ count: 20, area: [320, 6, 320], centre: [0, 4, 0], size: [90, 190], opacity: 0.16 }));
  const flash = C.glow(0xffffff, 0.32); scene.add(flash);
  return (t) => {
    sea.ride(ship, o, t, { len: 188, beam: 28, yaw: 0.35, k: 0.4 });
    const om = 40 / 128, a = -0.9 - t * om, r = 128, p = V(Math.cos(a) * r, 70 + 3 * Math.sin(t * 0.8), Math.sin(a) * r); heli.position.copy(p);
    heli.rotation.order = 'YXZ'; const dir = V(Math.sin(a), 0, -Math.cos(a)); heli.rotation.set(-0.2 - 0.03 * Math.sin(t * 2), Math.atan2(-dir.z, dir.x), -0.1);
    const b = a + 0.17 - t * 0.012; camera.position.set(Math.cos(b) * 158, 84 - t * 0.7, Math.sin(b) * 158);
    camera.lookAt(p.clone().multiplyScalar(0.72).setY(56)); fx.handheld(camera, t, 1.4);
    flash.visible = [1.5, 1.62, 3.4, 4.9, 5.02].some((x) => t >= x && t < x + 0.07); flash.position.copy(p).add(V(-Math.cos(a) * 1.2, 2.1, -Math.sin(a) * 1.2));
    return 60;
  };
}
