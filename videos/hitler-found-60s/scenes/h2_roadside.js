import { A, FIRS, SHRUBS, dressValley, cards } from './_found.js';
// 9.2–13.87 s: a fast whip pan lands on a camera hidden low in the roadside bushes; the motorcade streams past,
// a truck and a utility car last, snowy peaks behind.
export const meta = { dur: 4.67, style: 'day', fov: 36, look: 'flat', shadowSize: 90,
  override: { fog: 0.0012 } };
const V = 11;
export async function build({ THREE, world, period, found }) {
  const { scene, camera } = world;
  const val = period.alpine({ seed: 11, peak: 60, valley: 90, road: (x) => 8 * Math.sin(x / 140), roadWidth: 7 });
  val.rotation.y = -Math.PI / 2; scene.add(val);
  const h = (x, z) => val.userData.h(z, -x), rz = (z) => -8 * Math.sin(z / 140);
  await dressValley({ THREE, world, found }, val, { yaw: 2.2, fog: 0.0012 });
  scene.add(await cards(found, FIRS, { count: 900, area: [[-170, 170], [-700, 60]], h: [10, 22], seed: 6, avoid: (x, z) => Math.abs(x - rz(z)) < 12 || (x < 4 && x > -40 && z > 10 && z < 60), ground: h }));
  scene.add(await cards(found, SHRUBS, { count: 120, area: [[-14, 14], [-400, 26]], h: [0.9, 1.8], seed: 3, avoid: (x, z) => Math.abs(x - rz(z)) < 4.8, ground: h }));
  // foreground bushes the camera hides behind (soft, out of focus)
  scene.add(await cards(found, SHRUBS.slice(0, 2), { count: 2, area: [[-6.6, -5.4], [31.0, 31.8]], h: [1.0, 1.2], seed: 2, ground: h }));
  const kinds = [['limo', 0], ['open', -14], ['truck', -28], ['jeep', -41]];
  const cars = kinds.map(([k, off], i) => { const c = period.vintageCar({ kind: k, flags: k === 'limo' ? 0xb5121b : false, speed: V, seed: i + 7 });
    c.rotation.y = -Math.PI / 2; c.userData.off = off; scene.add(c); return c; });
  const cam = new THREE.Vector3(-6.2, 0, 33);
  return (t, u) => {
    cars.forEach((c) => { const z = 16.5 + c.userData.off + V * t; c.position.set(rz(z) + 1.6, h(rz(z), z) + 0.05, z); });
    camera.position.set(cam.x, h(cam.x, cam.z) + 1.1, cam.z);
    // whip pan in (first 0.35 s from far right), then a slow pan following the traffic down the road
    const zt = 4 + u * 12, tgt = new THREE.Vector3(rz(zt) + 0.5, 1.7, zt);
    const whip = 1 - THREE.MathUtils.smoothstep(t, 0, 0.35);
    tgt.add(new THREE.Vector3(-60 * whip * whip, 0, 25 * whip * whip));
    camera.lookAt(tgt);
    world.aimKey(cam.x, 0, cam.z);
    return 40;
  };
}
