import { jet } from './_common.js';
// F1 (5.0 s): Seattle-Tacoma, night, rain. The jet sits far out on the apron under floodlights, a mobile stair at
// the front door, a fuel truck alongside. A lone figure carries a heavy canvas bag out to the stairs.
export const meta = { dur: 4.4, style: 'night', fov: 36, look: 'flat', shadowSize: 70, override: { fog: 0.012 } };
export async function build({ THREE, world, humans, found, fx, props }) {
  const { scene, camera } = world;
  const M = (c, r = 0.7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), M(0x2e3038, 0.35)); apron.rotation.x = -Math.PI / 2; apron.receiveShadow = true; scene.add(apron);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(120, 0.25), new THREE.MeshBasicMaterial({ color: 0xb89a2a })); line.rotation.x = -Math.PI / 2; line.position.set(0, 0.01, 0); line.userData.keepMaterial = true; scene.add(line);
  for (let i = 0; i < 30; i++) for (const z of [-45, 45]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0x5a86ff })); l.position.set(-150 + i * 10, 0.2, z); l.userData.keepMaterial = true; scene.add(l); }
  const plane = await jet(THREE, found); scene.add(plane);
  // mobile passenger stair truck at the forward left door (nose is -x, left side is +z): steps rise towards -z
  const st = new THREE.Group(); st.position.set(-15.6, 0, 9.2); scene.add(st);
  const steps = props.staircase({ steps: 15, rise: 0.2, run: 0.3, width: 1.1, down: false, rail: 'both', material: M(0xbfc0bc, 0.6), railColor: 0xd8d8d0 });
  steps.position.set(0, 0.55, 0); st.add(steps);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 5.4), M(0xc9a820, 0.6)); base.position.set(0, 0.45, -2.3); st.add(base);
  for (const z of [-4.4, -0.4]) for (const x of [-0.8, 0.8]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.25, 14), M(0x151515)); w.rotation.z = Math.PI / 2; w.position.set(x, 0.3, z); st.add(w); }
  const plat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 1.1), M(0xbfc0bc, 0.6)); plat.position.set(0, 3.55, -5.05); st.add(plat);
  // floodlight masts
  for (const [x, z] of [[-40, -30], [30, -38]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 24, 8), M(0x444448)); pole.position.set(x, 12, z); scene.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(4, 1.2, 0.6), new THREE.MeshBasicMaterial({ color: 0xfff2d0 })); head.position.set(x, 24, z + 0.4); head.userData.keepMaterial = true; scene.add(head);
    const L = new THREE.SpotLight(0xfff0d0, 900, 120, 0.7, 0.5, 1.5); L.position.set(x, 24, z + 2); L.target.position.set(-6, 0, 4); scene.add(L, L.target);
  }
  // the courier with the money bag
  const man = await humans.human({ body: 'man', clothes: 'coat', colours: { jacket: 0x3a3a3e, skirt: 0x3a3a3e }, hat: 'fedora', walk: true, speed: 0.9, seed: 21 });
  scene.add(man);
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), M(0x7a6a4a, 0.95)); bag.scale.set(0.9, 1.4, 0.75); scene.add(bag);
  const grip = man.userData.bones.middle_01_r;
  const rain = fx.rain({ count: 9000, size: [40, 20, 40], speed: 11, wind: [2, 1], len: 0.6, opacity: 0.4 }); scene.add(rain);
  return (t, u) => {
    // walks from the camera side towards the foot of the stair
    const a = new THREE.Vector3(-9, 0, 28), b = new THREE.Vector3(-15.2, 0, 10.4);
    man.position.lerpVectors(a, b, Math.min(1, t / 9)); man.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    man.userData.update(t); man.updateWorldMatrix(true, true);
    bag.position.copy(grip.getWorldPosition(new THREE.Vector3())); bag.position.y -= 0.25;
    camera.position.set(-1 - u * 2, 2.2 + u * 0.3, 42 - u * 3);
    camera.lookAt(-4, 4.2, 0);
    rain.update(t, camera.position.clone().add(new THREE.Vector3(-6, 0, -14)));
    world.aimKey(-6, 0, 4);
    return 22;
  };
}
