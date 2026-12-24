// the period clothes side by side: params.names (outfits), params.turn (radians), params.clip
export const meta = { dur: 4, style: 'day', fov: 24, look: 'flat', shadowSize: 5, soft: true, rim: 0.6, crisp: true };
const MH = ['dan', 'm_blue', 'm_worker', 'm_casual', 'm_suit', 'm_doctor'], FH = ['rose', 'f_suit', 'f_casual', 'f_pilot'];
export async function build({ THREE, world, dress, motion, params }) {
  const { scene, camera } = world, names = params.names || Object.keys(dress.OUTFITS), L = [], W = 0.95; const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c })); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); }; box(60, 0.1, 30, 0xa69f92, 0, -0.05, 0); box(60, 9, 0.2, 0x9aa6aa, 0, 4.5, -2.6);
  for (let i = 0; i < names.length; i++) { const f = dress.OUTFITS[names[i]].sex === 'f', m = await dress.person({ who: (f ? FH : MH)[i % (f ? FH : MH).length], outfit: names[i] }); m.position.x = 0; scene.add(m); await motion.actor(m, [{ clip: params.clip || (f ? 'f_idle' : 'm_idle'), at: -1 - i, still: true }], { pos: [(i - (names.length - 1) / 2) * W, 0, 0], turn: params.turn ?? 0.25 }); L.push(m); }
  return (t) => { const H = params.h || 2.1, y = params.y ?? 0.98, d = H / 2 / Math.tan(12 * Math.PI / 180); camera.position.set(params.x || 0, y + 0.15, d); camera.lookAt(params.x || 0, y, 0); L.forEach((m) => m.userData.update(t)); return d; };
}
