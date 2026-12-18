import { A, FIRS, SHRUBS, dressValley, cards, sprite } from './_found.js';
// 19.4–22.2 s (OBSTACLE 1): a woman in a long coat walks a gravel path through an alpine meadow pushing a pram;
// static side-on camera, tiny push.
export const meta = { dur: 2.8, style: 'day', fov: 32, look: 'flat', shadowSize: 40,
  override: { fog: 0.0012 } };
export async function build({ THREE, world, period, humans, found }) {
  const { scene, camera } = world;
  const val = period.alpine({ seed: 21, peak: 40, valley: 160, road: false });
  scene.add(val); const h = val.userData.h;
  await dressValley({ THREE, world, found }, val, { yaw: 0.6, fog: 0.0012 });
  // gravel path along x
  const path = new THREE.Mesh(new THREE.PlaneGeometry(120, 2.4), new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 1, map: await found.surface(A('tex/bicolour_gravel'), { repeat: [50, 1] }) }));
  path.rotation.x = -Math.PI / 2; path.position.set(0, h(0, 0) + 0.05, 0); scene.add(path);
  path.userData.keepMaterial = true;
  scene.add(await cards(found, FIRS, { count: 420, area: [[-260, 260], [-420, -30]], h: [10, 24], seed: 8, ground: h }));
  scene.add(await cards(found, SHRUBS, { count: 40, area: [[-40, 50], [-16, -4]], h: [0.8, 2.2], seed: 3, ground: h }));
  const pr = await sprite(found, 'pram', { flip: true, rate: 0.6 }); scene.add(pr);
  const w = await humans.human({ body: 'woman', outfit: 'coat', hat: 'cloche', walk: true, upper: 'push', speed: 0.8, coatColor: 0x2b2a2c });
  w.rotation.y = Math.PI / 2; scene.add(w);
  return (t, u) => {
    const x = -3.2 + t * 1.0;                         // walking +x (screen right)
    w.position.set(x, h(x, 0) + 0.05, 0.2);
    pr.position.set(x + 0.86, h(x, 0) + 0.02, 0.2);
    camera.position.set(0.2 + u * 0.3, 1.45, 6.2 - u * 0.3);
    camera.lookAt(0.0 + u * 0.3, 1.05, 0);
    world.aimKey(0, 0, 0);
    return 9;
  };
}
