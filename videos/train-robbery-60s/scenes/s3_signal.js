// B (5.0 s): Sears Crossing, from the cab. Over the diesel's nose, the dark line ahead and a red light; the train
// brakes and comes to a stand just short of the signal.
import { loco, track, fields, signal } from './_common.js';
export const meta = { dur: 5.0, style: 'night', fov: 36, look: 'flat', shadowSize: 40, override: { fog: 0.006 } };
export async function build({ THREE, world, found, props }) {
  const { scene, camera } = world;
  scene.add(track(THREE, { x0: -300, x1: 300 }));
  scene.add(fields(THREE, props, { seed: 7, trees: 40 }));
  const sig = signal(THREE, { red: true }); sig.position.set(0, -0.2, -2.5); scene.add(sig);
  const L = await loco(THREE, found, { length: 20 }); scene.add(L);
  const T = 4.7, v0 = 15, xs = -26;      // nose stops ~16 m short of the signal
  return (t, u) => {
    const k = Math.min(t, T); const x = xs - v0 * (T - k) * (T - k) / (2 * T);
    L.position.x = x;
    const shake = (T - k) / T * 0.02 * Math.sin(t * 37);
    camera.position.set(x + 11.6, 3.5 + shake, 0.4);
    camera.lookAt(x + 60, 2.4 + shake, -1.4);
    world.aimKey(x + 20, 0, 0);
    return 40;
  };
}
