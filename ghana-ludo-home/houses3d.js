/* The five star panels as thick glossy blocks, made like the pieces. They keep the shape of the buttons, which
   lie on top unseen, so taps and keys still work. It draws only while something moves. */
function Houses3D(canvas, rack, { calm }) {
  const T = THREE, DEEP = .78; let U = 100;                   // screen pixels to one unit: a panel is always 1.15 wide
  const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  gl.setClearColor(0, 0); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(7, 1, 1, 200), wall = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ color: '#5a3000', opacity: .42 }));
  // a dark studio with bright lamps above: the gloss shows on the round edges, not over the pictures
  const studio = new T.Scene(), lamp = (x, y, z, w, h, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
  studio.background = new T.Color('#1a1512'); lamp(-3, 9, -1.5, 14, 3.5, 8); lamp(-10, 2, 0, 3, 12, 4); lamp(10, 0, 1, 2, 10, 1.6); lamp(0, -9, 2, 12, 2, .8);
  scene.environment = new T.PMREMGenerator(gl).fromScene(studio, .02).texture;
  const sun = new T.DirectionalLight('#fff6ea', 2.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.bias = -.0004; sun.shadow.normalBias = .012;
  wall.position.z = -DEEP; wall.receiveShadow = true; scene.add(wall, sun, sun.target, new T.HemisphereLight('#ffffff', '#d8b48a', 1.1));
  const COL = { red: '#cf2414', yellow: '#ffc40a', green: '#15803a', blue: '#1b6fc0', centre: '#2a1a13' };
  const paint = (c, more) => new T.MeshPhysicalMaterial(Object.assign({ color: c, roughness: .42, clearcoat: .7, clearcoatRoughness: .25, envMapIntensity: .4 }, more));
  const white = paint('#ffffff', { envMapIntensity: .3 });
  function block(w, h, d, r, m) {                            // a box with smooth round edges
    const n = 13, g = new T.BoxGeometry(1, 1, 1, n, n, n), P = g.attributes.position, N = g.attributes.normal, half = [w / 2, h / 2, d / 2];
    for (let i = 0; i < P.count; i++) {
      const v = [P.getX(i), P.getY(i), P.getZ(i)].map((t, k) => { const j = Math.round((t + .5) * n), a = half[k]; return j <= 6 ? -a + r * j / 6 : a - r * (n - j) / 6; });
      const c = v.map((t, k) => Math.max(-half[k] + r, Math.min(half[k] - r, t))), q = v.map((t, k) => t - c[k]), l = Math.hypot(...q);
      P.setXYZ(i, ...c.map((t, k) => t + q[k] / l * r)); N.setXYZ(i, ...q.map(t => t / l));
    }
    const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x;
  }
  const box = (w, h, r, hole) => { const s = new T.Shape(), f = (p, a, b, q) => { p.moveTo(-a + q, -b); p.lineTo(a - q, -b); p.quadraticCurveTo(a, -b, a, -b + q); p.lineTo(a, b - q); p.quadraticCurveTo(a, b, a - q, b); p.lineTo(-a + q, b); p.quadraticCurveTo(-a, b, -a, b - q); p.lineTo(-a, -b + q); p.quadraticCurveTo(-a, -b, -a + q, -b); return p; }; f(s, w / 2, h / 2, r); if (hole) s.holes.push(f(new T.Path(), w / 2 - hole, h / 2 - hole, .004)); return s; };
  const slab = (shape, d, b, m) => { const g = new T.ExtrudeGeometry(shape, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 8, curveSegments: 6 }); g.translate(0, 0, b); const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };
  const pics = new Map(), pic = src => { if (!pics.has(src)) pics.set(src, new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; })); return pics.get(src); };
  let dist = 30, sx = .1, sy = -.3, panels = [], W = 0, H = 0, shape = '', raf = 0, last = 0, seen = false, px = 0, py = 0;

  function build(slots) {                                    // sizes follow the buttons underneath
    panels.forEach(p => { scene.remove(p.g); p.g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); });
    U = slots[0].el.offsetWidth / 1.15; W = canvas.clientWidth; H = canvas.clientHeight; gl.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix(); dist = H / U / 2 / Math.tan(Math.PI * 3.5 / 180);
    const s = Math.max(W, H) / U * .62; sun.position.set(-4.4, 7, 10.5); Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: .5, far: 30 }); sun.shadow.camera.updateProjectionMatrix();
    panels = slots.map((q, i) => {
      const r = q.el, w = r.offsetWidth / U, h = r.offsetHeight / U, x = (r.offsetLeft + r.offsetWidth / 2 + rack.offsetLeft0 - W / 2) / U, y = (H / 2 - r.offsetTop - r.offsetHeight / 2 - rack.offsetTop0) / U;
      const g = new T.Group(), m = .105, label = .56, fw = w - m * 2, fh = h - m * 1.15 - label, fy = h / 2 - m - fh / 2;   // the same lay-out as the flat panel
      const body = block(w, h, DEEP, .13, paint(COL[q.slot], { roughness: .5, specularIntensity: .35, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: .75 })); body.position.z = -DEEP / 2;
      const frame = slab(box(fw, fh, .05, .075), .17, .034, white); frame.position.set(0, fy, -.06);
      const photo = new T.Mesh(new T.PlaneGeometry(fw - .1, fh - .1), new T.MeshLambertMaterial({ color: new T.Color(1.12, 1.12, 1.12) })); photo.position.set(0, fy, .012); photo.receiveShadow = true;
      const name = new T.Mesh(new T.PlaneGeometry(w - .12, label - .06), new T.MeshBasicMaterial({ transparent: true, toneMapped: false })); name.position.set(0, -h / 2 + label / 2 + .005, .006);
      g.add(body, frame, photo, name);
      g.position.set(x, y, 0); scene.add(g);
      const old = q.old || { z: 0, y: 0 };
      return { g, photo, name, y, x, w: fw, h: fh, label: label - .06, slot: q.slot, src: '', now: old, on: q.on, turn: 0 };
    });
  }
  function letter(p, text) {
    const c = document.createElement('canvas'), k = 420, w = c.width = Math.round(p.name.geometry.parameters.width * k), h = c.height = Math.round(p.label * k), g = c.getContext('2d'); g.fillStyle = p.slot === 'yellow' ? '#231510' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const words = text.split(/\s+/); let best = null;       // the largest size that fits, on one or two lines
    for (const lines of [[text], ...words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])]) { g.font = '800 100px "Noto Sans",sans-serif'; const s = Math.min(w * .96 / Math.max(...lines.map(l => g.measureText(l).width)), h * .92 / lines.length / 112, .185 * k / 100); if (!best || s > best.s * 1.02) best = { s, lines }; }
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
    const go = (a, b) => { const d = b - a; if (Math.abs(d) > .002) busy = true; return a + d * e; };
    panels.forEach(p => {
      p.now.z = go(p.now.z, p.on ? .34 : 0); p.now.y = go(p.now.y, p.on ? .09 : 0); let push = 0;
      if (p.turn) { p.turn = Math.max(0, p.turn - dt / 460); push = Math.sin((1 - p.turn) * Math.PI); if (p.turn < .5 && p.next) { p.next(); p.next = null; } busy = true; }   // pressed in, then out with the new star
      p.g.position.set(p.x, p.y + p.now.y, p.now.z - push * .42);
    });
    // the eye moves, the fronts stay square: only the thick sides come and go
    sx = go(sx, .17 - (calm ? 0 : px * .1)); sy = go(sy, -.36 - roll * .1 + (calm ? 0 : py * .06));
    cam.position.set(sx * dist, sy * dist, dist); cam.setViewOffset(W, H, -sx * dist * U, sy * dist * U, W, H);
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
