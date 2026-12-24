// found objects as they come: row 1 seen from the front (+z towards us), row 2 from its left (+x towards us), row 3 from above. params.list = [[folder, size in m]]
export const meta = { dur: 1, style: 'day', fov: 10, look: 'flat', shadowSize: 6, soft: true, blur: 0 };
export async function build({ THREE, world, found, params }) {
  const D = params.dir || '/home/user/koduahkk/.claude/skills/3d-history-explainer/engine/assets/props/', L = params.list; world.scene.background = new THREE.Color(0xd8d8d8);
  for (let i = 0; i < L.length; i++) for (let r = 0; r < 3; r++) { const o = await found.model(`${D}${L[i][0]}/scene.gltf`, { size: 0.9 }), g = new THREE.Group(), b0 = new THREE.Box3().setFromObject(o), c = b0.getCenter(new THREE.Vector3()); o.position.sub(c); g.add(o); if (!r) { const s = b0.getSize(new THREE.Vector3()); console.warn(L[i][0], s.toArray().map((x) => x.toFixed(3)).join(' ')); const n = []; o.traverse((q) => q.isMesh && n.push(q.name)); console.warn('   ', n.slice(0, 12).join(' | ')); }
    if (r === 1) g.rotation.y = -Math.PI / 2; if (r === 2) g.rotation.x = Math.PI / 2; g.position.set((i - (L.length - 1) / 2) * 1.05, (1 - r) * 1.0, 0); world.scene.add(g); }
  return () => { world.camera.position.set(0, 0, 22); world.camera.lookAt(0, 0, 0); return 22; };
}
