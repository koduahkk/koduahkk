// G2 (4.2 s): inside the tail, looking aft down the lowered airstair into black, rushing rain. The man in the
// raincoat, a parachute on his back and the money bag tied at his waist, walks down the steps and is gone.
export const meta = { dur: 4.3, style: 'night', fov: 46, look: 'flat', shadowSize: 8, override: { fog: 0.0 } };
export async function build({ THREE, world, humans, fx }) {
  const { scene, camera } = world;
  const M = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const A = -0.62, L = 3.8, Wd = 0.95;                          // stair angle (down towards +x), length, width
  const dir = new THREE.Vector3(Math.cos(A), Math.sin(A), 0);
  // tunnel inside the tail cone: floor, two walls, low ceiling, aft pressure bulkhead frame
  const wall = M(0x2e3036), floorM = M(0x2a2a2e);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 1.5), floorM); floor.position.set(-1.2, -0.025, 0); scene.add(floor);
  for (const z of [-0.75, 0.75]) { const w = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.3, 0.05), wall); w.position.set(-0.2, 1.0, z); scene.add(w); }
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.05, 1.55), wall); ceil.position.set(-0.2, 2.1, 0); scene.add(ceil);
  for (const x of [-1.6, -0.6, 0.4, 1.4]) for (const z of [-0.72, 0.72]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 0.04), M(0x55585e)); r.position.set(x, 1.0, z); scene.add(r); }
  // the stair: aluminium stringers + treads, hanging down into the night
  const stair = new THREE.Group(); stair.rotation.z = A; scene.add(stair);
  const alu = M(0xa8acb2, 0.5, 0.4);
  for (const z of [-Wd / 2, Wd / 2]) { const s = new THREE.Mesh(new THREE.BoxGeometry(L, 0.2, 0.06), alu); s.position.set(L / 2, -0.1, z); stair.add(s);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, L, 8), alu); rail.rotation.z = Math.PI / 2; rail.position.set(L / 2, 0.85, z); stair.add(rail); }
  for (let i = 0; i < 12; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, Wd), M(0x5a5d64)); t.position.set(0.15 + i * 0.31, 0.0, 0); t.rotation.z = -A; stair.add(t); }
  // dim amber work light over the hatch
  const lamp = new THREE.PointLight(0xffc27a, 2.2, 12, 1); lamp.position.set(-0.4, 2.0, 0); scene.add(lamp);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); bulb.position.copy(lamp.position); bulb.userData.keepMaterial = true; scene.add(bulb);
  // the man: raincoat, parachute pack strapped on his back, bag at the waist
  const man = await humans.human({ body: 'man', clothes: 'coat', colours: { jacket: 0x6e6248, skirt: 0x6e6248, trousers: 0x23252b }, hairColor: 0x1c1712, walk: true, speed: 1.0, seed: 3 });
  man.rotation.y = Math.PI / 2; scene.add(man);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.16), M(0x44442c, 0.95)); scene.add(pack);
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), M(0x7a6a4a, 0.95)); bag.scale.set(1, 1.3, 0.8); scene.add(bag);
  const spine = man.userData.bones.spine_03, pelvis = man.userData.bones.pelvis;
  const rain = fx.rain({ count: 6000, size: [30, 16, 14], speed: 9, wind: [55, 0], len: 1.6, opacity: 0.45 }); scene.add(rain);
  return (t, u) => {
    // from the hatch lip down the steps, then off the bottom into the dark
    const s = Math.max(0, t * 1.2);
    const p = dir.clone().multiplyScalar(Math.min(s, L));
    if (s > L) { p.x += (s - L) * 0.9; p.y -= (s - L) * (s - L) * 2.5; }   // steps off and drops away aft
    man.position.set(0.55 + p.x, p.y + 0.02, 0);
    man.visible = man.position.y > -4.2;
    man.userData.update(t); man.updateWorldMatrix(true, true);
    const sp = spine.getWorldPosition(new THREE.Vector3()), pv = pelvis.getWorldPosition(new THREE.Vector3());
    pack.position.copy(sp).add(new THREE.Vector3(-0.17, -0.05, 0)); pack.rotation.y = Math.PI / 2; pack.visible = man.visible;
    bag.position.copy(pv).add(new THREE.Vector3(0.12, -0.1, 0.2)); bag.visible = man.visible;
    camera.position.set(-1.5 + u * 0.3, 1.35, 0.3);
    camera.lookAt(2.6, -1.35, 0);
    rain.update(t, [6, -3, 0]);
    world.aimKey(0, 0, 0);
    return 3;
  };
}
