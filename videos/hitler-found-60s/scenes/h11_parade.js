import { A, cards, sprite } from './_found.js';
// 40.4–43.0 s: a wide old city square dressed for a parade: plain red banners on tall poles, crowds behind
// a rope on both sides; low camera glides down the empty middle.
export const meta = { dur: 2.6, style: 'day', fov: 38, look: 'flat', shadowSize: 70, override: { fog: 0.0015 } };
export async function build({ THREE, world, humans, found }) {
  const { scene, camera } = world;
  await found.sky(world, A('sky/palermo_square/sky.jpg'), { yaw: 0.2, fog: 0.0015, fogRow: 16 });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 1, map: await found.surface(A('tex/cobblestone_04'), { repeat: 140 }) }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; g.userData.keepMaterial = true; scene.add(g);
  const red = new THREE.MeshStandardMaterial({ color: 0xb3121c, roughness: 0.8, side: THREE.DoubleSide });
  const pole = new THREE.MeshStandardMaterial({ color: 0xd8c98a, roughness: 0.4, metalness: 0.6 });
  const p = null;
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
    const z = -6 - i * 9, x = s * 9;
    // drawn pole + banner (pole sits 0.63 m left of the image centre; the right-hand row is mirrored)
    const b = await sprite(found, 'banner', { flip: s > 0, start: -i * 0.37 }); b.position.set(x - s * 0.63, 0, z); scene.add(b);
    void p; void red; void pole;
  }
  // crowds: a few people instanced by cloning
  const looks = [['man', 'coat', 'fedora'], ['woman', 'coat', 'cloche'], ['man', 'suit', 'flatcap'], ['man', 'coat', 'fedora'], ['woman', 'coat', 'cloche']];
  let sd = 7; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (const s of [-1, 1]) for (let row = 0; row < 2; row++) for (let i = 0; i < 15; i++) {
    const [b, o, hat] = looks[Math.floor(r() * looks.length)];
    // each person built on its own (cloning a skinned figure would leave it bound to the original's bones)
    const c = await humans.human({ body: b, outfit: o, hat, pose: 'stand', seed: i + row * 40, coatColor: [0x2a2b30, 0x3b3330, 0x30353b, 0x4a4238][(i + row) % 4] });
    c.position.set(s * (7.2 + row * 0.9 + r() * 0.3), 0, -2 - i * 2.4 - row * 1.2 - r() * 0.8);
    c.rotation.y = -s * Math.PI / 2 + (r() - 0.5) * 0.6; scene.add(c);
  }
  const rope = new THREE.MeshStandardMaterial({ color: 0x8a1a1a });
  for (const s of [-1, 1]) { const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 90, 6), rope); rp.rotation.x = Math.PI / 2; rp.position.set(s * 6.6, 0.95, -45); scene.add(rp); }
  return (t, u) => {
    camera.position.set(0.4, 1.4 + u * 0.4, 8 - u * 5);
    camera.lookAt(0, 3.2, -60);
    world.aimKey(0, 0, -20);
    return 30;
  };
}
