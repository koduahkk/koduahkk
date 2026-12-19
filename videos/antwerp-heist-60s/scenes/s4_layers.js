// D (~4 s): "ten layers of security". The vault door as a blue hologram over a planning table; ten red rings of
// protection light up one after another round it (a counter of layers, not a diagram of the real alarm system).
import { vaultDoor } from './_common.js';
export const meta = { dur: 4.2, style: 'hologram', fov: 32, look: 'flat', shadowSize: 4 };
export async function build({ THREE, world, props, fx }) {
  const { scene, camera } = world;
  const tbl = props.table({ w: 3.6, d: 2.4, h: 0.9, color: 0x2a1c14 }); scene.add(tbl);
  const grid = fx.holoGrid(3.2, 32); grid.position.y = 0.935; scene.add(grid);
  const door = vaultDoor(THREE, { R: 1.1 }); fx.hologram(door, { color: 0x2f55ff, edge: 0x9db4ff });
  const holder = new THREE.Group(); holder.add(door); door.position.x = -1.1; holder.scale.setScalar(0.3); holder.position.set(0, 1.35, 0); scene.add(holder);
  const rings = [];
  for (let i = 0; i < 10; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.37 + i * 0.04, 0.007, 6, 64), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0 }));
    r.userData.keepMaterial = true; r.position.set(0, 1.35, 0.02); scene.add(r); rings.push(r);
  }
  const glow = new THREE.PointLight(0x4a70ff, 2, 4); glow.position.set(0, 1.5, 0.6); scene.add(glow);
  return (t, u) => {
    rings.forEach((r, i) => { const k = THREE.MathUtils.smoothstep(t, 0.4 + i * 0.28, 0.6 + i * 0.28); r.material.opacity = k; r.scale.setScalar(0.85 + 0.15 * k); });
    holder.rotation.y = -0.35 + u * 0.4;
    camera.position.set(0.9 - u * 0.5, 1.8, 3.3 - u * 0.4); camera.lookAt(0, 1.32, 0);
    return 2.8;
  };
}
