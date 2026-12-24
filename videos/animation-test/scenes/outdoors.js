// One landscape of the kit (lib/outdoors.js) to look at. params: { style, month, sky, sun: {az, el}, eye: [x, h, z], look: [x, h, z], fov, man, opts }
export const meta = { dur: 8, style: 'day', fov: 40, look: 'flat', soft: true, place: true, crisp: true, inkFar: 60, blur: 0.45, paper: 0.35, shadowSize: 34, rim: 0.6, override: { sky: null, grade: { tint: [1.01, 1.0, 0.98], sat: 0.66, lift: 0.0, gamma: 1.0, gain: 1.04, vig: 0.75, grain: 0.02 } } };
export async function build(kit) {
  const { world, outdoors, dress, motion, params: P = {} } = kit, { scene, camera } = world, eye = P.eye || [0, 1.7, 9], look = P.look || [0, 1.4, -10], man = P.man || null;
  const L = await outdoors.make(world, P.style || 'english_country', { month: P.month ?? 6, sky: P.sky || 'day', sun: P.sun, eye: [[eye[0], eye[2]], ...(man ? [[man[0], man[1]]] : [])], ...(P.opts || {}) }); scene.add(L); const at = L.userData.at; let who = null;
  if (man) { who = await dress.person({ who: 'dan', outfit: P.outfit || 'gentleman_1930s' }); scene.add(who); await motion.actor(who, [{ clip: 'm_idle', at: 0 }], { pos: [man[0], at(man[0], man[1]), man[1]], turn: (man[2] ?? 180) * Math.PI / 180 }); }
  const y = at(eye[0], eye[2]) + eye[1], ly = at(look[0], look[2]) + look[1]; world.key.shadow.mapSize.set(4096, 4096); if (P.shadow) { const c = world.key.shadow.camera; c.left = c.bottom = -P.shadow; c.right = c.top = P.shadow; c.updateProjectionMatrix(); } if (P.fov) { camera.fov = P.fov; camera.updateProjectionMatrix(); }
  const u = [0.35 * look[0] + 0.65 * eye[0], 0.35 * look[2] + 0.65 * eye[2]];
  return (t) => { L.userData.update(t); camera.position.set(eye[0], y, eye[2]); camera.lookAt(look[0], ly, look[2]); who?.userData.update?.(t); world.aimKey?.(u[0], y - eye[1], u[1]); return man ? Math.hypot(man[0] - eye[0], man[1] - eye[2]) : 14; };
}
