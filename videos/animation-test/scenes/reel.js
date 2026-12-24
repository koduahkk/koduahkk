// movement test of the cast, 27 s: walk, run, talk, react, phone, read, sit down, creep, stumble, everybody
export const meta = { dur: 27, style: 'day', fov: 26, look: 'flat', shadowSize: 9, soft: true, rim: 0.6 };
export async function build({ THREE, world, cast, motion, cam }) {
  const { scene, camera } = world, V = (x, y, z) => new THREE.Vector3(x, y, z), all = []; world.aimKey?.(0, 0, 0);
  const box = (w, h, d, c, x, y, z, g = scene) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const P = async (from, to, who, wear, segs, o = {}, live = {}) => { const m = await cast.person({ who, wear, without: o.without }); scene.add(m); await motion.actor(m, segs, { turn: 0, ...o }); m.userData.live.set({ weight: 0, sway: 0, ...live }); m.userData.span = [from, to]; all.push(m); return m; };
  const tile = (n, w, h, base, line, rx, ry) => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 512, 512); g.fillStyle = line; g.fillRect(0, 0, 256, 256); g.fillRect(256, 256, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = 'srgb'; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.userData.keep = true; return new THREE.MeshStandardMaterial({ map: t }); };
  box(40, 0.1, 24, 0xffffff, 0, -0.05, 4).material = tile(0, 40, 24, '#a59f93', '#9d978b', 16, 9.6); box(40, 6, 0.2, 0x8f9ba0, 0, 3, -4.4); box(40, 1.1, 0.06, 0x74828a, 0, 0.55, -4.27);
  // 0 walk
  const w1 = await P(0, 3.2, 'dan', 'police', [{ clip: 'm_walk', at: 0 }], { pos: [-0.45, 0, -3.4] }, { look: [[0, 'ahead'], [1.5, [0.8, 0]]], say: [{ at: 1.7, dur: 1.2, text: 'He went that way' }] });
  const w2 = await P(0, 3.2, 'rose', 'police', [{ clip: 'f_walk', at: 0, from: 0.4 }], { pos: [0.5, 0, -3.3] }, { look: [[0, 'ahead'], [1.9, [-0.7, 0]]], mood: [[0, 'focus']] });
  // 3.2 run
  await P(3.2, 5.8, 'dan', 'soldier', [{ clip: 'm_run', at: 3.2 }], { pos: [-3.8, 0, 0.3], turn: Math.PI / 2 }, { effort: 0.8, mood: [[0, 'effort']] });
  await P(3.2, 5.8, 'rose', 'soldier', [{ clip: 'f_run', at: 3.2, from: 0.3 }], { pos: [-5.2, 0, -0.6], turn: Math.PI / 2 }, { effort: 0.8, mood: [[0, 'focus']] });
  // 5.8 two people talk
  const t1 = await P(5.8, 11.6, 'rose', 'suit', [{ clip: 'f_talk_angry', at: 5.4, from: 0.5 }], { pos: [-0.55, 0, 0], turn: Math.PI / 2 }, { mood: [[0, 'worried'], [7.4, 'angry']], say: [{ at: 6.1, dur: 1.2, text: 'We have to go' }, { at: 7.5, dur: 0.6, text: 'Right now', loud: 1.3 }] });
  const t2 = await P(5.8, 11.6, 'dan', 'suit', [{ clip: 'm_listen', at: 5.4, from: 1 }], { pos: [0.6, 0, 0], turn: -Math.PI / 2 }, { mood: [[0, 'calm'], [8.7, 'shocked', 0.25], [10.4, 'afraid', 0.6]], say: [{ at: 10.3, dur: 0.9, text: 'Oh my god' }] }); t1.userData.live.set({ look: [[0, t2]] }); t2.userData.live.set({ look: [[0, t1], [9.7, [-0.9, 0.1]], [10.3, t1]] });
  // 11.6 phone
  const ph = await P(11.6, 14.6, 'dan', 'casual', [{ clip: 'm_phone_talk', at: 11, from: 2 }], { pos: [0, 0, 0], turn: 0.3 }, { mood: [[0, 'worried']], say: [{ at: 12, dur: 1.9, text: 'No, I saw it myself, all of it' }] }); const phone = box(0.07, 0.145, 0.009, 0x1c1f26, 0, 0, 0); ph.userData.hands.hold('r', phone, { r: 0.012, shape: 'phone' });
  // 14.6 sit down; she reads
  await P(14.6, 18, 'dan', 'shirt', [{ clip: 'm_sit_down', at: 14.6 }, { clip: 'm_sit_think', at: 17.4, blend: 0.4 }], { pos: [0.55, 0, 0.35], turn: -0.25 }, { mood: [[0, 'sad']] });
  await P(14.6, 18, 'rose', 'doctor', [{ clip: 'f_talk_sure', at: 14, from: 1 }], { pos: [-0.65, 0, 0.1], turn: 0.55 }, { mood: [[0, 'calm']], say: [{ at: 15, dur: 2, text: 'You are safe here, take your time' }] });
  const chair = new THREE.Group(); box(0.46, 0.05, 0.44, 0x7a5a3a, 0, 0.44, 0, chair); box(0.46, 0.46, 0.04, 0x7a5a3a, 0, 0.72, -0.24, chair); for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) box(0.04, 0.42, 0.04, 0x5a4028, x, 0.21, z, chair); chair.position.set(0.55 + 0.1, 0, -0.1); chair.rotation.y = -0.25; scene.add(chair); chair.userData.span = [14.6, 18];
  // 18 creep, 20.4 stumble
  await P(18, 20.4, 'dan', 'vest', [{ clip: 'crouch_walk', at: 18 }], { pos: [-0.6, 0, 0], turn: Math.PI / 2 - 0.5 }, { mood: [[0, 'focus']], look: [[0, 'ahead'], [19, [0.6, 0.1]]] });
  await P(20.4, 22.1, 'rose', 'casual', [{ clip: 'stumble', at: 20.4, from: 0.4 }], { pos: [-1.5, 0, 0], turn: Math.PI / 2 - 0.4 }, { mood: [[0, 'afraid']], effort: 0.7 });
  // 23 everybody
  const G = [['dan', 'suit', 'm_idle'], ['rose', 'pilot', 'f_idle'], ['dan', 'soldier', 'm_look_around'], ['rose', 'cardigan', 'f_think'], ['dan', 'doctor', 'm_papers'], ['rose', 'police', 'f_look_around'], ['m_worker', 'suit', 'm_talk'], ['f_pilot', 'casual', 'f_talk']];
  for (const [i, [who, wear, clip]] of G.entries()) await P(22.1, 28, who, wear, [{ clip, at: 21.6, from: i * 0.35, still: true }], { pos: [(i - 3.5) * 0.72, 0, i % 2 ? 0 : -0.55], turn: -(i - 3.5) * 0.07 });
  const span = [...all, chair], pose = (t) => span.forEach((m) => { m.visible = t >= m.userData.span[0] - 1e-4 && t < m.userData.span[1]; if (m.visible) m.userData.update?.(t); }), at = (...a) => cam.at(...a);
  const run = cam.cuts(camera, [
    { at: 0, shot: at([0.5, 1.45, 3.4], [0, 1.15, -1.5], [0.3, 1.5, 3.3], [0, 1.25, 0]), fov: 30 }, { at: 3.2, shot: at([0.6, 0.9, 5.2], [-2.4, 0.95, 0], [0.9, 0.95, 5.0], [3.2, 0.95, 0]), fov: 32 },
    { at: 5.8, shot: at([1.25, 1.58, 1.15], [-0.45, 1.42, 0], [1.15, 1.58, 1.05], [-0.45, 1.44, 0]), fov: 24 }, { at: 8.4, shot: at([-1.1, 1.55, 1.0], [0.5, 1.53, 0], [-0.9, 1.55, 0.85], [0.55, 1.54, 0]), fov: 21 },
    { at: 11.6, shot: at([0.15, 1.55, 2.3], [-0.03, 1.45, 0], [0.1, 1.55, 2.0], [-0.02, 1.48, 0]), fov: 24 }, { at: 14.6, shot: at([-0.2, 1.25, 4.3], [0, 0.9, 0], [-0.1, 1.2, 3.9], [0, 0.88, 0]), fov: 26 },
    { at: 18, shot: at([1.4, 0.95, 3.8], [0, 0.65, 0.2], [1.3, 0.95, 3.6], [0.3, 0.68, 0.4]), fov: 26 }, { at: 20.4, shot: at([1.0, 1.1, 5.4], [-0.6, 0.95, 0], [1.2, 1.1, 5.4], [0.95, 1.0, 0.4]), fov: 28 }, { at: 22.1, shot: at([-0.7, 1.35, 6.8], [0, 0.95, 0], [0.7, 1.35, 6.4], [0, 0.98, 0]), fov: 27 },
  ], { end: 27, warm: pose });
  return (t) => { pose(t); return run(t) ?? 4; };
}
