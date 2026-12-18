import { A, FIRS, SHRUBS, dressValley, cards } from './_found.js';
// 23.7–26.5 s (OBSTACLE 1): a marksman in a flat cap hides in the forest behind a berry bush, scoped rifle up;
// camera low behind foreground leaves (shallow focus), slow push.
export const meta = { dur: 2.8, style: 'day', fov: 30, look: 'flat', shadowSize: 30,
  override: { fog: 0.006, hemi: [0xd8e2ee, 0x4a5a3c, 2.1] } };
export async function build({ THREE, world, period, humans, found }) {
  const { scene, camera } = world;
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 1, map: await found.surface(A('tex/forest_ground_04'), { repeat: 90 }) }));
  gnd.rotation.x = -Math.PI / 2; gnd.receiveShadow = true; gnd.userData.keepMaterial = true; scene.add(gnd);
  await found.sky(world, A('sky/alps_field/sky.jpg'), { yaw: 2.6, fog: 0.012 });
  scene.add(await cards(found, FIRS.slice(0, 3), { count: 300, area: [[-60, 60], [-90, -8]], h: [16, 28], seed: 5, avoid: (x, z) => Math.abs(x) < 7 && z > -14 }, 1.25));
  // undergrowth: young firs fill the gaps between trunks
  scene.add(await cards(found, FIRS.slice(3), { count: 500, area: [[-60, 60], [-90, -6]], h: [2.5, 7], seed: 11, avoid: (x, z) => Math.abs(x) < 4 && z > -8 }, 1.25));
  const s = await humans.human({ body: 'man', outfit: 'coat', hat: 'flatcap', pose: 'aim', rifle: 'bolt', coatColor: 0x2a2b2d, hatColor: 0x3d3a35 });
  s.position.set(0.35, -0.12, -1.0); s.rotation.y = -1.25; scene.add(s);   // half crouched behind the bush
  // a thicket of found shrubs (Poly Haven shrub_04, leafy) round him, with red berries added
  const leafy = SHRUBS.slice(0, 4);
  scene.add(await cards(found, leafy, { count: 26, area: [[-0.6, 1.6], [-0.2, 0.9]], h: [0.85, 1.18], seed: 4 }, 1.3));
  scene.add(await cards(found, leafy, { count: 10, area: [[-1.8, -0.6], [3.3, 4.2]], h: [0.9, 1.3], seed: 7 }, 1.3));
  scene.add(await cards(found, leafy, { count: 12, area: [[1.5, 2.6], [1.3, 2.3]], h: [1.0, 1.5], seed: 8 }, 1.3));
  const berry = new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.4 }), bg = new THREE.SphereGeometry(0.02, 8, 6);
  let sd = 3; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (const [cx, cz, n] of [[0.5, 0.35, 34], [-1.2, 3.75, 16], [2.05, 1.8, 14]])
    for (let i = 0; i < n; i++) { const b = new THREE.Mesh(bg, berry); b.position.set(cx + (r() - 0.5) * 1.8, 0.3 + r() * 0.82, cz + (r() - 0.5) * 0.9); scene.add(b); }
  return (t, u) => {
    camera.position.set(-0.7 + u * 0.15, 1.3, 3.6 - u * 0.35);
    camera.lookAt(0.0, 1.3, -1.0);
    world.aimKey(0, 0, 0);
    return camera.position.distanceTo(new THREE.Vector3(0, 1.2, -1.2));
  };
}
