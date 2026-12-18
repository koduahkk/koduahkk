import { A, tex } from './_common.js';
// F (5.6 s): a quiet old-town street in morning light; the man in the pale smock walks away from us, arms
// folded over something flat under his smock. Camera follows at a distance.
export const meta = { dur: 5.6, style: 'day', fov: 36, look: 'flat', shadowSize: 30, override: { fog: 0.002 } };
export async function build({ THREE, world, humans, found }) {
  const { scene, camera } = world;
  await found.sky(world, A('sky/cobblestone_parish_road/sky.jpg'), { yaw: -0.75, fog: 0.002, fogRow: 16 });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 1, map: await tex(THREE, found, 'tex/cobblestone_04', 140) }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; g.userData.keepMaterial = true; scene.add(g);
  const man = await humans.human({ body: 'man', clothes: 'smock', facial: 'moustache', hairColor: 0x2a1e16, walk: true, speed: 0.85, seed: 4 });
  man.rotation.y = Math.PI; scene.add(man);
  // the flat bundle under his smock: a pale slab held against his chest (only the edge shows from behind)
  const bundle = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.8, 0.06), new THREE.MeshStandardMaterial({ color: 0xbdb6a4 }));
  // bundle removed: from behind it read as a white slab
  return (t, u) => {
    const z = 2 - t * 1.2;
    man.position.set(0.4, 0, z);
    bundle.position.set(0.4, 1.15, z - 0.28);
    camera.position.set(0.9, 1.65, 6.2 - t * 1.0);
    camera.lookAt(0.2, 1.4, -12);
    world.aimKey(0, 0, -4);
    return 6;
  };
}
