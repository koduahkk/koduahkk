// helpers every scene of this film uses: which shot, the cast, a camera that glides
export const Q = (() => { try { return JSON.parse(new URLSearchParams(location.search).get('params') || '{}'); } catch { return {}; } })();
export const A = '/home/user/koduahkk/videos/pablo-escobar/assets/', LIB = '/home/user/koduahkk/videos/';
const cl = (x, a, b) => Math.min(b, Math.max(a, x)); export const ease = (u) => { u = cl(u, 0, 1); return u * u * (3 - 2 * u); };
export async function crew(kit) {
  const { THREE, world, character, motion, dress } = kit, { scene, camera } = world, V = (...a) => new THREE.Vector3(...a), M = [], after = [], co = await character.company('/fs/home/user/koduahkk/videos/pablo-escobar/characters.json');
  const put = async (m, segs, o = {}, live = {}) => { scene.add(m); if (o.landAt) o = { ...o, floorAt: (x, z) => { const p = m.localToWorld(V(x, 0, z)); return o.landAt(p.x, p.z) - m.getWorldPosition(V()).y; } }; /* landAt: height of the open ground, in the world */ await motion.actor(m, typeof segs === 'string' ? [{ clip: segs, at: -3 }] : segs, o); const names = typeof segs === 'string' ? [segs] : segs.map((q) => q.clip), goes = names.some((n) => /walk|run|climb|stair|limp|carry/.test(n)), stands = names.every((n) => /_(idle|wait|listen|think|look_around|nervous)$/.test(n)); m.userData.live?.set({ weight: stands ? 0.8 : 0, ...(goes ? {} : { sway: 1.3, shift: 1 }), ...live }); /* who only stands or sits still lives: weight from leg to leg, a breath */ M.push(m); return m; };
  const hip = (m, y = 1.3) => { const p = m.userData.bones.pelvis.getWorldPosition(new THREE.Vector3()); p.y = y; return p; };   // where somebody is now (m.position stays at the start of a path)
  return { V, M, after, co, put, hip,
    who: async (id, segs, o, live, over = {}) => { const m = await co.get(id, over); return put(m, segs, o, live); },
    extra: async (what, segs, o, live) => { const m = await dress.person(what); return put(m, segs, o, live); },
    /** plan: [[t, [camera], [looks at]], …]; soft start and stop between the first and the last, hold: seconds of rest at the end */
    cam: (plan, fov, { focus = null, soft = true } = {}) => { camera.fov = fov; camera.updateProjectionMatrix(); const f = V(), P = V(), L = V(); return (t) => { let i = 0; while (i < plan.length - 2 && t > plan[i + 1][0]) i++; const a = plan[i], b = plan[Math.min(i + 1, plan.length - 1)], u = b[0] > a[0] ? cl((t - a[0]) / (b[0] - a[0]), 0, 1) : 0, k = soft && plan.length === 2 ? 0.35 * u + 0.65 * ease(u) : u; P.set(...a[1]).lerp(f.set(...b[1]), k); L.set(...a[2]).lerp(f.set(...b[2]), k); camera.position.copy(P); camera.lookAt(L); const F = typeof focus === 'function' ? focus(t) : focus; return F ? P.distanceTo(f.set(...(F.isVector3 ? [F.x, F.y, F.z] : F))) : P.distanceTo(L); }; },
    update: (t) => { M.forEach((m) => m.userData.update(t)); after.forEach((f) => (f.userData?.update ? f.userData.update(t) : typeof f === 'function' && f(t))); } };
}
export { cash, deskphone } from '/fs/home/user/koduahkk/videos/antwerp-vault/scenes/_film.js';
