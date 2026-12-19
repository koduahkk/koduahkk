// I (4.3 s): the gang has gone; the board is left on the table. Push in to a corner square where a fingerprint
// shows on the board; a red ring draws round it.
import { gameBoard } from './_common.js';
export const meta = { dur: 4.3, style: 'interior', fov: 30, look: 'flat', shadowSize: 2, override: { fog: 0.0 } };
export async function build({ THREE, world }) {
  const { scene, camera } = world;
  const M = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const tH = 0.76; const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 1.1), M(0x6a4a30, 0.6)); table.position.y = tH; scene.add(table);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), M(0x4a3a2c)); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const S = 0.62, pu = 0.807, pv = 0.925;
  const board = gameBoard(THREE, { size: S, print: [pu, pv] }); board.position.y += tH + 0.025; scene.add(board);
  const top = tH + 0.036;
  const P = new THREE.Vector3((pu - 0.5) * S, top + 0.001, (pv - 0.5) * S);
  // overturned token, a die
  const d = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.018), M(0xe8e4d8, 0.4)); d.position.set(-0.1, top + 0.009, 0.05); d.rotation.y = 0.4; scene.add(d);
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.03, 10), new THREE.MeshStandardMaterial({ color: 0xb08a40, metalness: 0.7, roughness: 0.3 })); k.rotation.z = Math.PI / 2; k.position.set(0.12, top + 0.012, 0.2); scene.add(k);
  // red ring that draws on
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, side: THREE.DoubleSide }); ringMat.userData = {};
  let ring = null;
  const lamp = new THREE.PointLight(0xffd8a0, 3, 4, 2); lamp.position.set(0.1, 1.7, 0.1); scene.add(lamp);
  return (t, u) => {
    const a = THREE.MathUtils.smoothstep(t, 1.6, 2.6) * Math.PI * 2;
    if (ring) { scene.remove(ring); ring.geometry.dispose(); }
    if (a > 0.01) { ring = new THREE.Mesh(new THREE.RingGeometry(0.034, 0.039, 48, 1, Math.PI / 2, a), ringMat); ring.userData.keepMaterial = true;
      ring.rotation.x = -Math.PI / 2; ring.position.copy(P).add(new THREE.Vector3(0, 0.002, 0)); scene.add(ring); }
    const e = THREE.MathUtils.smoothstep(u, 0, 1);
    const from = new THREE.Vector3(0.55, top + 0.55, 0.75), to = P.clone().add(new THREE.Vector3(0.05, 0.2, 0.14));
    camera.position.copy(from.lerp(to, e));
    camera.lookAt(new THREE.Vector3(0, top, 0).lerp(P, Math.min(1, e * 1.3)));
    world.aimKey(0, 0, 0);
    return camera.position.distanceTo(P);
  };
}
