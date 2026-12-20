// A (12 s): night. Two Black Hawks fly low, nose to camera-right, along a valley between snowy peaks; moon.
// params.side → D (4.6 s): the pair passes the camera side-on.
import { A, blackhawk, range, glow } from './_common.js';
export const meta = { dur: 12, style: 'night', fov: 32, look: 'flat', shadowSize: 60 };
export async function build({ THREE, world, found, params }) {
  const { scene, camera } = world;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: 0x283039, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  scene.add(await range(THREE, found, { count: 26, r: [350, 1600], size: [500, 1100], seed: 5, k: 0.5 }));
  // near foothills under the flight path
  scene.add(await range(THREE, found, { count: 18, r: [120, 320], size: [150, 280], seed: 9, k: 0.42, skip: (a) => Math.abs(Math.sin(a)) < 0.35 }));
  const moon = glow(THREE, new THREE.SphereGeometry(30, 24, 16), 0xf2f0e6); moon.position.set(-900, 420, -1400); scene.add(moon);
  const h1 = await blackhawk(THREE, found), h2 = await blackhawk(THREE, found);
  scene.add(h1, h2);
  const side = !!params.side;
  return (t, u) => {
    const x = side ? -70 + t * 36 : -60 + t * 11;
    h1.position.set(x, 38 + Math.sin(t * 0.7) * 0.6, 0); h2.position.set(x - 26, 41 + Math.sin(t * 0.6 + 1) * 0.6, -18);
    for (const h of [h1, h2]) { h.rotation.y = Math.PI / 2; h.rotation.z = -0.08; h.userData.spin(t); }
    if (side) { camera.position.set(-10 + u * 20, 40, 38); camera.lookAt(h1.position.x - 8, 39, -8); }
    else { camera.position.set(x + 52 - u * 6, 47 - u * 2, 58 - u * 8); camera.lookAt(x - 6, 37, -8); }
    return camera.position.distanceTo(h1.position);
  };
}
