// physical actions of the cast, shot by shot. SHOTS: caption, seconds, camera [position, look at], people
export const SHOTS = [
  ['cheering, clapping, waving', 3.6, [[0, 1.15, 4.86], [0, 1.0, 0]], [['dan', 'casual', 'm_clap', 0, 0, 0.6, 'happy'], ['rose', 'suit', 'f_cheer', -1.15, 0, 1.4, 'happy'], ['f_casual', 'casual', 'f_wave', 1.15, 0, 0.5, 'happy']]],
  ['laughing', 3.6, [[0, 1.2, 3.95], [0, 1.05, 0]], [['m_blue', 'blue', 'm_laugh_big', -0.6, 0.3, 1.2, 'laugh'], ['rose', 'cardigan', 'f_laugh', 0.6, -0.3, 1, 'laugh']]],
  ['coughing, yawning, stretching', 3.6, [[0, 1.15, 4.71], [0, 1.0, 0]], [['m_worker', 'worker', 'm_cough', -1.15, 0, 0, 'pain'], ['rose', 'casual', 'f_yawn', 0, 0, 1.2, 'tired'], ['dan', 'shirt', 'm_stretch', 1.15, 0, 1.2, 'tired']]],
  ['drinking, taking a photo, reading', 4, [[0, 1.15, 4.71], [0, 1.0, 0]], [['dan', 'suit', 'm_drink', -1.15, 0.1, 2, 'calm', 'cup'], ['f_casual', 'casual', 'f_photo', 0, 0, 2, 'thinking', 'camera'], ['m_doctor', 'doctor', 'm_papers', 1.15, -0.1, 2, 'thinking', 'paper']]],
  ['limping, drunk', 4, [[0, 1.0, 5.02], [0, 0.95, 0]], [['dan', 'soldier', 'm_walk_hurt', -2.2, 1.5708, 1, 'pain'], ['m_casual', 'casual', 'm_walk_drunk', 2.2, -1.5708, 0.5, 'tired', null, -1.4]]],
  ['crouching down, getting up', 4.6, [[0.6, 0.95, 4.1], [0, 0.8, 0]], [['dan', 'vest', 'm_crouch_down', -0.7, 0.5, 0.2, 'determined'], ['rose', 'police', 'f_crouch_up', 0.7, -0.5, -1.4, 'determined']]],
  ['sitting down, standing up', 4.2, [[0.4, 1.15, 4.8], [0, 0.95, 0]], [['rose', 'suit', 'f_sit_down', -0.75, 0.3, 0.6, 'tired', 'chair'], ['dan', 'shirt', 'm_get_up', 0.75, -0.3, -1.5, 'determined', 'chair']]],
  ['climbing', 4, [[2.6, 1.6, 4.1], [0, 1.45, 0]], [['dan', 'worker', 'ladder', 0.35, 0, 2.2, 'effort', 'ladder']]],
  ['hanging, dropping, landing', 4.6, [[2.2, 1.5, 5.02], [0, 1.5, 0]], [['dan', 'casual', 'hang_drop', 0, 0.4, 2.3, 'effort', 'bar']]],
  ['sprinting, braking', 3.2, [[0, 1.0, 5.9], [0, 0.95, 0]], [['rose', 'casual', 'run_stop', -3.1, 1.5708, 0, 'effort']]],
  ['stumbling', 3, [[0.5, 1.0, 4.71], [0, 0.9, 0]], [['dan', 'blue', 'stumble', -2.1, 1.3, 0.8, 'surprised']]],
  ['saying no, shrugging, dusting off', 3.4, [[0, 1.15, 4.71], [0, 1.0, 0]], [['f_suit', 'suit', 'f_listen_no', -1.15, 0, -0.2, 'angry'], ['rose', 'doctor', 'f_shrug', 0, 0, -0.9, 'doubt'], ['dan', 'suit', 'm_dust', 1.15, 0, 0.8, 'calm']]],
];
const at0 = SHOTS.map((s, i) => SHOTS.slice(0, i).reduce((a, b) => a + b[1], 0));
export const meta = { dur: at0.at(-1) + SHOTS.at(-1)[1], style: 'day', fov: 30, look: 'flat', shadowSize: 7, soft: true, rim: 0.6 };
export async function build({ THREE, world, cast, motion }) {
  const { scene, camera } = world, V = (...a) => new THREE.Vector3(...a), groups = [], both = [], A = V(), C = V(), D = V();
  const box = (p, w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
  box(scene, 40, 0.1, 24, 0xa59f93, 0, -0.05, 4); box(scene, 40, 7, 0.2, 0x8f9ba0, 0, 3.5, -4.4); box(scene, 40, 1.1, 0.06, 0x74828a, 0, 0.55, -4.27); box(scene, 40, 0.12, 0.08, 0x5d6468, 0, 0.06, -4.24);
  const cam = () => { const c = new THREE.Group(); scene.add(c); box(c, 0.13, 0.08, 0.045, 0x23262c, 0, 0, 0); box(c, 0.05, 0.02, 0.04, 0x23262c, 0, 0.048, 0); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.05, 24), new THREE.MeshStandardMaterial({ color: 0x3a3f48 })); l.rotation.x = Math.PI / 2; l.position.z = 0.045; l.castShadow = true; c.add(l); return c; };
  for (let i = 0; i < SHOTS.length; i++) { const [, dur, , people] = SHOTS[i], g = new THREE.Group(), T = at0[i], act = []; scene.add(g);
    for (const [who, wear, clip, x, turn, from, feel, prop, z = 0] of people) { const m = await cast.person({ who, wear }); g.add(m); await motion.actor(m, [{ clip, at: T - Math.min(0.2, from), from: Math.max(0, from - 0.2) }], { pos: [x, 0, z], turn });
      m.userData.live.set({ sway: 0.5, mood: [[T - 1, feel]] }); act.push(m); const H = m.userData.hands;
      const pg = new THREE.Group(); pg.position.set(x, 0, z); pg.rotation.y = turn; g.add(pg); const wood = 0x8a5a2e, steel = 0x59636b;
      if (prop === 'cup') { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.031, 0.1, 24), new THREE.MeshStandardMaterial({ color: 0x3f7fb5 })); c.castShadow = true; H.hold('r', c, { r: 0.036, kind: 'bar' }); }
      if (prop === 'camera' || prop === 'paper') { const o = prop === 'camera' ? g.add(cam()) && g.children.at(-1) : box(g, 0.3, 0.21, 0.004, 0xf4f1e8, 0, 0, 0), B = m.userData.bones; both.push({ T, dur, m, o, B, tilt: prop === 'camera' ? 0 : -0.75, up: prop === 'camera' ? -0.03 : 0.03 }); }
      if (prop === 'chair') { const cz = clip === 'f_sit_down' ? -0.45 : 0.0; box(pg, 0.44, 0.045, 0.44, wood, 0, 0.45, cz); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(pg, 0.04, 0.44, 0.04, wood, a * 0.19, 0.22, cz + b * 0.19); for (const a of [-1, 1]) box(pg, 0.04, 0.5, 0.04, wood, a * 0.19, 0.7, cz - 0.21); box(pg, 0.42, 0.2, 0.03, wood, 0, 0.84, cz - 0.21); }
      if (prop === 'ladder') { const L = new THREE.Group(); L.position.set(-0.3, 0, 0.12); L.rotation.z = Math.atan(0.25); pg.add(L); for (const a of [-1, 1]) box(L, 0.06, 3.3, 0.06, steel, 0, 1.65, a * 0.42); for (let k = 1; k <= 10; k++) box(L, 0.04, 0.035, 0.84, steel, 0, k * 0.293, 0); }
      if (prop === 'bar') { box(pg, 1.9, 0.045, 0.045, steel, 0, 2.1, 0.1); for (const a of [-1, 1]) { box(pg, 0.07, 2.16, 0.07, steel, a * 0.95, 1.08, 0.1); box(pg, 0.09, 0.05, 0.9, steel, a * 0.95, 0.025, 0.1); } }
    }
    groups.push({ g, act, T, dur }); }
  return (t) => { let k = 0; while (k < SHOTS.length - 1 && t >= at0[k + 1]) k++; groups.forEach((q, i) => { q.g.visible = i === k; if (i === k) q.act.forEach((m) => m.userData.update(t)); });
    for (const q of both) if (t >= q.T && t < q.T + q.dur) { q.m.updateMatrixWorld(true); q.B.middle_02_r.getWorldPosition(A); q.B.middle_02_l.getWorldPosition(C); q.o.position.copy(A).add(C).multiplyScalar(0.5); q.o.position.y += q.up; D.copy(C).sub(A); q.o.rotation.set(q.tilt, -Math.atan2(D.z, D.x), 0, 'YXZ'); }
    const [p, a] = SHOTS[k][2], u = (t - at0[k]) / SHOTS[k][1]; camera.position.set(p[0] + (u - 0.5) * 0.3, p[1], p[2] - 0.25 * u); camera.lookAt(...a); return camera.position.distanceTo(V(...a)); };
}
