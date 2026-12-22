// Over the pilots' shoulders: the lit town ahead, and one walled house picked out in red.
import * as C from './_common.js';
export const meta = { dur: 5, style: 'night', fov: 38, look: 'flat', shadowSize: 120 };
export async function build({ THREE, world }) {
  world.camera.near = 0.8; world.camera.updateProjectionMatrix(); const { scene, camera } = world, { smooth, lerp } = C; scene.fog.density = 0.0012; world.key.intensity *= 0.85;
  const free = (x, z) => x > -44 && x < 42 && z > -40 && z < 40; await C.sleepingTown(scene, { avoid: free, area: [[-240, 240], [-330, 150]], k: 0.62, mk: 0.8, lamps: 90 }); for (const g of scene.children) if (g.geometry?.type === 'SphereGeometry') g.scale.setScalar(2.2);
  const comp = await C.compound({ k: 0.8 }); scene.add(comp); comp.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(comp);
  const x0 = b.min.x, x1 = b.max.x, z0 = b.min.z, z1 = b.max.z, bars = []; for (const [w, d, x, z] of [[x1 - x0, 1.1, (x0 + x1) / 2, z0], [x1 - x0, 1.1, (x0 + x1) / 2, z1], [1.1, z1 - z0, x0, (z0 + z1) / 2], [1.1, z1 - z0, x1, (z0 + z1) / 2]]) { const m = C.flat(new THREE.BoxGeometry(w, 0.7, d), 0xff2430); m.position.set(x, 4.6, z); scene.add(m); bars.push(m); }
  const hs = [await C.blackhawk({ bright: 6 }), await C.blackhawk({ bright: 6 })]; scene.add(...hs);
  return (t) => { const z = 132 - t * 14; hs.forEach((h, i) => { h.position.set(i ? 15 : -13, 31 - t * 1.0 + i * 2, z + i * 12); h.rotation.set(0.09, Math.PI, Math.sin(t + i) * 0.03, 'YXZ'); h.userData.spin(t); });
    const k = smooth(t, 0.9, 1.5); bars.forEach((m) => { m.visible = k > 0.01 && (t > 2.3 || Math.sin(t * 16) > -0.4); m.scale.y = 0.5 + 0.5 * k; });
    camera.position.set(lerp(14, 6, t / 5), 50 - t * 0.8, z + 34); camera.lookAt(0, 0, z - 74); return 90; };
}
