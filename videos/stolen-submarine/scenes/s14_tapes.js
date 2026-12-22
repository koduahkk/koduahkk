// The analysts go back through the recordings: reels turning, a pen trace, and the sound that doesn't belong.
import * as C from './_common.js';
export const meta = { dur: 8, style: 'indoor', fov: 36, look: 'flat', shadowSize: 12, override: { hemi: [0xf2ead8, 0x34363a, 1.9] } };
export async function build({ THREE, world, found, fx, humans }) {
  const { scene, camera } = world, { V, box, smooth } = C;
  scene.add(box(9, 0.1, 8, 0x4a4a44, 0, -0.05, 0), box(9, 3.2, 0.1, 0x6f7f7c, 0, 1.6, -2.7), box(0.1, 3.2, 8, 0x66756f, -3.4, 1.6, 0), box(0.1, 3.2, 8, 0x66756f, 3.6, 1.6, 0));
  // a wall of tape decks, racked
  const reels = []; for (const x of [-2.4, -1.45, 1.75, 2.7]) for (const y of [0.35, 1.36]) { const m = await found.model(C.M('tape'), { height: 0.95, yaw: -Math.PI / 2 }); m.traverse((o) => { if (o.isMesh) for (const q of [].concat(o.material)) { q.metalness = 0; q.color.multiplyScalar(1.7); C.unbrand(q); } }); m.position.set(x, y, -2.25); scene.add(m); m.updateMatrixWorld(true);
    m.traverse((o) => { if (o.isMesh && /Object_[25]$/.test(o.name)) reels.push(o); }); }
  // spin each reel about its own axle
  const spin = reels.map((o) => { const c = new THREE.Box3().setFromObject(o).getCenter(V(0, 0, 0)), p = new THREE.Group(); p.position.copy(c); scene.add(p); p.attach(o); return p; });
  for (const x of [-1.93, 2.23]) scene.add(box(2.05, 0.05, 0.6, 0x39423f, x, 0.33, -2.25), box(2.05, 0.05, 0.6, 0x39423f, x, 1.34, -2.25), box(2.05, 0.06, 0.62, 0x39423f, x, 2.36, -2.25));
  // the big chart between them: scrolling traces from four microphones
  const cv = document.createElement('canvas'); cv.width = 1400; cv.height = 900; const q = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const chart = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.25), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })); chart.position.set(0.16, 1.7, -2.55); scene.add(chart, box(2.07, 0.07, 0.1, 0x2d3533, 0.16, 2.36, -2.58), box(2.07, 0.07, 0.1, 0x2d3533, 0.16, 1.04, -2.58));
  const n = (x, s) => Math.sin(x * 0.9 + s) * 0.4 + Math.sin(x * 2.7 + s * 2) * 0.3 + Math.sin(x * 7.1 + s * 5) * 0.3, ev = [[620, 1], [700, 0.55]]; // two bangs, the second a little weaker
  const draw = (t) => { const sc = 640 - t * 80; q.fillStyle = '#dccfa6'; q.fillRect(0, 0, 1400, 900); q.strokeStyle = '#cdbf9a'; q.lineWidth = 2; for (let x = 0; x < 1400; x += 50) { q.beginPath(); q.moveTo(x - ((t * 80) % 50), 0); q.lineTo(x - ((t * 80) % 50), 900); q.stroke(); } for (let y = 0; y < 900; y += 50) { q.beginPath(); q.moveTo(0, y); q.lineTo(1400, y); q.stroke(); }
    for (let r = 0; r < 4; r++) { q.strokeStyle = '#1b2430'; q.lineWidth = 5; q.beginPath(); for (let x = 0; x <= 1400; x += 3) { const w = x - sc - r * 46; let y = n((x + t * 80) * 0.09, r) * 9; for (const [e, a] of ev) { const d = w - (e - 620) - 330; if (d > 0) y += Math.sin(d * 0.42) * 92 * a * Math.exp(-d / 34); } q[x ? 'lineTo' : 'moveTo'](x, 130 + r * 215 + y); } q.stroke(); }
    const k = smooth(t, 4.6, 5.2); if (k > 0) { q.strokeStyle = '#d0231c'; q.lineWidth = 13; q.beginPath(); q.ellipse(sc + 430 + 70, 450, 270, 420, 0, -1.4, -1.4 + 6.4 * k); q.stroke(); } tex.needsUpdate = true; };
  // desk and people
  scene.add(box(3.4, 0.06, 0.95, 0x6b4a30, 0.1, 0.76, -0.75), box(0.7, 0.72, 0.8, 0x5a3e28, -1.2, 0.36, -0.75), box(0.7, 0.72, 0.8, 0x5a3e28, 1.4, 0.36, -0.75)); const R = C.rnd(4); for (let i = 0; i < 14; i++) { const p = box(0.3, 0.004, 0.42, 0xe9e0c6, -0.9 + R() * 2.1, 0.795 + i * 0.003, -0.85 + R() * 0.3); p.rotation.y = R() - 0.5; scene.add(p); }
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.1, 18), new THREE.MeshStandardMaterial({ color: 0xe8e4d8 })); mug.position.set(1.05, 0.84, -0.6); scene.add(mug);
  const a = await humans.human({ outfit: 'casual', clothes: 'gentleman', seed: 14, pose: 'think', hair: 'side', colours: { shirt: 0xe9e4d4, vest: 0x6d5a44, trousers: 0x4a4f55 } }); a.position.set(-0.75, 0, -1.6); a.rotation.y = Math.PI - 0.42; const b = await humans.human({ outfit: 'casual', clothes: [['shirt', { color: 0x8fa6b6 }], ['collar', { color: 0x8fa6b6 }], ['trousers', { color: 0x4d5560 }]], seed: 31, pose: 'stand', hair: 'receding', colours: { shirt: 0xd8d4c4, trousers: 0x3a3f46 } }); b.position.set(1.15, 0, -1.7); b.rotation.y = Math.PI + 0.5; scene.add(a, b);
  const pt = { ...humans.POSES.point, upperarm_r: [-0.1, 0.12, 1], lowerarm_r: [0.35, 0.25, 1], hand_r: [0.3, 0.2, 1] };
  const key = new THREE.PointLight(0xffe9c4, 18, 11, 1.2); key.position.set(0.4, 2.9, 0.2); key.castShadow = true; scene.add(key);
  return (t) => { draw(t); spin.forEach((p) => (p.rotation.z = -t * 1.7)); b.userData.setPose(humans.mixPose('stand', pt, smooth(t, 3.9, 4.8))); a.userData.setPose(humans.mixPose('crossed', 'think', smooth(t, 1.2, 2.2)));
    const u = smooth(t, 0, 8); camera.position.set(-1.1 + 1.0 * u, 1.62, 2.7 - 1.7 * u); camera.lookAt(0.1, 1.5 + 0.1 * u, -2.4); fx.handheld(camera, t, 0.8); return 4; };
}
