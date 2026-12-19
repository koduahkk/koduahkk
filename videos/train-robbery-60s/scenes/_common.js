// Shared bits for the Great Train Robbery film: asset paths, the diesel (found model, livery painted plain BR green,
// no logos or numbers), procedural Travelling Post Office coaches, track, the colour-light signal, night fields.
export const A = (p) => decodeURIComponent(new URL('../assets/' + p, import.meta.url).pathname);

let _glow;
export function glowTex(THREE) {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); _glow = new THREE.CanvasTexture(c); return _glow;
}
const M = (THREE, c, r = 0.8, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

/** English Electric Type 4-style diesel, nose towards +x, wheels on y = 0, rail-head level. Livery painted plain
 *  green (drops the textured BR logo and running number). */
export async function loco(THREE, found, { length = 20 } = {}) {
  const g = await found.model(A('models/loco/scene.gltf'), {
    length, yaw: Math.PI / 2,
    paint: { ' Body$': 0x2b4a30, ' Yellow$': 0x2b4a30, ' Cream$': 0xb9b29a, ' Orange$': 0x2b4a30, ' Roof_Grey$': 0x4a4e52 },
    hide: 'HR_Logo| material(_0)?$| Material$| Silver_Gold$| Gray$| Reflector$',
  });
  // headlamp: a warm spot ahead of the nose (1963 diesels carried oil/electric marker lamps, not a beam: keep it soft)
  const lamp = new THREE.SpotLight(0xffe6b0, 60, 90, 0.5, 0.6, 1.4); lamp.position.set(length / 2 - 0.2, 1.4, 0);
  lamp.target.position.set(length / 2 + 30, 0, 0); g.add(lamp, lamp.target);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), new THREE.MeshBasicMaterial({ color: 0xfff2c8 }));
  disc.userData.keepMaterial = true; disc.rotation.y = Math.PI / 2; disc.position.set(length / 2 + 0.02, 1.15, 0); g.add(disc);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffe8b0, map: glowTex(THREE), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.userData.keepMaterial = true; glow.scale.set(2.2, 2.2, 1); glow.position.set(length / 2 + 0.3, 1.15, 0); g.add(glow);
  g.userData.lamp = lamp; g.userData.len = length;
  return g;
}

/** BR Mark 1-style Travelling Post Office coach, maroon, along x (centre at origin), floor of the body at ~1.2 m.
 *  Few windows (sorting vans had a few small ones), doors, black underframe, two bogies. */
export function coach(THREE, { length = 19.6, colour = 0x521f1e, seed = 1, lit = true } = {}) {
  const g = new THREE.Group();
  const W = 2.82, y0 = 1.1, H = 2.65;
  const s = new THREE.Shape();
  s.moveTo(-W / 2 + 0.08, 0); s.lineTo(W / 2 - 0.08, 0);
  s.quadraticCurveTo(W / 2 + 0.02, 1.0, W / 2, 2.1);
  s.quadraticCurveTo(W / 2 - 0.25, H, 0, H + 0.12);
  s.quadraticCurveTo(-W / 2 + 0.25, H, -W / 2, 2.1);
  s.quadraticCurveTo(-W / 2 - 0.02, 1.0, -W / 2 + 0.08, 0);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false, curveSegments: 10 }), M(THREE, colour, 0.75));
  body.rotation.y = Math.PI / 2; body.position.set(-length / 2, y0, 0); body.castShadow = true; g.add(body);
  // roof: dark grey band over the top
  const roofS = new THREE.Shape(); roofS.moveTo(-W / 2 + 0.02, 2.12);
  roofS.quadraticCurveTo(-W / 2 + 0.25, H + 0.01, 0, H + 0.13); roofS.quadraticCurveTo(W / 2 - 0.25, H + 0.01, W / 2 - 0.02, 2.12);
  roofS.lineTo(W / 2 - 0.02, 2.16); roofS.quadraticCurveTo(W / 2 - 0.25, H + 0.05, 0, H + 0.17); roofS.quadraticCurveTo(-W / 2 + 0.25, H + 0.05, -W / 2 + 0.02, 2.16);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofS, { depth: length - 0.05, bevelEnabled: false, curveSegments: 10 }), M(THREE, 0x2a2a2c, 0.9));
  roof.rotation.y = Math.PI / 2; roof.position.set(-length / 2 + 0.02, y0, 0); g.add(roof);
  // ends (gangway)
  for (const sx of [-1, 1]) {
    const gw = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.2, 1.0), M(THREE, 0x2a2a2c, 0.9)); gw.position.set(sx * (length / 2 + 0.2), y0 + 1.15, 0); g.add(gw);
    for (const z of [-0.85, 0.85]) {   // buffers
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.45, 12), M(THREE, 0x2a2a2c, 0.5, 0.4)); b.rotation.z = Math.PI / 2; b.position.set(sx * (length / 2 + 0.22), y0 - 0.05, z); g.add(b);
    }
  }
  // windows and doors on both sides; lit sorting-office windows glow warm at night
  const winM = lit ? new THREE.MeshBasicMaterial({ color: 0xf2cf86 }) : M(THREE, 0x2a3036, 0.3);
  if (lit) winM.userData = {};
  const doorM = M(THREE, 0x5a2422, 0.8), lineM = M(THREE, 0x3a1614, 0.9);
  const wins = [-6.4, -4.8, 4.8, 6.4];
  for (const sz of [-1, 1]) {
    for (const x of wins) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), winM); w.userData.keepMaterial = lit;
      w.position.set(x, y0 + 1.75, sz * (W / 2 + 0.012)); if (sz < 0) w.rotation.y = Math.PI; g.add(w);
    }
    for (const x of [-length / 2 + 1.0, length / 2 - 1.0, -1.2, 1.2]) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.95, 0.03), doorM); d.position.set(x, y0 + 0.98, sz * (W / 2 + 0.01)); g.add(d);
      const dw = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), winM); dw.userData.keepMaterial = lit;
      dw.position.set(x, y0 + 1.7, sz * (W / 2 + 0.03)); if (sz < 0) dw.rotation.y = Math.PI; g.add(dw);
    }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(length, 0.035, 0.02), lineM); stripe.position.set(0, y0 + 2.12, sz * (W / 2 + 0.01)); g.add(stripe);
  }
  // underframe, battery boxes, bogies with wheels
  const dark = M(THREE, 0x222326, 0.85, 0.2);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(length - 1, 0.32, W - 0.5), dark); frame.position.set(0, y0 - 0.16, 0); g.add(frame);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, W - 0.9), dark); tank.position.set(0, y0 - 0.5, 0); g.add(tank);
  const wheels = [];
  for (const bx of [-length / 2 + 2.6, length / 2 - 2.6]) {
    const bog = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.35, W - 0.6), dark); bog.position.set(bx, 0.62, 0); g.add(bog);
    for (const wx of [-1.3, 1.3]) for (const z of [-0.72, 0.72]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 18), M(THREE, 0x3a3b3e, 0.5, 0.5));
      w.rotation.x = Math.PI / 2; w.position.set(bx + wx, 0.46, z); g.add(w); wheels.push(w);
    }
  }
  g.userData.len = length;
  g.userData.roll = (dist) => { for (const w of wheels) w.rotation.y = -dist / 0.46; };
  return g;
}

/** Straight double track along x from x0 to x1: ballast shoulders, instanced sleepers, rails. Lines at z = 0 and
 *  z = -3.4 (up/down lines). Rail head at y = 0.0 (train models sit on y = 0). */
export function track(THREE, { x0 = -200, x1 = 200, lines = [0, 3.4], ballast = 0x33302d } = {}) {
  const g = new THREE.Group(); const L = x1 - x0, cx = (x0 + x1) / 2;
  const zMin = Math.min(...lines) - 2.2, zMax = Math.max(...lines) + 2.2;
  // ballast bed as a trapezoid prism
  const bs = new THREE.Shape(); bs.moveTo(zMin - 1.0, -0.55); bs.lineTo(zMax + 1.0, -0.55); bs.lineTo(zMax, -0.18); bs.lineTo(zMin, -0.18);
  const bed = new THREE.Mesh(new THREE.ExtrudeGeometry(bs, { depth: L, bevelEnabled: false }), M(THREE, ballast, 1));
  bed.rotation.y = -Math.PI / 2; bed.position.x = x1; bed.receiveShadow = true;
  // the shape is drawn in (z, y); rotating -90° about y maps shape-x to world +z... flip to match
  bed.scale.x = 1; g.add(bed);
  const sleeperM = M(THREE, 0x4a3c30, 0.95), railM = M(THREE, 0x8a8c90, 0.35, 0.7);
  const n = Math.floor(L / 0.7) * lines.length;
  const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.14, 2.6), sleeperM, n);
  const m4 = new THREE.Matrix4(); let k = 0;
  for (const z of lines) for (let x = x0; x < x1 && k < n; x += 0.7) { m4.makeTranslation(x, -0.2, z); sl.setMatrixAt(k++, m4); }
  sl.count = k; sl.receiveShadow = true; g.add(sl);
  for (const z of lines) for (const r of [-0.72, 0.72]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(L, 0.15, 0.07), railM); rail.position.set(cx, -0.08, z + r); g.add(rail);
  }
  return g;
}

/** Four-aspect-style colour-light signal (two lamps shown: green over red) on a post, facing -x (towards an
 *  approaching train coming from -x). glove: a leather glove hung over the green lamp. battery: a 6 V lantern
 *  battery box at the foot, wires up the post. Returns group; userData.red / green are the lamp meshes. */
export function signal(THREE, { glove = false, battery = false, red = true, green = false, height = 4.2 } = {}) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, height, 10), M(THREE, 0x5a5d60, 0.6, 0.3)); post.position.y = height / 2; g.add(post);
  const ladder = new THREE.Group();
  for (const z of [-0.16, 0.16]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.03, height - 0.8, 0.03), M(THREE, 0x5a5d60)); r.position.set(-0.2, (height - 0.8) / 2, z); ladder.add(r); }
  for (let y = 0.3; y < height - 0.9; y += 0.3) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.34), M(THREE, 0x5a5d60)); r.position.set(-0.2, y, 0); ladder.add(r); }
  g.add(ladder);
  // the head: black plate with a white border, two lamps with hoods
  const head = new THREE.Group(); head.position.set(-0.12, height + 0.25, 0); g.add(head);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.62), M(THREE, 0x26272a, 0.7)); head.add(plate);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.25, 0.72), M(THREE, 0xc9c6be, 0.7)); rim.position.x = 0.02; head.add(rim);
  const mk = (y, col, on) => {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), new THREE.MeshBasicMaterial({ color: on ? col : new THREE.Color(col).multiplyScalar(0.07) }));
    lens.userData.keepMaterial = true; lens.rotation.y = -Math.PI / 2; lens.position.set(-0.07, y, 0); head.add(lens);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.28, 20, 1, true, 0, Math.PI), M(THREE, 0x26272a, 0.7));
    hood.material.side = THREE.DoubleSide; hood.rotation.z = Math.PI / 2; hood.position.set(-0.2, y, 0); head.add(hood);
    return lens;
  };
  g.userData.green = mk(0.25, 0x48ff7a, green);
  g.userData.red = mk(-0.25, 0xff1a10, red);
  if (red) { const l = new THREE.PointLight(0xff3020, 1.2, 5, 2); l.position.set(-0.6, height, 0); g.add(l); g.userData.redLight = l; }
  if (glove) {
    // a leather glove draped over the green lamp's hood: palm, four fingers hanging, cuff
    const gl = new THREE.Group(); const lm = M(THREE, 0x3e2a1c, 0.9);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.3, 0.36), lm); gl.add(palm);
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.13, 4, 8), lm); f.position.set(0.005, -0.21 - (i % 2) * 0.02, -0.13 + i * 0.085); gl.add(f); }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.1, 4, 8), lm); thumb.rotation.x = 0.9; thumb.position.set(0.0, 0.0, 0.21); gl.add(thumb);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.4), M(THREE, 0x2e2016, 0.9)); cuff.position.set(0.01, 0.2, 0); cuff.rotation.z = -0.3; gl.add(cuff);
    gl.position.set(-0.22, 0.27, 0); head.add(gl); g.userData.glove = gl;
  }
  if (battery) {
    const box = new THREE.Group(); box.position.set(-0.55, 0, 0.5); g.add(box);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.2, 0.17), M(THREE, 0x3c3f3a, 0.8)); b.position.y = 0.1; box.add(b);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.03, 0.175), M(THREE, 0x6a6258, 0.6)); top.position.y = 0.2; box.add(top);
    for (const z of [-0.04, 0.04]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 6), M(THREE, 0xb08a40, 0.4, 0.6)); s.position.set(0, 0.24, z); box.add(s); }
    // two wires from the terminals up the post to the head
    const wireM = new THREE.MeshStandardMaterial({ color: 0x9a2a20, roughness: 0.7 });
    for (const dz of [-0.04, 0.04]) {
      const pts = [new THREE.Vector3(-0.55, 0.26, 0.5 + dz), new THREE.Vector3(-0.35, 0.15, 0.3 + dz), new THREE.Vector3(-0.13, 0.4, 0.05 + dz),
        new THREE.Vector3(-0.12, height * 0.5, 0.08 + dz), new THREE.Vector3(-0.15, height - 0.1, 0.1 + dz), new THREE.Vector3(-0.2, height + 0.0, 0.2 + dz)];
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.012, 5), wireM));
    }
    g.userData.battery = box;
  }
  return g;
}

/** Night fields along the line: dark grass, hedgerows, a few oaks. Line runs along x at z = 0. */
export function fields(THREE, props, { seed = 3, size = 900, trees = 40, hedges = true, avoid = 9 } = {}) {
  const g = new THREE.Group(); const rnd = props.rng(seed);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size * 2), M(THREE, 0x2c3e2a, 1));
  grass.rotation.x = -Math.PI / 2; grass.position.y = -0.55; grass.receiveShadow = true; g.add(grass);
  if (hedges) {
    const hm = M(THREE, 0x22341f, 1);
    const hedge = (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0); const h = new THREE.Mesh(new THREE.BoxGeometry(L, 1.6, 1.4, Math.ceil(L / 4), 2, 1), hm);
      const p = h.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + (rnd() - 0.5) * 0.6);
      h.geometry.computeVertexNormals(); h.position.set((x0 + x1) / 2, 0.25, (z0 + z1) / 2); h.rotation.y = -Math.atan2(z1 - z0, x1 - x0); g.add(h);
    };
    for (const sz of [-1, 1]) hedge(-size / 2, sz * (avoid + 2), size / 2, sz * (avoid + 2));
    for (let i = 0; i < 18; i++) { const x = -size / 2 + rnd() * size, sz = rnd() < 0.5 ? -1 : 1; hedge(x, sz * (avoid + 2), x + (rnd() - 0.5) * 40, sz * (avoid + 60 + rnd() * 120)); }
    for (let i = 0; i < 10; i++) { const z = (rnd() < 0.5 ? -1 : 1) * (avoid + 40 + rnd() * 200), x = -size / 2 + rnd() * size; hedge(x, z, x + 60 + rnd() * 80, z + (rnd() - 0.5) * 20); }
  }
  for (let i = 0; i < trees; i++) {
    let x = -size / 2 + rnd() * size, z = (rnd() < 0.5 ? -1 : 1) * (avoid + 4 + rnd() * 150);
    const t = props.tree({ h: 9 + rnd() * 7, seed: i + seed * 100, color: 0x2a4228 }); t.position.set(x, -0.5, z); g.add(t);
  }
  return g;
}

/** Land Rover (found model), nose towards +x. */
export async function landrover(THREE, found, { colour = 0x4d5a45, hide = ' advanced$' } = {}) {
  return found.model(A('models/landrover/scene.gltf'), { length: 4.45, yaw: params_yaw.landrover, paint: { ' base_material$': colour }, hide });
}
export const params_yaw = { landrover: Math.PI / 2 };

/** A GPO mailbag: tied canvas sack, ~0.9 m tall when standing, ~25 kg. Returns a group with its centre at the middle. */
export function mailbag(THREE, { colour = 0x6a6250, seed = 1 } = {}) {
  const g = new THREE.Group();
  const pts = []; for (let i = 0; i <= 12; i++) { const v = i / 12; const r = v < 0.82 ? 0.2 + 0.07 * Math.sin(v * Math.PI / 0.82) : 0.2 * (1 - (v - 0.82) / 0.18) + 0.03; pts.push(new THREE.Vector2(r, v * 0.8 - 0.4)); }
  const sack = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), M(THREE, colour, 0.95));
  sack.scale.set(1, 1, 0.8 + 0.1 * Math.sin(seed * 3.1)); sack.rotation.y = seed; sack.castShadow = true; g.add(sack);
  const neck = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 12), M(THREE, 0x4a3a28, 0.8)); neck.rotation.x = Math.PI / 2; neck.position.y = 0.33; g.add(neck);
  return g;
}

/** Railway embankment along x: track bed on top at height h, slopes down both sides. */
export function embankment(THREE, { x0 = -300, x1 = 300, h = 4, top = 11, slope = 9, colour = 0x2f3f2b } = {}) {
  const s = new THREE.Shape();
  s.moveTo(-top / 2 - slope, -0.56); s.lineTo(top / 2 + slope + 3.4, -0.56); s.lineTo(top / 2 + 3.4, h - 0.5); s.lineTo(-top / 2, h - 0.5);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }), M(THREE, colour, 1));
  m.rotation.y = -Math.PI / 2; m.position.x = x1; m.receiveShadow = true;
  return m;
}

/** Generic 1960s-style banknote art (no portrait, no real design): kind 1 = green, 5 = blue. Returns a texture. */
const _notes = {};
export function noteTex(THREE, kind = 1) {
  if (_notes[kind]) return _notes[kind];
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  const [bg, ink] = kind === 5 ? ['#7f93b0', '#1f2f52'] : ['#8fa880', '#24402a'];
  g.fillStyle = bg; g.fillRect(0, 0, 512, 256); g.strokeStyle = ink; g.lineWidth = 9; g.strokeRect(12, 12, 488, 232);
  g.lineWidth = 2.5; g.strokeRect(30, 30, 452, 196);
  for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(330, 128, 30 + i * 9, 22 + i * 7, 0, 0, Math.PI * 2); g.globalAlpha = 0.35; g.stroke(); }
  g.globalAlpha = 1; g.fillStyle = ink; g.font = 'bold 64px Oswald, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('£' + kind, 105, 80); g.fillText(String(kind), 430, 190);
  g.font = 'bold 26px Oswald, Impact, sans-serif'; g.fillText(kind === 5 ? 'FIVE POUNDS' : 'ONE POUND', 150, 180);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; _notes[kind] = t; return t;
}

/** A bundle of notes with a paper band. */
export function bundle(THREE, kind = 1) {
  const g = new THREE.Group(); const w = 0.151, d = 0.072, h = 0.014;
  const side = new THREE.MeshStandardMaterial({ color: kind === 5 ? 0x8494aa : 0x94a688, roughness: 0.9 });
  const top = new THREE.MeshStandardMaterial({ map: noteTex(THREE, kind), roughness: 0.8 });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, top, side, side, side]));
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.028, h + 0.001, d + 0.001), new THREE.MeshStandardMaterial({ color: 0xc8bc98, roughness: 0.8 })); g.add(band);
  g.userData.h = h; return g;
}

/** Two-storey English farmhouse (procedural): rendered walls, slate pitched roof, two end chimneys, sash windows
 *  (lit: list of window indices that glow), a lean-to at one end. Front faces +z, ground y = 0. */
export function farmhouse(THREE, { w = 11, d = 6, h = 5.6, lit = [2], wall = 0x8f8670 } = {}) {
  const g = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(THREE, wall, 0.95)); walls.position.y = h / 2; walls.castShadow = true; g.add(walls);
  // roof: triangular prism
  const rs = new THREE.Shape(); rs.moveTo(-d / 2 - 0.35, 0); rs.lineTo(d / 2 + 0.35, 0); rs.lineTo(0, 2.7); rs.lineTo(-d / 2 - 0.35, 0);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: w + 0.5, bevelEnabled: false }), M(THREE, 0x2a2c32, 0.8));
  roof.rotation.y = Math.PI / 2; roof.position.set(-w / 2 - 0.25, h, 0); roof.castShadow = true; g.add(roof);
  for (const sx of [-1, 1]) {
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.0, 1.0), M(THREE, 0x7a5444, 0.9)); ch.position.set(sx * (w / 2 - 0.35), h + 2.2, 0); g.add(ch);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.4, 8), M(THREE, 0x8a5a3a)); pot.position.set(sx * (w / 2 - 0.35), h + 3.4, 0.15); g.add(pot);
  }
  const glass = M(THREE, 0x2a3038, 0.3), glow = new THREE.MeshBasicMaterial({ color: 0xf0c070 }), frame = M(THREE, 0xd8d2c2, 0.8);
  const wins = []; for (const y of [1.5, 4.1]) for (const x of [-3.6, -1.2, 1.2, 3.6]) if (!(y < 2 && Math.abs(x) < 2 && x > 0)) wins.push([x, y]);
  wins.forEach(([x, y], i) => {
    const on = lit.includes(i);
    const f = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.3, 0.08), frame); f.position.set(x, y, d / 2 + 0.02); g.add(f);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.14), on ? glow : glass); p.userData.keepMaterial = on; p.position.set(x, y, d / 2 + 0.07); g.add(p);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.03), frame); bar.position.set(x, y, d / 2 + 0.08); g.add(bar);
  });
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.1, 0.08), M(THREE, 0x3a4a3a, 0.8)); door.position.set(1.2, 1.05, d / 2 + 0.03); g.add(door);
  // lean-to
  const lt = new THREE.Mesh(new THREE.BoxGeometry(3, 2.6, d - 1), M(THREE, wall, 0.95)); lt.position.set(-w / 2 - 1.5, 1.3, -0.5); g.add(lt);
  const ltr = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, d - 0.6), M(THREE, 0x4a4c50, 0.8)); ltr.position.set(-w / 2 - 1.5, 2.85, -0.5); ltr.rotation.z = 0.25; g.add(ltr);
  return g;
}

/** A generic property-trading board game (no names, no logos, no real design): square board, 11 squares a side
 *  with coloured bands, plain centre. size in metres. print: [u, v] (0..1 across the board) puts a fingerprint
 *  there. Returns a mesh lying flat, top at y = 0.01. */
export function gameBoard(THREE, { size = 0.5, print = null } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#d6dcc8'; g.fillRect(0, 0, 1024, 1024);
  const cell = 1024 / 13, cols = ['#7a4a2a', '#8fc0d8', '#b0508a', '#d88a30', '#c8342c', '#e0c840', '#3a8a4a', '#2a4a9a'];
  g.strokeStyle = '#2a2a2a'; g.lineWidth = 5;
  const sq = (x, y, w, h, band, side) => {
    g.strokeRect(x, y, w, h);
    if (band) { g.fillStyle = band; if (side === 0) g.fillRect(x, y, w, h * 0.22); if (side === 1) g.fillRect(x + w * 0.78, y, w * 0.22, h);
      if (side === 2) g.fillRect(x, y + h * 0.78, w, h * 0.22); if (side === 3) g.fillRect(x, y, w * 0.22, h); }
  };
  for (let i = 0; i < 9; i++) {
    const band = (i % 4 === 2) ? null : cols[Math.floor(i / 2.5) % 8];
    sq(cell * 2 + i * cell, 1024 - cell * 2, cell, cell * 2, band && cols[(Math.floor(i / 3)) % 8], 0);           // bottom
    sq(0, cell * 2 + i * cell, cell * 2, cell, band && cols[(2 + Math.floor(i / 3)) % 8], 1);                   // left
    sq(cell * 2 + i * cell, 0, cell, cell * 2, band && cols[(4 + Math.floor(i / 3)) % 8], 2);                   // top
    sq(1024 - cell * 2, cell * 2 + i * cell, cell * 2, cell, band && cols[(6 + Math.floor(i / 3)) % 8], 3);    // right
  }
  for (const [x, y] of [[0, 0], [1024 - cell * 2, 0], [0, 1024 - cell * 2], [1024 - cell * 2, 1024 - cell * 2]]) g.strokeRect(x, y, cell * 2, cell * 2);
  g.lineWidth = 6; g.strokeRect(cell * 2, cell * 2, cell * 9, cell * 9);
  // card spaces in the middle (blank)
  g.save(); g.translate(512, 512); g.rotate(-Math.PI / 4);
  g.fillStyle = '#e8a040'; g.fillRect(-180, -240, 150, 100); g.fillStyle = '#5a9ad0'; g.fillRect(30, 140, 150, 100); g.restore();
  if (print) {   // whorl fingerprint: concentric distorted loops, faint grey
    const [pu, pv] = print; const px = pu * 1024, py = pv * 1024;
    g.save(); g.translate(px, py); g.rotate(0.5); g.strokeStyle = 'rgba(55,40,32,0.85)'; g.lineWidth = 2.0;
    for (let r = 3; r < 26; r += 2.4) { g.beginPath(); for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.08) {
      const rr = r * (1 + 0.08 * Math.sin(a * 3 + r * 0.3)); const x = Math.cos(a) * rr * 0.78, y = Math.sin(a) * rr + (a > Math.PI ? 0 : r * 0.12);
      if (a === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.BoxGeometry(size, 0.01, size), [0, 0, 0, 0, 0, 0].map((_, i) => i === 2 ? new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }) : new THREE.MeshStandardMaterial({ color: 0x2a2a2a })));
  m.position.y = 0.005; m.userData.texture = t; return m;
}
