// face check: one expression per second
import { EXPRESSIONS } from '/engine/lib/face.js';
export const meta = { dur: 8, style: 'day', fov: 24, look: 'flat', shadowSize: 6 };
export async function build({ THREE, world, humans, params }) {
  const { scene, camera } = world, m = await humans.human({ body: 'man', clothes: 'suit', hair: 'short', seed: 3, live: true, ...(params.h || {}) }); scene.add(m);
  const f = m.userData.face, L = [{}, { blinkL: 1, blinkR: 1 }, { blinkL: 0.5, blinkR: 0.5 }, { eyeX: 0.45 }, { eyeY: -0.35 }, { eyeY: 0.3 }, { jaw: 1 }, { jaw: 0.3, pucker: 1 }, { jaw: 0.25, stretch: 1, upper: 1 }, ...Object.values(EXPRESSIONS).slice(1)];
  return (t) => { const d = 0.75, y = 1.66, a = params.a ?? 0; m.userData.update(t); f.set(L[Math.floor(t)] || {}); camera.position.set(Math.sin(a) * d, y, Math.cos(a) * d); camera.lookAt(0, y, 0); return d; };
}
