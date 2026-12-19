// H1 (2.8 s): Leatherslade Farm, a remote farmhouse 27 miles away. Night, one lit window, the getaway vehicles
// pulled into the yard. Slow drift.
import { farmhouse, landrover, fields } from './_common.js';
export const meta = { dur: 2.8, style: 'night', fov: 32, look: 'flat', shadowSize: 30, override: { fog: 0.006 } };
export async function build({ THREE, world, found, props, params }) {
  const { scene, camera } = world;
  scene.add(fields(THREE, props, { seed: 21, trees: 40, avoid: 30 }));
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshStandardMaterial({ color: 0x3a3830, roughness: 1 }));
  yard.rotation.x = -Math.PI / 2; yard.position.y = -0.53; scene.add(yard);
  const house = farmhouse(THREE, { lit: [1, 4] }); house.position.set(0, -0.53, 0); scene.add(house);
  const lr = await landrover(THREE, found); lr.position.set(9, -0.53, 9); lr.rotation.y = 2.4; scene.add(lr);
  const lr2 = await landrover(THREE, found, { colour: 0x3e4a3a }); lr2.position.set(13.5, -0.53, 6); lr2.rotation.y = 2.1; scene.add(lr2);
  return (t, u) => {
    camera.position.set(20 - u * 3, 4.5 - u * 0.5, 26 - u * 2);
    camera.lookAt(2, 3, 2);
    world.aimKey(4, 0, 4);
    return 30;
  };
}
