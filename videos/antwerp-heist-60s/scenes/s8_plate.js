// G (~6 s): the weekend, at night. Torchlight in the anteroom; two men in dark jackets at the closed vault door. Push
// in past them to the door's edge, where an aluminium plate slides over the two halves of the magnetic sensor (red
// ring as it covers them). Illustration of the method described at trial, not a plan of the real door.
import { vaultDoor, vaultWall, basement } from './_common.js';
export const meta = { dur: 6, style: 'indoor', fov: 34, look: 'flat', shadowSize: 4,
  override: { fog: 0.0, flat: { hemi: 0.75, point: 0.6, exposure: 0.9 } } };
export async function build({ THREE, world, humans }) {
  const { scene, camera } = world;
  world.key.intensity *= 0.25; world.hemi.intensity *= 0.5;
  const R = 1.1, cy = 1.25;
  const room = basement(THREE, { w: 6, d: 7, h: 3.2 }); room.position.z = 3.4; scene.add(room);
  scene.add(vaultWall(THREE, { R, cy, w: 6, h: 3.2 }));
  const door = vaultDoor(THREE, { R, bolts: false }); door.position.set(-R, cy, 0.3); door.userData.swing(0); scene.add(door);
  const M = (c, r = 0.5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  // magnetic contact: one half on the frame, one on the door, at the door's upper right
  const a = Math.PI / 4, px = Math.cos(a) * (R + 0.14), py = cy + Math.sin(a) * (R + 0.14);
  const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.035), M(0xe8e6e0)); s1.position.set(px + 0.07, py + 0.07, 0.62); s1.rotation.z = a - Math.PI / 2; scene.add(s1);
  const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.035), M(0xe8e6e0)); s2.position.set(px - 0.04, py - 0.04, 0.62); s2.rotation.z = a - Math.PI / 2; scene.add(s2);
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.6, 6), M(0x2a2a2a)); wire.position.set(px + 0.3, py + 0.25, 0.6); wire.rotation.z = -0.9; scene.add(wire);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.004, 0.16), M(0xd4d8de, 0.25, 0.85)); scene.add(plate);
  const centre = new THREE.Vector3((s1.position.x + s2.position.x) / 2, (s1.position.y + s2.position.y) / 2, 0.66);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, side: THREE.DoubleSide }); let ring = null;
  // the two men, torches in hand (spotlights from about chest height)
  const m1 = await humans.human({ body: 'man', clothes: 'leather', pose: 'point', hair: 'short', hairColor: 0x2a2018, seed: 52 });
  m1.position.set(0.9, 0, 1.55); m1.rotation.y = Math.PI + 0.45; scene.add(m1);
  const m2 = await humans.human({ body: 'man', clothes: 'jacket_navy', pose: 'stand', hair: 'buzz', hairColor: 0x1c1712, beard: 'stubble', seed: 53 });
  m2.position.set(-0.75, 0, 1.75); m2.rotation.y = Math.PI - 0.35; scene.add(m2);
  for (const [x, z, tx, ty] of [[0.6, 1.3, centre.x, centre.y], [-0.5, 1.5, -0.4, 1.7]]) {
    const l = new THREE.SpotLight(0xfff1d0, 9, 6, 0.26, 0.5, 1.5); l.position.set(x, 1.3, z); l.target.position.set(tx, ty, 0.5); scene.add(l, l.target);
  }
  return (t, u) => {
    // the plate slides in from the right over both halves (2.0–3.4 s), then the ring draws round it
    const k = THREE.MathUtils.smoothstep(t, 2.0, 3.4); plate.visible = t > 1.9;
    plate.position.set(centre.x + (1 - k) * 0.35, centre.y + (1 - k) * 0.12, 0.665); plate.rotation.set(Math.PI / 2, 0, a);
    const ang = THREE.MathUtils.smoothstep(t, 3.6, 4.4) * Math.PI * 2;
    if (ring) { scene.remove(ring); ring.geometry.dispose(); ring = null; }
    if (ang > 0.01) { ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.215, 48, 1, Math.PI / 2, ang), ringMat); ring.userData.keepMaterial = true; ring.position.copy(centre).add(new THREE.Vector3(0, 0, 0.02)); scene.add(ring); }
    const e = THREE.MathUtils.smoothstep(u, 0, 0.75);
    const from = new THREE.Vector3(0.3, 1.75, 4.6), to = centre.clone().add(new THREE.Vector3(-0.25, -0.1, 1.2));
    camera.position.copy(from.lerp(to, e)); camera.lookAt(new THREE.Vector3(0, 1.3, 0).lerp(centre, e));
    world.aimKey(0, 0, 0);
    return camera.position.distanceTo(centre);
  };
}
