import { A, PAINTINGS, tex, framed } from './_common.js';
// C (5.6 s): the Mona Lisa in its frame on the red wall between two big canvases; slow push. At 2.6 s it is lifted
// up off its hooks and pulled out of frame to the left, leaving four brass hooks and a paler patch on the wall.
export const meta = { dur: 5.6, style: 'interior', fov: 30, look: 'flat', shadowSize: 10, override: { fog: 0.01, hemi: [0xfff4e0, 0x3a2a20, 3.0] } };
export async function build({ THREE, world, found }) {
  const { scene, camera } = world;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), new THREE.MeshStandardMaterial({ color: 0x4a1a16, roughness: 0.95 }));
  wall.position.set(0, 3, 0); scene.add(wall);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), new THREE.MeshStandardMaterial({ color: 0xd9c7a8, roughness: 0.6, map: await tex(THREE, found, 'tex/herringbone_parquet', 3) }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = 4; floor.userData.keepMaterial = true; scene.add(floor);
  const l = new THREE.SpotLight(0xfff2dc, 60, 20, 0.6, 0.6); l.position.set(0, 6, 5); l.target.position.set(0, 1.6, 0); scene.add(l, l.target);
  const left = await framed(THREE, found, PAINTINGS[2], 1.9); left.position.set(-2.6, 0.7, 0.01); scene.add(left);
  const right = await framed(THREE, found, PAINTINGS[1], 1.9); right.position.set(2.7, 0.7, 0.01); scene.add(right);
  const ml = await framed(THREE, found, 'monalisa', 0.77, { frame: 0.1 }); ml.position.set(0, 1.15, 0.01); scene.add(ml);
  const [fw, fh] = ml.userData.size;
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshStandardMaterial({ color: 0x4e1e19, roughness: 1 }));
  patch.position.set(0, 1.15 + fh / 2, 0.005); scene.add(patch);
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a84a, metalness: 0.8, roughness: 0.3 });
  for (const [x, y] of [[-0.3, 0.1], [0.3, 0.1], [-0.3, fh - 0.1], [0.3, fh - 0.1]]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.08, 8), brass); h.rotation.x = Math.PI / 2; h.position.set(x, 1.15 + y, 0.05); scene.add(h);
  }
  return (t, u) => {
    const up = THREE.MathUtils.smoothstep(t, 2.6, 3.1), out = THREE.MathUtils.smoothstep(t, 3.0, 3.9);
    ml.position.set(-out * 3.2, 1.15 + up * 0.08, 0.01 + up * 0.18 + out * 0.6);
    ml.rotation.y = out * 0.5;
    camera.position.set(0.1, 1.55, 4.6 - u * 1.2);
    camera.lookAt(0, 1.55, 0);
    world.aimKey(0, 1, 0);
    return 4;
  };
}
