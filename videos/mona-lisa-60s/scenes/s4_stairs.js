import { A, tex, image } from './_common.js';
// D (6.2 s): a narrow service stairwell, stone steps going down into shadow, light from a small high window.
// The empty gilt frame and the glass box that held the painting lie on the steps. Slow push down.
export const meta = { dur: 6.2, style: 'interior', fov: 42, look: 'flat', shadowSize: 12, override: { fog: 0.03, hemi: [0xfff0dc, 0x3a3028, 2.4], key: [0xffe2b8, 1.2, [-4, 8, 6]] } };
export async function build({ THREE, world, found }) {
  const { scene, camera } = world;
  const stone = new THREE.MeshStandardMaterial({ color: 0x9c9384, roughness: 0.9, map: await tex(THREE, found, 'tex/beige_wall_001', 1) });
  const wallM = new THREE.MeshStandardMaterial({ color: 0xa89f8c, roughness: 1, side: THREE.DoubleSide, map: await tex(THREE, found, 'tex/beige_wall_001', 2) });
  const N = 16, rise = 0.17, run = 0.3, W = 1.6;
  for (let i = 0; i < N; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(W, rise, run + 0.02), stone); s.position.set(0, -i * rise - rise / 2, -i * run); s.receiveShadow = true; scene.add(s); }
  for (const x of [-W / 2, W / 2]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), wallM); w.rotation.y = Math.PI / 2; w.position.set(x, -1, -3); scene.add(w); }
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9), new THREE.MeshBasicMaterial({ color: 0xfff6e2 })); win.rotation.y = -Math.PI / 2; win.position.set(W / 2 - 0.01, 1.2, -1.8); win.userData.keepMaterial = true; scene.add(win);
  const sun = new THREE.SpotLight(0xfff1da, 90, 14, 0.7, 0.5); sun.position.set(W / 2 - 0.1, 1.2, -1.8); sun.target.position.set(-0.5, -1.2, -2.6); sun.castShadow = true; scene.add(sun, sun.target);
  // empty frame (gilt bars, no picture) leaning on the steps, and the glass box beside it
  const gilt = new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: 0.35, metalness: 0.75 });
  const fr = new THREE.Group(), fw = 0.75, fh = 1.0, b = 0.1;
  const bar = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), gilt); m.position.set(x, y, 0); m.castShadow = true; fr.add(m); };
  bar(fw, b, 0, -fh / 2 + b / 2); bar(fw, b, 0, fh / 2 - b / 2); bar(b, fh, -fw / 2 + b / 2, 0); bar(b, fh, fw / 2 - b / 2, 0);
  fr.position.set(-0.3, -4 * rise + 0.25, -4 * run - 0.1); fr.rotation.set(-1.15, 0.3, 0.15); scene.add(fr);
  const box = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.9, 0.14), new THREE.MeshStandardMaterial({ color: 0xcfe2ea, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2 }));
  box.add(glass);
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3324, roughness: 0.7 });
  for (const [w, h, x, y] of [[0.7, 0.04, 0, 0.45], [0.7, 0.04, 0, -0.45], [0.04, 0.94, 0.33, 0], [0.04, 0.94, -0.33, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), wood); m.position.set(x, y, 0); box.add(m); }
  box.position.set(0.35, -6 * rise + 0.1, -6 * run - 0.1); box.rotation.set(-1.45, -0.4, 0); scene.add(box);
  return (t, u) => {
    camera.position.set(0.1, 1.5 - u * 0.5, 1.4 - u * 0.7);
    camera.lookAt(0, -1.2 - u * 0.2, -2.4);
    world.aimKey(0, -1, -2);
    return 3;
  };
}
