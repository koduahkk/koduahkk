// The odds, as submarines: ten attempts, one lit. params.n = how many light up (the later shot uses nine).
import * as C from './_common.js';
export const meta = { dur: 5, style: 'hologram', fov: 30, look: 'flat' };
export async function build({ THREE, world, fx, params }) {
  const { scene, camera } = world, { V, smooth } = C, n = params.n || 1; scene.fog = null; const grid = fx.holoGrid(420, 60); scene.add(grid);
  const base = await C.k129(), ms = [], mats = []; base.updateMatrixWorld(true);
  for (let i = 0; i < 10; i++) { const s = base.clone(); fx.xray(s, { color: 0x2b4a9c, edge: 0x6f8fd8, wire: 0.03, strength: 0.55 }); s.position.set(-108 + (i % 5) * 54, 0, i < 5 ? -40 : 34); s.scale.setScalar(0.52); scene.add(s); const f = base.clone(); f.traverse((o) => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ color: 0x1fae5a, transparent: true, opacity: 0, depthWrite: false }); o.userData.keepMaterial = true; } }); f.position.copy(s.position); f.scale.setScalar(0.525); scene.add(f); ms.push(f); }
  const order = n > 1 ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [2];
  return (t) => { ms.forEach((f, i) => { const j = order.indexOf(i), k = j < 0 ? 0 : smooth(t, 1.1 + j * 0.2, 1.3 + j * 0.2); f.visible = k > 0; f.traverse((o) => { if (o.isMesh) o.material.opacity = 0.6 * k; }); }); camera.position.set(-14 + t * 5, 150, 285 - t * 4); camera.lookAt(0, -2, 0); return 320; };
}
