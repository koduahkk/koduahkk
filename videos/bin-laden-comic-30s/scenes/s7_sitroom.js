// S7 (25.72–28.75): a government conference room: officials around a long table, two flags, a round emblem
// on the wood-panelled wall; high corner angle, slow push. Generic people (no likenesses).
export const meta = { dur: 3.03, style: 'interior', fov: 40, look: 'flat', shadowSize: 6,
  override: { flat: { hemi: 3.6, point: 0.5, exposure: 1.2 } } };

function tex(THREE, w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export async function build({ THREE, world, props, fx, humans }) {
  const { scene, camera } = world;
  const R = props.rng(5);
  // panelled walls
  const panel = tex(THREE, 1024, 512, (g, w, h) => {
    g.fillStyle = '#6a3f26'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7d4c2e'; for (let x = 20; x < w; x += 128) g.fillRect(x, 40, 100, h - 120);
    g.fillStyle = '#4c2b19'; g.fillRect(0, h - 60, w, 60);
  });
  const wallM = new THREE.MeshStandardMaterial({ map: panel, roughness: 0.8 });
  const room = new THREE.Group(); scene.add(room);
  const plane = (w, h, m, x, y, z, ry = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.y = ry; p.receiveShadow = true; room.add(p); return p; };
  plane(8, 3, wallM, 0, 1.5, -3.2); plane(7, 3, wallM, -4, 1.5, 0, Math.PI / 2); plane(7, 3, wallM, 4, 1.5, 0, -Math.PI / 2);
  const floor = plane(8, 7, props.mat.flat(0x5a2d22), 0, 0, 0); floor.rotation.x = -Math.PI / 2;
  const ceil = plane(8, 7, props.mat.flat(0x8a7a6a), 0, 3, 0); ceil.rotation.x = Math.PI / 2;
  // emblem
  const seal = tex(THREE, 512, 512, (g) => {
    g.fillStyle = '#1c2a5a'; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill();
    g.strokeStyle = '#d8b04a'; g.lineWidth = 16; g.beginPath(); g.arc(256, 256, 226, 0, 7); g.stroke();
    g.fillStyle = '#f2ead2'; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; g.beginPath(); g.arc(256 + Math.cos(a) * 196, 256 + Math.sin(a) * 196, 7, 0, 7); g.fill(); }
    g.fillStyle = '#d8b04a'; g.beginPath(); g.moveTo(256, 140); g.lineTo(400, 230); g.lineTo(330, 250); g.lineTo(300, 360); g.lineTo(212, 360); g.lineTo(182, 250); g.lineTo(112, 230); g.closePath(); g.fill();
    g.fillStyle = '#b22234'; g.fillRect(226, 250, 60, 80);
  });
  const sealM = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshStandardMaterial({ map: seal, roughness: 0.6 }));
  sealM.position.set(0.2, 2.25, -3.18); room.add(sealM);
  // flags with a soft wave
  const flagT = tex(THREE, 760, 400, (g, w, h) => {
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f4f1ea' : '#b22234'; g.fillRect(0, i * h / 13, w, h / 13 + 1); }
    g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, w * 0.4, h * 7 / 13);
    g.fillStyle = '#f4f1ea'; for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) g.fillRect(14 + c * 50 + (r % 2) * 25, 12 + r * 23, 7, 7);
  });
  for (const x of [-0.75, 1.15]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.5, 8), props.mat.metal(0xc9a54a, 0.3)); pole.position.set(x, 1.25, -2.9); room.add(pole);
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), props.mat.metal(0xd8b04a, 0.3)); fin.position.set(x, 2.52, -2.9); room.add(fin);
    const fg = new THREE.PlaneGeometry(0.42, 1.2, 6, 12), fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fp.getY(i) * 6 + fp.getX(i) * 9) * 0.035);
    fg.computeVertexNormals();
    const flag = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: flagT, side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(x + 0.04, 1.7, -2.86); flag.rotation.z = 0; flag.rotation.y = 0.3; room.add(flag);
  }
  // table, chairs, laptops, papers
  const table = props.table({ w: 1.6, d: 3.6, h: 0.76, color: 0x6b3a20 }); table.position.set(0, 0, 0); room.add(table);
  const chairM = props.mat.flat(0x1e1a1a);
  const chair = (x, z, ry) => {
    const c = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.55), chairM); seat.position.y = 0.45; c.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.12), chairM); back.position.set(0, 0.85, -0.25); c.add(back);
    c.position.set(x, 0, z); c.rotation.y = ry; room.add(c);
  };
  const people = [ // [x, z, facing, body, outfit, pose]
    [-1.15, -0.9, Math.PI / 2, 'man', 'uniform', 'sit'], [-1.15, 0.4, Math.PI / 2, 'heavy', 'suit', 'sit'],
    [1.15, -0.9, -Math.PI / 2, 'man', 'suit', 'think'], [1.15, 0.6, -Math.PI / 2, 'woman2', 'suit', 'sit'],
    [0, -2.25, 0, 'man', 'suit', 'sit'],
  ];
  let i = 0;
  for (const [x, z, ry, body, outfit, pose] of people) {
    chair(x + Math.sin(ry) * -0.15, z + Math.cos(ry) * -0.15, ry);
    const h = await humans.human({ body, outfit, pose, seed: 40 + i++ });
    if (pose !== 'sit') h.userData.setPose('sit');
    h.position.set(x, 0, z); h.rotation.y = ry; h.children[0].position.y = -0.46; room.add(h);
    const lap = props.laptop(); lap.position.set(x * 0.55, 0.77, z); lap.rotation.y = ry + Math.PI; room.add(lap);
  }
  const pap = props.papers(6, 3); pap.position.set(0.2, 0.77, 1.1); room.add(pap);
  for (const x of [-1.2, 1.2]) { const l = new THREE.PointLight(0xffc890, 5, 6); l.position.set(x, 2.8, 0); scene.add(l); }
  world.key.position.set(2, 8, 4); world.key.intensity = 0.8; world.aimKey(0, 0, 0);
  const move = fx.moves.push(camera, { pos: [3.3, 2.55, 3.1], target: [-0.1, 0.9, -1.2], amount: 0.12 });
  return (t, u) => move(u);
}
