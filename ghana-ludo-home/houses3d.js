/* The five star panels as solid painted wood. The real buttons lie on top, unseen, so taps and keys still work.
   It draws only while something moves. */
function Houses3D(canvas, rack, { kit, calm }) {
  const T = THREE, DEEP = .2; let U = 100;                   // screen pixels to one unit: a panel is always 1.15 wide
  const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  gl.setClearColor(0, 0); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 1, 100), wall = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ color: '#5a3000', opacity: .42 }));
  scene.environment = new T.PMREMGenerator(gl).fromScene(kit.env, .03).texture;
  const sun = new T.DirectionalLight('#fff3e0', 2.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.bias = -.0004; sun.shadow.normalBias = .012;
  wall.position.z = -.34; wall.receiveShadow = true; scene.add(wall, sun, sun.target, new T.HemisphereLight('#ffffff', '#ffd76a', .95));
  const COL = { red: '#cf2414', yellow: '#ffc40a', green: '#15803a', blue: '#1b6fc0', centre: '#2a1a13' };
  const paint = (c, more) => new T.MeshPhysicalMaterial(Object.assign({ color: c, roughness: .42, clearcoat: .7, clearcoatRoughness: .25, envMapIntensity: .4 }, more));
  const grain = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? '#9994' : '#6664'; g.fillRect(Math.random() * 256, Math.random() * 256, .6 + Math.random() * 1.6, 40 + Math.random() * 200); } const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; })();
  const dark = paint('#17100d'), white = paint('#fffaf0', { envMapIntensity: .3 });
  const box = (w, h, r, hole) => { const s = new T.Shape(), f = (p, a, b, q) => { p.moveTo(-a + q, -b); p.lineTo(a - q, -b); p.quadraticCurveTo(a, -b, a, -b + q); p.lineTo(a, b - q); p.quadraticCurveTo(a, b, a - q, b); p.lineTo(-a + q, b); p.quadraticCurveTo(-a, b, -a, b - q); p.lineTo(-a, -b + q); p.quadraticCurveTo(-a, -b, -a + q, -b); return p; }; f(s, w / 2, h / 2, r); if (hole) s.holes.push(f(new T.Path(), w / 2 - hole, h / 2 - hole, .004)); return s; };
  const slab = (shape, d, b, m) => { const g = new T.ExtrudeGeometry(shape, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 4, curveSegments: 6 }); g.translate(0, 0, b); const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };
  const pics = new Map(), pic = src => { if (!pics.has(src)) pics.set(src, new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; })); return pics.get(src); };
  let panels = [], W = 0, H = 0, shape = '', raf = 0, last = 0, seen = false, px = 0, py = 0;

  function build(slots) {                                    // sizes follow the buttons underneath
    panels.forEach(p => { scene.remove(p.g); p.g.traverse(o => { if (o.isMesh && !o.userData.kept) o.geometry.dispose(); }); });
    U = slots[0].el.offsetWidth / 1.15; W = canvas.clientWidth; H = canvas.clientHeight; gl.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix(); const D = H / U / 2 / Math.tan(Math.PI / 18); cam.position.set(0, D * .1, D); cam.lookAt(0, 0, 0);
    const s = Math.max(W, H) / U * .62; sun.position.set(-2.8, 4.2, 9); Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: .5, far: 30 }); sun.shadow.camera.updateProjectionMatrix();
    panels = slots.map((q, i) => {
      const r = q.el, w = r.offsetWidth / U, h = r.offsetHeight / U, x = (r.offsetLeft + r.offsetWidth / 2 + rack.offsetLeft0 - W / 2) / U, y = (H / 2 - r.offsetTop - r.offsetHeight / 2 - rack.offsetTop0) / U;
      const g = new T.Group(), k = Math.min(1, w), b = .035 * k, edge = .03 * k + .008;
      const back = slab(box(w, h, .05 * k), .1, .02, dark), face = slab(box(w - edge * 2, h - edge * 2, .04 * k), DEEP, b, paint(COL[q.slot], { bumpMap: grain, bumpScale: .35 })); face.position.z = .06;
      const front = .06 + DEEP, shelf = Math.min(.6, h * .22), label = .4, m = .085 * k + .02, fw = w - edge * 2 - m * 2, fh = h - edge * 2 - m * 1.6 - label - shelf, fy = h / 2 - edge - m - fh / 2;
      const frame = slab(box(fw, fh, .01, .055 * k + .008), .075 * k + .015, .014 * k, white); frame.position.set(0, fy, front - .004);
      const photo = new T.Mesh(new T.PlaneGeometry(fw - .06 * k, fh - .06 * k), new T.MeshStandardMaterial({ roughness: .5, envMapIntensity: .15 })); photo.position.set(0, fy, front + .006); photo.receiveShadow = true;
      const name = new T.Mesh(new T.PlaneGeometry(w - edge * 2 - .04, label), new T.MeshBasicMaterial({ transparent: true, toneMapped: false })); name.position.set(0, fy - fh / 2 - label / 2 - .005, front + .004);
      const ledge = slab(box(w - edge, .085 * k + .02, .02 * k), .34 * w + .04, .014, paint(COL[q.slot])); ledge.position.set(0, -h / 2 + edge + .05 * k + .03, front - .03);
      g.add(back, face, frame, photo, name, ledge);
      const top = ledge.position.y + (.085 * k + .02) / 2;
      if (q.slot === 'centre') { const d = new T.Mesh(kit.dg, kit.sides), z = shelf * .62; d.scale.setScalar(z); d.position.set(0, top + z / 2, front + .18); d.quaternion.copy(kit.turned(6, .62)); d.castShadow = d.receiveShadow = d.userData.kept = true; g.add(d); }
      else { const d = kit.men[q.slot][0].clone(), z = shelf * .84 / .85; d.visible = true; d.scale.setScalar(z); d.position.set(0, top + .425 * z * .97, front + .03); d.rotation.set(1.32, 0, 0); d.traverse(o => { o.userData.kept = true; o.castShadow = true; if (o.isMesh) { o.material = o.material.clone(); o.material.envMapIntensity = .15; o.material.clearcoat = .35; o.material.roughness = .5; } }); g.add(d); }
      g.position.set(x, y, 0); scene.add(g);
      const old = q.old || { yaw: 0, tip: 0, z: 0, spin: 0 };
      return { g, photo, name, y, x, w: fw, h: fh, label, slot: q.slot, src: '', now: old, on: q.on, turn: 0 };
    });
  }
  function letter(p, text) {
    const c = document.createElement('canvas'), k = 420, w = c.width = Math.round(p.name.geometry.parameters.width * k), h = c.height = Math.round(p.label * k), g = c.getContext('2d'); g.fillStyle = p.slot === 'yellow' ? '#231510' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const words = text.split(/\s+/); let best = null;       // the largest size that fits, on one or two lines
    for (const lines of [[text], ...words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])]) { g.font = '800 100px "Noto Sans",sans-serif'; const s = Math.min(w * .96 / Math.max(...lines.map(l => g.measureText(l).width)), h * .92 / lines.length / 112, .165 * k / 100); if (!best || s > best.s * 1.02) best = { s, lines }; }
    g.font = `800 ${best.s * 100}px "Noto Sans",sans-serif`; best.lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (best.lines.length - 1) / 2) * best.s * 114));
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; p.name.material.map?.dispose(); p.name.material.map = t; p.name.material.needsUpdate = true;
  }
  function hang(p, im, text) {
    if (im) { const t = new T.Texture(im); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; const a = im.width / im.height, b = p.w / p.h; if (a > b) { t.repeat.set(b / a, 1); t.offset.x = (1 - b / a) / 2; } else { t.repeat.set(1, a / b); t.offset.y = (1 - a / b) * .7; } p.photo.material.map?.dispose(); p.photo.material.map = t; p.photo.material.needsUpdate = true; }
    letter(p, text); wake();
  }
  function tick(t) {
    raf = 0; const dt = Math.min(50, t - last), e = calm ? 1 : 1 - Math.exp(-dt / 110); last = t; let busy = false;
    const mid = canvas.getBoundingClientRect(), roll = calm ? 0 : Math.max(-1, Math.min(1, (mid.top + mid.height / 2 - innerHeight / 2) / innerHeight));
    panels.forEach((p, i) => {
      const n = p.now, near = calm ? 0 : px, want = { yaw: -.3 + near * .28 + (i - 2) * .02, tip: -.02 + roll * .22 + (calm ? 0 : py * .1), z: p.on ? .5 : 0 };
      for (const k in want) { const d = want[k] - n[k]; n[k] += d * e; if (Math.abs(d) > .002) busy = true; }
      if (p.turn) { p.turn = Math.max(0, p.turn - dt / 620); const k = 1 - p.turn; n.spin = (1 - (1 - k) ** 3) * Math.PI * 2; if (n.spin > Math.PI * .9 && p.next) { p.next(); p.next = null; } if (!p.turn) n.spin = 0; busy = true; }
      p.g.rotation.set(n.tip, n.yaw + n.spin, 0); p.g.position.set(p.x, p.y + n.z * .16, n.z + Math.abs(Math.sin(n.spin / 2)) * .5);
    });
    gl.render(scene, cam); if (busy && seen) wake();
  }
  function wake() { if (!raf && seen) { if (performance.now() - last > 100) last = performance.now() - 16; raf = requestAnimationFrame(tick); } }

  function update() {
    const els = [...rack.querySelectorAll('[data-slot]')]; if (!els.length || !els[0].offsetWidth) return;
    const c = canvas.getBoundingClientRect(), b = els[0].offsetParent.getBoundingClientRect(); rack.offsetLeft0 = b.left - c.left; rack.offsetTop0 = b.top - c.top;
    const key = [canvas.clientWidth, canvas.clientHeight, ...els.map(e => e.offsetWidth + 'x' + e.offsetHeight + '@' + e.offsetLeft)].join(), fresh = key !== shape;
    if (fresh) { shape = key; const old = panels; build(els.map((el, i) => ({ el, slot: el.dataset.slot, on: false, old: old[i]?.now }))); }
    els.forEach((el, i) => {
      const p = panels[i], src = el.querySelector('img').src, text = el.querySelector('span').textContent; p.on = el.getAttribute('aria-pressed') === 'true';
      if (p.src === src) return; const first = !p.src; p.src = src;
      pic(src).then(im => { if (p.src !== src) return; if (first || calm) hang(p, im, text); else { p.next = () => hang(p, im, text); p.turn = 1; wake(); } });
    });
    wake();
  }
  return { ready: () => document.fonts.load('800 40px "Noto Sans"').catch(() => 0).then(update), update, look(v) { if (seen !== v) { seen = v; } wake(); }, point(x, y) { px = x; py = y; wake(); } };
}
