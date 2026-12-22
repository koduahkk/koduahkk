// Less than a day later: an aircraft carrier on an empty sea. Far away, nothing else to see.
import * as C from './_common.js';
import * as sea from '/lib/sea.js';
export const meta = { dur: 7, style: 'dusk', fov: 32, look: 'flat', shadowSize: 160, override: { sky: ['#6f8fb4', '#e9d3bd'], fog: 0.0006, hemi: [0xdfeaf6, 0x3a4658, 1.25], key: [0xffead0, 1.5, [60, 40, 40]] } };
export async function build({ THREE, world, found }) {
  world.camera.near = 2; world.camera.updateProjectionMatrix(); const { scene, camera } = world, { smooth, lerp } = C; const o = sea.ocean({ amp: 0.9, dir: 1.1, size: 900, div: 190, far: 6000, color: 0x1c4a78, crest: 0x7fb0d4 }); scene.add(o); const sun = C.flat(new THREE.CircleGeometry(110, 60), 0xfff0d0, { fog: false }); sun.position.set(-250, 70, -2600); scene.add(sun);
  const s = C.matte(await found.model(C.M('cvn'), { length: 330 }), 2.6), g = new THREE.Group(); g.add(s); scene.add(g); const du = C.dustCloud(scene, { n: 40, color: 0xffffff, size: 6, opacity: 0.6 });
  return (t) => { o.userData.update(t); g.position.set(lerp(-14, 14, t / 7), -8 + 0.5 * Math.sin(t * 0.6), -120); g.rotation.set(0.004 * Math.sin(t * 0.7), Math.PI / 2 + 0.35, 0.006 * Math.sin(t * 0.5)); du(t, g.position.x - 150, 0, -66, { r: 26, rise: 3, speed: 0.25, amt: 0.6 }); const u = smooth(t, 0, 7); camera.position.set(lerp(-60, -20, u), lerp(16, 34, u), lerp(230, 262, u)); camera.lookAt(lerp(-8, 0, u), lerp(20, 14, u), -120); return 260; };
}
