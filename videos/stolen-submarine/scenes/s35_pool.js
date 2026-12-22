// The secret inside: the ship cut open like a drawing. First the hidden pool, whose floor slides apart; then (params.rise) the submarine
// comes up out of the sea into the ship, and the floor shuts beneath it.
import * as C from './_common.js';
export const meta = { dur: 7.5, style: 'day', fov: 34, look: 'flat', shadowSize: 130, override: { key: [0xfff4e0, 2.8, [40, 60, 90]], hemi: [0xdde9ee, 0x44525a, 1.8] } };
export async function build({ THREE, world, sea, fx, params }) {
  const { scene, camera } = world, { V, smooth, lerp } = C, rise = params.rise; scene.fog = null; scene.background = new THREE.Color(0xb9cdd2);
  const S = await C.explorerCut(); scene.add(S); const y0 = S.userData.well;
  const flat = (w, h, c, x, y, z, o = 1) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o === 1 })); p.userData.keepMaterial = true; p.position.set(x, y, z); scene.add(p); return p; };
  // the sea as a cross-section: deep colour behind, a bright waterline, a tint over the water inside the well
  flat(1600, 500, 0x0f4257, 0, -250, -17); flat(1600, 0.7, 0xe6fbff, 0, 0, -16.9); const inside = flat(61, -y0, 0x2f9fc0, 0, y0 / 2, 9.5, 0.32), line = flat(61, 0.35, 0xe6fbff, 0, 0, 9.6, 0.9);
  const cl = C.claw({ legs: false }), G = new THREE.Group(), sub = await C.target(), pipe = C.box(0.8, 90, 0.8, 0xe6d3a4, 0, 58, 0); G.add(cl, pipe); sub.position.y = -8.7; sub.traverse((o) => o.isMesh && (o.castShadow = false)); G.add(sub); cl.scale.setScalar(1); cl.userData.close(1); G.visible = !!rise; scene.add(G);
  const bb = C.bubbles(110, 5, (R) => [-26 + R() * 52, -46, -4 + R() * 9], 7, 0.4); scene.add(bb);
  const lb = fx.textPlane('HIDDEN POOL', { color: '#ffffff', height: 4.2 }); lb.position.set(0, -14.5, 10.5); scene.add(lb);
  return (t) => {
    const g = rise ? 1 - smooth(t, 4.9, 6.6) : smooth(t, 3.2, 5.6); S.userData.gates(g); bb.visible = g > 0.1; bb.userData.update(t, 40); lb.visible = !rise; lb.material.opacity = smooth(t, 1.5, 2.0) * (1 - 0 * g);
    if (rise) G.position.y = lerp(-46, y0 + 10.2, smooth(t, 0, 4.7)); const u = smooth(t, 0, 7.5);
    if (rise) { camera.position.set(34 - 12 * u, 7 + 6 * u, 128 - 10 * u); camera.lookAt(2, -7 + 8 * u, 0); return 120; }
    const p = smooth(t, 0, 2.4); camera.position.set(lerp(74, 26, p), lerp(34, 9, p), lerp(200, 96, p) - 5 * u); camera.lookAt(0, lerp(16, 2, p), 0); return 100; };
}
