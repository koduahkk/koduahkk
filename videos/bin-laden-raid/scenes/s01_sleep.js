// The quiet opening: a town asleep under dark mountains. One window is lit; the camera sinks slowly toward it.
import * as C from './_common.js';
export const meta = { dur: 11, style: 'night', fov: 34, look: 'flat', shadowSize: 90 };
export async function build({ THREE, world, fx }) {
  world.camera.near = 0.8; world.camera.updateProjectionMatrix(); const { scene, camera } = world, { box, smooth, lerp } = C;
  scene.fog.density = 0.0012; world.key.intensity *= 0.6; const hero = (x, z) => Math.abs(x - 6) < 13 && z > -14 && z < 40;
  await C.sleepingTown(scene, { avoid: hero, lamps: 26, trees: 90, area: [[-300, 300], [-420, 90]], k: 0.42, mk: 0.8 });
  const g = new THREE.Group(); g.position.set(6, 0, 0); scene.add(g); g.add(box(11, 7.4, 9, 0x565c6c, 0, 3.7, 0), box(11.6, 0.3, 9.6, 0x4a4f5e, 0, 7.5, 0), box(11.4, 0.8, 0.2, 0x525866, 0, 7.95, 4.6), box(4, 2.4, 4, 0x525866, -2.8, 8.8, -1.5)); for (const [x, y] of [[-3.4, 1.9], [0, 1.9], [3.4, 1.9], [-3.4, 5.4], [3.4, 5.4]]) g.add(box(1.7, 1.7, 0.12, 0x12151d, x, y, 4.5));
  const w = C.flat(new THREE.PlaneGeometry(1.7, 1.7), 0xffc877); w.position.set(0, 5.4, 4.6); g.add(w, box(0.09, 1.7, 0.06, 0x3c3126, 0, 5.4, 4.64), box(1.9, 0.12, 0.2, 0x55585f, 0, 4.5, 4.65)); const lk = new THREE.PointLight(0xffb860, 26, 16, 1.4); lk.position.set(6, 5.2, 7.2); scene.add(lk);
  const wire = new THREE.CatmullRomCurve3([C.V(-60, 9, 14), C.V(-20, 7.6, 16), C.V(20, 7.6, 17), C.V(60, 9, 18)]); scene.add(C.mesh(new THREE.TubeGeometry(wire, 60, 0.05, 5), 0x0e1016));
  return (t) => { const u = smooth(t, 0, 11) * 0.75 + t / 11 * 0.25; camera.position.set(lerp(-34, 0, u), lerp(33, 11, u), lerp(92, 34, u)); camera.lookAt(lerp(12, 6, u), lerp(17, 6.4, u), lerp(-60, 0, u)); return 60; };
}
