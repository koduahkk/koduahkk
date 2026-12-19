// C (6.8 s): the trick. Close on the signal head: the green lamp is hidden under a leather glove, the red lamp lit.
// The camera tilts down the post along two wires to a lantern battery hidden at its foot.
import { signal, track, fields } from './_common.js';
export const meta = { dur: 6.8, style: 'night', fov: 30, look: 'flat', shadowSize: 8, override: { fog: 0.01 } };
export async function build({ THREE, world, props, fx }) {
  const { scene, camera } = world;
  scene.add(track(THREE, { x0: -200, x1: 100 }));
  scene.add(fields(THREE, props, { seed: 7, trees: 20 }));
  const sig = signal(THREE, { red: true, glove: true, battery: true }); sig.position.set(0, -0.2, -2.5); scene.add(sig);
  const torch = new THREE.SpotLight(0xfff0c8, 10, 12, 0.35, 0.7, 1.5); scene.add(torch, torch.target);
  const head = new THREE.Vector3(-0.12, 4.25, -2.5), foot = new THREE.Vector3(-0.55, 0.0, -2.0);
  return (t, u) => {
    const k = fx.ease.inOut(THREE.MathUtils.smoothstep(t, 2.6, 6.2));
    const look = head.clone().lerp(foot, k);
    camera.position.set(-2.4 + 0.3 * u, look.y + 0.3 + 0.5 * (1 - k), -1.5 - 0.2 * u);
    camera.lookAt(look);
    torch.position.set(-1.6, look.y + 1.2, -0.8); torch.target.position.copy(look);
    world.aimKey(0, 2, -2.5);
    return camera.position.distanceTo(look);
  };
}
