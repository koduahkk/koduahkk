export const meta = { dur: 8, style: 'day', fov: 24, look: 'flat', shadowSize: 6 };
export async function build({ THREE, world, humans, params }) {
  const { scene, camera } = world;
  const m = await humans.human({ body: 'man', clothes: params.clothes || 'suit', hair: 'short', seed: 3, ...(params.h || {}) }); scene.add(m);
  world.aimKey?.(0, 0, 0);
  return (t) => { const d = params.d || 1.3, y = params.y || 1.62, a = params.a ?? 0.25; m.userData.update(t); camera.position.set(Math.sin(a) * d, y, Math.cos(a) * d); camera.lookAt(0, y, 0); return d; };
}
