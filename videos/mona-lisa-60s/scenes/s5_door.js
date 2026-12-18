import { A, tex } from './_common.js';
// E (5.2 s): the foot of the stairs: a plain wooden door, its knob missing. A plumber in work clothes and cap
// comes in from the right and opens it; daylight floods in.
export const meta = { dur: 5.2, style: 'interior', fov: 40, look: 'flat', shadowSize: 12, override: { fog: 0.02, hemi: [0xfff0dc, 0x3a3028, 2.4], key: [0xffe2b8, 1.2, [-4, 8, 6]] } };
export async function build({ THREE, world, humans, found }) {
  const { scene, camera } = world;
  const wallM = new THREE.MeshStandardMaterial({ color: 0xc9c0ae, roughness: 1, map: await tex(THREE, found, 'tex/beige_wall_001', 2) });
  // back wall in three pieces round a 1.1 x 2.2 m doorway
  for (const [w, h, x, y] of [[5.45, 6, -3.275, 3], [5.45, 6, 3.275, 3], [1.1, 3.8, 0, 4.1]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallM); p.position.set(x, y, 0); scene.add(p); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), new THREE.MeshStandardMaterial({ color: 0x7a7265, roughness: 1, map: await tex(THREE, found, 'tex/beige_wall_001', 3) }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = 3; scene.add(floor);
  const light = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2), new THREE.MeshBasicMaterial({ color: 0xfff8e6 }));
  light.position.set(0, 1.1, -0.3); light.userData.keepMaterial = true; scene.add(light);       // daylight beyond the doorway
  const pivot = new THREE.Group(); pivot.position.set(-0.55, 0, 0.03); scene.add(pivot);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.06), new THREE.MeshStandardMaterial({ color: 0x9a8670, roughness: 0.8, map: await tex(THREE, found, 'tex/rough_pine_door', 1) }));
  door.position.set(0.55, 1.1, 0); door.userData.keepMaterial = true; pivot.add(door);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), new THREE.MeshBasicMaterial({ color: 0x111111 }));
  hole.position.set(1.0, 1.0, 0.035); hole.userData.keepMaterial = true; pivot.add(hole);           // the missing knob
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.01), new THREE.MeshStandardMaterial({ color: 0x8a8a80, metalness: 0.7 }));
  plate.position.set(1.0, 1.0, 0.032); pivot.add(plate);
  const glow = new THREE.PointLight(0xfff4dc, 0, 4, 2); glow.position.set(0, 1.6, 0.6); scene.add(glow);
  const man = await humans.human({ body: 'man', clothes: 'labourer', hat: 'flatcap', hatColor: 0x3e3a36, facial: 'moustache', walk: true, speed: 0.9, seed: 7 });
  man.rotation.y = -Math.PI / 2; scene.add(man);
  return (t, u) => {
    const x = Math.max(1.0, 4.2 - t * 1.4);
    man.position.set(x, 0, 0.9);
    if (x <= 1.0) man.rotation.y = -Math.PI * 0.85;                            // stops and turns to the door
    const open = THREE.MathUtils.smoothstep(t, 3.1, 4.4);
    pivot.rotation.y = -open * 1.7; glow.intensity = open * 4;
    camera.position.set(-0.6 + u * 0.3, 1.55, 4.6 - u * 0.5);
    camera.lookAt(0.3, 1.2, 0);
    world.aimKey(0, 1, 0);
    return 4.5;
  };
}
