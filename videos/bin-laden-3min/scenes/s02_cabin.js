// B (6 s): inside the Black Hawk cabin, red night lighting. SEALs in helmets and night-vision goggles sit along both
// sides; the open door on the right shows moonlit peaks sliding past. Cabin shell code-built (no interior model on
// Sketchfab fits); the view out uses the found mountains.
import { range, glow } from './_common.js';
export const meta = { dur: 6, style: 'night', fov: 62, look: 'flat', shadowSize: 6 };
export async function build({ THREE, world, humans, found }) {
  const { scene, camera } = world;
  const M = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const cab = new THREE.Group(); scene.add(cab);
  const W = 2.2, H = 1.45, L = 3.4, wall = M(0x3b3f45);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.05, L), M(0x24262a)); cab.add(floor);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(W, 0.05, L), wall); roof.position.y = H; cab.add(roof);
  const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.05), wall); back.position.set(0, H / 2, -L / 2); cab.add(back);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.05, H, L), wall); left.position.set(-W / 2, H / 2, 0); cab.add(left);
  // right side: open door gap between z -0.6 .. 1.2
  for (const [z0, z1] of [[-L / 2, -0.6], [1.2, L / 2]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, H, z1 - z0), wall); p.position.set(W / 2, H / 2, (z0 + z1) / 2); cab.add(p); }
  // ribs, cargo straps, seat benches
  for (let z = -1.5; z <= 1.5; z += 0.5) { const r = new THREE.Mesh(new THREE.BoxGeometry(W, 0.06, 0.06), M(0x2b2e33)); r.position.set(0, H - 0.04, z); cab.add(r); }
  for (const x of [-0.85, 0.85]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 2.6), M(0x4a4f3e)); b.position.set(x, 0.42, -0.2); cab.add(b); }
  const lamp = glow(THREE, new THREE.BoxGeometry(0.3, 0.03, 0.08), 0xff3020); lamp.position.set(0, H - 0.06, -0.8); cab.add(lamp);
  const red = new THREE.PointLight(0xff3a22, 6, 5, 1.2); red.position.set(0, H - 0.2, -0.5); cab.add(red);
  // SEALs on both benches, facing the aisle
  const men = [];
  const seats = [[-0.78, -0.75], [-0.78, -0.05], [-0.78, 0.65], [-0.78, 1.35], [0.78, -0.95], [0.78, 1.5]];
  for (let i = 0; i < seats.length; i++) {
    const m = await humans.human({ body: 'man', outfit: 'operator', pose: 'sit', clothes: [['shirt', { color: 0x4d5240 }], ['trousers', { color: 0x464b39 }]], seed: 20 + i, beard: i % 2 ? 'full' : 'short' });
    m.position.set(seats[i][0] * 0.98, 0.0, seats[i][1]); m.rotation.y = seats[i][0] < 0 ? Math.PI / 2 : -Math.PI / 2; cab.add(m); men.push(m);
  }
  // outside: moonlit mountains seen through the door
  const out = await range(THREE, found, { count: 16, r: [400, 1400], size: [500, 900], seed: 11, k: 0.55 }); scene.add(out);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), M(0x283039, 1)); ground.rotation.x = -Math.PI / 2; ground.position.y = -40; scene.add(ground);
  out.position.y = -40;
  return (t, u) => {
    cab.position.y = Math.sin(t * 9) * 0.006; cab.rotation.z = Math.sin(t * 1.3) * 0.006;
    out.rotation.y = -t * 0.03;
    camera.position.set(0.05 + u * 0.08, 1.12, -1.62 + u * 0.12); camera.lookAt(0.25, 0.72, 1.2);
    men.forEach((m) => m.userData.update?.(t));
    return 1.6;
  };
}
