// every feeling, one after another without a cut: he and she. 2.6 s each, order in LIST (the captions are made from it by acting.sh)
export const LIST = ['calm', 'happy', 'laugh', 'proud', 'surprised', 'shocked', 'worried', 'afraid', 'terrified', 'sad', 'crying', 'angry', 'furious', 'disgusted', 'doubt', 'thinking', 'determined', 'tired', 'pain', 'relief'];
export const STEP = 2.6; const FROM = { scared: 5.2, m_yawn: 1.6, f_yawn: 1.6, m_laugh: 0.6, f_laugh: 0.6, m_talk_angry: 1, f_talk_angry: 1, m_think: 1.6, f_think: 1.6, m_touch_face: 1.2, m_shrug: 0, f_shrug: 0 };
export const meta = { dur: LIST.length * STEP, style: 'day', fov: 26, look: 'flat', shadowSize: 6, soft: true, rim: 0.6 };
export async function build({ THREE, world, cast, motion, params }) {
  const { scene, camera } = world, M = []; world.aimKey?.(0, 0, 0); const mat = (c) => new THREE.MeshStandardMaterial({ color: c }), box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); };
  box(40, 0.1, 24, 0xa59f93, 0, -0.05, 4); box(40, 6, 0.2, 0x8a979e, 0, 3, -3.2);
  for (const [who, sex, x, wear] of [['dan', 'm', -0.42, params.m || 'blue'], ['rose', 'f', 0.42, params.f || 'cardigan']]) { const m = await cast.person({ who, wear }); scene.add(m); const turn = -x * 0.45;
    await motion.actor(m, LIST.map((f, i) => { let clip = cast.clipFor(f, sex); if (f === 'pain') clip = sex + '_listen_sad'; return { clip, at: i * STEP - (i ? 0.1 : 0), from: FROM[clip] ?? 0.8, still: true, pos: [x, 0, 0], turn, blend: 0.5 }; }));
    m.userData.live.set({ weight: 0, sway: 0.5, mood: LIST.map((f, i) => [i * STEP, f, /shock|surpr|terr|pain/.test(f) ? 0.18 : 0.4]), say: LIST.flatMap((f, i) => (f === 'furious' ? [{ at: i * STEP + 0.4, dur: 1.7, text: sex === 'm' ? 'I told you never to do that' : 'How could you do this', loud: 1.3 }] : [])) }); M.push(m); }
  return (t) => { M.forEach((m) => m.userData.update(t)); camera.fov = 13.2; camera.updateProjectionMatrix(); camera.position.set(0, 1.5, 5.2); camera.lookAt(0, 1.36, 0); return 5.2; };
}
