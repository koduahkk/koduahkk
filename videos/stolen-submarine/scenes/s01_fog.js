// The hook: nothing but swell and fog, a ship's dark shape. Then a Soviet helicopter bursts out of the fog at us, passes over, and we turn with it: the American ship.
import * as C from './_common.js';
export const meta = { dur: 11, style: 'sea', fov: 44, look: 'flat', shadowSize: 160, override: { fog: 0.0078 } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world, { V, smooth, lerp } = C;
  const o = sea.ocean({ amp: 1.25, dir: 2.6, size: 420, div: 170 }); scene.add(o);
  const heli = await C.ka25(); scene.add(heli); const ship = await C.explorer(); scene.add(ship);
  const fogs = sea.fogBanks({ count: 34, area: [190, 9, 150], centre: [0, 9, 0], opacity: 0.2, drift: [4, 1] }); scene.add(fogs);
  // flight: out of the fog at +x, low over the camera at t = 6.4, then on toward the ship at -x
  const T0 = 6.35, v = 46, path = (t) => { const s = (t - T0) * v; return V(-s, 7.6 + 0.0009 * s * s * (s < 0 ? 0.22 : 2.4) + (s > 0 ? s * 0.12 : 0), 3 + 0.0006 * s * s * (s > 0 ? 3.4 : 1)); };
  const look = V(0, 0, 0), p = V(0, 0, 0);
  return (t) => {
    const h = path(t), h2 = path(t + 0.1); heli.position.copy(h); heli.visible = t > 2.2; const dx = h2.x - h.x, dz = h2.z - h.z, dy = h2.y - h.y;
    heli.rotation.order = 'YXZ'; heli.rotation.set(0.1 * Math.sin(t * 1.7) + (t > T0 ? 0.22 * smooth(t, T0, T0 + 1.5) : 0), Math.atan2(-dz, dx), -0.14 + dy * 0.02);
    o.userData.washes = [{ pos: heli.position, r: 9 }];
    sea.ride(ship, o, t, { len: 188, beam: 28, yaw: 0.72, x: -150, z: -20, k: 0.45 });
    const bob = o.userData.height(0, 0, t) * 0.5; camera.position.set(lerp(6, 0, t / 11), 4.4 + bob, 0);
    // idle look down the empty swell; at the pass the camera whips round after the machine
    const w = smooth(t, T0 - 0.05, T0 + 0.95), a = lerp(0, Math.PI, w) + 0.12 * (1 - w); // 0 = +x, turning over the +z side
    const aim = V(Math.cos(a) * 60, 0, Math.sin(a) * 60).add(camera.position); aim.y = lerp(6.5 + bob, 22, w) + 26 * Math.sin(w * Math.PI) + 9 * smooth(t, 4.9, 6.2) * (1 - w);
    camera.position.y += 0; camera.lookAt(aim); camera.rotation.z += 0.012 * Math.sin(t * 0.8); if (Math.abs(t - T0) < 0.9) fx.handheld(camera, t, 5 * (1 - Math.abs(t - T0) / 0.9));
    return 60;
  };
}
