// How deep is 16,500 feet? Empire State Buildings stacked from the sea floor: twelve of them, and only the last breaks the surface. 1 unit = 10 m.
import * as C from './_common.js';
export const meta = { dur: 9, style: 'day', fov: 40, look: 'flat', shadowSize: 60 };
export async function build({ THREE, world, found, fx }) {
  const { scene, camera } = world, { V, smooth, lerp } = C, H = 44.3, D = 502.9; scene.fog = null;
  const cv = document.createElement('canvas'); cv.width = 8; cv.height = 1024; const q = cv.getContext('2d'), g = q.createLinearGradient(0, 1024, 0, 0); for (const [k, c] of [[0, '#02080f'], [0.3, '#051a2b'], [0.65, '#0c3f5c'], [0.9, '#2d86a0'], [1, '#62b9c4']]) g.addColorStop(k, c); q.fillStyle = g; q.fillRect(0, 0, 8, 1024);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const flat = (w, h, m, x, y, z) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial(m)); p.userData.keepMaterial = true; p.position.set(x, y, z); scene.add(p); return p; };
  flat(6000, D, { map: tx }, 0, D / 2, -9); flat(6000, 900, { color: 0xcfdadb }, 0, D + 450, -9.5); flat(6000, 1.4, { color: 0xf2ffff }, 0, D, -8.8); flat(6000, 400, { color: 0x1a2226 }, 0, -201, 45);
  scene.add(C.box(1200, 2, 60, 0x39443f, 0, -1, 16)); const R = C.rnd(4); for (let i = 0; i < 260; i++) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.3 + R() * 0.5, 6, 5), new THREE.MeshStandardMaterial({ color: 0x20282a })); n.position.set(-90 + R() * 180, 0.1, R() * 28 - 6); scene.add(n); }
  const w = await C.wreck({ aft: false }); w.scale.setScalar(0.1); w.position.set(-14, 0, 14); scene.add(w);
  const b0 = await found.model(C.M('esb'), { height: H }); b0.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { m.metalness = 0; m.color.multiplyScalar(1.5); } });
  const bs = [...Array(12)].map((_, i) => { const b = i ? b0.clone() : b0; b.position.set(0, i * H, 0); scene.add(b); return b; });
  const ship = await C.explorer({ crates: false, detail: false }); ship.scale.setScalar(0.1); ship.position.set(-34, D, 0); scene.add(ship);
  const l1 = fx.textPlane('SURFACE', { color: '#ffffff', height: 17 }), l2 = fx.textPlane('SEA FLOOR', { color: '#ffffff', height: 17 }), l3 = fx.textPlane('16,500 FEET', { color: '#ff4a3a', height: 30 }); l1.position.set(-150, D - 16, 0); l2.position.set(-150, 14, 0); l3.position.set(150, D / 2, 0); scene.add(l1, l2, l3);
  const m = fx.measure([70, 0, 0], [70, D, 0], { color: 0xff3a2a, width: 2, tick: 12, up: [1, 0, 0] }); scene.add(m);
  return (t) => {
    bs.forEach((b, i) => { const a = i ? 2.0 + (i - 1) * 0.24 : -9, k = smooth(t, a, a + 0.26); b.visible = k > 0; b.position.y = i * H + (1 - k) * 60; });
    const u = smooth(t, 1.7, 5.4), e = Math.pow(u, 1.6); const d = lerp(78, 790, e); camera.position.set(lerp(-26, 14, u), lerp(11, D * 0.52, e), d); camera.lookAt(lerp(-3, 6, u), lerp(20, D * 0.53, e), 0);
    m.setProgress(smooth(t, 5.2, 6.4)); for (const [l, a] of [[l1, 5.2], [l2, 5.0], [l3, 6.2]]) l.material.opacity = smooth(t, a, a + 0.4); return d;
  };
}
