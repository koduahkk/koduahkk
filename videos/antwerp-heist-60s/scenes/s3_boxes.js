// C (~7 s) and J (end, params.empty): inside the vault. A slow track along the wall of forced deposit boxes; drawers
// pulled out and dropped, envelopes, loose stones and a gold chain on the floor. params.end = a lower, closer pass.
import { boxWall, basement, strip, diamond, envelope } from './_common.js';
export const meta = { dur: 7, style: 'indoor', fov: 36, look: 'flat', shadowSize: 3,
  override: { fog: 0.0, flat: { hemi: 1.1, point: 0.45, exposure: 0.85 } } };
export async function build({ THREE, world, params }) {
  const { scene, camera } = world;
  const room = basement(THREE, { w: 7, d: 5, h: 3.0 }); room.position.z = 1.4; scene.add(room);
  const open = new Set(); for (let i = 0, k = 11; i < 220; i++) { k = (k * 16807) % 2147483647; if (k / 2147483647 < 0.72) open.add(i); }
  const boxes = boxWall(THREE, { cols: 22, rows: 10, bw: 0.28, bh: 0.24, y0: 0.15, open, seed: 5 }); boxes.position.z = -1.0; scene.add(boxes);
  scene.add(strip(THREE, -1.2, 2.95, 0.6, { len: 1.4, intensity: 0.9 }), strip(THREE, 1.4, 2.95, 0.6, { len: 1.4, intensity: 0.9 }));
  const M = (c, r = 0.6, m = 0.3) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  // dropped drawers, lids open, scattered along the floor
  let k = 5; const r = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group(); const dr = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.4), M(0x5a5e64)); dr.position.y = 0.065; g.add(dr);
    const inn = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.005, 0.36), M(0x2a2c30, 0.9, 0)); inn.position.y = 0.128; g.add(inn);
    g.position.set(-2.6 + i * 0.62 + r() * 0.2, 0, -0.2 + r() * 0.9); g.rotation.set(0, r() * 3, r() < 0.3 ? Math.PI / 2 : 0); if (g.rotation.z) g.position.y = 0.12; scene.add(g);
  }
  for (let i = 0; i < 16; i++) { const e = envelope(THREE, { color: r() < 0.5 ? 0xcdb48a : 0xe4ddd0 }); e.position.set(-2.8 + r() * 5.6, 0.002 + i * 0.0002, -0.5 + r() * 1.6); e.rotation.y = r() * 6; scene.add(e); }
  // loose stones and a gold chain left behind
  const stones = [];
  for (let i = 0; i < 26; i++) { const d = diamond(THREE, 0.009 + r() * 0.008); d.position.set(-2.4 + r() * 4.8, 0.006, -0.4 + r() * 1.3); d.rotation.y = r() * 3; scene.add(d); stones.push(d); }
  const chain = new THREE.Mesh(new THREE.TorusKnotGeometry(0.05, 0.004, 80, 6, 2, 5), M(0xd8b04a, 0.25, 0.9)); chain.scale.y = 0.25; chain.position.set(0.3, 0.01, 0.35); scene.add(chain);
  const end = !!params.end;
  return (t, u) => {
    const e = THREE.MathUtils.smoothstep(u, 0, 1);
    stones.forEach((s, i) => { s.rotation.y = i + t * 0.6; });
    if (end) { camera.position.set(0.9 - e * 0.8, 0.55 + e * 0.1, 1.5 - e * 0.2); camera.lookAt(0.2 - e * 0.6, 0.15, 0.1); }
    else { camera.position.set(-1.6 + e * 2.2, 1.45 - e * 0.25, 2.1 - e * 0.2); camera.lookAt(-0.6 + e * 2.0, 0.85 - e * 0.3, -0.9); }
    world.aimKey(0, 0, 0);
    return 2.5;
  };
}
