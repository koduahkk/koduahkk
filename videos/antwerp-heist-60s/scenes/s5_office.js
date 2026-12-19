// E1 (~5 s): 2000. A small rented office in the diamond district. A man in a dark suit stands at the window, his
// back to us; a desk with a jeweller's loupe, folded stone papers and a lamp. Slow push past the desk.
import { diamond } from './_common.js';
export const meta = { dur: 5.5, style: 'indoor', fov: 34, look: 'flat', shadowSize: 4, override: { fog: 0.0, flat: { hemi: 1.2, point: 0.3, exposure: 0.85 } } };
export async function build({ THREE, world, props, humans }) {
  const { scene, camera } = world;
  const M = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), M(0x5a4a3c)); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // back wall with a wide window onto the street (pale sky, the brick block opposite)
  const wallC = 0x8f897e, H = 2.9, wz = -2.2;
  const pieces = [[-3.2, H / 2, 2.4, H], [3.2, H / 2, 2.4, H], [0, 0.45, 4.0, 0.9], [0, 2.65, 4.0, 0.5]];
  for (const [x, y, w, h] of pieces) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), M(wallC)); p.position.set(x, y, wz); scene.add(p); }
  const sill = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.05, 0.3), M(0xe4dccc)); sill.position.set(0, 0.92, wz + 0.1); scene.add(sill);
  for (const x of [-1, 0, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.5, 0.06), M(0xe4dccc)); m.position.set(x * 1.0, 1.65, wz); scene.add(m); }
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), new THREE.MeshBasicMaterial({ color: 0xbfcdd6 })); outside.userData.keepMaterial = true; outside.position.set(0, 3, -15); scene.add(outside);
  const opp = new THREE.Mesh(new THREE.BoxGeometry(16, 4.6, 1), M(0x7a5a4e)); opp.position.set(0, 0.0, -9); scene.add(opp);
  for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9), M(0x3a4048, 0.3)); w.position.set(-6 + i * 1.1, 0.6 + j * 1.2, -8.49); scene.add(w); }
  for (const sx of [-1, 1]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(6, H), M(wallC)); s.rotation.y = -sx * Math.PI / 2; s.position.set(sx * 3.2, H / 2, 0.8); scene.add(s); }
  // desk with the trade's tools
  const desk = props.table({ w: 1.5, d: 0.75, h: 0.76, color: 0x4a3424 }); desk.position.set(0.9, 0, -0.2); scene.add(desk);
  const top = 0.78;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.005, 0.32), M(0x1e2a24)); pad.position.set(0.8, top, -0.15); scene.add(pad);
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.006, 0.06), M(0xf2f0ea)); p.position.set(0.62 + i * 0.1, top + 0.004, -0.05 + (i % 2) * 0.05); p.rotation.y = i * 0.3; scene.add(p); }
  for (let i = 0; i < 5; i++) { const d = diamond(THREE, 0.006); d.position.set(0.78 + i * 0.03, top + 0.008, -0.2); scene.add(d); }
  const loupe = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.025, 16), M(0x2a2a2a, 0.4, 0.5)); loupe.position.set(0.98, top + 0.013, -0.25); scene.add(loupe);
  const lamp = props.lamp({ intensity: 0.5, distance: 2 }); lamp.position.set(1.4, top, -0.4); scene.add(lamp);
  const chair = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), M(0x2a2a2e)); chair.position.set(0.9, 0.46, 0.45); scene.add(chair);
  // the tenant at the window (seen from behind)
  const man = await humans.human({ body: 'man', clothes: 'suit2', pose: 'stand', hair: 'receding', hairColor: 0x3a2e24, seed: 41 });
  man.position.set(-0.6, 0, -1.65); man.rotation.y = Math.PI + 0.25; scene.add(man);
  const sun = new THREE.DirectionalLight(0xfff0d8, 1.2); sun.position.set(-2, 4, -6); scene.add(sun);
  return (t, u) => {
    const e = THREE.MathUtils.smoothstep(u, 0, 1);
    camera.position.set(2.2 - e * 0.7, 1.7, 3.1 - e * 0.8); camera.lookAt(-0.2 + e * 0.1, 1.2, -1.6);
    world.aimKey(0, 0, 0);
    return camera.position.distanceTo(man.position);
  };
}
