import { A, cards } from './_found.js';
// 45.4–49.6 s: inside a parked van: a man in a flat cap kneels in the dark behind the half-open back doors, rifle
// ready; outside, the motorcade slides across the doorway. Slow push over his shoulder.
export const meta = { dur: 4.2, style: 'day', fov: 40, look: 'flat', shadowSize: 30, override: { fog: 0.002 } };
const V = 7;
export async function build({ THREE, world, period, humans, found }) {
  const { scene, camera } = world;
  await found.sky(world, A('sky/cobblestone_parish_road/sky.jpg'), { yaw: 2.9, fog: 0.002, fogRow: 16 });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 1, map: await found.surface(A('tex/cobblestone_04'), { repeat: 140 }) }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; g.userData.keepMaterial = true; scene.add(g);
  // van body: dark plank box open at +z, floor 0.6 m up
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a3029, roughness: 0.9, side: THREE.DoubleSide });
  const W = 2.0, H = 1.9, L = 4.2, F = 0.6;
  const panel = (w, h, x, y, z, ry = 0, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wood); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.receiveShadow = true; scene.add(m); return m; };
  panel(W, L, 0, F, -L / 2, 0, -Math.PI / 2);          // floor
  panel(W, L, 0, F + H, -L / 2, 0, Math.PI / 2);       // roof
  panel(L, H, -W / 2, F + H / 2, -L / 2, Math.PI / 2); // left
  panel(L, H, W / 2, F + H / 2, -L / 2, -Math.PI / 2); // right
  panel(W, H, 0, F + H / 2, -L);                       // front
  const doorL = panel(W / 2, H, -W / 2 - 0.45, F + H / 2, 0.45, Math.PI / 2 - 0.25); // doors half open
  const doorR = panel(W / 2, H, W / 2 + 0.45, F + H / 2, 0.45, -Math.PI / 2 + 0.25);
  const sacks = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.7), new THREE.MeshStandardMaterial({ color: 0x8b7a55, roughness: 1 }));
  sacks.position.set(-0.5, F + 0.25, -3.4); scene.add(sacks);
  const man = await humans.human({ body: 'man', outfit: 'coat', hat: 'flatcap', pose: 'aim', rifle: 'bolt', coatColor: 0x2a2826, hatColor: 0x3a352f });
  man.position.set(0.25, F - 0.55, -1.0); man.rotation.y = -0.15; scene.add(man); // kneeling: sunk to the knees
  const kinds = [['open', 0], ['limo', -13], ['open', -29]];
  const cars = kinds.map(([k, off], i) => { const c = period.vintageCar({ kind: k, flags: k === 'limo' ? 0xb5121b : false, speed: V, seed: i + 5 });
    c.userData.off = off; scene.add(c); return c; });
  return (t, u) => {
    cars.forEach((c) => { c.position.set(-16 + c.userData.off + V * (t + 0.6), 0.02, 14); });
    camera.position.set(-0.45 + u * 0.15, F + 1.45, -3.3 + u * 0.7);
    camera.lookAt(0.3, F + 1.1, 6);
    world.aimKey(0, 0, 8);
    return 9;
  };
}
