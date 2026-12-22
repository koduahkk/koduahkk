// Seven thousand pounds on one square inch: two full-size 1960s cars standing on a steel cube one inch wide.
import * as C from './_common.js';
export const meta = { dur: 7, style: 'indoor', fov: 34, look: 'flat', shadowSize: 12, override: { hemi: [0xdce6ea, 0x283036, 1.5] } };
export async function build({ THREE, world, found, fx }) {
  const { scene, camera } = world, { V, box, smooth, lerp } = C, s = 0.0254; scene.background = new THREE.Color(0x16242c);
  scene.add(box(60, 0.2, 60, 0x2c3c44, 0, -0.1, 0)); const P = 1.25, cube = box(s, P, s, 0xe3e8ea, 0, P / 2, 0); scene.add(cube); const core = box(s * 1.02, P - s * 1.2, s * 1.02, 0, 0, (P - s * 1.2) / 2, 0); core.material = new THREE.MeshBasicMaterial({ color: 0xff4a3a }); core.userData.keepMaterial = true; scene.add(core);
  const r = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.058, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); r.userData.keepMaterial = true; r.position.y = P - 0.03; scene.add(r);
  const c = await found.model(C.M('car'), { length: 5.3 }); c.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { m.metalness = 0; m.color.multiplyScalar(2.6); } }); const c2 = c.clone(); c2.traverse((o) => { if (o.isMesh) { o.material = [].concat(o.material).map((m) => { const n = m.clone(); n.color.multiply(new THREE.Color(1.5, 0.75, 0.6)); return n; }); if (o.material.length === 1) o.material = o.material[0]; } });
  const h = new THREE.Box3().setFromObject(c).getSize(V(0, 0, 0)).y, top = new THREE.Group(); c.rotation.y += 0.5; c2.rotation.y += 0.62; c2.position.y = h * 0.98; top.add(c, c2); scene.add(top);
  const lb = fx.textPlane('ONE SQUARE INCH', { color: '#ffffff', height: 0.012 }); lb.position.set(0, P + 0.03, 0.02); scene.add(lb);
  const k = new THREE.PointLight(0xfff0d8, 60, 30, 1.3); k.position.set(4, 6.5, 6); k.castShadow = true; const k2 = new THREE.PointLight(0x8fc6e0, 26, 30, 1.3); k2.position.set(-6, 3, 4); scene.add(k, k2);
  const l2 = fx.textPlane('ONE SQUARE INCH', { color: '#ff5a48', height: 0.24 }); l2.position.set(1.55, 0.62, 0); const ar = box(0.42, 0.025, 0.01, 0, 0.32, 0.62, 0); ar.material = new THREE.MeshBasicMaterial({ color: 0xff5a48 }); ar.userData.keepMaterial = true; scene.add(l2, ar);
  return (t) => { l2.material.opacity = smooth(t, 3.1, 3.5); ar.visible = t > 3.1; const drop = [1.7, 2.5].map((a) => smooth(t, a, a + 0.32)); c.position.y = P + (1 - drop[0]) * 7; c2.position.y = P + h * 0.66 + (1 - drop[1]) * 8; const hit = [2.02, 2.82].reduce((a, x) => a + (t > x ? Math.exp(-(t - x) * 6) * Math.sin((t - x) * 38) : 0), 0); top.rotation.z = hit * 0.012;
    const u = smooth(t, 1.3, 3.2), d = lerp(0.27, 8.6, Math.pow(u, 2.2)); camera.position.set(d * 0.28, lerp(P + 0.06, 1.5, u), d); camera.lookAt(0, lerp(P, 1.75, u), 0); camera.position.y += hit * 0.02; lb.material.opacity = 1 - smooth(t, 1.4, 1.9); lb.quaternion.copy(camera.quaternion); return d; };
}
