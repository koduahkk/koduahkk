// S2 (4.40–10.38 in the reference): low angle on a dark scrubby ridge, a goat grazing on the crest,
// slow pan right; two helicopters lift over the ridge toward camera at the end.
export const meta = { dur: 5.98, style: 'night', fov: 38, look: 'flat',
  override: { sky: ['#24304e', '#4a5a7c'], fog: 0.005, flat: { hemi: 2.0 } } };

export function build({ THREE, world, props, fx }) {
  const { scene, camera } = world;
  const crest = (x) => 15 + 2.2 * Math.sin(x * 0.035 + 1) + 1.2 * props.fbm(x * 0.05, 3, 3, 4);
  // ridge: rises from the camera to a crest at z = -42, then falls away
  const geo = new THREE.PlaneGeometry(320, 160, 160, 80); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i) - 30;
    const c = crest(x), k = (z + 42);
    let y = k > 0 ? c * Math.max(0, 1 - k / 46) ** 1.4 : c - (-k) * 0.25;
    y += props.fbm(x * 0.08, z * 0.08, 3, 2) * 1.4;
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, props.mat.flat(0x26332b)));
  // scrub: low bushes on the slope, a few trees on the crest
  const R = props.rng(9), bushM = props.mat.flat(0x22352a), bushes = new THREE.Group();
  for (let i = 0; i < 260; i++) {
    const x = (R() - 0.5) * 160, z = -42 + R() * 40;
    const c = crest(x), k = z + 42, y = c * Math.max(0, 1 - k / 46) ** 1.4;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5 + R() * 1.1, 0), bushM);
    b.position.set(x, y + 0.2, z); b.scale.y = 0.6 + R() * 0.5; bushes.add(b);
  }
  scene.add(bushes);
  for (const [x, h] of [[-38, 7], [-31, 5], [24, 8], [31, 6], [44, 9]]) {
    const t = props.tree({ h, seed: x, color: 0x1d3322 }); t.position.set(x, crest(x) - 0.4, -43); scene.add(t);
  }
  // goat: blocky, walking slowly along the crest
  const goat = new THREE.Group(), gm = props.mat.flat(0x2c2a2a);
  const bx = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), gm); m.position.set(x, y, z); goat.add(m); return m; };
  bx(1.1, 0.5, 0.42, 0, 0.85, 0); const head = bx(0.36, 0.3, 0.24, 0.68, 1.15, 0); head.rotation.z = -0.6;
  bx(0.1, 0.3, 0.06, 0.62, 1.4, 0.07).rotation.z = 0.5; bx(0.1, 0.3, 0.06, 0.62, 1.4, -0.07).rotation.z = 0.5; // horns
  const legs = [[0.4, 0.15], [0.4, -0.15], [-0.4, 0.15], [-0.4, -0.15]].map(([x, z]) => bx(0.09, 0.6, 0.09, x, 0.3, z));
  goat.scale.setScalar(2.2); scene.add(goat);
  // helicopters behind the ridge
  const h1 = props.blackhawk({ light: true }), h2 = props.blackhawk();
  scene.add(h1, h2);
  const fly = (h, x, z0, t, d) => {
    const k = fx.seg(t, 3.5 + d, 6.3 + d, fx.ease.out);
    h.position.set(x, crest(x) - 9 + k * 15, z0 + k * 34);
    h.rotation.set(0, -Math.PI / 2 + 0.15 * Math.sign(x), 0); h.rotateZ(-0.12 - 0.1 * (1 - k)); // nose toward camera
  };
  const look = new THREE.Vector3();
  return (t, u) => {
    const gx = -6 + t * 0.35;
    goat.position.set(gx, crest(gx) - 0.1, -42.5);
    legs.forEach((l, i) => (l.rotation.z = Math.sin(t * 5 + i * 1.6) * 0.25));
    goat.children[1].rotation.z = -0.6 - Math.max(0, Math.sin(t * 0.9)) * 0.5; // head down to graze
    fly(h1, -4, -76, t, 0); fly(h2, 13, -82, t, 0.25);
    const k = fx.ease.sine(u);
    camera.position.set(-10 + k * 6, 2.2, 6);
    look.set(-8 + k * 12, 11 + k * 1.5, -42); camera.lookAt(look);
    world.aimKey(0, 10, -40);
    return 48;
  };
}
