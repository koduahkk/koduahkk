// USS Halibut, and far under it the sled of cameras and lights on its long cable, skimming the sea floor.
import * as C from './_common.js';
export const meta = { dur: 8.5, style: 'deep', fov: 44, look: 'flat', shadowSize: 70, override: { fog: 0.0078 } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world, { V, smooth, lerp } = C, H = 150; const sub = await C.halibut(); scene.add(sub); const bed = sea.seabed({ size: 600, div: 220, area: 80, relief: 2.6, color: 0x56635f, nodules: 900 }); scene.add(bed); const h = bed.userData.h;
  const s = new THREE.Group(), y = 0xf09a30; // the "fish": an open frame with cameras, strobes and tail fins
  s.add(C.steel([[V(-1.8, 0, -0.55), V(1.8, 0, -0.55), 0.07], [V(-1.8, 0, 0.55), V(1.8, 0, 0.55), 0.07], [V(-1.8, 0.85, -0.55), V(1.5, 0.85, -0.55), 0.06], [V(-1.8, 0.85, 0.55), V(1.5, 0.85, 0.55), 0.06], ...[-1.8, -0.6, 0.6, 1.6].flatMap((x) => [[V(x, 0, -0.55), V(x, 0.85, -0.55), 0.05], [V(x, 0, 0.55), V(x, 0.85, 0.55), 0.05], [V(x, 0, -0.55), V(x, 0, 0.55), 0.05], [V(x, 0.85, -0.55), V(x, 0.85, 0.55), 0.05]]), [V(-0.6, 0.85, 0), V(0, 1.6, 0), 0.05], [V(0.6, 0.85, 0), V(0, 1.6, 0), 0.05]], y));
  for (const [x, z, r, c] of [[-0.9, 0, 0.26, 0xc9cfca], [0.7, 0.2, 0.2, 0x3a4448], [0.7, -0.22, 0.2, 0x3a4448]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.3, 20).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: c })); t.position.set(x, 0.42, z); s.add(t); }
  for (const z of [-0.5, 0.5]) { const f = C.box(0.9, 0.8, 0.05, y, -2.1, 0.8, z); s.add(f); } const bulbs = [-0.35, 0.35].map((z) => { const b = C.glow(0xf4fbff, 0.13); b.position.set(1.85, 0.25, z); s.add(b); return b; }); scene.add(s);
  const lamps = [0, 1].map((i) => { const l = sea.lamp({ intensity: 130, length: 22, angle: 0.42, beam: 0.2, shadow: !i }); scene.add(l); return l; }), cg = new THREE.BufferGeometry(), N = 60, cp = new Float32Array(N * 3); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3));
  const cable = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 6), new THREE.MeshBasicMaterial({ color: 0xa9ccd8, fog: false }), N); cable.frustumCulled = false; scene.add(cable); const sn = sea.snow({ count: 1700, area: [50, 40, 50], size: 0.08 }); scene.add(sn);
  const fill = new THREE.PointLight(0x9fd4ea, 1500, 120, 1.2); scene.add(fill); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), U = V(0, 1, 0), sx = (t) => -20 + t * 3.0;
  return (t) => {
    const x = sx(t); sub.position.set(x + 46, H, 0); s.position.set(x, h(x, 0) + 2.6 + 0.35 * Math.sin(t * 0.9), 0); s.rotation.set(0.05 * Math.sin(t), 0.05 * Math.sin(t * 0.7), 0.04 * Math.sin(t * 1.1)); s.updateMatrixWorld(true);
    const a = s.localToWorld(V(0, 1.6, 0)), b = V(x + 28, H + 0.8, 0), P = (u) => V(lerp(a.x, b.x, Math.pow(u, 1.7)), lerp(a.y, b.y, u), 0.5 * Math.sin(u * 3)); for (let i = 0; i < N; i++) { const p0 = P(i / N), p1 = P((i + 1) / N), d = p1.clone().sub(p0), L = d.length(); M.compose(p0.add(p1).multiplyScalar(0.5), q.setFromUnitVectors(U, d.normalize()), V(1, L * 1.02, 1)); cable.setMatrixAt(i, M); } cable.instanceMatrix.needsUpdate = true;
    lamps.forEach((l, i) => { const f = s.localToWorld(V(1.9, 0.25, i ? 0.35 : -0.35)); l.userData.aim(f, V(x + 13, h(x + 13, 0) - 0.5, i ? 2.4 : -2.4)); });
    const k = smooth(t, 1.4, 5.8), e = k, cy = lerp(H - 7, s.position.y + 1.5, e); camera.position.set(lerp(x + 82, x + 9.5, smooth(t, 0, 4.6)), cy, lerp(42, 7.6, smooth(t, 0.8, 4.6))); { const cu = C.clamp((cy - 9 * Math.sin(e * Math.PI) - a.y) / (b.y - a.y), 0, 1), c = P(cu), w1 = smooth(e, 0, 0.18), w2 = smooth(e, 0.82, 1); camera.lookAt(V(x + 44, H + 3, 0).lerp(c, w1).lerp(V(x + 1.6, s.position.y + 0.6, 0), w2)); }
    sn.userData.centre.copy(camera.position); fill.position.copy(camera.position).add(V(0, 18, 6)); fill.intensity = lerp(1100, 170, e); return 14;
  };
}
