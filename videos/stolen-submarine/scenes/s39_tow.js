// The covered barge under tow, off the dry hills of the California coast.
import * as C from './_common.js';
export const meta = { dur: 6.5, style: 'sea', fov: 40, look: 'flat', shadowSize: 200, override: { fog: 0.0009, sky: ['#5d93b4', '#e6d9bc'], bg: 0xd2cdb8, hemi: [0xe6eef2, 0x5a5a48, 2.0], key: [0xfff0cc, 3.4, [60, 60, 70]] } };
export async function build({ THREE, world, sea, fx, period }) {
  const { scene, camera } = world, { V } = C; const o = sea.ocean({ amp: 0.45, dir: 0.3, size: 560, div: 180, color: 0x1e5468, crest: 0x7fb0b8 }); scene.add(o);
  const mt = period.alpine({ size: 2400, seed: 23, road: false, peak: 150, valley: 330, rock: 0x9a7f56, snow: 0x8f8450, grass: 0x8a8148, snowLine: 2 }), mg = mt.isObject3D ? mt : mt.mesh || mt.group; mg.position.set(-60, -8, -190); scene.add(mg);
  const B = C.barge(); scene.add(B); const T = await C.tug(); scene.add(T); const T2 = await C.tug(); scene.add(T2); const men = null;
  const rope = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x2b2b2b })); scene.add(rope);
  const fm = new THREE.MeshBasicMaterial({ color: 0xe6f3f3, transparent: true, opacity: 0.6, depthWrite: false }), foam = [], R = C.rnd(6); for (let i = 0; i < 170; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(1, 8).rotateX(-Math.PI / 2), fm); f.userData = { keepMaterial: true, u: R(), v: R(), s: 0.6 + R() * 1.5, k: i % 3 }; scene.add(f); foam.push(f); }
  return (t) => { const x = -26 + t * 3.2; sea.ride(B, o, t, { len: 99, beam: 32, x: x - 20, z: 0, k: 0.3 }); sea.ride(T, o, t, { len: 32, beam: 10, x: x + 78, z: 0, yaw: 0, k: 1 }); sea.ride(T2, o, t, { len: 32, beam: 10, x: x - 40, z: 25, yaw: 0.1, k: 1 });
    const a = V(x + 64, 3, 0), b = V(x + 29.5, 4.5, 0), mid = a.clone().lerp(b, 0.5).add(V(0, -1.6 - 0.4 * Math.sin(t * 1.2), 0)); rope.geometry.dispose(); rope.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 20, 0.16, 6);
    foam.forEach((f) => { const { u, v, s, k } = f.userData, w = (u + t * 0.09) % 1, hx = k ? x + 92 : x + 30, len = k ? 60 : 125, px = hx - w * len, pz = (v < 0.5 ? -1 : 1) * (k ? 1.5 + w * 13 * (0.6 + v % 0.5) : 16.5 + w * 6 * (v % 0.5)); f.position.set(px, o.userData.height(px, pz, t) + 0.12, pz); f.scale.set(s * 2 * (1 - w * 0.5), 1, s * (1 - w * 0.5)); });
    camera.position.set(96 - t * 2.4, 13 + t * 0.7, 104); camera.lookAt(x + 24, 7, 0); fx.handheld(camera, t, 0.6); return 120; };
}
