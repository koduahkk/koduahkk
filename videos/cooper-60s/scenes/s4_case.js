// D (4.8 s): close on the open attaché case on his lap: eight red sticks taped in two rows, a battery, coloured wires.
// The lid lifts just long enough to look, then starts to close. Dim cabin light, his dark sleeves at the edges.
export const meta = { dur: 4.7, style: 'indoor', fov: 34, look: 'flat', shadowSize: 3, override: { fog: 0.0 } };
export async function build({ THREE, world }) {
  const { scene, camera } = world;
  const M = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  // lap and seat (dark suit cloth) under the case
  const lap = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 0.9), M(0x24262c, 0.95)); lap.position.y = -0.1; scene.add(lap);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(3, 0.1, 3), M(0x3a3026, 0.95)); seat.position.y = -0.25; scene.add(seat);
  const W = 0.46, D = 0.33, Hb = 0.07;
  const leather = M(0x1f1a17, 0.45), lining = M(0x3a2e28, 0.95);
  const base = new THREE.Group(); scene.add(base);
  const box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); base.add(b); return b; };
  box(W, 0.008, D, 0, 0.004, 0, lining);                                     // floor
  box(W, Hb, 0.012, 0, Hb / 2, -D / 2, leather); box(W, Hb, 0.012, 0, Hb / 2, D / 2, leather);
  box(0.012, Hb, D, -W / 2, Hb / 2, 0, leather); box(0.012, Hb, D, W / 2, Hb / 2, 0, leather);
  for (const x of [-0.15, 0.15]) box(0.03, 0.012, 0.012, x, Hb, D / 2 + 0.006, M(0xc0b090, 0.3, 0.8));   // brass latches
  // eight red sticks in two rows, taped
  const stick = new THREE.CylinderGeometry(0.016, 0.016, 0.2, 14); stick.rotateZ(Math.PI / 2);
  const red = M(0x8a0806, 0.8);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(stick, red); s.position.set(-0.08, 0.025 + r * 0.03, -0.09 + i * 0.034 + r * 0.017); base.add(s); }
  for (const x of [-0.14, -0.02]) box(0.022, 0.07, 0.15, x, 0.042, -0.03, M(0x2a2a2a, 0.5));               // black tape bands
  // a big cylindrical battery and a switch block
  const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 20), M(0xd9d2bc, 0.5)); bat.rotation.z = Math.PI / 2; bat.position.set(0.12, 0.036, 0.07); base.add(bat);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.03, 20), M(0x2a4a8a, 0.5)); cap.rotation.z = Math.PI / 2; cap.position.set(0.17, 0.036, 0.07); base.add(cap);
  box(0.06, 0.03, 0.05, 0.15, 0.02, -0.07, M(0x3a3a3a, 0.4));
  // wires: soft curves between sticks, battery and switch
  const wire = (pts, c) => { const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    base.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.0035, 6), M(c, 0.5))); };
  wire([[0.02, 0.06, -0.06], [0.07, 0.08, -0.02], [0.1, 0.07, 0.04], [0.065, 0.045, 0.07]], 0xd02a1a);
  wire([[0.02, 0.055, 0.03], [0.08, 0.075, 0.0], [0.13, 0.05, -0.05]], 0xe6e2d4);
  wire([[0.21, 0.036, 0.07], [0.22, 0.06, 0.0], [0.18, 0.04, -0.07]], 0x2a5ab0);
  wire([[-0.18, 0.06, 0.05], [-0.1, 0.09, 0.12], [0.06, 0.07, 0.12], [0.09, 0.04, 0.07]], 0xd8b020);
  // lid on a hinge along the far edge
  const hinge = new THREE.Group(); hinge.position.set(0, Hb, -D / 2); scene.add(hinge);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(W, 0.03, D), leather); lid.position.set(0, 0.015, D / 2); hinge.add(lid);
  const lidIn = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.03, D - 0.03), lining); lidIn.rotation.x = Math.PI / 2; lidIn.position.set(0, -0.001, D / 2); hinge.add(lidIn);
  // his hand on the lid edge (dark cuff + skin)
  const lamp = new THREE.PointLight(0xffe8c8, 1.4, 3, 2); lamp.position.set(0.3, 0.9, 0.6); scene.add(lamp);
  return (t, u) => {
    const open = THREE.MathUtils.smoothstep(t, 0.2, 1.2) * (1 - 0.55 * THREE.MathUtils.smoothstep(t, 3.6, 4.8));
    hinge.rotation.x = -open * 1.55;
    camera.position.set(0.05 + u * 0.03, 0.62 - u * 0.08, 0.62 - u * 0.1);
    camera.lookAt(0, 0.04, -0.01);
    world.aimKey(0, 0, 0);
    return 1.2;
  };
}
