// the soldiers of the cast: 1940s (general design) and modern. params.view: 'full' | 'close' | 'walk'; params.turn
export const meta = { dur: 6, style: 'day', fov: 24, look: 'flat', shadowSize: 5, soft: true, rim: 0.6, crisp: true };
export async function build({ THREE, world, cast, dress, motion, act, params }) {
  const { scene, camera } = world, V = (...a) => new THREE.Vector3(...a), view = params.view || 'full', L = [];
  const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c })); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); }; box(60, 0.1, 30, 0xa69f92, 0, -0.05, 0); box(60, 9, 0.2, 0x9aa6aa, 0, 4.5, -2.6);
  const gap = view === 'close' ? 0.62 : view === 'walk' ? 1.3 : 1.15, people = [await dress.person({ who: 'dan', outfit: 'soldier_1940s' }), await cast.person({ who: 'm_soldier', wear: 'soldier' })];
  for (const [i, m] of people.entries()) { scene.add(m); const x = (i - 0.5) * gap;
    await motion.actor(m, [view === 'walk' ? { clip: 'm_walk', at: -1 - i * 0.37 } : { clip: 'm_idle', at: -1 - i * 1.7, still: true }], { pos: [x, 0, view === 'walk' ? -1.8 : 0], turn: params.turn ?? (view === 'walk' ? 0 : i ? -0.3 : 0.3) });
    m.userData.live.set({ weight: 0, sway: 0.4, mood: [[-1, 'determined']], look: [[-1, 'ahead']] }); L.push(m); }
  return (t) => { L.forEach((m) => m.userData.update(t)); if (view === 'walk') { camera.fov = 30; const z = L[0].userData.bones.pelvis.getWorldPosition(V()).z; camera.position.set(0.7, 1.3, z + 4.4); camera.lookAt(0, 0.98, z); camera.updateProjectionMatrix(); return 4.5; }
    const H = view === 'close' ? 0.78 : 2.15, y = view === 'close' ? 1.58 : 1.0, d = H / 2 / Math.tan(12 * Math.PI / 180); camera.position.set(0, y + (view === 'close' ? 0 : 0.1), d); camera.lookAt(0, y, 0); return d; };
}
