// B (~4 s): two floors down, the vault door stands open. Dolly up the basement anteroom toward the round doorway;
// inside, fluorescent light on the wall of forced boxes; a drawer and papers dropped on the floor outside.
import { A, vaultWall, boxWall, basement, strip, envelope } from './_common.js';
export const meta = { dur: 4.5, style: 'indoor', fov: 34, look: 'flat', shadowSize: 6, override: { fog: 0.0, flat: { hemi: 1.1, point: 0.45, exposure: 0.85 } } };
export async function build({ THREE, world, found, params }) {
  const { scene, camera } = world;
  const R = 0.93, cy = 1.31;
  const room = basement(THREE, { w: 6, d: 9, h: 3.2 }); room.position.z = 1.5; scene.add(room);
  const wall = vaultWall(THREE, { R, cy, w: 6, h: 3.2 }); wall.children[1].visible = false; scene.add(wall);
  // found model: armoured vault door standing open in its steel frame (Sketchfab, CC BY 4.0), turned to face the camera
  const vault = await found.model(A('models/vault/scene.gltf'), { height: 2.8, yaw: Math.PI });
  vault.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { m.metalness = 0.15; m.roughness = 0.6; if (m.color) m.color.multiplyScalar(2.4); } });
  const P = params.vp || [0.52, 0, 2.12]; vault.position.set(P[0], P[1], P[2]); scene.add(vault);
  // inside the vault: a lit room with the box wall at the back
  const inner = basement(THREE, { w: 5, d: 5, h: 3.2, wall: 0x7a7a80, floor: 0x55534e }); inner.position.z = -3.1; scene.add(inner);
  const open = new Set(); for (let i = 0, k = 7; i < 160; i++) { k = (k * 16807) % 2147483647; if (k / 2147483647 < 0.7) open.add(i); }
  const boxes = boxWall(THREE, { cols: 16, rows: 10, bw: 0.28, bh: 0.24, y0: 0.2, open, seed: 3 }); boxes.position.z = -5.3; scene.add(boxes);
  scene.add(strip(THREE, 0, 3.12, -3.4, { len: 1.6, intensity: 1.1 }), strip(THREE, 0, 3.12, -1.6, { len: 1.2, intensity: 0.5 }));
  scene.add(strip(THREE, 0, 3.12, 2.2, { len: 1.2, intensity: 0.4 }));
  // dropped drawer and loose papers outside the doorway
  const dr = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.16, 0.42), new THREE.MeshStandardMaterial({ color: 0x5a5e64, roughness: 0.6, metalness: 0.3 }));
  dr.position.set(0.6, 0.08, 0.9); dr.rotation.y = 0.5; scene.add(dr);
  [[0.2, 1.3, 0.3], [0.9, 1.6, -0.6], [-0.4, 1.0, 1.1], [1.2, 0.7, 2.0]].forEach(([x, z, r]) => { const e = envelope(THREE); e.position.set(x, 0.003, z); e.rotation.y = r; scene.add(e); });
  return (t, u) => {
    const e = THREE.MathUtils.smoothstep(u, 0, 1);
    camera.position.set(-0.7 + e * 0.1, 1.65 - e * 0.1, 7.6 - e * 1.2);
    camera.lookAt(0.1 - e * 0.15, 1.2, -3);
    world.aimKey(0, 0, 0);
    return 5;
  };
}
