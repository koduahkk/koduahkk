import { A } from './_common.js';
// F (5.6 s): a quiet old-town street in morning light; the man in the pale smock walks away from us, arms
// folded over something flat under his smock. Camera follows at a distance.
export const meta = { dur: 5.6, style: 'day', fov: 36, look: 'flat', shadowSize: 30, override: { fog: 0.002 } };
export async function build({ THREE, world, humans, found }) {
  const { scene, camera } = world;
  await found.sky(world, A('sky/cobblestone_parish_road/sky.jpg'), { yaw: -0.75, grounded: { height: 1.8, radius: 40 } });
  const man = await humans.human({ body: 'man', clothes: 'smock', facial: 'moustache', hairColor: 0x2a1e16, walk: true, speed: 0.85, seed: 4 });
  man.rotation.y = Math.PI; scene.add(man);
  return (t, u) => {
    const z = 0.6 - t * 1.2;
    man.position.set(0.4, 0, z);
    camera.position.set(0.7, 1.6, 4.2 - t * 1.0);
    camera.lookAt(0.2, 1.4, -12);
    world.aimKey(0, 0, -4);
    return 6;
  };
}
