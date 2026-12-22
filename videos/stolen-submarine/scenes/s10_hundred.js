// Inside K-129: ninety-eight men light up through the hull, then the three missiles standing in the sail.
import * as C from './_common.js';
export const meta = { dur: 7, style: 'hologram', fov: 32, look: 'flat' };
export async function build({ THREE, world, fx }) {
  const { scene, camera } = world, { V, smooth, clamp } = C;
  scene.fog = null; const sub = await C.k129(); fx.xray(sub, { wire: 0.035, strength: 0.8 }); scene.add(sub); const grid = fx.holoGrid(160, 40); grid.position.y = -6; scene.add(grid);
  const add = (g, c, op = 1) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthTest: false })); m.userData.keepMaterial = true; m.renderOrder = 8; scene.add(m); return m; };
  const men = []; for (let i = 0; i < 98; i++) { const deck = i % 2, k = Math.floor(i / 2), x = -39 + k * (78 / 48), g = new THREE.CapsuleGeometry(0.27, 1.05, 4, 8), m = add(g, 0xdcecff, 0.95), head = add(new THREE.SphereGeometry(0.26, 10, 8), 0xdcecff, 0.95); m.position.set(x, 2.6 + deck * 2.6, (deck ? 0.7 : -0.7)); head.position.copy(m.position).add(V(0, 1.08, 0)); men.push([m, head]); }
  const mis = [13.3, 16.1, 18.9].map((x) => { const g = new THREE.Group(), b = add(new THREE.CylinderGeometry(0.66, 0.66, 9.4, 20), 0xff3a3a, 0.95), n = add(new THREE.ConeGeometry(0.62, 1.9, 20), 0xff3a3a, 0.95); n.position.y = 5.6; g.add(b, n); g.position.set(x, 7.2, 0); scene.add(g); return g; });
  const l1 = fx.textPlane('98 MEN', { color: '#ffffff', height: 6 }), l2 = fx.textPlane('3 NUCLEAR MISSILES', { color: '#ff4545', height: 5 }); l1.position.set(-24, 17.5, 0); l2.position.set(24, 24, 0); scene.add(l1, l2);
  return (t) => {
    men.forEach(([m, h], i) => { const k = smooth(t, 0.5 + i * 0.018, 0.62 + i * 0.018); m.scale.setScalar(k + 1e-3); h.scale.setScalar(k + 1e-3); m.material.opacity = h.material.opacity = 0.95 - 0.5 * smooth(t, 3.6, 4.4); });
    mis.forEach((g, i) => { const k = smooth(t, 3.6 + i * 0.35, 3.95 + i * 0.35); g.scale.set(1, k + 1e-3, 1); g.position.y = 7.2 - (1 - k) * 4; });
    l1.material.opacity = smooth(t, 0.9, 1.3) * (1 - 0.6 * smooth(t, 3.6, 4.2)); l2.material.opacity = smooth(t, 4.4, 4.8);
    const a = 1.25 - t * 0.05, r = 128 - 22 * smooth(t, 3, 5); camera.position.set(8 * smooth(t, 3, 5) + Math.cos(a) * r, 22, Math.sin(a) * r); camera.lookAt(3 + 6 * smooth(t, 3, 5), 9, 0); [l1, l2].forEach((l) => l.quaternion.copy(camera.quaternion)); return r;
  };
}
