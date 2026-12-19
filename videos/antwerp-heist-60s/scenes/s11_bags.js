// I (~4.5 s): the next morning, woods by the motorway. Torn rubbish bags on the leaf litter spill plain
// envelopes, a video cassette and gloves. A detective in a navy jacket crouches over them; the camera sinks
// toward one envelope in the foreground.
import { A, envelope, binBag } from './_common.js';
export const meta = { dur: 4.5, style: 'day', fov: 32, look: 'flat', shadowSize: 6, override: { fog: 0.004 } };
export async function build({ THREE, world, period, humans, found }) {
  const { scene, camera } = world;
  const M = (c, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), M(0x3a3226)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // leaf litter: small flat flecks in autumn browns
  let k = 7; const R = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  const leafG = new THREE.CircleGeometry(0.035, 5); const leafC = [0x5e4a30, 0x6a5232, 0x4a3c2a, 0x585030];
  for (let i = 0; i < 700; i++) { const l = new THREE.Mesh(leafG, M(leafC[i % 4])); l.rotation.set(-Math.PI / 2, 0, R() * 6); l.position.set((R() - 0.5) * 6, 0.002 + R() * 0.002, (R() - 0.5) * 6 - 0.5); scene.add(l); }
  scene.add(period.pines({ count: 120, area: [[-30, 30], [-30, -3]], h: [9, 15], seed: 12 }));
  for (const [x, z] of [[-2.6, -1.6], [2.8, -2.2], [-1.2, -3.0]]) { const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 7, 10), M(0x4a3626)); tr.position.set(x, 3.5, z); scene.add(tr); }
  // the bags: two whole, one slit open on its side
  // found model: six tied plastic sacks, some muddy (Sketchfab, CC BY 4.0); plus one code-built bag slit open
  const sacks = await found.model(A('models/bags/scene.gltf'), { length: 2.6 });
  sacks.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { m.metalness = 0; m.color && m.color.multiplyScalar(1.6); } });
  sacks.position.set(-0.3, 0, -0.95); sacks.rotation.y = 0.25; scene.add(sacks);
  const bags = [];
  for (const [x, z, s, seed] of bags) { const b = binBag(THREE, { s, seed }); b.position.set(x, 0, z); b.rotation.set(0, seed, seed === 8 ? 1.25 : 0); if (seed === 8) b.position.y = 0.18; scene.add(b); }
  // spill: envelopes fanned out of the open bag toward the camera
  const env = [];
  for (let i = 0; i < 9; i++) {
    const e = envelope(THREE, { w: 0.23, h: 0.11, color: i % 3 ? 0xd9c9a4 : 0xe8e2d4 });
    e.position.set(0.55 + (R() - 0.5) * 0.7, 0.006 + i * 0.002, -0.2 + R() * 0.55); e.rotation.y = (R() - 0.5) * 1.6; scene.add(e); env.push(e);
  }
  // the hero envelope nearest the camera: a printed address block and a red stripe
  const hero = envelope(THREE, { w: 0.25, h: 0.12, color: 0xece6d6 }); hero.position.set(0.75, 0.03, 0.55); hero.rotation.y = -0.25; scene.add(hero);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.004, 0.012), M(0xa8282c)); stripe.position.set(0, 0.002, 0.045); hero.add(stripe);
  for (let j = 0; j < 3; j++) { const ln = new THREE.Mesh(new THREE.BoxGeometry(0.08 - j * 0.015, 0.004, 0.006), M(0x3a3a3a)); ln.position.set(0.03, 0.002, -0.005 + j * 0.014); hero.add(ln); }
  // video cassette and a pair of work gloves
  const vhs = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.025, 0.1), M(0x18181a, 0.5)); vhs.position.set(0.15, 0.013, 0.1); vhs.rotation.y = 0.5; scene.add(vhs);
  const lbl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.026, 0.05), M(0xe6e2d8)); lbl.position.set(0.0, 0.0005, 0); vhs.add(lbl);
  for (const [x, z, r] of [[1.15, 0.15, 0.3], [1.25, 0.25, 1.1]]) { const g = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.16), M(0x5a4a34)); g.position.set(x, 0.01, z); g.rotation.y = r; scene.add(g); }
  // the detective crouching (lowready is the closest pose to leaning over), seen from the side
  const man = await humans.human({ body: 'man', clothes: 'jacket_navy', pose: 'think', hair: 'short', hairColor: 0x4a3a2a, seed: 23 });
  man.position.set(1.6, 0, -0.9); man.rotation.y = -0.9; scene.add(man);
  return (t, u) => {
    const e = THREE.MathUtils.smoothstep(u, 0, 1);
    camera.position.set(2.4 - e * 1.1, 1.5 - e * 0.7, 3.4 - e * 1.9); camera.lookAt(0.7 + e * 0.05, 0.75 - e * 0.7, -0.5 + e * 0.9);
    world.aimKey(0, 0, 0);
    return camera.position.distanceTo(hero.position);
  };
}
