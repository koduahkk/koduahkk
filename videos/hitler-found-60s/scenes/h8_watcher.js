import { A, FIRS, SHRUBS, dressValley, cards } from './_found.js';
// 31.4–35.2 s: a man in a dark coat and hat stands on a grassy bank, back to us, watching the motorcade
// cross the valley floor below; slow push past his shoulder.
export const meta = { dur: 3.8, style: 'day', fov: 34, look: 'flat', shadowSize: 90, override: { fog: 0.0012 } };
const V = 9;
export async function build({ THREE, world, period, humans, found }) {
  const { scene, camera } = world;
  const val = period.alpine({ seed: 31, peak: 55, valley: 150, road: (x) => 0, roadWidth: 7 });
  scene.add(val); const h = val.userData.h;
  await dressValley({ THREE, world, found }, val, { yaw: 1.4, fog: 0.0012 });
  scene.add(await cards(found, FIRS, { count: 700, area: [[-320, 320], [-520, -14]], h: [10, 24], seed: 12, ground: h }));
  scene.add(await cards(found, FIRS, { count: 60, area: [[-120, -20], [12, 60]], h: [10, 20], seed: 14, ground: h }));
  scene.add(await cards(found, SHRUBS, { count: 70, area: [[-30, 30], [-8, -4]], h: [0.9, 1.8], seed: 5, ground: h }));
  scene.add(await cards(found, SHRUBS, { count: 14, area: [[-3, 9], [24, 29]], h: [0.7, 1.3], seed: 6, ground: h, avoid: (x, z) => Math.abs(x - 1.9) < 1.2 && z < 28 }));
  const man = await humans.human({ body: 'man', outfit: 'coat', hat: 'fedora', pose: 'stand', coatColor: 0x222328, hatColor: 0x1b1b1e });
  man.position.set(1.9, h(1.9, 25.2) + 0.02, 25.2); man.rotation.y = Math.PI + 0.35; scene.add(man);
  const kinds = [['open', 0], ['limo', -14], ['open', -31], ['truck', -48]];
  const cars = kinds.map(([k, off], i) => { const c = period.vintageCar({ kind: k, flags: k === 'limo' ? 0xb5121b : false, speed: V, seed: i + 3 });
    c.userData.off = off; scene.add(c); return c; });
  return (t, u) => {
    cars.forEach((c) => { const x = -26 + c.userData.off + V * t; c.position.set(x, h(x, 1.6) + 0.05, 1.6); });
    camera.position.set(3.6 - u * 0.5, h(3.6, 29.5) + 2.1, 29.5 - u * 1.2);
    camera.lookAt(-3 + u * 4, 0.6, 0);
    world.aimKey(0, 0, 10);
    return 26;
  };
}
