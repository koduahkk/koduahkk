// K (88–98 s, ~9.6 s): a President's study at night, seen from behind: a man in a dark suit at a wide desk, lamp on,
// tall windows behind the desk with the lit lawn outside. No seal, no flags with emblems, no face.
// Found desk, banker's lamp and leather chair (Sketchfab CC BY).
import { A, glow } from './_common.js';
export const meta = { dur: 9.6, style: 'night', fov: 38, look: 'flat', shadowSize: 8 };
export async function build({ THREE, world, found, humans }) {
  const { scene, camera } = world;
  const M = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const soften = (o, k = 1.4) => o.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { m.metalness = 0.05; m.color && m.color.multiplyScalar(k); } });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), M(0x3a3326)); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(3.2, 64), M(0x2a3550)); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.01, 1); scene.add(rug);
  // back wall with three tall windows (dark glass, white frames) and gold curtains
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.4), M(0x9a917c)); wall.position.set(0, 2.2, -5); scene.add(wall);
  for (const x of [-1.9, 0, 1.9]) {
    const w = glow(THREE, new THREE.PlaneGeometry(1.2, 2.7), 0x1a2448); w.position.set(x, 2.05, -4.98); scene.add(w);
    for (const [bw, bh, dx, dy] of [[1.3, 0.08, 0, 1.38], [1.3, 0.08, 0, -1.38], [0.08, 2.8, -0.62, 0], [0.08, 2.8, 0.62, 0], [0.04, 2.7, 0, 0], [1.2, 0.04, 0, 0.45], [1.2, 0.04, 0, -0.45]]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.05), M(0xe6e0d0)); f.position.set(x + dx, 2.05 + dy, -4.95); scene.add(f); }
    for (const side of [-1, 1]) { const cur = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.4, 0.1), M(0x9a7a30)); cur.position.set(x + side * 0.8, 2.0, -4.9); scene.add(cur); }
  }
  const desk = await found.model(A('models/desk/scene.gltf'), { length: 2.2 }); soften(desk, 1.2); desk.position.set(0, 0, -3.2); scene.add(desk);
  const top = new THREE.Box3().setFromObject(desk).max.y;
  const lamp = await found.model(A('models/lamp/scene.gltf'), { height: 0.45 }); soften(lamp); lamp.position.set(0.75, top, -3.35); scene.add(lamp);
  const bulb = new THREE.PointLight(0xffd59a, 5, 6, 1.3); bulb.position.set(0.75, top + 0.35, -3.1); scene.add(bulb);
  const chair = await found.model(A('models/leatherchair/scene.gltf'), { height: 1.2, yaw: Math.PI }); soften(chair, 2.0); chair.position.set(0, 0, -2.45); scene.add(chair);
  const man = await humans.human({ body: 'man', outfit: 'suit', pose: 'sit', seed: 77, hair: 'short', hairColor: 0x2a2420 });
  man.position.set(0, 0.02, -2.5); man.rotation.y = Math.PI; scene.add(man);
  const fill = new THREE.PointLight(0x8aa0ff, 3, 12, 1.2); fill.position.set(0, 3.5, 2); scene.add(fill);
  return (t, u) => { camera.position.set(0.6 - u * 0.5, 1.7, 2.2 - u * 1.4); camera.lookAt(0, 1.15, -3.5); return camera.position.distanceTo(man.position); };
}
