import { A, FIRS, SHRUBS, dressValley, cards } from './_found.js';
// 22.2–23.7 s: fast low fly-over across a river meadow toward a village and the forest edge (a whoosh move).
export const meta = { dur: 1.5, style: 'day', fov: 44, look: 'flat', shadowSize: 120,
  override: { fog: 0.0012 } };
export async function build({ THREE, world, period, props, found }) {
  const { scene, camera } = world;
  const val = period.alpine({ seed: 31, peak: 50, valley: 140, road: false });
  scene.add(val); const h = val.userData.h;
  await dressValley({ THREE, world, found }, val, { yaw: 1.4, fog: 0.0012 });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(400, 9), new THREE.MeshStandardMaterial({ color: 0x8aa0b4, roughness: 0.2, metalness: 0.2 }));
  river.rotation.x = -Math.PI / 2; river.rotation.z = 0.35; river.position.set(0, h(0, 0) + 0.15, -20); scene.add(river);
  scene.add(await cards(found, FIRS, { count: 700, area: [[-200, 200], [-260, 40]], h: [10, 22], seed: 12, ground: h, avoid: (x, z) => z > -60 && Math.abs(x) < 60 }));
  // the village is the real one in the found panorama (left of frame), no model chalets
  scene.add(await cards(found, SHRUBS, { count: 70, area: [[-40, 40], [-50, 20]], h: [0.8, 2.0], seed: 5, ground: h }));
  return (t, u) => {
    const k = u * u * (3 - 2 * u);
    camera.position.set(-10 + k * 20, h(0, 30) + 4 - k * 1.5, 40 - k * 70);
    camera.lookAt(camera.position.x + 8, h(0, 0) + 2, camera.position.z - 60);
    world.aimKey(camera.position.x, 0, camera.position.z);
    return 60;
  };
}
