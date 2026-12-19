// H (~4.5 s): on the way out, at night. A car stopped on the verge of a motorway beside a wood; a man in a leather
// jacket carries a rubbish bag from the car into the trees, where more bags already lie. Traffic passes behind.
import { A, binBag, forest } from './_common.js';
export const meta = { dur: 4.5, style: 'night', fov: 30, look: 'flat', shadowSize: 10 };
export async function build({ THREE, world, props, period, humans, found, params }) {
  const { scene, camera } = world;
  const M = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(160, 80), M(0x2c3a2c)); grass.rotation.x = -Math.PI / 2; grass.position.z = -20; scene.add(grass);
  // motorway along x in front of the verge (carriageways at z 3.5..17), dashed lane lines, lit by tall lamps
  const road = new THREE.Mesh(new THREE.PlaneGeometry(160, 14), M(0x2e3034, 0.8)); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, 10); scene.add(road);
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(160, 0.15), new THREE.MeshBasicMaterial({ color: 0xd8dadc })); edge.userData.keepMaterial = true; edge.rotation.x = -Math.PI / 2; edge.position.set(0, 0.02, 3.3); scene.add(edge);
  for (let i = -25; i < 25; i++) for (const z of [6.8, 13.6]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.12), new THREE.MeshBasicMaterial({ color: 0xbfc2c4 })); d.userData.keepMaterial = true; d.rotation.x = -Math.PI / 2; d.position.set(i * 7, 0.02, z); scene.add(d); }
  const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(160, 3), M(0x4e5052, 0.85)); shoulder.rotation.x = -Math.PI / 2; shoulder.position.set(0, 0.012, 1.8); scene.add(shoulder);
  // the wood behind the verge
  // found pines (Sketchfab, CC BY 4.0) scattered along the verge
  const trees = await forest(THREE, found, A(`models/${params.tree || 'pines3'}/scene.gltf`), { count: 170, area: [[-40, 40], [-34, -4.2]], h: [8, 14], seed: 4, tint: 0x5a8098 }); scene.add(trees);
  // a dark saloon on the hard shoulder, lights on (shaped body: bonnet, cabin with sloped screens, boot)
  // found model: a plain late-80s saloon (Sketchfab, CC BY 4.0), plates and badges hidden, repainted dark blue-grey.
  // Turned so its headlights face +x; glowing lamp caps added on top of its own lights for the night.
  const car = new THREE.Group();
  const sedan = await found.model(A('models/sedan/scene.gltf'), { length: 4.6, hide: 'Numberplate|Badges|bd002', paint: { Bodymat: 0x3e4658 } });
  sedan.updateMatrixWorld(true); let hx = 0; sedan.traverse((o) => { if (o.isMesh && /Headlights_UCB/.test(o.name)) hx = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).x; });
  if (hx < 0) sedan.rotation.y += Math.PI;
  car.add(sedan);
  // glowing caps over the model's own head and brake lamps (unlit so they read as lights at night)
  car.updateMatrixWorld(true);
  sedan.traverse((o) => { if (!o.isMesh || !/Headlights_UCB|Brakelights/.test(o.name)) return;
    const bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const head = /Headlights/.test(o.name);
    const g = new THREE.Mesh(new THREE.BoxGeometry(sz.x + 0.03, sz.y + 0.02, sz.z + 0.02), new THREE.MeshBasicMaterial({ color: head ? 0xfff4d8 : 0xff2a1a }));
    g.userData.keepMaterial = true; g.position.copy(c); car.add(g); });
  car.position.set(-3.2, 0, 1.6); scene.add(car);
  const head = new THREE.SpotLight(0xfff2d0, 40, 30, 0.45, 0.5, 1.4); head.position.set(-0.9, 0.7, 1.6); head.target.position.set(10, 0, 1.0); scene.add(head, head.target);
  // tall motorway lamps
  for (const x of [-16, 4]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 11, 8), M(0x6a6e74)); pole.position.set(x, 5.5, 3.0); scene.add(pole);
    const L = new THREE.SpotLight(0xffc98a, 160, 40, 0.8, 0.6, 1.5); L.position.set(x, 11, 4); L.target.position.set(x, 0, 2); scene.add(L, L.target); }
  // bags already dumped at the tree line
  // bags already dumped at the tree line: found model of tied plastic sacks (Sketchfab, CC BY 4.0), the clean three
  const dumped = await found.model(A('models/bags/scene.gltf'), { length: 2.4, hide: 'Dirt' });
  dumped.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { m.metalness = 0; m.color && m.color.multiplyScalar(1.6); } });
  dumped.position.set(0.7, 0, -3.9); dumped.rotation.y = 0.3; scene.add(dumped);
  // the man with a bag
  const man = await humans.human({ body: 'man', clothes: 'leather', hair: 'short', hairColor: 0x2a2018, walk: true, speed: 0.9, seed: 52 });
  scene.add(man);
  const bag = binBag(THREE, { s: 0.7, seed: 9 }); scene.add(bag);
  const grip = man.userData.bones.middle_01_r;
  // passing traffic: pairs of headlights (near lanes) and tail lights (far lanes) sliding past
  const cars = [];
  for (let i = 0; i < 4; i++) { const c = new THREE.Group(); for (const dz of [-0.65, 0.65]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff3a2a : 0xfff2d0 })); l.userData.keepMaterial = true; l.position.set(0, 0.7, dz); c.add(l); } scene.add(c); cars.push(c); }
  return (t, u) => {
    const a = new THREE.Vector3(-1.0, 0, 1.2), b = new THREE.Vector3(0.9, 0, -3.2);
    man.position.lerpVectors(a, b, Math.min(1, t / 4.5)); man.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    man.userData.update(t); man.updateWorldMatrix(true, true);
    bag.position.copy(grip.getWorldPosition(new THREE.Vector3())); bag.position.y -= 0.55;
    cars.forEach((c, i) => { const dir = i % 2 ? 1 : -1; c.position.set(((t * 28 + i * 47) % 140 - 70) * dir, 0, i % 2 ? 14.5 : 8.5); });
    camera.position.set(4.2 - u * 0.9, 1.6, 9.5 - u * 1.0); camera.lookAt(-0.6, 0.95, -1.5);
    world.aimKey(0, 0, 0);
    return camera.position.distanceTo(man.position);
  };
}
