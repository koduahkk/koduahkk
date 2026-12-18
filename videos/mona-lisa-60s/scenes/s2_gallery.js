import { A, PAINTINGS, tex, framed } from './_common.js';
// B (6.6 s): the Salon Carré on a closed Monday: a long top-lit room, red walls hung floor to cornice with old
// masters, herringbone parquet. A man in a pale workman's smock and cap walks away from us down the empty room.
export const meta = { dur: 6.6, style: 'indoor', fov: 40, look: 'flat', shadowSize: 30, override: { fog: 0.012 } };
export async function build({ THREE, world, humans, found, props }) {
  const { scene, camera } = world;
  const W = 14, L = 30, H = 9;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshStandardMaterial({ color: 0xd9c7a8, roughness: 0.6, map: await tex(THREE, found, 'tex/herringbone_parquet', 6) }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = -L / 2 + 4; floor.receiveShadow = true; floor.userData.keepMaterial = true; scene.add(floor);
  const wallM = new THREE.MeshStandardMaterial({ color: 0x4a1a16, roughness: 0.95, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(L, H), wallM); w.rotation.y = s * Math.PI / 2; w.position.set(-s * W / 2, H / 2, -L / 2 + 4); scene.add(w); }
  const end = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallM); end.position.set(0, H / 2, -L + 4); scene.add(end);
  // cornice + skylight
  const cream = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.8 });
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, L), cream); c.position.set(s * (W / 2 - 0.2), H - 0.25, -L / 2 + 4); scene.add(c); }
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.2, L - 1), new THREE.MeshBasicMaterial({ color: 0xfff8ea }));
  sky.rotation.x = Math.PI / 2; sky.position.set(0, H, -L / 2 + 4); sky.userData.keepMaterial = true; scene.add(sky);
  const sun = new THREE.DirectionalLight(0xfff1da, 2.2); sun.position.set(2, 20, -6); sun.target.position.set(0, 0, -10); scene.add(sun, sun.target);
  // salon hang: two rows on both long walls
  let k = 0;
  for (const s of [-1, 1]) for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) {
    const f = await framed(THREE, found, PAINTINGS[(k++) % PAINTINGS.length], row ? 1.6 : 1.3);
    f.rotation.y = s * Math.PI / 2; f.position.set(-s * (W / 2 - 0.05), 1.0 + row * 2.9, 2 - i * 4.4 - row * 1.8); scene.add(f);
  }
  const ml = await framed(THREE, found, 'monalisa', 0.77, { frame: 0.1 }); ml.position.set(0, 1.25, -L + 4.06); scene.add(ml);
  // two upholstered settees down the middle (a found CC0 model) and a roped-off strip in front of the end wall
  for (const z of [-7, -16]) {
    const bench = await found.model(A('models/daybed/vintage_day_bed_1k.gltf'), { length: 2.0, tint: 0x6a2a24 });
    bench.rotation.y = Math.PI / 2; bench.position.set(-0.9, 0, z); scene.add(bench);
  }
  scene.add(props.stanchions([[-2.4, -L + 5.6], [-0.8, -L + 5.6], [0.8, -L + 5.6], [2.4, -L + 5.6]]));
  const man = await humans.human({ body: 'man', clothes: 'smock', facial: 'moustache', hairColor: 0x2a1e16, walk: true, speed: 0.9, seed: 4 });
  man.rotation.y = Math.PI; scene.add(man);
  return (t, u) => {
    man.position.set(0.9, 0, 1.5 - t * 1.25);
    camera.position.set(1.6 - u * 0.4, 1.7, 5.4 - t * 0.9);
    camera.lookAt(0.2, 2.2, -L + 4);
    world.aimKey(0, 0, -8);
    return 10;
  };
}
