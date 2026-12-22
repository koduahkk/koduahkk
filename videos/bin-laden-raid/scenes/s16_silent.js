// No telephone, no email: a phone and a computer nobody uses, in a shuttered room. The red strokes land on the words.
import * as C from './_common.js';
export const meta = { dur: 5, style: 'night', fov: 32, look: 'flat', shadowSize: 5 };
export async function build({ THREE, world, found, fx, params }) {
  const { scene, camera } = world, { box, smooth, lerp } = C, R = C.rnd(3); world.key.intensity *= 0.3; scene.add(box(6, 3, 0.1, 0x4b463e, 0, 1.4, -1.1), box(2.6, 0.06, 1.1, 0x6a4a2e, 0, 0.72, -0.35), box(6, 0.1, 5, 0x2f2b28, 0, -0.05, 0)); for (let i = 0; i < 9; i++) { const s = C.flat(new THREE.PlaneGeometry(1.7, 0.035), 0xb88d58); s.position.set(0, 1.08 + i * 0.075, -1.04); scene.add(s); }
  const ph = C.matte(await found.model(C.M('phone'), { width: 0.36 }), 0.75); ph.position.set(-0.47, 0.75, -0.3); ph.rotation.y = params.r ?? -1.2; scene.add(ph); const lp = C.matte(await found.model(C.M('laptop'), { width: 0.46 }), 1.1); lp.position.set(0.45, 0.75, -0.36); lp.rotation.y = -0.3; scene.add(lp);
  // cut cord, dust
  const cord = C.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([C.V(-0.62, 0.77, -0.35), C.V(-0.9, 0.765, -0.2), C.V(-0.72, 0.765, 0.02), C.V(-0.98, 0.765, 0.1)]), 40, 0.008, 6), 0x17181b); scene.add(cord);
  const X = []; for (const [x, y, z, s, a] of [[-0.47, 0.87, -0.1, 0.24, 0.7], [0.45, 0.93, -0.12, 0.27, 2.5]]) for (const k of [1, -1]) { const b = C.flat(new THREE.BoxGeometry(s * 2, 0.034, 0.012), 0xff2430, { depthTest: false }); b.renderOrder = 20; b.position.set(x, y, z); b.rotation.z = k * 0.72; scene.add(b); X.push([b, a + (k < 0 ? 0.16 : 0)]); }
  const l = new THREE.PointLight(0xffc988, 5, 4, 1.2); l.position.set(0, 1.9, 0.5); scene.add(l);
  return (t) => { X.forEach(([b, a]) => { const k = smooth(t, a, a + 0.14); b.visible = k > 0.01; b.scale.x = k; }); const u = smooth(t, 0, 5); camera.position.set(lerp(-0.25, 0.22, u), 1.28, lerp(1.75, 1.5, u)); camera.lookAt(lerp(-0.06, 0.06, u), 0.9, -0.4); return 1.8; };
}
