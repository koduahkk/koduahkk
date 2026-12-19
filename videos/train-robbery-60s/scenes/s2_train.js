// A2 (5.4 s): 3 a.m., the Up Special TPO rolling south through dark Buckinghamshire fields: diesel and maroon mail
// coaches with lit sorting windows. Camera low beside the line, panning as the train sweeps past.
import { loco, coach, track, fields } from './_common.js';
export const meta = { dur: 5.4, style: 'night', fov: 34, look: 'flat', shadowSize: 60, override: { fog: 0.004 } };
export async function build({ THREE, world, found, props, params }) {
  const { scene, camera } = world;
  scene.add(track(THREE, { x0: -400, x1: 400 }));
  scene.add(fields(THREE, props, { seed: 4 }));
  const train = new THREE.Group(); scene.add(train);
  const L = await loco(THREE, found, { length: 20 }); train.add(L);
  const coaches = [];
  for (let i = 0; i < (params.coaches ?? 5); i++) { const c = coach(THREE, { seed: i }); c.position.x = -10 - 0.5 - 9.8 - i * 20.2; train.add(c); coaches.push(c); }
  const v = params.speed ?? 16;     // m/s (~36 mph)
  return (t, u) => {
    const x = -40 + v * t; train.position.x = x;
    for (const c of coaches) c.userData.roll(x);
    const cam = params.cam ?? [10, 2.2, 16];
    camera.position.set(cam[0] + u * 4, cam[1], cam[2]);
    camera.lookAt(x + 2, 2.0, 0);
    world.aimKey(x, 0, 0);
    return camera.position.distanceTo(new THREE.Vector3(x, 2, 0));
  };
}
