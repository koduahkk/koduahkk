// The second test: five people round a table at night. Hands that do things, faces that differ, soft light.
// params: { old: 1 } = the same scene with the engine as it was before (one face, one hand shape, hard light).
import * as C from '../../102-warnings/scenes/_common.js';
const Q = JSON.parse(new URLSearchParams(location.search).get('params') || '{}'), OLD = !!Q.old;
export const meta = { dur: 20, style: 'day', fov: 30, look: 'flat', shadowSize: 5, soft: !OLD, rim: 0.75, rimColor: 0xbfd4ff, blur: 0.9, override: { bg: 0x141a26, sky: null, fog: 0.01, hemi: [0xe2e3e6, 0x857468, 1.75], key: [0xffe0ba, 1.75, [-2.2, 5.2, 2.6]] } };
export async function build({ THREE, world, humans, motion, cam, found }) {
  const { scene, camera } = world, { V, box, lerp } = C, ss = (t, a, b) => C.smooth(t, a, b); world.aimKey(0, 0.9, 0); camera.near = 0.04; camera.updateProjectionMatrix();
  // ---- the room
  scene.add(box(9, 0.1, 8, 0x6a6660, 0, -0.05, 0), box(9, 3.4, 0.12, 0x868b90, 0, 1.7, -3.4), box(0.12, 3.4, 8, 0x7b8288, -4.2, 1.7, 0), box(0.12, 3.4, 8, 0x7b8288, 4.2, 1.7, 0), box(9, 3.4, 0.12, 0x7b8288, 0, 1.7, 5.4), box(0.12, 3.4, 4, 0x7b8288, 4.2, 1.7, 5), box(0.12, 3.4, 4, 0x7b8288, -4.2, 1.7, 5), box(9, 0.14, 0.05, 0x39424f, 0, 0.07, -3.32), box(9, 0.06, 0.05, 0x465265, 0, 1.05, -3.32));
  const win = box(2.6, 1.5, 0.06, 0x2c4468, -1.9, 1.95, -3.32); scene.add(win); for (let i = 0; i < 19; i++) { const s = box(2.6, 0.045, 0.03, 0xb4bfce, -1.9, 1.23 + i * 0.08, -3.25); s.rotation.x = 0.7; scene.add(s); } for (const x of [-3.24, -0.56]) scene.add(box(0.08, 1.62, 0.08, 0x39424f, x, 1.95, -3.27));
  const board = C.canvasTex(1024, 640, (q) => { q.fillStyle = '#c9b48c'; q.fillRect(0, 0, 1024, 640); const R = C.rnd(4); for (let i = 0; i < 15; i++) { q.save(); q.translate(90 + (i % 5) * 205 + R() * 30, 110 + Math.floor(i / 5) * 200); q.rotate((R() - 0.5) * 0.14); q.fillStyle = ['#efe8d6', '#d9dfe4', '#e6d9b8'][i % 3]; q.fillRect(-70, -72, 140, 144); q.fillStyle = '#5a6470'; if (i % 3 === 1) q.fillRect(-56, -58, 112, 84); else for (let k = 0; k < 6; k++) q.fillRect(-54, -54 + k * 19, 60 + R() * 48, 6); q.fillStyle = '#b5342c'; q.beginPath(); q.arc(0, -66, 7, 0, 7); q.fill(); q.restore(); } });
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.55), new THREE.MeshStandardMaterial({ map: board })); bd.position.set(1.75, 1.85, -3.3); scene.add(bd, box(2.62, 0.06, 0.05, 0x5a4632, 1.75, 2.64, -3.3), box(2.62, 0.06, 0.05, 0x5a4632, 1.75, 1.06, -3.3));
  // ---- the table, the map, a lamp
  const TY = 0.9; scene.add(box(2.3, 0.05, 1.15, 0x9a7f66, 0, TY - 0.025, 0)); for (const x of [-1.02, 1.02]) for (const z of [-0.45, 0.45]) scene.add(box(0.07, TY - 0.05, 0.07, 0x6e5a48, x, (TY - 0.05) / 2, z));
  const mt = C.canvasTex(1400, 900, (q) => { q.fillStyle = '#cfc4a4'; q.fillRect(0, 0, 1400, 900); const R = C.rnd(9); q.fillStyle = '#8fb0bd'; q.beginPath(); q.moveTo(0, 230); for (let x = 0; x <= 1400; x += 70) q.lineTo(x, 250 + 80 * Math.sin(x * 0.006) + R() * 26); q.lineTo(1400, 0); q.lineTo(0, 0); q.fill(); q.fillStyle = '#adb684'; for (let i = 0; i < 9; i++) { q.beginPath(); q.ellipse(R() * 1400, 430 + R() * 440, 60 + R() * 90, 40 + R() * 50, R() * 3, 0, 7); q.fill(); } q.strokeStyle = '#8b8268'; q.lineWidth = 7; for (let i = 0; i < 9; i++) { q.beginPath(); q.moveTo(R() * 1400, 340); q.bezierCurveTo(R() * 1400, 500, R() * 1400, 700, R() * 1400, 900); q.stroke(); } q.strokeStyle = '#a99f84'; q.lineWidth = 2; for (let i = 0; i < 1400; i += 100) { q.beginPath(); q.moveTo(i, 0); q.lineTo(i, 900); q.stroke(); q.beginPath(); q.moveTo(0, i); q.lineTo(1400, i); q.stroke(); } q.strokeStyle = '#b5342c'; q.lineWidth = 11; q.beginPath(); q.arc(700, 770, 52, 0, 7); q.stroke(); });
  const map = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.8), new THREE.MeshStandardMaterial({ map: mt })); map.rotation.x = -Math.PI / 2; map.rotation.z = Math.PI; map.position.set(0, TY + 0.003, 0); map.receiveShadow = true; scene.add(map);
  const SPOT = V(0, TY + 0.004, 0.107 * -1 + 0.0);   // the red ring on the map
  { const px = (700 / 1400 - 0.5) * 1.24, py = (0.5 - 770 / 900) * 0.8; SPOT.set(-px, TY + 0.004, py); }
  const things = (c) => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide });
  const mugOf = () => { const g = new THREE.Group(), L = [[0.0, -0.046], [0.036, -0.046], [0.039, -0.04], [0.0395, 0.05], [0.036, 0.05], [0.0355, -0.036], [0, -0.036]].map(([x, y]) => new THREE.Vector2(x, y)), b = new THREE.Mesh(new THREE.LatheGeometry(L, 36), things(0xd8d2c2)), h = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0055, 10, 24, Math.PI), things(0xd8d2c2)), c = new THREE.Mesh(new THREE.CircleGeometry(0.0355, 28), things(0x3a2416)); h.rotation.z = -Math.PI / 2; h.position.x = 0.038; c.rotation.x = -Math.PI / 2; c.position.y = 0.036; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.0399, 0.0399, 0.012, 36, 1, true), things(0x9c3a30)); st.position.y = 0.012; g.add(b, h, c, st); g.traverse((m) => { m.castShadow = true; }); return g; };
  const phoneOf = () => { const g = new THREE.Group(), b = box(0.07, 0.145, 0.009, 0x23272f), s = C.flat(new THREE.PlaneGeometry(0.062, 0.132), 0x9fd0ff); s.position.z = -0.0052; s.rotation.y = Math.PI; g.add(b, s); return g; };
  // ---- the people
  const P = (n, o) => humans.human({ live: true, ...(OLD ? (({ who, sex, age, weight, ...r }) => ({ ...r, hair: sex === 'f' ? 'short' : r.hair }))(o) : o) }), jacket = (j, t, s) => [['t_trousers', { color: t }], ['t_shirt', { color: s, collar: 'open', under: false }], ['t_belt', {}]];
  const [A, B, D, E, F] = await Promise.all([
    P('chief', { sex: 'f', who: 'strong', age: 0.68, weight: 0.25, hair: 'bun', hairColor: 0x7d7a76, seed: 21, clothes: jacket(0, 0x3c434f, 0x7f93a8) }),
    P('officer', { who: 'round', age: 0.55, weight: 1.15, hair: 'receding', beard: 'moustache', hairColor: 0x4a3828, seed: 22, clothes: 'police_shirt' }),
    P('tech', { who: 'boyish', age: 0.05, weight: -0.5, hair: 'quiff', hairColor: 0x6b5138, seed: 23, clothes: 'shirt_tie' }),
    P('detective', { who: 'broad', age: 0.4, weight: 0.2, hair: 'cropped', hairColor: 0x1c1814, skinTint: 0x8f7c70, seed: 24, clothes: 'dress_suit' }),
    P('young', { sex: 'f', who: 'heart', age: 0.2, hair: 'shoulder', hairColor: 0x57402c, skinTint: 0xe6dcd0, seed: 25, clothes: 'police_shirt' })]);
  for (const m of [A, B, D, E, F]) scene.add(m);
  const dir = (y) => (r, u, f) => { const s = Math.sin(y), c = Math.cos(y); return [-r * c + f * s, u, r * s + f * c]; };   // r: his right, u: up, f: ahead
  const W = (m, s, p, o) => m.userData.hands.wrist(s, p, o);
  const head = (m) => m.userData.bones.Head.getWorldPosition(V(0, 0, 0));

  // the chief, at the far side: her finger on the map
  const TAP = 3.5, FIST = 17.2, ya = 0, da = dir(ya), pa = { palm: [0.1, -1, 0.25], fingers: [0.12, -0.42, 0.9] }, lay = (s) => ({ palm: [0, -1, 0.05], fingers: [s === 'r' ? 0.3 : -0.3, -0.1, 1] });
  const tip = (t) => { const hit = Math.max(0, 1 - Math.abs(t - TAP) / 0.1, 1 - Math.abs(t - TAP - 0.42) / 0.1), near = ss(t, 2.7, 3.25); return SPOT.clone().add(V(0, lerp(0.16, 0.035, near) * (1 - hit) + 0.002 + 0.03 * ss(t, 4.3, 5.2), lerp(-0.1, 0, near))); };
  const deskA = (s) => V(s === 'r' ? -0.33 : 0.36, TY + 0.012, -0.4);
  A.position.set(0, 0, -0.82); await motion.actor(A, [{ clip: 'wait', at: 0, from: 1, still: true }], { turn: ya, upright: (t) => [0.8, ya, 0.24 + 0.16 * ss(t, 2.2, 3.1) * (1 - ss(t, 5.8, 6.6))], hips: (t, p) => { p.x = 0; p.z = 0; return p; }, grip: OLD ? 0.28 : undefined,
    hands: [{ side: 'l', to: (t) => W(A, 'l', deskA('l').add(V(0, 0.028 * ss(t, FIST, FIST + 0.4), 0)), lay('l')), pole: da(-1, 0.1, -0.5), palm: lay('l').palm, fingers: lay('l').fingers },
      { side: 'r', to: (t) => W(A, 'r', tip(t), { ...pa, by: 'index' }), k: (t) => 1 - ss(t, 6.0, 6.7), pole: da(1, 0.1, -0.5), palm: pa.palm, fingers: pa.fingers }, { side: 'r', to: (t) => W(A, 'r', deskA('r').add(V(0, 0.028 * ss(t, FIST, FIST + 0.4) + 0.09 * ss(t, 6, 6.35) * (1 - ss(t, 6.4, 6.8)), 0)), lay('r')), k: (t) => ss(t, 6.0, 6.7), pole: da(1, 0.1, -0.5), palm: lay('r').palm, fingers: lay('r').fingers }] });
  // the officer with the mug, on the left
  const yb = 2.05, db = dir(yb), SIP = 8.3; B.position.set(-1.55, 0, 0.12); const B0 = V(-1.55, 0, 0.12), lip = (m, d, o) => head(m).add(V(...d(...o)));
  const cup = (t) => { const low = B0.clone().add(V(...db(0.1, 1.06, 0.42))), k = ss(t, SIP - 0.9, SIP) * (1 - ss(t, 10.1, 11.0)), hi = lip(B, db, [0.02, -0.12, 0.175]); return low.lerp(hi, k).add(V(0, 0.004 * Math.sin(t * 2.1), 0)); }, cupDir = (t) => { const k = ss(t, SIP - 0.7, SIP) * (1 - ss(t, 8.95, 9.3)); return { palm: db(-1, 0.02, 0.35), fingers: db(-0.35, 0.05 + 0.38 * k, 1) }; };
  await motion.actor(B, [{ clip: 'wait2', at: 0, from: 1, still: true }], { turn: yb, grip: OLD ? 0.28 : undefined, upright: () => [0.6, yb, 0.16], hips: (t, p) => { p.x = 0; p.z = 0; return p; }, hands: [{ side: 'r', to: (t) => W(B, 'r', cup(t), { ...cupDir(t), by: 'grip', r: 0.04 }), pole: db(1, -0.8, -0.2), palm: (t) => cupDir(t).palm, fingers: (t) => cupDir(t).fingers }] });
  const mug = mugOf(); B.userData.hands.hold('r', mug, { r: 0.0395, turn: -2.3 });
  // the young man and the phone, on the right
  const yd = -Math.PI / 2 - 0.12, dd = dir(yd), RING = 11.6, GRAB = 12.35, EAR = 13.5, D0 = V(1.52, 0, 0.18), lie = V(0.93, TY + 0.0052, 0.12), gp = { palm: dd(0, -1, 0.1), fingers: dd(-0.05, -0.12, 1) }, ge = { palm: dd(-1, -0.05, 0.12), fingers: dd(-0.1, 0.85, -0.05) };
  const mixD = (t) => { const k = ss(t, GRAB + 0.1, EAR - 0.1), m = (a, b) => a.map((v, i) => lerp(v, b[i], k)); return { palm: m(gp.palm, ge.palm), fingers: m(gp.fingers, ge.fingers) }; };
  const ph = (t) => { const k = ss(t, GRAB + 0.12, EAR), up = lie.clone().add(V(0, 0.13 * (1 - ss(t, RING + 0.15, GRAB - 0.08)), 0)), ear = lip(D, dd, [0.092, -0.02, 0.045]); return up.lerp(ear, k).add(V(...dd(0.12 * Math.sin(Math.PI * k), 0, 0.1 * Math.sin(Math.PI * k)))); };
  D.position.copy(D0); await motion.actor(D, [{ clip: 'wait', at: 0, from: 4, still: true }], { turn: yd, grip: OLD ? 0.28 : undefined, upright: (t) => [0.75, yd, 0.14 + 0.24 * ss(t, RING - 0.2, GRAB - 0.1) * (1 - ss(t, GRAB + 0.2, EAR))], hips: (t, p) => { p.x = 0; p.z = 0; return p; }, hands: [{ side: 'r', to: (t) => W(D, 'r', ph(t), { ...mixD(t), by: 'grip', r: 0.0055 }), k: (t) => ss(t, RING - 0.25, RING + 0.55), pole: dd(0.9, -0.8, -0.1), palm: (t) => mixD(t).palm, fingers: (t) => mixD(t).fingers }, { side: 'l', to: () => W(D, 'l', V(1.0, TY + 0.012, 0.52), { palm: [0, -1, 0], fingers: dd(0.2, 0, 1) }), k: (t) => ss(t, RING - 0.4, GRAB - 0.4) * (1 - ss(t, EAR + 0.4, EAR + 1.3)), pole: dd(-1, 0, -0.3), palm: [0, -1, 0], fingers: dd(0.2, 0, 1) }] });
  const PT = Q.pt ?? 0.75, phone = phoneOf(), phoneT = phoneOf(); scene.add(phoneT); D.userData.hands.hold('r', phone, { r: 0.0055, shape: { index: 0.5, middle: 0.5, ring: 0.54, pinky: 0.58, thumb: 0.45 }, tilt: [0, 0, PT], from: GRAB });
  // the two at the back
  const ye = -0.55, yf = 0.5, dE = dir(ye), dF = dir(yf);
  E.position.set(1.02, 0, -1.12); await motion.actor(E, [{ clip: 'wait2', at: 0, from: 5, still: true }], { turn: ye, grip: OLD ? 0.28 : undefined, upright: () => [0.7, ye, 0.12], hips: (t, p) => { p.x = 0; p.z = 0; return p; }, hands: OLD ? [] : [{ side: 'r', to: () => lip(E, dE, [0.1, -0.29, 0.2]), pole: dE(0.8, -1, 0.1), palm: dE(-0.6, 0.35, -0.8), fingers: dE(-0.55, 0.8, 0.1) }, { side: 'l', to: () => E.position.clone().add(V(...dE(0.06, 1.15, 0.27))), pole: dE(-0.8, -0.8, 0.1), palm: dE(0, -0.1, -1), fingers: dE(1, 0.1, 0.05) }] });
  F.position.set(-0.98, 0, -1.1); await motion.actor(F, [{ clip: 'wait', at: 0, from: 7, still: true }], { turn: yf, grip: OLD ? 0.28 : undefined, upright: () => [0.7, yf, 0.14], hips: (t, p) => { p.x = 0; p.z = 0; return p; } });
  if (OLD) { B.userData.hands.set({ r: null }); D.userData.hands.set({ r: null }); }   // things sit in the palm as before, but the fingers have one shape
  else {
    A.userData.hands.set({ r: [[0, 'relaxed'], [1.9, 'point', 0.5], [6.0, 'desk', 0.5], [FIST, 'fist', 0.45]], l: [[0, 'desk'], [FIST + 0.08, 'fist', 0.45]] }); B.userData.hands.set({ l: 'relaxed' }); D.userData.hands.set({ r: [[0, 'relaxed'], [RING, 'claw', 0.4]], l: [[0, 'relaxed'], [RING - 0.3, 'desk'], [EAR + 0.7, 'tense']] });
    E.userData.hands.set({ r: { index: 0.12, middle: 0.75, ring: 0.85, pinky: 0.9, thumb: 0.15 }, l: 'relaxed' }); F.userData.hands.set({ l: [[0, 'relaxed'], [15.0, 'tense', 0.6]], r: [[0, 'relaxed'], [14.8, 'fist', 0.5]] });
  }
  // ---- eyes and faces
  A.userData.live.set({ look: [[0, SPOT], [4.25, B], [5.7, E], [6.6, SPOT], [11.7, D], [16.9, 'ahead']], mood: [[0, 'focus'], [4.8, 'worried', 0.5], [11.8, 'focus'], [14.6, 'worried', 0.4], [17.3, 'angry', 0.5]] });
  B.userData.live.set({ look: [[0, SPOT], [4.9, A], [7.3, V(-0.7, 0.95, 0.1)], [8.9, A], [11.75, D]], mood: [[0, 'calm'], [8.9, 'worried', 0.4], [14.7, 'shocked', 0.3]] });
  D.userData.live.set({ look: [[0, SPOT], [2.5, A], [RING - 0.35, lie], [12.85, V(-0.5, 1.45, 1.8)], [14.6, V(-0.2, 1.5, 0.6)], [15.4, A]], mood: [[0, 'calm'], [RING, 'focus'], [14.1, 'worried', 0.3], [14.55, 'shocked', 0.22], [16.2, 'afraid', 0.5]], weight: 0 });
  E.userData.live.set({ look: [[0, SPOT], [5.2, A], [11.7, D], [16.1, F], [16.9, A]], mood: [[0, 'focus'], [14.8, 'worried', 0.3]] });
  F.userData.live.set({ look: [[0, SPOT], [3.2, A], [11.8, D], [16.6, A]], mood: [[0, 'calm'], [12.6, 'focus'], [14.9, 'shocked', 0.25], [16.3, 'worried', 0.5]] });
  // ---- the edit
  const h = (m) => () => cam.headOf(m);
  const shots = [
    { at: 0, shot: cam.at([0.9, 1.75, 4.6], [0, 1.18, -0.3], [0.45, 1.68, 3.7], [0, 1.2, -0.3]), fov: 34, shake: 0.25 },
    { at: 2.75, shot: cam.at([0.36, 1.17, 0.2], [0.0, 0.95, -0.27], [0.3, 1.13, 0.14], [0, 0.95, -0.28]), fov: 32, shake: 0.35 },
    { at: 4.45, shot: cam.close(A, { dist: 1.15, angle: 0.4, push: 0.12, drop: 0.07 }), fov: 28, shake: 0.35 },
    { at: 7.0, shot: cam.at([-0.45, 1.3, 0.75], () => cup(7.1).add(V(0, 0.04, 0)), [-0.5, 1.36, 0.72], (t) => cup(Math.min(t, 7.9)).add(V(0, 0.03, 0))), fov: 26, shake: 0.35 },
    { at: 8.35, shot: cam.close(B, { dist: 1.2, angle: -0.5, push: 0.1, drop: 0.08 }), fov: 28, shake: 0.35 },
    { at: 11.25, shot: cam.at([0.42, 1.16, 0.55], lie.clone().add(V(0.05, 0.03, 0)).toArray(), [0.45, 1.15, 0.52], (t) => ph(Math.min(t, GRAB + 0.2)).add(V(0.05, 0.02, 0))), fov: 30, shake: 0.4 },
    { at: 13.0, shot: cam.close(D, { dist: 1.15, angle: -0.42, push: 0.14, drop: 0.08 }), fov: 28, shake: 0.45 },
    { at: 15.0, shot: cam.close(F, { dist: 1.1, angle: 0.35, push: 0.1, drop: 0.07 }), fov: 28, shake: 0.4 },
    { at: 16.05, shot: cam.close(E, { dist: 1.2, angle: -0.35, push: 0.08, drop: 0.12 }), fov: 28, shake: 0.4 },
    { at: 17.05, shot: cam.at([0.62, 1.16, 0.42], [0.2, 0.98, -0.42], [0.55, 1.14, 0.36], [0.2, 0.98, -0.42]), fov: 30, shake: 0.35 },
    { at: 18.3, shot: cam.at([-0.55, 1.5, 2.5], [0, 1.3, -0.7], [-0.4, 1.47, 2.1], [0, 1.32, -0.7]), fov: 32, shake: 0.3 }];
  const all = [A, B, D, E, F], pose = (t) => all.forEach((m) => m.userData.update(t)), run = cam.cuts(camera, shots, { end: 20, warm: pose }), glow = phoneT.children[1].material;
  return (t) => { pose(t); phoneT.visible = t < GRAB; phoneT.position.copy(lie); { const y = V(...dd(0, 0, 0)); phoneT.rotation.set(0, 0, 0); phoneT.rotation.order = 'YXZ'; phoneT.rotation.y = yd; phoneT.rotateX(Math.PI / 2); phoneT.rotateZ(Math.PI / 2 - PT); const buzz = t > 10.9 && t < GRAB - 0.1 && (t * 1.6) % 1 < 0.6; phoneT.position.x += buzz ? 0.0014 * Math.sin(t * 190) : 0; } phone.visible = t >= GRAB; glow.color.set(t > 10.9 ? 0xbfe4ff : 0x2a3340); return run(t); };
}
