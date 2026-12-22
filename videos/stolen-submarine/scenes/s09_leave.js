// Early 1968: K-129 slips out past the snow mountains of Kamchatka at first light.
import * as C from './_common.js';
export const meta = { dur: 8.5, style: 'sea', fov: 40, look: 'flat', shadowSize: 130, override: { fog: 0.0011, sky: ['#2f4560', '#c9a48e'], bg: 0xa48f8c, hemi: [0xb9c8e4, 0x3a4654, 2.4], key: [0xffd8b0, 3.2, [45, 30, 70]] } };
export async function build({ THREE, world, sea, fx, props, period, humans }) {
  const { scene, camera } = world, { V, smooth } = C;
  const o = sea.ocean({ amp: 0.42, dir: 0.4, size: 420, div: 170, color: 0x233b4c, crest: 0x8a9db0 }); scene.add(o);
  const mt = period.alpine({ size: 2400, seed: 11, road: false, peak: 300, valley: 330, rock: 0x3a4658, snow: 0xc3d2e6, grass: 0x39465a, snowLine: 0.12 }); const mg = mt.isObject3D ? mt : mt.mesh || mt.group; mg.position.set(100, -10, -150); scene.add(mg);
  const sub = await C.k129({ gain: 11 }); const S = new THREE.Group(); sub.position.y = -5.6; S.add(sub); scene.add(S);
  for (const [x, z, seed, ry] of [[24.4, 0.35, 5, 1.57], [23.2, -0.4, 18, 1.9]]) { const m = await humans.human({ outfit: 'coat', seed, hat: 'flatcap', coatColor: 0x1d2430, pose: 'stand' }); m.position.set(x, 8.75, z); m.rotation.y = ry; S.add(m); }
  const lights = [[24, 11.6, 0, 0xfff1cf], [18, 9, 1.8, 0x39ff7a], [18, 9, -1.8, 0xff4030], [-46, 4, 0, 0xfff1cf]].map(([x, y, z, c]) => { const l = C.glow(c, 0.2); l.position.set(x, y, z); S.add(l); return l; });
  // foam along the hull and a wake
  const foam = new THREE.Group(), R = C.rnd(6), fm = new THREE.MeshBasicMaterial({ color: 0xc6d6e0, transparent: true, opacity: 0.55, depthWrite: false }); for (let i = 0; i < 150; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(1, 8).rotateX(-Math.PI / 2), fm); f.userData.keepMaterial = true; const u = R(); f.userData.o = [49 - u * 150, (R() < 0.5 ? -1 : 1) * (1.2 + Math.min(1, u * 5) * 3.4 + Math.max(0, u - 0.6) * 12 * R()), 0.5 + R() * 1.4]; foam.add(f); } S.add(foam);
  const buoy = new THREE.Group(); buoy.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 1.5, 14), new THREE.MeshStandardMaterial({ color: 0xa8362a }))); buoy.add(C.steel(C.lattice(0, 0, 0.6, 4, 0.7, 0.25, 3, 0.06), 0xa8362a)); const bl = C.glow(0xff5040, 0.22); bl.position.y = 4.2; buoy.add(bl); scene.add(buoy);
  scene.add(sea.snow({ count: 1200, area: [90, 40, 90], centre: [0, 18, 20], fall: 2.6, size: 0.16, color: 0xe6eef6, opacity: 0.8 }));
  return (t) => {
    const x = -30 + t * 6.2; sea.ride(S, o, t, { len: 98, beam: 9, x, z: -8, k: 0.35 }); foam.children.forEach((f) => { const [a, z, s] = f.userData.o, p = ((a + 101 - t * 6.2 * 0.6 + 900) % 150) - 101; const u = (49 - p) / 150; f.position.set(p, 0.35 + 0.15 * Math.sin(p + t * 3), Math.sign(z) * (1.2 + Math.min(1, u * 5) * 3.6 + Math.max(0, u - 0.6) * 14 * Math.abs(z % 1))); f.scale.set(s * 2, 1, s * (0.5 + 0.3 * Math.sin(t * 4 + a))); });
    const by = o.userData.height(34, 16, t); buoy.position.set(34, by, 17); buoy.rotation.set(0.12 * Math.sin(t * 1.3), 0, 0.14 * Math.sin(t * 1.1 + 1)); bl.visible = t % 1.6 < 0.5;
    camera.position.set(62 - t * 2.2, 4.2 + o.userData.height(62, 34, t) * 0.4, 36); camera.lookAt(x + 22 + t * 0.6, 10.5, -8); fx.handheld(camera, t, 0.7); return 45;
  };
}
