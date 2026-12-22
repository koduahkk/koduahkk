// Thumbnail only, not to scale: the ship in daylight above, the claw on its pipe, the submarine in the dark below
import * as C from './_common.js';
export const meta = { dur: 2, style: 'deep', fov: 30, look: 'flat', shadowSize: 90, override: { fog: 0.0001 } };
export async function build({ THREE, world, sea }) {
  const { scene, camera } = world, { V } = C, WL = 26;
  const sheet = (y0, y1, stops, z) => { const c = document.createElement('canvas'); c.width = 4; c.height = 512; const q = c.getContext('2d'), g = q.createLinearGradient(0, 0, 0, 512); stops.forEach(([k, s]) => g.addColorStop(k, s)); q.fillStyle = g; q.fillRect(0, 0, 4, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(500, y1 - y0), new THREE.MeshBasicMaterial({ map: t, fog: false, toneMapped: false })); m.userData.keepMaterial = true; m.position.set(0, (y0 + y1) / 2, z); scene.add(m); };
  sheet(WL, 140, [[0, '#f0b35a'], [0.6, '#f4c878'], [1, '#fbe7b8']], -60); sheet(-60, WL, [[0, '#1fa3b8'], [0.25, '#0c6282'], [0.6, '#062a45'], [1, '#020a14']], -59);
  const ship = await C.explorer({ crates: false }); ship.scale.setScalar(0.52); ship.position.set(0, WL, -8); scene.add(ship);
  const sub = await C.target(); sub.scale.setScalar(1.75); sub.position.set(0, -31, 0); scene.add(sub);
  const c = C.claw({ legs: false }); c.userData.close(0.1); c.scale.setScalar(1.5); c.position.set(0, -5, -1); scene.add(c, C.steel([[V(0, 15, 0), V(0, WL + 1, 0), 0.9]], 0xf0d9a0, 14));
  const l = sea.lamp({ intensity: 520, length: 120, angle: 0.9, beam: 0, shadow: false }), l2 = sea.lamp({ intensity: 520, length: 120, angle: 0.9, beam: 0 }); scene.add(l, l2); const sun = new THREE.DirectionalLight(0xfff0d0, 0.9); sun.position.set(-40, 90, 90); scene.add(sun);
  return () => { camera.position.set(-24, 11, 170); camera.lookAt(-24, 11, 0); l.userData.aim(V(-40, 10, 60), V(-10, -18, 0)); l2.userData.aim(V(45, 4, 60), V(15, -18, 0)); return 152; };
}
