// E (6.4 s): the engine and the first carriage, the High Value Packages coach, are uncoupled and driven away from
// the rest of the train, half a mile down the line. High three-quarter view, camera tracking slowly.
import { loco, coach, track, fields } from './_common.js';
export const meta = { dur: 6.4, style: 'night', fov: 40, look: 'flat', shadowSize: 60, override: { fog: 0.0015 } };
export async function build({ THREE, world, found, props, fx }) {
  const { scene, camera } = world;
  scene.add(track(THREE, { x0: -400, x1: 400 }));
  scene.add(fields(THREE, props, { seed: 11, trees: 50 }));
  const front = new THREE.Group(); scene.add(front);
  front.add(await loco(THREE, found, { length: 20 }));
  const hvp = coach(THREE); hvp.position.x = -20.3; front.add(hvp);
  const rest = [];
  for (let i = 0; i < 4; i++) { const c = coach(THREE); c.position.x = -20.3 - (i + 1) * 20.2; scene.add(c); rest.push(c); }
  const ring = fx.marker(2.2); ring.position.set(-30.4, 0.05, 0); scene.add(ring);   // the coupling that comes apart
  return (t, u) => {
    const k = THREE.MathUtils.smoothstep(t, 1.2, 6.4); const x = 40 * k * k;
    front.position.x = x; hvp.userData.roll(x);
    ring.visible = t < 2.4;
    camera.position.set(-22 + x * 0.5, 11, 66);
    camera.lookAt(-12 + x * 0.5, 3, 0);
    world.aimKey(-20 + x * 0.5, 0, 0);
    return 45;
  };
}
