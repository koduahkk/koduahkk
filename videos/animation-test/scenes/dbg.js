export const meta = { dur: 1, style: 'day', fov: 24, look: 'flat' };
export async function build({ THREE, world, humans, params }) {
  for (const o of [{ height: 1.65 }, { sex: 'f' }]) { const m = await humans.human({ live: true, clothes: 'shirt_trousers', ...o }); world.scene.add(m); const r = m.userData.restWorld(); const f = (p) => p.toArray().map((x) => x.toFixed(3)).join(' ');
    let s = JSON.stringify(o); for (const n of ['pelvis', 'spine_01', 'spine_03', 'neck_01', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l']) s += `\n${n} ${f(r[n].p)}`;
    m.traverse((q) => { if (q.isSkinnedMesh) { q.geometry.computeBoundingBox(); const b = q.geometry.boundingBox; s += `\n${q.name} ${f(b.min)} | ${f(b.max)}`; } }); console.error(s); }
  world.camera.position.set(0, 1, 5); return () => 1;
}
