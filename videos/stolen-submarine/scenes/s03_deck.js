// On the helideck: crates everywhere, crew shielding their faces as the helicopter comes in, finds no room, and pulls away.
import * as C from './_common.js';
export const meta = { dur: 6, style: 'sea', fov: 48, look: 'flat', shadowSize: 70, override: { fog: 0.0055, key: [0xf6f4ea, 2.4, [40, 45, -30]] } };
export async function build({ THREE, world, sea, fx, humans }) {
  const { scene, camera } = world, { V, smooth, lerp } = C;
  const o = sea.ocean({ amp: 1.0, dir: 2.2, size: 420, div: 130 }); scene.add(o);
  const heli = await C.ka25(); scene.add(heli); const ship = await C.explorer({ detail: true }); scene.add(ship);
  const hp = ship.userData.heli, men = [];
  // arm across the eyes against the wash, looking up at it
  const shield = { ...humans.POSES.stand, spine: [0, 1, 0.14], neck: [0, 1, -0.22], upperarm_r: [-0.45, 0.28, 0.85], lowerarm_r: [0.85, 0.42, 0.25], hand_r: [1, 0.2, 0.1] };
  const crew = [[8.6, -5.0, 'dock', shield, 21], [10.2, -2.2, 'dock2', shield, 34], [8.4, 3.2, 'dock3', humans.POSES.stand, 47]];
  const W = { dock: [['shirt', { color: 0xd8842c }], ['trousers', { color: 0x4f6480 }]], dock2: [['shirt', { color: 0x7f9ab0 }], ['trousers', { color: 0x5a5648 }]], dock3: [['shirt', { color: 0xc9c2ae }], ['trousers', { color: 0x4f6480 }]] };
  for (const [x, z, clothes, pose, seed] of crew) { const m = await humans.human({ outfit: 'casual', clothes: W[clothes], seed, pose: 'stand' }); m.position.copy(hp).add(V(x, 0.02, z)); m.rotation.y = Math.atan2(-14 - x, 4 - z); ship.add(m); men.push([m, pose, seed]); }
  // two more run a last crate into the middle
  const hauler = await humans.human({ outfit: 'casual', clothes: W.dock, seed: 60, walk: true, speed: 1.25, upper: 'push' }), hauler2 = await humans.human({ outfit: 'casual', clothes: W.dock2, seed: 71, walk: true, speed: 1.25, upper: 'push' });
  const last = (await (async () => { const { model } = await import('/engine/lib/found.js'); return model(C.M('crate'), { height: 1.25 }); })()); ship.add(hauler, hauler2, last);
  return (t) => {
    sea.ride(ship, o, t, { len: 188, beam: 28, k: 0.35 });
    const k = 6.2 - t * 1.25 * 1.15; for (const [h, dz] of [[hauler, -0.42], [hauler2, 0.42]]) { h.position.copy(hp).add(V(k + 1.35, 0.02, 1.2 + dz)); h.rotation.y = -Math.PI / 2; } last.position.copy(hp).add(V(k, 0.02, 1.2));
    men.forEach(([m, p, s]) => m.userData.setPose(humans.mixPose('stand', p, smooth(t, 0.2 + (s % 5) * 0.12, 0.9 + (s % 5) * 0.12))));
    const inn = smooth(t, 0, 2.6), out = smooth(t, 3.4, 6); const w = ship.localToWorld(hp.clone());
    heli.position.copy(w).add(V(lerp(-46, -15, inn) - 26 * out, lerp(22, 8.4, inn) + 0.4 * Math.sin(t * 2.4) + 13 * out, lerp(16, 3, inn) + 34 * out));
    heli.rotation.order = 'YXZ'; heli.rotation.set(0.05 * Math.sin(t * 2) + 0.34 * out, lerp(0.35, 0.05, inn) - 1.5 * out, lerp(-0.1, 0.12, inn) * (1 - out) - 0.18 * out);
    o.userData.washes = [{ pos: heli.position, r: 16 }];
    camera.position.copy(w).add(V(14.2 - t * 0.12, 3.3, -9.2 + t * 0.3)); camera.lookAt(w.clone().add(V(-6, 3.9 + 0.6 * out, 1.0 + 4 * out))); fx.handheld(camera, t, 3);
    return 12;
  };
}
