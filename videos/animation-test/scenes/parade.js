// the cast at work: params.show [[who, wear, clip, t offset], …], n per row, a (camera angle), d, y
const Q = JSON.parse(new URLSearchParams(location.search).get('params') || '{}');
export const meta = { dur: 8, style: 'day', fov: 24, look: 'flat', shadowSize: 6, soft: true, rim: 0.6 };
export async function build({ THREE, world, cast, motion, params }) {
  if (params.feel) { params.moods = params.feel; params.show = params.feel.map(() => [params.who, params.wear]); }
  const { scene, camera } = world, L = params.show, M = []; world.aimKey?.(0, 0, 0); const gap = params.gap ?? 1.1;
  for (const [i, [who, wear, clip, off = 0]] of L.entries()) { const m = await cast.person({ who, wear: wear || undefined, ...(params.opt || {}) }); m.position.x = (i - (L.length - 1) / 2) * gap; scene.add(m); if (clip) await motion.actor(m, [{ clip, at: -off - 1, still: true, from: 0 }], { turn: params.turn ?? 0.35 }); else m.rotation.y = params.turn ?? 0.35; m.userData.live.set({ weight: 0, sway: 0, mood: [[0, params.mood || 'calm']] }); if (params.hands) { const h = params.hands[i]; m.userData.hands.set({ r: h, l: h }); } if (params.moods) m.userData.live.set({ mood: [[0, params.moods[i]]] }); if (params.say) m.userData.live.set({ say: [{ at: 0, dur: 2, text: params.say }] }); if (params.looks) m.userData.live.set({ look: [[0, params.looks[i]]] }); if (params.hand) m.userData.hands.set({ r: params.hand, l: params.hand }); M.push(m); }
  return (t) => { M.forEach((m) => m.userData.update(t)); camera.fov = params.fov ?? 20; camera.updateProjectionMatrix(); const y = params.y ?? 0.95, d = params.d ?? 6.4, a = params.a ?? 0; camera.position.set(Math.sin(a) * d, y + (params.up ?? 0.25), Math.cos(a) * d); camera.lookAt(params.x ?? 0, y, 0); return d; };
}
