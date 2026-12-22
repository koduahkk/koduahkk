// "But somebody else has been listening": a line of hydrophones on the sea floor, a cable running into the dark, and a sound passing through.
import * as C from './_common.js';
export const meta = { dur: 9, style: 'deep', fov: 42, look: 'flat', shadowSize: 60, override: { fog: 0.014 } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world, { V, smooth } = C; const bed = sea.seabed({ size: 400, area: 60, relief: 1.2, color: 0x6f8386, nodules: 700 }); scene.add(bed); const h = bed.userData.h;
  const N = 9, phones = [];
  for (let i = 0; i < N; i++) { const x = -i * 15, z = Math.sin(i * 0.7) * 1.6, g = new THREE.Group(); const m = []; for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.4; m.push([V(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5), V(0, 2.1, 0), 0.07], [V(Math.cos(a) * 1.2, 0.45, Math.sin(a) * 1.2), V(Math.cos(a + 2.094) * 1.2, 0.45, Math.sin(a + 2.094) * 1.2), 0.045]); }
    g.add(C.steel(m, 0xc7a53c)); const can = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.5, 24), new THREE.MeshStandardMaterial({ color: 0xc9cfca })); can.position.y = 2.7; const cage = C.steel([...Array(8)].map((_, k) => [V(Math.cos(k * 0.785) * 0.42, 3.4, Math.sin(k * 0.785) * 0.42), V(Math.cos(k * 0.785) * 0.3, 4.3, Math.sin(k * 0.785) * 0.3), 0.035]), 0x59666a); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 14), new THREE.MeshStandardMaterial({ color: 0x262d30 })); ball.position.y = 3.85; const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.1, 20), can.material); cap.position.y = 4.32; for (const y of [2.15, 3.1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.05, 8, 28).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x394347 })); r.position.y = y; g.add(r); }
    const lamp = C.glow(0x63ffb0, 0.09); lamp.position.set(0.3, 2.9, 0.34); g.add(can, cage, ball, cap, lamp); g.position.set(x, h(x, z), z); scene.add(g); phones.push([g, lamp]); }
  const pts = []; for (let x = 22; x > -(N + 2) * 15; x -= 5) { const i = -x / 15, z = Math.sin(i * 0.7) * 1.6 + 1.1 + 0.5 * Math.sin(x * 0.12); pts.push(V(x, h(x, z) + 0.1, z)); } const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.13, 8), new THREE.MeshStandardMaterial({ color: 0x20282b })); cable.castShadow = true; scene.add(cable);
  scene.add(sea.snow({ count: 1300, area: [50, 24, 40], centre: [-8, 8, 4], size: 0.06 }));
  const l1 = sea.lamp({ intensity: 170, length: 30, angle: 0.5, beam: 0, shadow: true }), l2 = sea.lamp({ intensity: 200, length: 40, angle: 0.5, beam: 0 }); scene.add(l1, l2);
  // the sound: shells of pressure sweeping down the line
  const waves = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.006, 6, 120), new THREE.MeshBasicMaterial({ color: 0x8ff0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.userData.keepMaterial = true; scene.add(m); return m; });
  return (t) => {
    waves.forEach((w, i) => { const s = (t - 2.4 - i * 0.55), r = Math.max(0.01, s * 21); w.position.set(-105, 6, -8); w.rotation.y = Math.PI / 2 - 0.5; w.scale.setScalar(r * 1.1); w.position.x = -105 + r * 0.85; w.material.opacity = s > 0 ? 0.7 * Math.exp(-s * 0.28) : 0; });
    phones.forEach(([g, l], i) => { const at = 2.4 + (105 - i * 15) / 20, k = Math.max(0, 1 - Math.abs(t - at - 0.3) * 1.4); l.scale.setScalar(1 + 2.6 * k); l.material.color.set(k > 0.05 ? 0xff5a3c : 0x63ffb0); });
    camera.position.set(12 - t * 0.9, 3.1 + t * 0.22, 9.2 - t * 0.28); camera.lookAt(-9 - t * 0.7, 2.9, -0.4); l1.userData.aim(V(11 - t * 0.9, 12, 14), V(-1 - t, 2, 0)); l2.userData.aim(V(-16, 18, 14), V(-33, 1, 0)); return 13;
  };
}
