import { A, FIRS, cards, sprite } from './_found.js';
// 37.0–40.4 s: a cut-away of the road: asphalt, gravel bed and soil, a round mine buried just under the surface;
// the limousine's wheels roll in from the left above it. Camera at the cut face, slow push.
export const meta = { dur: 3.4, style: 'day', fov: 32, look: 'flat', shadowSize: 30, override: { fog: 0.004 } };
const V = 3.2;
export async function build({ THREE, world, period, fx, found }) {
  const { scene, camera } = world;
  await found.sky(world, A('sky/alps_field/sky.jpg'), { yaw: 0.4, fog: 0.004 });
  const L = 60, D = 14;
  const layer = async (tex, y0, y1, rep) => {
    const m = new THREE.MeshStandardMaterial({ color: 0xd8d8d8, roughness: 1, map: await found.surface(A('tex/' + tex), { repeat: rep }) });
    const b = new THREE.Mesh(new THREE.BoxGeometry(L, y1 - y0, D), m); b.position.set(0, (y0 + y1) / 2, -D / 2); b.receiveShadow = true;
    scene.add(b); return b;
  };
  await layer('asphalt_02', -0.14, 0, [L / 3, 1]);
  await layer('bicolour_gravel', -0.55, -0.14, [L / 1.2, 0.4]);
  await layer('forest_ground_04', -3.2, -0.55, [L / 3, 1]);
  // meadow beyond the road and firs on it
  const g = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, map: await found.surface(A('tex/alps_meadow'), { repeat: 200 }) }));
  g.rotation.x = -Math.PI / 2; g.position.set(0, -0.02, -D - 400); g.userData.keepMaterial = true; scene.add(g);
  scene.add(await cards(found, FIRS, { count: 160, area: [[-120, 120], [-160, -22]], h: [10, 22], seed: 3 }, 1.3));
  // the mine: squat drum with a ribbed pressure plate, half visible in the cut face
  const olive = new THREE.MeshStandardMaterial({ color: 0x4d5236, roughness: 0.6, metalness: 0.3 });
  const mine = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.14, 40), olive); mine.add(body);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.05, 30), new THREE.MeshStandardMaterial({ color: 0x3c3f2a, roughness: 0.5, metalness: 0.4 }));
  plate.position.y = 0.09; mine.add(plate);
  for (let i = 0; i < 12; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.3), olive); r.rotation.y = i * Math.PI / 6; r.position.y = 0.075; mine.add(r); }
  void mine;  // the 3D mine is replaced by the Remotion cut-away below
  const face = await sprite(found, 'mine'); face.position.set(0.6, 0, 0.01); scene.add(face);
  const car = await sprite(found, 'limo', { rate: 1.2 }); car.position.set(0, 0, -1.0); scene.add(car);
  const ring = { scale: { setScalar() {} }, visible: true };
  return (t, u) => {
    car.position.x = -9.5 + V * t + 2.6;
    ring.scale.setScalar(0.9 + 0.12 * Math.sin(t * 6)); ring.visible = t > 0.6;
    camera.position.set(0.3 + u * 0.2, 0.15, 5.2 - u * 1.0);
    camera.lookAt(0.3, -0.05, -0.6);
    world.aimKey(0, 0, -1);
    return camera.position.distanceTo(mine.position);
  };
}
