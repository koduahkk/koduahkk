import { A, FIRS, SHRUBS, dressValley, cards } from './_found.js';
// 49.6–52.0 s: the black limousine stands on a mountain road under snowy peaks; the camera arcs round it and the
// body turns to an x-ray: thick armour plate and glass light up.
export const meta = { dur: 2.4, style: 'day', fov: 34, look: 'flat', shadowSize: 40, override: { fog: 0.0012 } };
export async function build({ THREE, world, period, fx, found }) {
  const { scene, camera } = world;
  const val = period.alpine({ seed: 41, peak: 50, valley: 120, road: (x) => 0, roadWidth: 7 });
  scene.add(val); const h = val.userData.h;
  await dressValley({ THREE, world, found }, val, { sky: 'pizzo_pernice', yaw: 0.9, fog: 0.0012 });
  scene.add(await cards(found, FIRS, { count: 300, area: [[-200, 200], [-300, -12]], h: [10, 22], seed: 21, ground: h }));
  scene.add(await cards(found, SHRUBS, { count: 30, area: [[-20, 20], [-7, -4.5]], h: [0.8, 1.6], seed: 2, ground: h }));
  const limo = period.vintageCar({ kind: 'limo', flags: 0xb5121b, seed: 2 }); limo.position.set(0, h(0, 1.6) + 0.05, 1.6); scene.add(limo);
  const ghost = period.vintageCar({ kind: 'limo', flags: false, passengers: false, seed: 2 });
  ghost.position.copy(limo.position); ghost.scale.setScalar(1.004); fx.xray(ghost, { color: 0x2f7dff, edge: 0xcfe6ff, wire: 0.18 });
  ghost.traverse((o) => { o.userData.keepMaterial = true; }); ghost.visible = false; scene.add(ghost);
  return (t, u) => {
    const a = 0.65 - u * 0.5;
    camera.position.set(Math.sin(a) * 9, h(0, 1.6) + 1.4, 1.6 + Math.cos(a) * 9);
    camera.lookAt(0, 1.0, 1.6);
    const x = t > 1.1; ghost.visible = x; limo.visible = !x || Math.floor(t * 30) % 4 === 0 && t < 1.25;
    world.aimKey(0, 0, 0);
    return 9;
  };
}
