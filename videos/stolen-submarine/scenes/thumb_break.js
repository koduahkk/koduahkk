// Thumbnail only: the instant the hull tears out of the claw, seen close, lit red from the break. params.v camera, params.t moment
import * as C from './_common.js'; import * as S from './s76_slide.js'; import { breakArms } from './s74_snap.js';
export const meta = { dur: 2, style: 'deep', fov: 46, look: 'flat', shadowSize: 70, override: { fog: 0.004 } };
export async function build(a) {
  const { world, params = {}, THREE } = a, { scene, camera } = world, { V } = C, step = await S.build(a), v = params.v || 0, T = params.t ?? 2.6, R = C.rnd(21); step(T);
  // the two broken arms, tumbling, and steel splinters flying out of the break
  let cl; scene.traverse((o) => { if (o.userData.arms) cl = o; }); cl.userData.arms.slice(2, 4).forEach((h, i) => h.children.forEach((g) => { if (g.isGroup) { g.visible = true; g.position.set(i ? 5 : -2, -5 - i * 2.5, 7 + i * 2); g.rotation.set(0.9, 0.5 - i, i ? -0.9 : 1.0); } }));
  const at = V(-5, 8 + 0.5, 5); for (let i = 0; i < 110; i++) { const k = i % 4 == 0, m = new THREE.Mesh(k ? new THREE.BoxGeometry(0.2 + R() * 0.7, 0.2 + R() * 0.5, 0.2) : new THREE.TetrahedronGeometry(0.15 + R() * 0.5), k ? new THREE.MeshStandardMaterial({ color: 0xe0a030 }) : new THREE.MeshBasicMaterial({ color: [0xffe9a0, 0xffb347, 0xff6a2a][i % 3], fog: false })); if (!k) m.userData.keepMaterial = true; const d = V(R() - 0.5, R() - 0.45, R() * 0.7).normalize().multiplyScalar(2 + R() * R() * 17); m.position.copy(at).add(d); m.rotation.set(R() * 6, R() * 6, R() * 6); scene.add(m); }
  const red = new THREE.PointLight(0xff4a1c, params.r ?? 260, 60, 1.6); red.position.set(-5, 5, 12); scene.add(red);
  const [p, q] = [[V(-24, 1, 38), V(-19, 2, 0)], [V(26, -2, 38), V(-9, 3, 0)], [V(-34, -8, 30), V(-19, 4, 0)]][v];
  return () => { camera.position.copy(p); camera.lookAt(q); return p.length(); };
}
