/* The home page scene: the painted board on red earth, in the shade of a tree. Uses three.js (vendor/).
   It only shows the game. Every move it plays comes from engine.js. */
function Board3D(canvas, { seatOf, svg, photos, calm }) {
  const T = THREE, L = Ludo, V = (x, y, z) => new T.Vector3(x, y, z);
  const HEX = { red: '#cf2a1c', yellow: '#ffc90a', green: '#15803a', blue: '#1b6fc0' };
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 200);
  scene.background = new T.Color('#9c3d1a'); scene.fog = new T.Fog('#8a3416', 45, 110);
  const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(77);

  /* ---------- painted surfaces ---------- */
  const paper = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  const tex = (c, colour = true, rep) => { const t = new T.CanvasTexture(c); if (colour) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); } return t; };
  const env = new T.Scene();
  env.add(new T.Mesh(new T.SphereGeometry(20, 24, 12), new T.MeshBasicMaterial({ side: T.BackSide, map: tex(paper(64, 256, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#fff'); k.addColorStop(.3, '#cfe6d8'); k.addColorStop(.48, '#6d8a4e'); k.addColorStop(.52, '#7a3517'); k.addColorStop(1, '#5a2410');
    g.fillStyle = k; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? '#fff' : '#3f5c2b'; g.fillRect(rnd() * w, rnd() * h * .4, 3 + rnd() * 7, 3 + rnd() * 9); } })) })));
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(env, .03).texture;

  const soil = paper(1024, 1024, (g, w) => {
    g.fillStyle = '#b8502a'; g.fillRect(0, 0, w, w);
    const wrap = (x, y, r, f) => { for (const a of [-w, 0, w]) for (const b of [-w, 0, w]) if (x + a > -r && x + a < w + r && y + b > -r && y + b < w + r) { g.fillStyle = f; g.beginPath(); g.ellipse(x + a, y + b, r, r * .8, 0, 0, 7); g.fill(); } };
    for (let i = 0; i < 90; i++) wrap(rnd() * w, rnd() * w, 40 + rnd() * 130, rnd() < .5 ? '#8f351510' : '#d9774518');
    for (let i = 0; i < 15000; i++) wrap(rnd() * w, rnd() * w, .5 + rnd() * 1.9, ['#7a2c1260', '#e08a5a55', '#5c1f0c50', '#f0a87535'][i % 4]);
  });
  const ground = new T.Mesh(new T.PlaneGeometry(260, 260), new T.MeshStandardMaterial({ map: tex(soil, true, 13), bumpMap: tex(soil, false, 13), bumpScale: 2.5, roughness: 1, envMapIntensity: .25 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.62; ground.receiveShadow = true; scene.add(ground);

  const wood = paper(1024, 256, (g, w, h) => {
    g.fillStyle = '#ffb905'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { g.fillStyle = ['#d9850030', '#ffd65a30', '#b8660022'][i % 3]; g.fillRect(rnd() * w - 200, rnd() * h, 120 + rnd() * 600, .6 + rnd() * 2); }
    for (let i = 0; i < 12; i++) { g.fillStyle = '#8a4f14'; const x = rnd() * w, y = h * .63 + rnd() * 6; g.beginPath(); for (let a = 0; a < 7; a++) g.lineTo(x + Math.cos(a) * (3 + rnd() * 9), y + Math.sin(a) * (1 + rnd() * 3)); g.fill(); }
  });
  // the raised frame: one profile swept round a square, mitred at the corners
  const prof = [[0, -.02], [.07, .5], [.2, .6], [.82, .6], [1, .42], [1, -.62]], pos = [], uv = [];
  let run = 0; const at = prof.map((p, i) => (run += i ? Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]) : 0));
  for (let s = 0; s < 4; s++) for (let i = 0; i < prof.length - 1; i++) {
    const pt = (k, e) => { const r = 7.75 + prof[k][0], [x, z] = [[-e * r, -r], [r, -e * r], [e * r, r], [-r, e * r]][s]; return [[x, prof[k][1], z], [(e * r + 9) / 18 + s * .23, at[k] / run]]; };
    const a = pt(i, 1), b = pt(i, -1), c = pt(i + 1, -1), d = pt(i + 1, 1);
    for (const q of [a, b, c, a, c, d]) { pos.push(...q[0]); uv.push(...q[1]); }
  }
  const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); fg.computeVertexNormals();
  const frame = new T.Mesh(fg, new T.MeshPhysicalMaterial({ map: tex(wood, true, 1), bumpMap: tex(wood, false, 1), bumpScale: .6, roughness: .55, clearcoat: .4, clearcoatRoughness: .4, envMapIntensity: .22, side: T.DoubleSide }));
  frame.castShadow = frame.receiveShadow = true; scene.add(frame);

  /* The field is the game's own board drawing, laid flat. */
  const fieldC = paper(2048, 2048, (g, w) => { g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, w); }), fieldT = tex(fieldC);
  const field = new T.Mesh(new T.PlaneGeometry(15.5, 15.5), new T.MeshStandardMaterial({ map: fieldT, color: '#ece6de', roughness: .62, envMapIntensity: .12 }));
  field.rotation.x = -Math.PI / 2; field.receiveShadow = true; scene.add(field);
  const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  let paintId = 0;
  async function paint() {
    const id = ++paintId, copy = svg().cloneNode(true), words = [...copy.querySelectorAll('text')].filter(t => !t.closest('#pcs')).map(t => ({ s: t.textContent, x: +t.getAttribute('x'), y: +t.getAttribute('y'), z: +t.getAttribute('font-size'), f: t.getAttribute('fill'), a: /rotate\((-?\d+)/.exec(t.getAttribute('transform') || '')?.[1] || 0 }));
    copy.querySelectorAll('text,svg,image,#pcs,#dests,.foc').forEach(e => e.remove());
    copy.setAttribute('viewBox', '-.25 -.25 15.5 15.5'); copy.setAttribute('width', 2048); copy.setAttribute('height', 2048); copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); copy.removeAttribute('style');
    const [base, ...pics] = await Promise.all([load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy))), ...photos().map(p => load(p.src)), document.fonts.load('800 40px "Noto Sans"').catch(() => 0)]);
    if (id !== paintId || !base) return;
    const g = fieldC.getContext('2d'), k = 2048 / 15.5; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0, 2048, 2048); g.setTransform(k, 0, 0, k, .25 * k, .25 * k);
    photos().forEach((p, i) => { const im = pics[i]; if (!im || !im.width) return; const s = Math.max(p.w / im.width, p.h / im.height), sw = p.w / s, sh = p.h / s;
      g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, p.x, p.y, p.w, p.h); g.lineWidth = p.w < 3 ? .06 : .13; g.strokeStyle = p.w < 3 ? '#1a1a1a' : '#fff'; g.strokeRect(p.x, p.y, p.w, p.h); });
    g.textAlign = 'center';
    for (const t of words) { g.save(); g.translate(t.x, t.y); g.rotate(t.a * Math.PI / 180); g.scale(t.z / 40, t.z / 40); g.font = '800 40px "Noto Sans",sans-serif'; g.fillStyle = t.f; g.fillText(t.s, 0, 0, 4.4 * 40 / t.z); g.restore(); }
    fieldT.needsUpdate = true;
  }

  /* ---------- pieces and dice ---------- */
  const H = .27, body = new T.LatheGeometry([[0, 0], [.37, 0], [.41, .035], [.425, .1], [.425, .17], [.405, .235], [.35, .26], [.31, .245], [0, .245]].map(p => new T.Vector2(...p)), 40), face = new T.CircleGeometry(.315, 32);
  const men = {}, all = [];
  for (const c of L.COLOURS) men[c] = [0, 1, 2, 3].map(i => {
    const m = new T.Group(), a = new T.Mesh(body, new T.MeshPhysicalMaterial({ color: HEX[c], roughness: .3, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: .5 }));
    const b = new T.Mesh(face, new T.MeshPhysicalMaterial({ roughness: .35, clearcoat: 1, clearcoatRoughness: .15, envMapIntensity: .5, map: tex(paper(128, 128, g => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = HEX[c]; g.beginPath(); g.arc(64, 64, 53, 0, 7); g.fill(); g.fillStyle = c === 'yellow' ? '#231510' : '#fff'; g.font = '800 72px "Noto Sans",sans-serif'; g.textAlign = 'center'; g.fillText(i + 1, 64, 90); })) }));
    b.rotation.x = -Math.PI / 2; b.position.y = .2475; a.castShadow = a.receiveShadow = b.receiveShadow = true; m.add(a, b); scene.add(m); all.push(m); return m;
  });
  const dg = new T.BoxGeometry(1, 1, 1, 10, 10, 10), dp = dg.attributes.position, R = .17;
  for (let i = 0; i < dp.count; i++) {                      // round the edges
    const v = V().fromBufferAttribute(dp, i), c = v.clone().clampScalar(-.5 + R, .5 - R), n = v.clone().sub(c); if (n.lengthSq() > 1e-9) v.copy(c).add(n.normalize().multiplyScalar(R)); dp.setXYZ(i, v.x, v.y, v.z);
  }
  dg.computeVertexNormals();
  const PIP = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const sides = [3, 4, 1, 6, 2, 5].map(n => new T.MeshPhysicalMaterial({ roughness: .32, clearcoat: .9, clearcoatRoughness: .15, envMapIntensity: .6, map: tex(paper(256, 256, g => {
    g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 256, 256); for (const p of PIP[n]) { g.fillStyle = n === 1 ? '#c4200f' : '#17110e'; g.beginPath(); g.arc(68 + (p % 3) * 60, 68 + Math.floor(p / 3) * 60, n === 1 ? 32 : 23, 0, 7); g.fill(); } })) }));
  const UP = { 3: [0, 0, Math.PI / 2], 4: [0, 0, -Math.PI / 2], 1: [0, 0, 0], 6: [Math.PI, 0, 0], 2: [-Math.PI / 2, 0, 0], 5: [Math.PI / 2, 0, 0] };
  const dice = [0, 1].map(() => { const d = new T.Mesh(dg, sides); d.scale.setScalar(.92); d.castShadow = d.receiveShadow = true; scene.add(d); return d; });
  const turned = (n, yaw) => new T.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw).multiply(new T.Quaternion().setFromEuler(new T.Euler(...UP[n])));

  /* ---------- light through the leaves ---------- */
  const sun = new T.DirectionalLight('#fff1dc', 3.1); sun.position.set(-13, 27, -11); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 22, bottom: -22, near: 1, far: 75 }); scene.add(sun, new T.HemisphereLight('#dbe9ff', '#a54a22', .75));
  const ls = new T.Shape(); ls.moveTo(0, -1); ls.quadraticCurveTo(.42, -.2, 0, 1); ls.quadraticCurveTo(-.42, -.2, 0, -1); const lg = new T.ShapeGeometry(ls, 5);
  const o = new T.Object3D(), tree = new T.Group(), hidden = new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false, depthWrite: false });
  hidden.shadowSide = T.DoubleSide;
  const shade = [[-17, -2, 7, 300], [-11, 13, 6, 190], [13, -12, 6, 200], [19, 5, 6, 190], [-3, -15, 6, 200], [5, 17, 5, 110], [-8.6, -.4, 2.2, 26], [8.8, .3, 1.8, 16]];
  const boughs = shade.map(([x, z, r, n]) => {                // seen only as shadows
    const m = new T.InstancedMesh(lg, hidden, n), up = sun.position.clone().normalize().multiplyScalar(17); m.castShadow = true; m.frustumCulled = false;
    for (let i = 0; i < n; i++) { const a = rnd() * 7, q = Math.sqrt(rnd()) * r; o.position.set(Math.cos(a) * q, rnd() * 2, Math.sin(a) * q); o.rotation.set(-1.57 + (rnd() - .5), rnd() - .5, rnd() * 7); o.scale.setScalar(.7 + rnd() * .75); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.position.set(x + up.x, up.y, z + up.z); tree.add(m); return m;
  });
  scene.add(tree);
  const fallen = new T.InstancedMesh(lg, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .8 }), 46), stones = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ roughness: 1, flatShading: true, envMapIntensity: .2 }), 260), col = new T.Color();
  const outside = () => { let x, z; do { x = (rnd() - .5) * 62; z = (rnd() - .5) * 52; } while (Math.abs(x) < 10.4 && Math.abs(z) < 10.4); return [x, z]; };
  for (let i = 0; i < 46; i++) { const [x, z] = outside(); o.position.set(x, -.52, z); o.rotation.set(-1.45 + rnd() * .2, (rnd() - .5) * .4, rnd() * 7); o.scale.setScalar(.6 + rnd() * .5); o.updateMatrix(); fallen.setMatrixAt(i, o.matrix); fallen.setColorAt(i, col.set(['#c98a1e', '#6f7f2a', '#8a4a18', '#d9a52a', '#4e6b28'][i % 5])); }
  for (let i = 0; i < 260; i++) { const [x, z] = outside(); o.position.set(x, -.6, z); o.rotation.set(rnd() * 7, rnd() * 7, 0); o.scale.setScalar(.04 + rnd() ** 3 * .28); o.updateMatrix(); stones.setMatrixAt(i, o.matrix); stones.setColorAt(i, col.set(['#8a3a1c', '#c7754c', '#6b2a14', '#a9572f'][i % 4])); }
  for (const m of [fallen, stones]) { m.castShadow = m.receiveShadow = true; scene.add(m); }

  /* ---------- time ---------- */
  let w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, clock = 0, act = 0; const tweens = new Set(), GONE = Symbol();
  const tween = (id, ms, f) => new Promise((ok, no) => { const a = clock; tweens.add(() => { if (id !== act) { no(GONE); return true; } const t = Math.min(1, (clock - a) / ms); f(t); if (t === 1) { ok(); return true; } }); });
  const nap = (id, ms) => tween(id, ms, () => {});
  const ease = t => t * t * (3 - 2 * t);

  /* ---------- the game on the board ---------- */
  let g = null;
  const spot = (c, p, i) => { const [x, y] = p === null ? seatOf(c, i) : L.cellKey && p < L.HOME ? L.cellKey(c, p).split(',').map(n => +n + .5) : (n => ({ green: [-.75, n], blue: [9 + n, -.75], red: [15.75, 9 + n], yellow: [n, 15.75] })[c])(1.35 + i * 1.1); return V(x - 7.5, p === L.HOME ? .6 : .01, y - 7.5); };
  function places() {                                       // towers stack up
    const pile = {}, out = [];
    for (const c of L.COLOURS) (g.pieces[c] || []).forEach((p, i) => { const v = spot(c, p, i); if (p !== null && p < L.HOME) { const k = L.cellKey(c, p), n = pile[k] = (pile[k] || 0) + 1; v.y += (n - 1) * H; v.x += (n % 2 ? 0 : .035); } out.push([men[c][i], v]); });
    return out;
  }
  function set(game) { g = game; all.forEach(m => { m.visible = false; }); for (const [m, v] of places()) { m.visible = true; m.position.copy(v); m.rotation.set(0, 0, 0); } }
  const settle = id => { const list = places().map(([m, v]) => [m, m.position.clone(), v]).filter(([, a, b]) => a.distanceTo(b) > .001); return list.length ? tween(id, 180, t => list.forEach(([m, a, b]) => m.position.lerpVectors(a, b, ease(t)))) : 0; };
  const hop = (id, m, to, ms = 210, high = .75) => { const a = m.position.clone(); return tween(id, ms, t => { m.position.lerpVectors(a, to, t); m.position.y += Math.sin(t * Math.PI) * high; }); };
  function rest(vals, [x, z], y) { dice.forEach((d, i) => { d.visible = i < vals.length; if (d.visible) { d.position.set(x - 7.5 + i * 1.35, y + .5, z - 7.5 + i * .5); d.quaternion.copy(turned(vals[i], .5 - i * .9)); } }); }
  async function toss(id, vals, [x, z], y = .01, from = V(1.6, 2, 3.4)) {
    rest(vals, [x, z], y);
    const ends = vals.map((v, i) => [dice[i].position.clone(), dice[i].quaternion.clone(), V(rnd() - .5, rnd() - .5, rnd() - .5).normalize()]);
    await tween(id, 900, t => ends.forEach(([p, q, ax], i) => {
      const k = Math.min(1, t * (1.08 - i * .06)), e = 1 - (1 - k) ** 2, bounce = Math.abs(Math.cos(k * Math.PI * 2.5)) * (1 - k) ** 1.6;
      dice[i].position.copy(p).addScaledVector(from, (1 - e) * .6); dice[i].position.y = p.y + bounce * from.y;
      dice[i].quaternion.setFromAxisAngle(ax, (1 - e) * 13).multiply(q);
    }));
  }
  async function step(id, m) {                             // play one of the engine's moves
    const c = L.mover(g), man = men[c][m.piece], was = JSON.stringify(g.pieces), before = JSON.parse(was);
    if (m.kind === 'enter') await hop(id, man, spot(c, m.to, m.piece), 420, 2);
    else for (const p of m.path) await hop(id, man, spot(c, p, m.piece));
    if (m.kind !== 'enter' && L.cellKey(c, m.path[m.path.length - 1]) !== (m.to < L.HOME ? L.cellKey(c, m.to) : '')) { await nap(id, 160); await hop(id, man, spot(c, m.to, m.piece), 420, 1.5); }
    const res = L.applyMove(g, m), out = [];
    for (const k of g.order) if (k !== c) g.pieces[k].forEach((p, i) => { if (p === null && before[k][i] !== null) out.push([k, i]); });
    await Promise.all(out.map(([k, i]) => { const v = men[k][i], a = v.position.clone(), b = spot(k, null, i); return tween(id, 780, t => { v.position.lerpVectors(a, b, ease(t)); v.position.y = .01 + Math.sin(t * Math.PI) * 4.2; v.rotation.set(t * Math.PI * 4, 0, t * Math.PI * 2); }); }));
    out.forEach(([k, i]) => men[k][i].rotation.set(0, 0, 0));
    await settle(id); return res;
  }

  /* ---------- the acts: one for each part of the page ---------- */
  const start = (order, pieces, owner) => { const n = L.newGame(order); for (const c in pieces) pieces[c].forEach((p, i) => { n.pieces[c][i] = p; }); if (owner) n.owner = owner; return n; };
  const ground2 = () => (w / h > .95 ? [3.4, 18.4] : [9.4, -3.2]);      // the dice lie on the ground beside the board
  const ACTS = [
    { pose: k => start(L.COLOURS, k), still: [6, 1], get at() { return ground2(); }, y: -.62, async play(id, saved) {   // a real game between four computers
      if (saved) return;
      for (;;) {
        for (let turns = 0; g.phase !== 'over' && turns < 70; turns++) {
          await nap(id, 700); const n = 1 + Math.floor(Math.random() * 6); await toss(id, [n], ground2(), -.62, V(9, 4, 4)); await nap(id, 250); L.roll(g, n);
          while (g.phase === 'move' || g.phase === 'count') { const m = L.chooseMove(g, true); if (m) await step(id, m); else L.skipMove(g); await nap(id, 250); }
        }
        await nap(id, 1500); set(ACTS[0].pose(DEMO()));
      } } },
    { pose: () => start(['red', 'green'], { green: [34, 34, 34, null], red: [5, null, null, null] }), still: [5], at: [10.6, 10.6], async play(id) {   // the tower
      for (;;) { await nap(id, 900); await toss(id, [5], this.at); await nap(id, 300); const m = men.red[0];
        await hop(id, m, spot('red', 6, 0)); await hop(id, m, spot('red', 7, 0)); await nap(id, 120);
        const a = m.position.clone(), b = spot('red', 8, 0); await tween(id, 320, t => { m.position.lerpVectors(a, b, Math.sin(t * Math.PI) * .32); men.green.slice(0, 3).forEach((q, i) => { q.position.z = b.z + Math.sin(t * Math.PI * 3) * .05 * (i + 1) * (1 - t); }); });
        await nap(id, 1000); await hop(id, m, spot('red', 5, 0), 500, 1.2); await nap(id, 900); } } },
    { pose: () => start(['red', 'green'], { red: [1, null, null, null], green: [19, 30, null, null] }), still: [2], at: [10.7, 10.7], play(id) { return scripted(id, this, [2], m => m.cut); } },
    { pose: () => start(['red', 'green'], { red: [22, null, null, null], green: [0, null, null, null] }), still: [4], at: [1.4, 10.6], async play(id) {   // the Laborer
      for (;;) { await nap(id, 900); await throwAll(id, [4], this.at); await step(id, L.allMoves(g).find(m => m.kicks)); await nap(id, 900);
        await toss(id, [3], [1.6, 3.6], .01, V(-2.5, 2, -2)); await nap(id, 500); L.roll(g, 3); await step(id, L.allMoves(g).find(m => m.kind === 'forward')); await nap(id, 2200); set(this.pose()); rest(this.still, this.at, .01); } } },
    { pose: () => start(['red', 'green'], { red: [13, null, null, null], green: [46, 30, null, null] }), still: [6, 1], at: [1.5, 11.4], play(id) { return scripted(id, this, [6, 1], m => m.dice.length > 1); } }
  ];
  async function throwAll(id, vals, where) { await toss(id, vals, where); await nap(id, 400); vals.forEach(v => L.roll(g, v)); }
  async function scripted(id, act, vals, want) { for (;;) { await nap(id, 900); await throwAll(id, vals, act.at); await step(id, L.allMoves(g).find(want)); await nap(id, 2000); set(act.pose()); rest(act.still, act.at, .01); } }
  const DEMO = () => ({ red: [9, 9, 24, null], yellow: [0, 17, 52, null], green: [4, 30, null, null], blue: [2, 44, 53, null] });
  let now = -1, saved = null;
  function perform(i, force) {
    if (i === now && !force) return; now = i; const a = ACTS[i], id = ++act;
    set(i === 0 ? saved ? JSON.parse(JSON.stringify(saved)) : a.pose(DEMO()) : a.pose()); rest(a.still, a.at, a.y ?? .01);
    if (!calm) a.play(id, i === 0 && saved).catch(e => { if (e !== GONE) console.error(e); });
  }

  /* ---------- camera ---------- */
  // target x, z on the board; distance; height angle; turn; where the subject sits on screen (0 is the middle)
  const WIDE = [[7.5, 8.2, 36, 47, 24, .2, -.01], [8.6, 11.6, 13, 33, 34, .2, 0], [10.6, 7.6, 13, 38, 40, .2, 0], [2.6, 7, 15, 40, -26, .2, 0], [5.2, 11.2, 14.5, 38, -30, .2, 0]];
  const TALL = [[7.4, 7.6, 60, 55, 14, 0, -.005], [8.3, 11.4, 19, 38, 28, 0, -.17], [10.6, 7.6, 19, 42, 34, 0, -.17], [2.8, 7, 21, 44, -22, 0, -.17], [5, 11.2, 21, 42, -26, 0, -.17]];
  let goal = 0, seen = null, px = 0, py = 0;
  function shot(p) {
    const K = w / h > .95 ? WIDE : TALL, i = Math.min(K.length - 2, Math.floor(p)), t = ease(Math.min(1, Math.max(0, p - i)));
    const s = K[i].map((v, k) => v + (K[i + 1][k] - v) * t); s[2] += Math.sin(t * Math.PI) * (i ? 5 : 0);
    if (K === WIDE) s[2] *= Math.max(1, 1.5 / (w / h)); else s[2] *= Math.max(.8, .46 / (w / h)); if (K === TALL && !i) s[6] -= (1 - t) * Math.max(0, w / h - .55) * .22; return s;
  }
  function aim(dt) {
    const want = shot(goal); seen = seen && !calm ? seen.map((v, k) => v + (want[k] - v) * (1 - Math.exp(-dt / 170))) : want;
    const [x, z, d, e, a, ox, oy] = seen, er = e * Math.PI / 180 - py * .03, ar = (a + (calm ? 0 : Math.sin(clock / 5200) * 2)) * Math.PI / 180 + px * .05, t = V(x - 7.5, 0, z - 7.5);
    cam.position.set(t.x + Math.sin(ar) * Math.cos(er) * d, Math.sin(er) * d, t.z + Math.cos(ar) * Math.cos(er) * d); cam.lookAt(t); cam.setViewOffset(w, h, -ox * w, -oy * h, w, h);
  }

  /* ---------- running ---------- */
  let sized = false, last = 0, on = false, raf = 0, slow = 0, ratio = Math.min(devicePixelRatio || 1, 1.75);
  function size() { const b = canvas.parentNode; if (b.clientWidth === w && b.clientHeight === h && sized || !b.clientWidth) return; sized = true; w = b.clientWidth; h = b.clientHeight; gl.setPixelRatio(ratio); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  function tick(t) {
    raf = on ? requestAnimationFrame(tick) : 0; const real = t - last, dt = Math.min(50, real); last = t; clock += dt; size(); if (!w) return;
    if (real > 34 && real < 400) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 40 && ratio > 1) { ratio = Math.max(1, ratio - .4); slow = 0; sized = false; size(); }      // keep it smooth on small phones
    for (const f of [...tweens]) if (f()) tweens.delete(f);
    if (!calm) boughs.forEach((b, i) => { b.rotation.set(Math.sin(clock / 1900 + i) * .035, Math.sin(clock / 2700 + i * 2) * .05, Math.cos(clock / 2300 + i) * .035); });
    aim(dt); gl.render(scene, cam);
  }
  return {
    paint, perform,
    game(x) { saved = x; perform(Math.max(0, now), true); },
    scroll(p) { goal = p; perform(Math.round(p)); },
    point(x, y) { px = x; py = y; },
    run(v) { if (on === v) return; on = v; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  };
}
