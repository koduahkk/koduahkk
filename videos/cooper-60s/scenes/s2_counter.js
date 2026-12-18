import { tex } from './_common.js';
// B (8.6 s): Portland airport, the afternoon before Thanksgiving. A quiet man in a dark suit and raincoat, briefcase in
// hand, stands at the ticket counter; a departures board behind the agent; rain on the tall windows. Seen from behind.
export const meta = { dur: 8.4, style: 'indoor', fov: 38, look: 'flat', shadowSize: 14, override: { fog: 0.02 } };
export async function build({ THREE, world, humans, found, fx }) {
  const { scene, camera } = world;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.MeshStandardMaterial({ color: 0xcfc6b6, roughness: 0.5, map: await tex(found, 'tex/terrazzo_tiles', 8) }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.keepMaterial = true; scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 6), new THREE.MeshStandardMaterial({ color: 0x8c7a62, roughness: 0.9 }));
  wall.position.set(0, 3, -2.6); scene.add(wall);
  // wood-panel band and the counter (formica top, teak front)
  const teak = new THREE.MeshStandardMaterial({ color: 0x4a3426, roughness: 0.7 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(7, 1.05, 0.7), teak); counter.position.set(0, 0.525, -0.9); scene.add(counter);
  const top = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.05, 0.8), new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.4 })); top.position.set(0, 1.07, -0.9); scene.add(top);
  for (const x of [-2.3, 0, 2.3]) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.0, 0.02), new THREE.MeshStandardMaterial({ color: 0x3a2818 })); d.position.set(x, 0.5, -0.54); scene.add(d); }
  // departures board: black slats, white letters (flight 305 to Seattle left at 2:50 pm)
  const board = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.5, 0.08), new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.6 })); board.position.set(0.6, 3.05, -2.52); scene.add(board);
  const put = (s, x, y, c = '#f2f2ee') => { const t = fx.textPlane(s, { color: c, height: 0.2, weight: 500 }); t.geometry.translate(t.geometry.parameters.width / 2, 0, 0); t.position.set(x, y, -2.47); scene.add(t); };
  put('DEPARTURES', -1.2, 3.6, '#f0c040');
  [['305', 'SEATTLE', '2:50'], ['417', 'SPOKANE', '3:20'], ['22', 'SAN FRANCISCO', '3:45'], ['618', 'BOISE', '4:05']].forEach(([f, c, tm], i) => {
    const y = 3.33 - i * 0.27; put(f, -1.2, y); put(c, -0.55, y); put(tm, 1.05, y); });
  // wall clock: twenty past two
  const clock = new THREE.Group(); clock.position.set(-2.6, 3.3, -2.5); scene.add(clock);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshStandardMaterial({ color: 0xf2efe6 })); clock.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 8, 40), new THREE.MeshStandardMaterial({ color: 0x222222 })); clock.add(rim);
  const hand = (len, w, ang) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.01), new THREE.MeshBasicMaterial({ color: 0x111111 })); m.geometry.translate(0, len / 2, 0); m.position.z = 0.02; m.rotation.z = -ang; m.userData.keepMaterial = true; clock.add(m); };
  hand(0.24, 0.035, (2 + 20 / 60) / 12 * Math.PI * 2); hand(0.34, 0.022, 20 / 60 * Math.PI * 2);
  for (let i = 0; i < 12; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.01), new THREE.MeshBasicMaterial({ color: 0x111111 })); k.userData.keepMaterial = true; const a = i / 12 * Math.PI * 2; k.position.set(Math.sin(a) * 0.35, Math.cos(a) * 0.35, 0.015); k.rotation.z = -a; clock.add(k); }
  // tall windows on the left with grey rainy daylight
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4.2), new THREE.MeshBasicMaterial({ color: 0x8d99a6 })); w.userData.keepMaterial = true;
    w.position.set(-4.6, 2.3, 0.2 - i * 1.9 + 1.5); w.rotation.y = Math.PI / 2; scene.add(w);
  }
  const mull = new THREE.MeshStandardMaterial({ color: 0x2a2a2c });
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4.4, 0.12), mull); m.position.set(-4.58, 2.3, 2.45 - i * 1.9); scene.add(m); }
  const lamp = new THREE.PointLight(0xfff0d8, 6, 10, 2); lamp.position.set(0.5, 3.2, 1); scene.add(lamp);
  // agent behind the counter, the man in front with a briefcase
  const agent = await humans.human({ body: 'man', clothes: 'suit', colours: { jacket: 0x2c3a5a, trousers: 0x2c3a5a }, hairColor: 0x5a4430, pose: 'stand', seed: 8 });
  agent.position.set(0.35, 0, -1.65); scene.add(agent);
  const man = await humans.human({ body: 'man', clothes: 'coat', colours: { jacket: 0x8a7a5c, skirt: 0x8a7a5c, trousers: 0x23252b, shirt: 0xe8e8e4, collar: 0xe8e8e4 },
    hairColor: 0x1c1712, pose: 'stand', seed: 3 });
  man.rotation.y = Math.PI; man.position.set(0.25, 0, 0.0); scene.add(man);
  const p1 = await humans.human({ body: 'woman', clothes: 'blouse_skirt', colours: { skirt: 0x5a3a2a }, walk: true, speed: 0.8, seed: 11 });
  p1.rotation.y = Math.PI * 0.95; scene.add(p1);
  const caseM = new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: 0.5 });
  const brief = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.32, 0.1), caseM); b.position.y = -0.18; brief.add(b);
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), caseM); brief.add(h); scene.add(brief);
  const grip = man.userData.bones.middle_01_r;
  // rain running down the windows: streaks in a thin box just outside the glass
  const rain = fx.rain({ count: 4000, size: [0.3, 4.4, 8], centre: [-4.5, 2.3, -1], speed: 2.5, wind: [0, 0], len: 0.18, color: 0xeef3f8, opacity: 0.7 });
  scene.add(rain);
  return (t, u) => {
    man.userData.update(t); man.updateWorldMatrix(true, true);
    brief.position.copy(grip.getWorldPosition(new THREE.Vector3())); brief.rotation.y = Math.PI;
    rain.update(t);
    p1.position.set(-3.4, 0, 3.0 - t * 0.9);
    camera.position.set(2.6 - u * 0.6, 1.85, 6.2 - u * 1.2);
    camera.lookAt(-0.6, 1.9, -1.5);
    world.aimKey(0, 1.5, -1);
    return 4;
  };
}
