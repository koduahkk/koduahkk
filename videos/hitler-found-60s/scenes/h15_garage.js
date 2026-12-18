import { A } from './_found.js';
// 52.0–56.6 s: a dark garage; ceiling lamps flicker on one row at a time, then the parked limousines' headlights
// come on. Slow dolly in down the aisle.
export const meta = { dur: 4.6, style: 'interior', fov: 38, look: 'flat', shadowSize: 30, override: { fog: 0.02 } };
export async function build({ THREE, world, period, found }) {
  const { scene, camera } = world;
  const conc = (rep) => found.surface(A('tex/concrete_floor_01'), { repeat: rep });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.85, metalness: 0.0, map: await conc(10) }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.keepMaterial = true; scene.add(floor);
  const wall = new THREE.MeshStandardMaterial({ color: 0x3e3c3a, roughness: 1, side: THREE.BackSide, map: await conc(4) });
  const room = new THREE.Mesh(new THREE.BoxGeometry(24, 6.4, 30), wall); room.position.set(0, 3, -6); scene.add(room);
  const lamps = [], glow = new THREE.MeshBasicMaterial({ color: 0xfff2d6 });
  for (let i = 0; i < 3; i++) for (const x of [-4, 4]) {
    const z = -1 - i * 6;
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 24), glow); d.position.set(x, 5.95, z); d.userData.keepMaterial = true; scene.add(d);
    const l = new THREE.PointLight(0xffe7c2, 0, 14, 1.6); l.position.set(x, 5.6, z); scene.add(l);
    lamps.push([d, l, i]);
  }
  const heads = [];
  [[-4.2, -10], [0, -11], [4.2, -10]].forEach(([x, z], i) => {
    const c = period.vintageCar({ kind: 'limo', color: 0x1e1f23, flags: false, passengers: false, seed: i + 2 });
    c.rotation.y = -Math.PI / 2; c.position.set(x, 0, z); scene.add(c);   // noses toward the camera (+z)
    for (const s of [-1, 1]) {
      const sp = new THREE.SpotLight(0xfff4dc, 0, 30, 0.45, 0.6, 1.2);
      sp.position.set(x + s * 0.55, 1.12, z + 2.75); sp.target.position.set(x + s * 0.8, 0, z + 14); scene.add(sp, sp.target);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), new THREE.MeshBasicMaterial({ color: 0x555555 }));
      lens.position.set(x + s * 0.55, 1.12, z + 2.75); lens.userData.keepMaterial = true; scene.add(lens);
      heads.push([sp, lens]);
    }
  });
  return (t, u) => {
    lamps.forEach(([d, l, i]) => { const on = t > 0.4 + i * 0.5 && !(t < 0.6 + i * 0.5 && Math.floor(t * 40) % 2); l.intensity = on ? 70 : 0; d.material = on ? glow : new THREE.MeshBasicMaterial({ color: 0x222222 }); });
    const hl = t > 2.4; heads.forEach(([sp, lens]) => { sp.intensity = hl ? 45 : 0; lens.material.color.set(hl ? 0xffffff : 0x555555); });
    camera.position.set(0.6, 1.6, 9 - u * 3.5);
    camera.lookAt(0, 1.0, -10);
    world.aimKey(0, 0, -6);
    return 18;
  };
}
