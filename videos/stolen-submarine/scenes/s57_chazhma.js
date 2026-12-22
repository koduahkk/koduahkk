// The eighteenth of July: the Soviet range ship closes in, and the helicopter lifts off her stern.
import * as C from './_common.js';
export const meta = { dur: 7.5, style: 'sea', fov: 38, look: 'flat', shadowSize: 200, override: { fog: 0.0022, key: [0xf4f0e2, 2.6, [50, 60, 70]] } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world, { V, smooth } = C; const o = sea.ocean({ amp: 0.9, dir: 2.4, size: 620, div: 190 }); scene.add(o); const S = await C.chazhma(); scene.add(S); const h = await C.ka25(); scene.add(h); const wk = C.wake(200); scene.add(wk); const E = await C.explorer({ detail: false }); E.position.set(210, 0, -330); E.rotation.y = 0.5; scene.add(E); scene.add(sea.fogBanks({ count: 14, area: [420, 6, 120], centre: [60, 4, -190], opacity: 0.2 }));
  return (t) => { const x = -50 + t * 8.5, yaw = 0.12; sea.ride(S, o, t, { len: 140, beam: 18, x, z: 0, yaw, k: 0.5 }); wk.userData.place(t, o, x, 0, yaw, 9, 140, 20); const p = S.localToWorld(S.userData.heli.clone()), u = Math.max(0, t - 1.2); h.position.set(p.x + u * u * 1.75, p.y + smooth(t, 1.0, 3.2) * 13 + u * 2.2, p.z + u * 3.0); h.rotation.order = 'YXZ'; h.rotation.set(0, yaw - 0.1, -0.13 * smooth(t, 1.4, 3)); camera.position.set(-6 + t * 3.4, 15, 128 - t * 2); camera.lookAt(x + 4 - 30 * (1 - smooth(t, 2.4, 6.4)), 20, 0); fx.handheld(camera, t, 1.1); return 130; };
}
