// S4 (16.48–22.05): inside the helicopter. Team seated against the rear wall facing camera, crate on the floor,
// one operator at the open door in the foreground; slow pan right reveals the other helicopter outside.
export const meta = { dur: 5.57, style: 'night', fov: 50, look: 'flat', shadowSize: 6,
  override: { sky: ['#2a3550', '#56637f'], fog: 0.0016, flat: { hemi: 1.9, point: 0.6, exposure: 1.0 } } };

export async function build({ THREE, world, props, fx, humans }) {
  const { scene, camera } = world;
  const cab = new THREE.Group(); scene.add(cab);
  const wallM = props.mat.flat(0x3f453b), floorM = props.mat.flat(0x23251f), ribM = props.mat.flat(0x30342c);
  const B = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; cab.add(b); return b; };
  // cabin: x from -1.7 (rear wall) to 2.2 (cockpit bulkhead); z ±1.2; floor 0, roof 1.45
  B(3.9, 0.06, 2.5, floorM, 0.25, -0.03, 0);
  B(3.9, 0.06, 2.5, wallM, 0.25, 1.48, 0);
  B(0.06, 1.5, 2.5, wallM, -1.7, 0.72, 0);
  for (let z = -1.0; z <= 1.01; z += 0.25) B(0.05, 1.45, 0.06, ribM, -1.64, 0.72, z); // ribbed rear panel
  for (const s of [-1, 1]) { // side walls with door openings x ∈ [-0.9, 1.3]
    B(0.8, 1.5, 0.06, wallM, -1.3, 0.72, s * 1.22); B(0.9, 1.5, 0.06, wallM, 1.75, 0.72, s * 1.22);
    B(2.2, 0.12, 0.06, wallM, 0.2, 1.42, s * 1.22);
    const sill = B(2.2, 0.08, 0.1, ribM, 0.2, 0.0, s * 1.22);
  }
  for (let x = -1.2; x < 2; x += 0.45) B(0.05, 0.05, 2.4, ribM, x, 1.4, 0); // roof ribs
  B(0.3, 0.4, 2.3, props.mat.flat(0x3c4236), -1.5, 0.2, 0); // bench along the rear wall
  // crate with straps
  const crate = B(0.75, 0.42, 0.55, props.mat.flat(0x7a8068), 0.15, 0.21, -0.1);
  B(0.06, 0.43, 0.57, props.mat.flat(0x2d2f2a), 0.0, 0.21, -0.1); B(0.06, 0.43, 0.57, props.mat.flat(0x2d2f2a), 0.3, 0.21, -0.1);
  const red = new THREE.PointLight(0xff4030, 0.8, 3); red.position.set(1.6, 1.3, 0); cab.add(red);
  const fill = new THREE.PointLight(0xa8b4ff, 1.8, 5); fill.position.set(0.8, 1.2, 0.6); cab.add(fill);
  world.key.position.set(-10, 30, 40); world.key.intensity = 2.6;
  // team on the bench, facing +x (camera)
  const team = [];
  for (const [i, z, body] of [[0, -0.75, 'man'], [1, -0.05, 'heavy'], [2, 0.65, 'man']]) {
    const h = await humans.human({ body, outfit: 'operator', pose: 'sit', seed: 20 + i });
    h.position.set(-1.25, 0, z); h.rotation.y = Math.PI / 2; h.children[0].position.y = -0.46 + (0.4 - 0.45);
    cab.add(h); team.push(h);
  }
  // foreground operator at the +z door, seated on the floor edge looking out
  const fg = await humans.human({ body: 'man', outfit: 'operator', pose: 'sit', seed: 31 });
  fg.position.set(1.0, 0, 0.75); fg.rotation.y = 0.35; fg.children[0].position.y = -0.46 + (0.25 - 0.45); cab.add(fg);
  // outside: ground far below, rushing past; the wingman alongside
  const ground = props.terrain({ size: 5000, height: 160, seed: 31, scale: 600, color: '#2f3a34' });
  ground.position.y = -260; scene.add(ground);
  const wing = props.blackhawk({ doorOpen: true }); scene.add(wing);
  const shake = new THREE.Vector3();
  return (t, u) => {
    ground.position.x = 400 - t * 55; // we fly toward -x... ground streams toward +x
    cab.position.y = Math.sin(t * 1.3) * 0.03; cab.rotation.z = Math.sin(t * 0.8) * 0.015;
    wing.position.set(-6 + t * 0.6, -2 + Math.sin(t * 0.9) * 0.6, 24 + Math.sin(t * 0.5) * 1.5);
    wing.rotation.set(0, 0, 0); wing.rotateZ(-0.1); // flying the same way as us (+x, nose down)
    const k = fx.seg(t, 1.9, 4.2, fx.ease.inOut);
    camera.position.set(2.05, 1.0 + cab.position.y, -0.55 + k * 0.15);
    const lx = -1.6 + k * 0.9, lz = -0.05 + k * 1.75;
    camera.lookAt(lx, 0.72, lz);
    fx.handheld(camera, t, 1.6);
    return 2.6;
  };
}
