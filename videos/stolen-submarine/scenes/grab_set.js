// Shared set for the grab (shots 69–72): the claw over the wreck's forward section, on the real sea floor. Not a scene itself.
import * as C from './_common.js';
export async function set({ THREE, world, sea }, { intensity = 700, fill = 240, beam = 0.05, seabed = true, torn = true } = {}) {
  const { scene } = world, { V } = C; const T = await C.target({ torn }), c = C.claw(), G = new THREE.Group(), pipe = C.steel([[V(0, 13, 0), V(0, 190, 0), 0.6]], 0xc9a26a, 14); G.add(c, pipe); scene.add(T, G); if (seabed) scene.add(sea.seabed({ size: 320, div: 200, area: 60, flat: [0, 0, 40, 18], color: 0x4c5a56, nodules: 700 }));
  const l = sea.lamp({ intensity, length: 55, angle: 0.62, beam, shadow: true }), l2 = sea.lamp({ intensity: fill, length: 60, angle: 0.8, beam: 0 }); scene.add(l, l2); const sn = sea.snow({ count: 1200, area: [60, 34, 60], size: 0.07 }); scene.add(sn);
  // the claw carries its own lamps
  for (const x of [-15, 15]) for (const z of [-3.6, 3.6]) { const g = C.glow(0xeafcff, 0.35); g.position.set(x, -0.2, z); G.add(g); }
  const R = C.rnd(8), silt = [...Array(90)].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 7), new THREE.MeshBasicMaterial({ color: 0x86988f, transparent: true, opacity: 0.2, depthWrite: false })); m.userData = { keepMaterial: true, p: [-22 + R() * 44, (R() < 0.5 ? -1 : 1) * (4 + R() * 6), R(), R()] }; scene.add(m); return m; });
  const puff = (k, amt = 1) => silt.forEach((m) => { const [x, z, a, b] = m.userData.p, g = 1 - Math.exp(-Math.max(0, k) * 1.3); m.visible = k > 0; m.position.set(x * (1 + g * 0.15), 0.4 + g * 3.2 * a, z * (1 + g * 0.9)); m.scale.set(1.2 + g * 4 * b, 0.6 + g * 2 * a, 1 + g * 4 * b); m.material.opacity = 0.22 * amt * Math.exp(-Math.max(0, k) * 0.28); });
  return { T, c, G, l, l2, sn, puff, pipe };
}
