export const meta = { dur: 8, style: 'day', fov: 32, look: 'flat', shadowSize: 10 };
export async function build({ THREE, world, humans, motion, params }) {
  const { scene, camera } = world; world.aimKey?.(0, 0, 0); const m = await humans.human({ clothes: params.clothes || 'police_shirt', hair: 'cropped', seed: 7, live: true }); scene.add(m);
  await motion.actor(m, params.segs, { ground: params.air ? null : 0 });
  return (t) => { m.userData.update(t); const p = m.userData.bones.pelvis.getWorldPosition(new THREE.Vector3()), a = params.a ?? 0.7, d = params.d ?? 5; camera.position.set(p.x + Math.sin(a) * d, 1.2, p.z + Math.cos(a) * d); camera.lookAt(p.x, 1.0, p.z); return d; };
}
