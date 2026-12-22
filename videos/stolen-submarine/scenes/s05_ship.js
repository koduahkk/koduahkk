// "They are mining the ocean floor. They are lying." Gliding along the black hull at the waterline, the derrick towering over us.
import * as C from './_common.js';
export const meta = { dur: 6, style: 'sea', fov: 50, look: 'flat', shadowSize: 240, override: { fog: 0.0036, key: [0xf4f2ea, 2.4, [55, 45, 75]] } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world, { V } = C;
  const o = sea.ocean({ amp: 1.0, dir: 2.2, size: 460, div: 170 }); scene.add(o);
  const heli = await C.ka25(); scene.add(heli); const ship = await C.explorer(); scene.add(ship);
  scene.add(sea.fogBanks({ count: 16, area: [240, 6, 90], centre: [0, 6, -60], opacity: 0.17 }));
  return (t) => {
    sea.ride(ship, o, t, { len: 188, beam: 28, yaw: -0.1, k: 0.4 });
    const x = 88 - t * 6.5, y = 5 + o.userData.height(x, 74, t) * 0.6; camera.position.set(x, y, 74 - t * 1.5); camera.lookAt(4 + t * 0.8, 27 + t * 1.6, 0); fx.handheld(camera, t, 1.5);
    const a = 1.9 + t * 0.3; heli.position.set(Math.cos(a) * 92 - 20, 60, -Math.sin(a) * 92 - 10); heli.rotation.order = 'YXZ'; heli.rotation.set(0.2, a + Math.PI / 2, -0.1); return 90;
  };
}
