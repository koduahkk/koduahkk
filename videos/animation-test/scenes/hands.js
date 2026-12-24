// hand shapes in a row, and hands holding things. params: old, view
const Q = JSON.parse(new URLSearchParams(location.search).get('params') || '{}');
export const meta = { dur: 8, style: 'day', fov: 24, look: 'flat', shadowSize: 3, soft: !Q.old };
export async function build({ THREE, world, humans, params }) {
  const { scene, camera } = world, L = Q.hold ? ['cup', 'radio', 'phone', 'pen', 'rail'] : (Q.list || ['relaxed', 'talk', 'point', 'fist', 'desk', 'phone']), M = []; world.aimKey?.(0, 0, 0);
  const cyl = (r, h, c) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), new THREE.MeshStandardMaterial({ color: c })), bx = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c }));
  const things = { cup: () => [cyl(0.038, 0.095, 0xe6e0d2), { r: 0.038 }], radio: () => [bx(0.055, 0.15, 0.034, 0x2a2d33), { r: 0.021 }], phone: () => [bx(0.072, 0.148, 0.009, 0x1c1f26), { r: 0.012, shape: 'phone' }], pen: () => [cyl(0.0045, 0.14, 0x2050a0), { kind: 'pen' }], rail: () => [cyl(0.02, 0.5, 0x8a8f96), { r: 0.02 }] };
  const S = humans.POSES.stand;
  for (const [i, k] of L.entries()) { const m = await humans.human({ live: true, clothes: 'shirt_trousers', seed: i + 1, ...(i % 2 ? { sex: 'f' } : { who: 'plain' }) }); m.position.set((i - (L.length - 1) / 2) * 0.32, -(i % 2 ? 1.27 : 1.37), -0.55 * (i % 2 ? 0.86 : 1)); scene.add(m); m.userData.live.set({ weight: 0, sway: 0, look: null });
    m.userData.setPose({ ...S, upperarm_r: [0.55, -0.35, 1], lowerarm_r: [0.15, 0.2, 1], hand_r: Q.back ? [0.0, 0.15, 1] : [0.0, 0.1, 1], palm_r: Q.palm || [1, 0, 0.1] }); m.userData.hands.set({ r: Q.hold ? 'relaxed' : k }); if (Q.hold) { const [o, a] = things[k](); m.userData.hands.hold('r', o, a); } M.push(m); }
  return (t) => { M.forEach((m) => { m.userData.update(t); const p = m.userData.bones.hand_r.getWorldPosition(new THREE.Vector3()); m.position.add(new THREE.Vector3((M.indexOf(m) - (M.length - 1) / 2) * 0.26, 0, 0).sub(p)); }); const a = Q.a ?? 0.6, d = 3.2; camera.fov = 15; camera.updateProjectionMatrix(); camera.position.set(Math.sin(a) * d * (Q.lx ? 1 : 1), 0.7, Math.cos(a) * d); camera.lookAt(0, 0, 0.05); return d; };
}
