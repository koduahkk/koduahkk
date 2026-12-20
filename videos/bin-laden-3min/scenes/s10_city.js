// I (5.8 s): from inside the Black Hawk, past a SEAL sitting in the open door, down to the lights of Abbottabad
// spread across the valley floor, dark mountains round it (found range). Door frame code-built.
import { range, glow } from './_common.js';
export const meta = { dur: 5.8, style: 'night', fov: 50, look: 'flat', shadowSize: 6 };
export async function build({ THREE, world, found, humans, props }) {
  const { scene, camera } = world;
  const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const rig = new THREE.Group(); scene.add(rig); rig.position.set(0, 90, 0);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 3), M(0x24262a)); rig.add(fl);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.6), M(0x4a4f3e)); bench.position.set(0.7, 0.21, 0.9); rig.add(bench);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 3), M(0x34373c)); roof.position.y = 1.45; rig.add(roof);
  for (const z of [-1.0, 1.0]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.45, 0.12), M(0x30333a)); post.position.set(1.1, 0.72, z); rig.add(post); }
  const seal = await humans.human({ body: 'man', outfit: 'operator', pose: 'sit', seed: 41, clothes: [['shirt', { color: 0x4d5240 }], ['trousers', { color: 0x464b39 }]] });
  seal.position.set(0.72, 0.0, 0.9); seal.rotation.y = Math.PI / 2 + 0.25; rig.add(seal);
  const red = new THREE.PointLight(0xff3a22, 4, 4, 1.2); red.position.set(-0.3, 1.3, 0); rig.add(red);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), M(0x1c2129)); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const city = props.cityLights({ count: 7000, radius: 700, seed: 4, size: 7, centre: [450, 160] }); scene.add(city);
  scene.add(await range(THREE, found, { count: 24, r: [1500, 2600], size: [800, 1500], seed: 13, k: 0.35 }));
  return (t, u) => {
    rig.position.set(-120 + t * 30, 90 - u * 10, 0); rig.rotation.z = -0.04;
    camera.position.copy(rig.position).add(new THREE.Vector3(0.2, 1.2, -0.7)); camera.lookAt(rig.position.x + 30, rig.position.y - 14, 12);
    return 2;
  };
}
