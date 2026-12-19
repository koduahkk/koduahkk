// G (6.4 s): inside the bags. A mailbag lies tipped open on a farmhouse floor and bundles of one-pound and
// five-pound notes spill out and pile up (generic note art). Slow push-in; HUD readout £2.6 MILLION.
import { mailbag, bundle } from './_common.js';
export const meta = { dur: 6.4, style: 'indoor', fov: 36, look: 'flat', shadowSize: 4, override: { fog: 0.0 } };
export async function build({ THREE, world }) {
  const { scene, camera } = world; world.hemi.intensity *= 0.45; world.key.intensity *= 0.6;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: 0x3e3024, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  for (let i = -6; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.002, 12), new THREE.MeshStandardMaterial({ color: 0x3e2f22 })); b.position.set(i * 0.18, 0.001, 0); scene.add(b); }
  const bag = mailbag(THREE, { seed: 3 }); bag.rotation.set(0, 0, Math.PI / 2 - 0.1); bag.position.set(-0.75, 0.22, -0.2); bag.scale.setScalar(0.9); scene.add(bag);
  const bag2 = mailbag(THREE, { seed: 5, colour: 0x625a48 }); bag2.position.set(-1.2, 0.36, -0.9); scene.add(bag2);
  const bag3 = mailbag(THREE, { seed: 8, colour: 0x726a56 }); bag3.rotation.set(0.2, 0, -1.3); bag3.position.set(0.7, 0.2, -1.1); scene.add(bag3);
  const items = []; let n = 0;
  for (let layer = 0; layer < 9; layer++) for (let i = 0; i < 7 - Math.floor(layer * 0.7); i++) for (let j = 0; j < 6 - Math.floor(layer * 0.6); j++) {
    const b = bundle(THREE, (i + j + layer) % 3 === 0 ? 5 : 1);
    const home = new THREE.Vector3(-0.36 + i * 0.155 + layer * 0.05 + (j % 2) * 0.03, 0.007 + layer * 0.0145, -0.36 + j * 0.078 + layer * 0.03);
    b.userData.home = home; b.userData.rot = ((i * 7 + j * 3 + layer) % 5 - 2) * 0.08; b.userData.t0 = 0.2 + n * 0.017; n++;
    scene.add(b); items.push(b);
  }
  const lamp = new THREE.PointLight(0xffdcae, 2.2, 5, 2); lamp.position.set(0.2, 1.8, 0.4); scene.add(lamp);
  return (t, u) => {
    for (const b of items) { const k = THREE.MathUtils.clamp((t - b.userData.t0) / 0.3, 0, 1); b.visible = k > 0;
      const src = new THREE.Vector3(-0.45, 0.2, -0.2);
      b.position.copy(src).lerp(b.userData.home, k); b.position.y += Math.sin(Math.PI * k) * 0.12; b.rotation.y = b.userData.rot + (1 - k) * 2; }
    camera.position.set(0.9 - u * 0.25, 0.95 - u * 0.2, 1.3 - u * 0.25);
    camera.lookAt(-0.05, 0.05, -0.25);
    world.aimKey(0, 0, 0);
    return 1.5;
  };
}
