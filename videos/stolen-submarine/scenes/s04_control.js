// The control room: two men braced on the steel door, others feeding papers into the burn bag, alarm light turning.
import * as C from './_common.js';
export const meta = { dur: 7, style: 'indoor', fov: 42, look: 'flat', shadowSize: 14, override: { hemi: [0xdfe8dc, 0x30383a, 1.35] } };
export async function build({ THREE, world, found, fx, humans, props }) {
  const { scene, camera } = world, { V, box, smooth } = C, wall = 0x8fa096;
  scene.add(box(9, 0.1, 7, 0x4d5450, 0, -0.05, 0), box(9, 0.1, 7, 0x9aa39c, 0, 2.75, 0), box(9, 2.8, 0.12, wall, 0, 1.35, -3.5), box(0.12, 2.8, 7, wall, 4.5, 1.35, 0));
  // left bulkhead with the steel door (at x = -3.6), frame, dogs and wheel
  scene.add(box(0.14, 2.8, 2.6, wall, -3.7, 1.35, -2.2), box(0.14, 2.8, 2.9, wall, -3.7, 1.35, 1.9), box(0.14, 0.7, 1.4, wall, -3.7, 2.4, -0.2));
  const door = new THREE.Group(); door.add(box(0.1, 1.95, 1.05, 0x5f6f68), box(0.06, 1.6, 0.7, 0x54635d, 0.05)); const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 8, 28), new THREE.MeshStandardMaterial({ color: 0xb23a2a })); wheel.rotation.y = Math.PI / 2; wheel.position.x = 0.15; door.add(wheel); for (const r of [0, 1.05, 2.1]) { const s = box(0.02, 0.32, 0.02, 0xb23a2a, 0.15); s.rotation.x = r; door.add(s); }
  door.position.set(-3.66, 1.05, -0.2); scene.add(door); const fr = 0xc8a13a; scene.add(box(0.2, 0.1, 1.3, fr, -3.66, 2.08, -0.2), box(0.2, 2.1, 0.1, fr, -3.66, 1.0, -0.85), box(0.2, 2.1, 0.1, fr, -3.66, 1.0, 0.45));
  // consoles along the back wall, tape machines, a table with the burn bag
  const con = await found.model(C.M('reactorpanel'), { length: 4.6 }); con.position.set(0.6, 0, -2.75); con.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { m.metalness = 0; m.color.multiplyScalar(2.2); } }); scene.add(con);
  for (const [x, z, r] of [[3.9, -2.9, -Math.PI / 2], [3.9, -2.2, -Math.PI / 2]]) for (const y of [0.02, 0.98]) { const m = await found.model(C.M('tape'), { height: 0.93, yaw: Math.PI }); m.position.set(4.1, y, z); m.traverse((o) => { if (o.isMesh) for (const q of [].concat(o.material)) { q.metalness = 0; q.color.multiplyScalar(1.8); } }); scene.add(m); }
  for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 9, 10).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: [0x7d8a84, 0xb23a2a, 0x7d8a84, 0xc8a13a, 0x7d8a84][i] })); p.position.set(0, 2.55 - (i % 2) * 0.1, -3.3 + i * 0.12); scene.add(p); }
  scene.add(box(1.7, 0.05, 0.85, 0x6f7a74, 1.35, 0.8, 0.2)); for (const [a, b] of [[0.6, -0.1], [2.1, -0.1], [0.6, 0.55], [2.1, 0.55]]) scene.add(box(0.05, 0.8, 0.05, 0x4a524e, a, 0.4, b));
  const R = C.rnd(8); for (let i = 0; i < 26; i++) { const p = box(0.21, 0.004, 0.29, 0xefe9d8, 1.0 + R() * 0.85, 0.83 + i * 0.002, 0.0 + R() * 0.45); p.rotation.y = R() * 0.9; scene.add(p); }
  for (let i = 0; i < 4; i++) scene.add(box(0.36, 0.09, 0.28, [0x9a3a2e, 0x35506b, 0x9a3a2e, 0x6b6a45][i], 2.0, 0.87 + i * 0.09, 0.2));
  const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.23, 0.72, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0xc9a86a, side: THREE.DoubleSide })); bag.position.set(0.12, 0.36, 0.25); scene.add(bag); const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.262, 0.255, 0.12, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0xb23a2a, side: THREE.DoubleSide })); stripe.position.set(0.12, 0.45, 0.25); scene.add(stripe);
  // the bulkheads: frames, a clock, cable trays, switch boxes, a chart of the site, chairs
  for (const x of [-3.0, -1.9, 3.3]) scene.add(box(0.12, 2.8, 0.14, 0x74857b, x, 1.35, -3.4)); scene.add(box(9, 0.16, 0.05, 0x5f7268, 0, 0.1, -3.42), box(0.06, 0.16, 7, 0x5f7268, -3.6, 0.1, -3.2));
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 32).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf0ecdc })); clock.position.set(-0.7, 2.12, -3.4); scene.add(clock, box(0.015, 0.14, 0.02, 0x111111, -0.7, 2.18, -3.37), box(0.1, 0.015, 0.02, 0x111111, -0.66, 2.12, -3.37));
  for (const [x, y, w, h, c] of [[-2.5, 1.55, 0.5, 0.7, 0xb9b39a], [-2.45, 0.85, 0.6, 0.4, 0x8b9a92], [-1.4, 1.75, 0.55, 0.4, 0xb9b39a], [2.9, 1.9, 0.5, 0.6, 0xb9b39a]]) { scene.add(box(w, h, 0.14, c, x, y, -3.38)); for (let i = 0; i < 3; i++) scene.add(box(0.05, 0.05, 0.03, [0xb23a2a, 0x3a7a4a, 0xc8a13a][i], x - 0.14 + i * 0.14, y + 0.1, -3.3)); }
  scene.add(box(1.5, 0.85, 0.02, 0xd9e2dc, 0.75, 1.85, -3.42)); for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.06 + i * 0.075, 0.006, 6, 40), new THREE.MeshStandardMaterial({ color: 0x3f6f86 })); c.scale.x = 1.7; c.position.set(0.85, 1.83, -3.4); scene.add(c); } scene.add(box(0.05, 0.05, 0.02, 0xc0281c, 0.85, 1.83, -3.39));
  // people
  const brace = { ...humans.POSES.push, spine: [0, 1, 0.42], neck: [0, 1, 0.1], upperarm_l: [0.2, -0.1, 0.95], lowerarm_l: [0.0, 0.25, 0.95], hand_l: [0, 1, 0.35], upperarm_r: [-0.2, -0.1, 0.95], lowerarm_r: [0, 0.25, 0.95], hand_r: [0, 1, 0.35], thigh_l: [0.03, -1, 0.42], calf_l: [0, -1, -0.12], thigh_r: [-0.05, -1, -0.42], calf_r: [0, -1, -0.5], foot_r: [0, -0.8, 0.8], grip: 0.05 };
  const kit = (s, t) => [['shirt', { color: s }], ['trousers', { color: t }]];
  const mk = async (clothes, seed, x, z, ry, pose, extra = {}) => { const h = await humans.human({ outfit: 'casual', clothes, seed, pose, ...extra }); h.position.set(x, 0, z); h.rotation.y = ry; scene.add(h); return h; };
  const a = await mk(kit(0x4f7590, 0x3c4a58), 12, -2.72, -0.42, -Math.PI / 2, 'stand', { colours: { shirt: 0x5d7f95, trousers: 0x3c4a58 } }), b = await mk(kit(0xb8803c, 0x4a4438), 25, -2.74, 0.12, -Math.PI / 2 - 0.08, 'stand', { beard: 'full', colours: { shirt: 0xc08a48, vest: 0x6a4a34, trousers: 0x4a4438 } });
  const c = await mk(kit(0x9a4a3a, 0x46525c), 38, 0.72, 0.78, 2.75, 'stand', { colours: { shirt: 0x9a4a3a, trousers: 0x46525c } }), d = await mk('gentleman', 51, 2.0, -1.0, 0.25, 'stand', { hair: 'short', colours: { shirt: 0xdedacb, trousers: 0x5a5244 } });
  const reach = { ...humans.POSES.push, spine: [0, 1, 0.3], neck: [0, 1, 0.45], grip: 0.6 }, drop = { ...reach, upperarm_l: [-0.2, -0.85, 0.5], lowerarm_l: [-0.45, -0.5, 0.75], upperarm_r: [-0.4, -0.85, 0.35], lowerarm_r: [-0.5, -0.6, 0.6] };
  const sheet = box(0.21, 0.02, 0.29, 0xefe9d8); scene.add(sheet);
  const al = new THREE.PointLight(0xff3020, 6, 9, 1.4); al.position.set(-3.2, 2.45, -0.2); scene.add(al); const lampM = C.glow(0xff3a28, 0.08); lampM.position.set(-3.5, 2.35, -0.2); scene.add(lampM);
  const key = new THREE.PointLight(0xfff0d2, 5, 12, 1.2); key.position.set(0.8, 2.55, 1.6); key.castShadow = true; scene.add(key);
  return (t) => {
    const hit = [2.2, 3.7, 5.2].reduce((s, x) => s + (t > x ? Math.exp(-(t - x) * 9) : 0), 0); // someone tries the door
    door.position.x = -3.66 + hit * 0.05; const kb = smooth(t, 0.2, 1.3);
    a.userData.setPose(humans.mixPose('stand', brace, kb)); b.userData.setPose(humans.mixPose('stand', brace, smooth(t, 0.5, 1.6))); a.position.x = -2.72 + hit * 0.05; b.position.x = -2.74 + hit * 0.05;
    const q = 0.5 - 0.5 * Math.cos(t * 2.6); c.userData.setPose(humans.mixPose(reach, drop, q)); d.userData.setPose(humans.mixPose(reach, 'push', 0.5 + 0.5 * Math.sin(t * 2.1)));
    const f = (t * 2.6 / (Math.PI * 2)) % 1; sheet.visible = f > 0.5 && f < 0.75; sheet.position.set(0.14, 0.95 - (f - 0.5) * 2.2, 0.25); sheet.rotation.z = f * 5;
    al.intensity = 1 + 5 * Math.max(0, Math.sin(t * 5.2)); wheel.rotation.x = 0;
    camera.position.set(2.0 - t * 0.14, 1.75, 4.1 - t * 0.12); camera.lookAt(-1.05 - t * 0.09, 1.1, -0.5); fx.handheld(camera, t, 1.6 + hit * 6); return 4;
  };
}
