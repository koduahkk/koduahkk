// Twenty thousand photographs, reportedly: prints falling across the table until there is no table left.
import * as C from './_common.js';
export const meta = { dur: 5.5, style: 'indoor', fov: 40, look: 'flat', shadowSize: 10 };
export async function build({ THREE, world, fx }) {
  const { scene, camera } = world, { V, smooth, lerp } = C, R = C.rnd(17), ld = new THREE.TextureLoader(), tx = await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map((i) => ld.loadAsync(`/fs${C.DIR}/photos/p${i}.jpg`)));
  tx.forEach((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }); const wood = C.box(9, 0.1, 7, 0x33271f, 0, -0.06, 0); scene.add(wood); const g = new THREE.BoxGeometry(0.62, 0.004, 0.44), edge = new THREE.MeshStandardMaterial({ color: 0xc9c5b8 }), mats = tx.map((t) => new THREE.MeshStandardMaterial({ map: t, color: 0xb4b4b0, roughness: 0.6 })); const ps = [];
  // white margin: a slightly larger card under each print
  for (let i = 0; i < 300; i++) { const c = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.003, 0.5), edge), b = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.44).rotateX(-Math.PI / 2), mats[i % 8]); b.position.y = 0.003; a.castShadow = i % 3 === 0; c.add(a, b); const rad = Math.sqrt(i / 300) * 4.6, an = i * 2.4 + R(); c.userData.o = [Math.cos(an) * rad * 0.95, 0.004 + i * 0.0011, Math.sin(an) * rad * 0.62, (R() - 0.5) * 0.9, 0.05 + 3.9 * Math.pow(i / 300, 0.55), (R() - 0.5) * 3]; scene.add(c); ps.push(c); }
  const key = new THREE.PointLight(0xfff0d4, 5, 14, 1.2); key.position.set(-1.2, 3.4, 1); key.castShadow = true; scene.add(key);
  return (t) => { ps.forEach((c) => { const [x, y, z, r, at, tw] = c.userData.o, k = Math.min(1, Math.max(0, (t + 1.0 - at) / 0.42)); c.visible = k > 0; const e = 1 - (1 - k) ** 2; c.position.set(x * (0.7 + 0.3 * e), y + (1 - e) * 1.7, z + (1 - e) * 0.9); c.rotation.set((1 - e) * tw, r + (1 - e) * tw, (1 - e) * 0.9); });
    const u = smooth(t, 0, 5.5); camera.position.set(0.15 * u, lerp(1.15, 4.1, u), lerp(0.5, 1.2, u)); camera.lookAt(0, 0, lerp(-0.05, 0.05, u)); return camera.position.y; };
}
