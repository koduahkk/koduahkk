// 0–9.2 s: a motorcade comes down a wet alpine valley road toward a low roadside camera; the lead open car
// passes, then the camera picks up speed and tracks alongside the black limousine (nose screen-left).
export const meta = { dur: 9.2, style: 'day', fov: 40, look: 'flat', shadowSize: 90,
  override: { fog: 0.0012 } };

const V = 10; // convoy speed m/s (+z, toward camera)
import { A, FIRS, SHRUBS, dressValley, cards } from './_found.js';
export async function build({ THREE, world, period, fx, found }) {
  const { scene, camera } = world;
  const road = (z) => 0;  // straight road along z at x = 0 (the valley helper winds along x, so we rotate it)
  const val = period.alpine({ seed: 11, peak: 60, valley: 90, road: (x) => 8 * Math.sin(x / 140), roadWidth: 7 });
  val.rotation.y = -Math.PI / 2; scene.add(val); // valley axis now along z
  const h = (x, z) => val.userData.h(z, -x);       // ground height in world coords after the rotation
  const rz = (z) => -8 * Math.sin(z / 140);        // road centre x at world z
  await dressValley({ THREE, world, found }, val, { yaw: 0.0, fog: 0.0012 });
  // found photoscanned firs (Poly Haven) as cards, and real shrubs along the verges
  scene.add(await cards(found, FIRS, { count: 900, area: [[-170, 170], [-700, 90]], h: [10, 24], seed: 4,
    avoid: (x, z) => Math.abs(x - rz(z)) < 12 || (Math.abs(x - 6) < 10 && z > -10), ground: h }));
  scene.add(await cards(found, SHRUBS, { count: 160, area: [[-14, 14], [-500, 80]], h: [0.9, 2.0], seed: 9,
    avoid: (x, z) => Math.abs(x - rz(z)) < 4.8 || (Math.abs(x - 6) < 3 && z > 20), ground: h }));
  scene.add(period.birds({ from: [-40, 55, -120], dir: [1, 0.1, 0.3], speed: 7, count: 4, size: 1.1 }));
  // the motorcade: lead open car, limousine, second open car, truck
  const kinds = [['open', 0], ['limo', -13], ['open', -32], ['truck', -51], ['jeep', -70]];
  const cars = kinds.map(([k, off], i) => {
    const c = period.vintageCar({ kind: k, flags: k === 'limo' || i === 0 ? 0xb5121b : false, speed: V, seed: i });
    c.rotation.y = -Math.PI / 2; c.userData.off = off; scene.add(c); return c;
  });
  const limo = cars[1];
  // camera speed profile: still, ramps up to the convoy's speed to track the limo, then eases off so it pulls away
  const vcam = (t) => V * (THREE.MathUtils.smoothstep(t, 3.1, 4.9) - 0.65 * THREE.MathUtils.smoothstep(t, 7.6, 9.2));
  const zcam = (t) => { let z = 0; const n = 200, dt = t / n; for (let i = 0; i < n; i++) z += vcam((i + 0.5) * dt) * dt; return z; };
  const Z0 = 40;           // where the camera starts (z)
  const zc5 = Z0 + zcam(5.4), lead = zc5 - 0.6 + 120 + 13 - V * 5.4; // place the limo beside the camera at t=5.4
  const look = new THREE.Vector3();
  return (t, u) => {
    cars.forEach((c) => { const z = -120 + lead + c.userData.off + V * t; c.position.set(rz(z) + 1.6, h(rz(z), z) + 0.05, z); });
    const zc = Z0 + zcam(t);
    const side = 6.2 + 3.6 * THREE.MathUtils.smoothstep(t, 2.8, 5.0); // drift out so the whole car fits
    camera.position.set(rz(zc) + side, h(rz(zc) + side, zc) + 1.6, zc);
    const far = new THREE.Vector3(rz(-200), 8, -200);
    const lp = limo.position.clone().add(new THREE.Vector3(0, 2.2, 0));
    look.copy(far).lerp(lp, THREE.MathUtils.smoothstep(t, 2.6, 4.8));
    camera.lookAt(look);
    world.aimKey(camera.position.x, 0, camera.position.z);
    return camera.position.distanceTo(look);
  };
}
