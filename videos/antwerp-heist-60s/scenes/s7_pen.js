// F (~4 s): a visit to his box. A man in a grey suit in front of the (still intact) wall of deposit boxes; in
// his breast pocket a pen with a pin-hole lens and a tiny red light. Push in from his side to the pocket.
import { boxWall, basement, strip } from './_common.js';
export const meta = { dur: 4.5, style: 'indoor', fov: 32, look: 'flat', shadowSize: 3,
  override: { fog: 0.0, flat: { hemi: 1.15, point: 0.45, exposure: 0.88 } } };
export async function build({ THREE, world, humans }) {
  const { scene, camera } = world;
  const room = basement(THREE, { w: 7, d: 5, h: 3.0 }); room.position.z = 1.4; scene.add(room);
  const boxes = boxWall(THREE, { cols: 22, rows: 10, bw: 0.28, bh: 0.24, y0: 0.15, seed: 2 }); boxes.position.z = -1.0; scene.add(boxes);
  scene.add(strip(THREE, -1.0, 2.95, 0.4, { len: 1.4, intensity: 0.9 }), strip(THREE, 1.4, 2.95, 0.4, { len: 1.4, intensity: 0.9 }));
  const man = await humans.human({ body: 'man', clothes: 'suit_grey', pose: 'stand', hair: 'receding', hairColor: 0x3a2e24, seed: 41 });
  man.position.set(0.1, 0, 0.1); man.rotation.y = -Math.PI / 2 + 0.35; scene.add(man);   // facing along the wall, turned a little to it
  // the pen: black barrel and clip, a tiny lens and a red pinpoint
  const pen = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.13, 12), new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.3, metalness: 0.4 })); pen.add(barrel);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.05, 0.002), new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.2, metalness: 0.9 })); clip.position.set(0, 0.04, 0.007); pen.add(clip);
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2020 })); red.userData.keepMaterial = true; red.position.set(0, 0.055, 0.006); pen.add(red);
  scene.add(pen);
  const b = man.userData.bones, v = new THREE.Vector3(), fwd = new THREE.Vector3(), side = new THREE.Vector3();
  return (t, u) => {
    man.userData.update(t); man.updateMatrixWorld(true);
    // left breast pocket: in front of the upper chest, a little to his left
    b.spine_03.getWorldPosition(v); fwd.set(0, 0, 1).applyQuaternion(man.quaternion); side.set(1, 0, 0).applyQuaternion(man.quaternion);
    pen.position.copy(v).addScaledVector(fwd, 0.125).addScaledVector(side, 0.115).add(new THREE.Vector3(0, 0.07, 0)); pen.quaternion.copy(man.quaternion);
    red.material.color.setHex(Math.floor(t * 2) % 2 ? 0x601010 : 0xff2020);
    const e = THREE.MathUtils.smoothstep(u, 0, 1);
    const from = new THREE.Vector3(-1.5, 1.45, 1.9), to = pen.position.clone().add(new THREE.Vector3(-0.45, 0.05, 0.55));
    camera.position.copy(from.lerp(to, e)); camera.lookAt(new THREE.Vector3(0.1, 1.25, 0).lerp(pen.position, e));
    world.aimKey(0, 0, 0);
    return camera.position.distanceTo(pen.position);
  };
}
