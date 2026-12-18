// Period props (1930s-40s): generic vintage vehicles, pram, nature for alpine/forest scenes, birds.
// All generic: no maker badges, no political symbols (flags are plain colour). Nose of every vehicle +x.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, fbm } from './props.js';

const std = (color, rough = 0.6, metal = 0.1) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const chrome = () => std(0xc9ccd2, 0.25, 0.8);
const glass = () => std(0x55606e, 0.15, 0.3); // reads as glass in the comic look (pure black would vanish)
const tyre = () => std(0x141414, 0.9, 0);
function shadowed(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }
function box(w, h, d, m, x = 0, y = 0, z = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; }
/** extrude a side profile (x,y points) to a given width, centred on z */
function slab(pts, width, m, bevel = 0.04) {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  return new THREE.Mesh(g, m);
}
/** wheel arch / mudguard profile around a wheel at (cx, r): arc from a0..a1 deg, with optional sweep back to y0 */
function fender(cx, r, { back = 0, front = 0, y0 = 0.6, thick = 0.1, a0 = 170, a1 = 10 } = {}) {
  const out = [], inn = [], R = r + 0.14, cy = r;
  for (let a = a0; a >= a1; a -= 8) { const t = THREE.MathUtils.degToRad(a); out.push([cx + Math.cos(t) * R, cy + Math.sin(t) * R]); }
  for (let a = a1; a <= a0; a += 8) { const t = THREE.MathUtils.degToRad(a); inn.push([cx + Math.cos(t) * (R - thick), cy + Math.sin(t) * (R - thick)]); }
  const pts = [];
  if (back) pts.push([cx - R - back, y0 - 0.02], [cx - R - back, y0 + thick * 0.6]);
  pts.push(...out);
  if (front) pts.push([cx + R + front * 0.6, cy + 0.02], [cx + R + front, cy - 0.06], [cx + R + front * 0.8, cy - 0.12]);
  pts.push(...inn);
  return pts;
}
function wheel(r, w, hubColor = 0xc9ccd2) {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 22), tyre()); t.rotation.x = Math.PI / 2; g.add(t);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.55, w + 0.02, 18), std(0x23252a, 0.5, 0.4)); hub.rotation.x = Math.PI / 2; g.add(hub);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.3, w + 0.06, 14), std(hubColor, 0.3, 0.8)); cap.rotation.x = Math.PI / 2; g.add(cap);
  return g;
}
function pennant(color = 0xc0141c) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 6), chrome()).translateY(0.21));
  const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-0.2, -0.065), new THREE.Vector2(0, -0.13)]);
  const f = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide }));
  f.position.y = 0.42; g.add(f); g.userData.flag = f;
  return g;
}
function heads(g, xs, y, zs, m) {
  for (const x of xs) for (const z of zs) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), m); h.position.set(x, y, z); h.scale.set(1, 1.15, 0.95); g.add(h);
    const sh = box(0.2, 0.28, 0.4, m, x - 0.02, y - 0.3, z); g.add(sh);
  }
}

/**
 * vintageCar({ kind, color, flags, passengers, speed })
 *   kind  limo   long 1930s parade/staff limousine, closed roof (about 5.8 m)
 *         open   same chassis, open top with windscreen and folded hood
 *         truck  canvas-covered cargo truck (about 6.5 m)
 *         jeep   angular open utility car (about 3.8 m)
 *   flags  small plain-colour pennants on the front wings (colour), or false
 *   speed  m/s: userData.update(t) turns the wheels to match (move the car yourself)
 */
export function vintageCar({ kind = 'limo', color, flags = false, passengers = true, speed = 0, seed = 1 } = {}) {
  const g = new THREE.Group();
  const paint = std(color ?? { limo: 0x434a57, open: 0x55584f, truck: 0x4c5146, jeep: 0x6a6656 }[kind], kind === 'limo' ? 0.32 : 0.7, kind === 'limo' ? 0.35 : 0.1);
  const dk = std(0x111214, 0.8), people = std(0x1d1c1e, 0.9);
  const wheels = [];
  const addWheel = (x, z, r, w = 0.2) => { const wh = wheel(r, w); wh.position.set(x, r, z); g.add(wh); wheels.push([wh, r]); };
  if (kind === 'limo' || kind === 'open') {
    const r = 0.42, fx = 1.95, rx = -1.7, W = 1.62;
    // passenger body: cabin + trunk
    const cab = kind === 'limo'
      ? [[-2.85, 0.62], [-2.98, 0.95], [-2.7, 1.22], [-2.05, 1.38], [-1.95, 1.85], [-1.62, 2.02], [0.25, 2.04], [0.55, 1.92], [0.8, 1.38], [0.8, 0.62]]
      : [[-2.85, 0.62], [-2.98, 0.95], [-2.7, 1.22], [-1.9, 1.4], [0.8, 1.38], [0.8, 0.62]];
    g.add(slab(cab, W, paint, 0.06));
    // long narrow bonnet
    g.add(slab([[0.75, 0.66], [0.75, 1.36], [2.55, 1.27], [2.72, 1.18], [2.72, 0.7]], 1.02, paint, 0.05));
    // grille + radiator surround, slats
    g.add(box(0.12, 0.62, 0.62, chrome(), 2.76, 0.98, 0));
    g.add(box(0.05, 0.5, 0.5, dk, 2.83, 0.98, 0));
    for (let i = -4; i <= 4; i++) g.add(box(0.02, 0.48, 0.012, chrome(), 2.86, 0.98, i * 0.055));
    // wings, running boards, bumpers, lamps
    for (const s of [-1, 1]) {
      const fw = slab(fender(fx, r, { back: 1.05, front: 0.35, y0: 0.6 }), 0.42, paint, 0.03); fw.position.z = s * 0.72; g.add(fw);
      const rw = slab(fender(rx, r, { a0: 170, a1: 20 }), 0.42, paint, 0.03); rw.position.z = s * 0.72; g.add(rw);
      g.add(box(1.75, 0.05, 0.3, dk, 0.15, 0.58, s * 0.82));
      g.add(box(1.75, 0.012, 0.3, chrome(), 0.15, 0.61, s * 0.82));
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.22, 16), chrome()); lamp.rotation.z = Math.PI / 2; lamp.position.set(2.62, 1.12, s * 0.55); g.add(lamp);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), std(0xeae6d0, 0.2, 0)); lens.rotation.y = Math.PI / 2; lens.position.set(2.74, 1.12, s * 0.55); g.add(lens);
      g.add(box(0.03, 0.03, 0.03, chrome(), 0.6, 1.3, s * 0.82)); // door handle-ish trim
      g.add(box(2.6, 0.035, 0.012, chrome(), -0.9, 1.3, s * (W / 2 + 0.005))); // belt-line chrome strip
      if (flags) { const p = pennant(typeof flags === 'number' ? flags : 0xc0141c); p.position.set(2.45, 1.02, s * 0.78); g.add(p); }
    }
    g.add(box(0.08, 0.1, 1.7, chrome(), 3.0, 0.62, 0), box(0.08, 0.1, 1.6, chrome(), -3.05, 0.66, 0));
    addWheel(fx, 0.72, r); addWheel(fx, -0.72, r); addWheel(rx, 0.72, r); addWheel(rx, -0.72, r);
    const spare = wheel(0.4, 0.18); spare.rotation.z = 0.2; spare.rotation.y = Math.PI / 2; spare.position.set(-3.05, 1.0, 0); g.add(spare);
    if (kind === 'limo') {
      // glass: side windows split by pillars, windscreen
      for (const s of [-1, 1]) for (const [a, b] of [[-1.75, -0.95], [-0.85, -0.05], [0.05, 0.55]]) {
        const w = box(b - a, 0.42, 0.02, glass(), (a + b) / 2, 1.66, s * (W / 2 + 0.01)); g.add(w);
      }
      const ws = box(0.03, 0.5, 1.4, glass(), 0.69, 1.65, 0); ws.rotation.z = -0.42; g.add(ws);
      if (passengers) heads(g, [-1.3, 0.1], 1.55, [-0.35, 0.35], people);
    } else {
      const ws = new THREE.Group(); ws.add(box(0.03, 0.42, 1.45, glass())); ws.add(box(0.04, 0.03, 1.5, chrome()).translateY(0.22));
      ws.position.set(0.82, 1.6, 0); ws.rotation.z = -0.25; g.add(ws);
      g.add(box(0.45, 0.22, 1.5, std(0x2a2824, 0.95), -2.55, 1.32, 0)); // folded hood
      g.add(box(2.5, 0.16, 1.45, dk, -0.95, 1.32, 0)); // seats/back rest tops
      if (passengers) heads(g, [-1.6, -0.2], 1.75, [-0.35, 0.35], people);
    }
  } else if (kind === 'truck') {
    const r = 0.48;
    g.add(slab([[0.9, 0.7], [0.9, 2.2], [1.85, 2.25], [2.05, 1.7], [3.1, 1.6], [3.25, 1.35], [3.25, 0.7]], 1.9, paint, 0.05)); // cab + bonnet
    for (const s of [-1, 1]) g.add(box(0.7, 0.5, 0.02, glass(), 1.4, 1.8, s * 0.96));
    const ws = box(0.03, 0.45, 1.6, glass(), 1.93, 1.95, 0); ws.rotation.z = -0.2; g.add(ws);
    g.add(box(0.06, 0.6, 1.2, dk, 3.28, 1.05, 0));
    g.add(box(4.1, 0.15, 2.2, dk, -1.25, 0.95, 0)); // bed floor
    g.add(box(4.1, 0.65, 2.2, paint, -1.25, 1.35, 0)); // bed sides
    const arch = new THREE.Shape(); arch.moveTo(-1.12, 0); arch.lineTo(-1.12, 0.75); arch.quadraticCurveTo(-1.1, 1.25, 0, 1.3);
    arch.quadraticCurveTo(1.1, 1.25, 1.12, 0.75); arch.lineTo(1.12, 0); arch.lineTo(-1.12, 0);
    const tg = new THREE.ExtrudeGeometry(arch, { depth: 4.1, bevelEnabled: false, curveSegments: 10 }); tg.rotateY(Math.PI / 2); tg.translate(-3.3, 1.55, 0);
    g.add(new THREE.Mesh(tg, std(0x6b6853, 0.95)));
    for (const s of [-1, 1]) {
      const fw = slab(fender(2.4, r, { a0: 175, a1: 5 }), 0.4, paint, 0.03); fw.position.z = s * 0.82; g.add(fw);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.16, 12), std(0x2a2b2c, 0.5, 0.4)); lamp.rotation.z = Math.PI / 2; lamp.position.set(3.05, 1.45, s * 0.72); g.add(lamp);
    }
    addWheel(2.4, 0.85, r, 0.24); addWheel(2.4, -0.85, r, 0.24);
    for (const x of [-1.6, -2.5]) { addWheel(x, 0.85, r, 0.3); addWheel(x, -0.85, r, 0.3); }
    if (passengers) heads(g, [1.4], 1.9, [-0.4, 0.4], people);
  } else { // jeep
    const r = 0.38;
    g.add(slab([[-1.85, 0.5], [-1.95, 1.0], [-1.7, 1.22], [0.4, 1.22], [1.45, 1.02], [1.9, 0.78], [1.9, 0.5]], 1.55, paint, 0.02));
    const ws = new THREE.Group(); ws.add(box(0.03, 0.36, 1.45, glass())); ws.add(box(0.04, 0.04, 1.5, paint).translateY(0.2));
    ws.position.set(0.42, 1.42, 0); g.add(ws);
    const sp = wheel(0.34, 0.16); sp.rotation.z = 0.6; sp.rotation.y = 0; sp.position.set(1.15, 1.2, 0); sp.rotation.x = 0; sp.rotateZ(1.0); g.add(sp);
    for (const x of [1.3, -1.25]) for (const s of [-1, 1]) {
      const fw = slab(fender(x, r, { a0: 170, a1: 10, thick: 0.08 }), 0.3, paint, 0.02); fw.position.z = s * 0.72; g.add(fw);
    }
    addWheel(1.3, 0.72, r); addWheel(1.3, -0.72, r); addWheel(-1.25, 0.72, r); addWheel(-1.25, -0.72, r);
    if (passengers) heads(g, [-0.4, -1.2], 1.48, [-0.35, 0.35], people);
  }
  g.userData.update = (t) => {
    for (const [w, r] of wheels) w.rotation.z = -t * speed / r;
    g.traverse((o) => { if (o.userData.flag) o.userData.flag.rotation.y = Math.sin(t * 14 + o.id) * 0.25 + (speed ? 0 : 0); });
  };
  g.userData.kind = kind;
  return shadowed(g);
}

/** a convoy: list of {kind, gap} → group; cars spaced along -x behind the lead (which sits at x=0) */
export function convoy(list, { speed = 8, flags = 0xc0141c } = {}) {
  const g = new THREE.Group(); let x = 0;
  const cars = list.map((c, i) => {
    const car = vintageCar({ kind: c.kind || c, flags: c.flags ?? (c.kind === 'limo' || c === 'limo' ? flags : false), speed, seed: i });
    x -= i ? (c.gap ?? 12) : 0; car.position.x = x; g.add(car); return car;
  });
  g.userData.cars = cars;
  return g;
}

/** pram / baby carriage: wicker tub, coloured folding hood, big spoked wheels, handle (+x = handle side) */
export function pram({ hood = 0xb02a34, body = 0x6d5236 } = {}) {
  const g = new THREE.Group(), frame = std(0x1b1b1d, 0.5, 0.5);
  const tub = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.5, 6, 12), std(body, 0.95)); tub.rotation.z = Math.PI / 2; tub.scale.set(1, 1, 0.85); tub.position.y = 0.62; g.add(tub);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 10, 0, Math.PI, 0, Math.PI / 2), std(hood, 0.85)); hd.material.side = THREE.DoubleSide;
  hd.rotation.y = -Math.PI / 2; hd.position.set(0.16, 0.7, 0); hd.scale.set(1.15, 1.2, 0.72); g.add(hd);
  for (const x of [-0.3, 0.3]) for (const z of [-0.24, 0.24]) {
    const wh = new THREE.Mesh(new THREE.TorusGeometry(x > 0 ? 0.2 : 0.17, 0.018, 6, 24), frame); wh.position.set(x, x > 0 ? 0.2 : 0.17, z); g.add(wh);
    for (let k = 0; k < 4; k++) { const sp = box(0.008, (x > 0 ? 0.4 : 0.34), 0.008, frame, x, x > 0 ? 0.2 : 0.17, z); sp.rotation.z = k * Math.PI / 4; g.add(sp); }
  }
  g.add(box(0.75, 0.02, 0.02, frame, 0, 0.36, 0.2), box(0.75, 0.02, 0.02, frame, 0, 0.36, -0.2));
  const h1 = box(0.02, 0.02, 0.62, frame, 0.0, 0, 0); const handle = new THREE.Group(); handle.add(h1.translateY(0));
  for (const z of [-0.2, 0.2]) { const bar = box(0.5, 0.02, 0.02, frame, 0.22, 0, z); bar.rotation.z = 0.75; handle.add(bar); }
  handle.children[0].position.set(0.42, 0.18, 0); handle.position.set(0.34, 0.75, 0); g.add(handle);
  g.userData.handle = new THREE.Vector3(0.78, 0.93, 0); // where the hands go (local)
  return shadowed(g);
}

// ---------------------------------------------------------------- nature
/** one merged mesh of conifers (vertex coloured) scattered by place(i) → [x, z] or randomly over an area */
export function pines({ count = 200, area = [[-100, 100], [-100, 100]], h = [8, 16], seed = 3, avoid = null, ground = () => 0, color = 0x24402e } = {}) {
  const r = rng(seed), geos = [], base = new THREE.Color(color);
  for (let i = 0; i < count; i++) {
    const x = area[0][0] + r() * (area[0][1] - area[0][0]), z = area[1][0] + r() * (area[1][1] - area[1][0]);
    if (avoid && avoid(x, z)) continue;
    const H = h[0] + r() * (h[1] - h[0]), y = ground(x, z), c = base.clone().offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.08);
    const trunk = new THREE.CylinderGeometry(H * 0.012, H * 0.02, H * 0.3, 5); trunk.translate(x, y + H * 0.15, z);
    const tc = new THREE.Color(0x3a2c22); paint(trunk, tc); geos.push(trunk);
    const tiers = 4;
    for (let k = 0; k < tiers; k++) {
      const rr = H * (0.2 - k * 0.035), hh = H * (0.38 - k * 0.04);
      const cone = new THREE.ConeGeometry(rr, hh, 7); cone.translate(x, y + H * (0.25 + k * 0.17) + hh / 2, z);
      paint(cone, c.clone().offsetHSL(0, 0, k * 0.015)); geos.push(cone);
    }
  }
  const m = new THREE.Mesh(mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g))), std(0xffffff, 0.95, 0));
  m.material.vertexColors = true; m.material.flatShading = true; m.castShadow = true; m.receiveShadow = true;
  return m;
}
function paint(geo, c) {
  const n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
}

/** round leafy bush (merged), optional red berries; size ≈ radius (m) */
export function bush({ size = 1, seed = 2, color = 0x4a6e2c, berries = 0 } = {}) {
  const r = rng(seed), geos = [], base = new THREE.Color(color);
  const n = Math.round(40 * size + 24);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, e = -0.35 + r() * 1.55, d = size * (0.3 + r() * 0.7);
    const s = size * (0.14 + r() * 0.14);
    const g = new THREE.IcosahedronGeometry(s, 0); g.rotateX(r() * 3); g.rotateY(r() * 3); g.scale(1, 0.75, 1);
    g.translate(Math.cos(a) * d * Math.cos(e) * 0.9, size * 0.42 + Math.sin(e) * d * 0.7, Math.sin(a) * d * Math.cos(e) * 0.9);
    paint(g, base.clone().offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.12)); geos.push(g.index ? g.toNonIndexed() : g);
  }
  for (let i = 0; i < berries; i++) {
    const a = r() * Math.PI * 2, e = r() * 1.3, d = size * (0.75 + r() * 0.3);
    const g = new THREE.IcosahedronGeometry(size * 0.028, 1);
    g.translate(Math.cos(a) * d * Math.cos(e), size * 0.55 + Math.sin(e) * d * 0.75, Math.sin(a) * d * Math.cos(e));
    paint(g, new THREE.Color(0xd8202c)); geos.push(g.index ? g.toNonIndexed() : g);
  }
  const m = new THREE.Mesh(mergeGeometries(geos), std(0xffffff, 0.8, 0));
  m.material.vertexColors = true; m.material.flatShading = true; m.castShadow = true; m.receiveShadow = true;
  return m;
}

/**
 * alpine valley: snowy peaks around a flat valley floor. h(x, z) gives ground height; a winding road ribbon follows
 * roadX(z) (or a straight road along x with road='x'). Returns {group, h}.
 */
export function alpine({ size = 3000, seg = 320, seed = 7, peak = 420, valley = 60, grass = 0x55613f, rock = 0x5f6672, snow = 0xe9edf2, snowLine = 0.55,
  road = null, roadWidth = 6, roadColor = 0x5a5e62 } = {}) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, cols = [];
  const cg = new THREE.Color(grass), cr = new THREE.Color(rock), cs = new THREE.Color(snow);
  const dist = road ? (x, z) => Math.abs(z - road(x)) : (x, z) => Math.abs(z);
  const h = (x, z) => {
    const d = dist(x, z);
    const m = THREE.MathUtils.smoothstep(d, valley, valley + 260);
    const ridged = Math.pow(1 - Math.abs(fbm(x / 520, z / 520, 6, seed) * 2 - 1), 2.2);
    return m * ridged * peak + (fbm(x / 60, z / 60, 3, seed + 3) - 0.5) * 2.0 * (1 - m * 0.5);
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = h(x, z); p.setY(i, y);
    const k = y / peak; let c = cg.clone();
    if (k > 0.12) c = cg.clone().lerp(cr, THREE.MathUtils.smoothstep(k, 0.12, 0.35));
    if (k > snowLine) c = cr.clone().lerp(cs, THREE.MathUtils.smoothstep(k, snowLine, snowLine + 0.08));
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals();
  const t = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })); t.receiveShadow = true; g.add(t);
  if (road !== false) {
    const pts = [], L = size * 0.45;
    for (let x = -L; x <= L; x += 4) pts.push(new THREE.Vector3(x, 0, road ? road(x) : 0));
    const rg = [], uv = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const dir = b.clone().sub(a).normalize(), nrm = new THREE.Vector3(-dir.z, 0, dir.x);
      for (const s of [-1, 1]) { const q = pts[i].clone().addScaledVector(nrm, s * roadWidth / 2); rg.push(q.x, h(q.x, q.z) + 0.06, q.z); }
    }
    const idx = [];
    for (let i = 0; i < pts.length - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const rgeo = new THREE.BufferGeometry(); rgeo.setAttribute('position', new THREE.Float32BufferAttribute(rg, 3)); rgeo.setIndex(idx); rgeo.computeVertexNormals();
    const rm = new THREE.Mesh(rgeo, new THREE.MeshStandardMaterial({ color: roadColor, roughness: 0.35, metalness: 0.15, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); rm.receiveShadow = true; g.add(rm);
    g.userData.roadZ = road || (() => 0);
  }
  g.userData.h = h;
  return g;
}

/** small flock of dark birds flapping across the sky; update(t) moves them */
export function birds({ count = 4, from = [0, 60, 0], dir = [1, 0.05, 0.2], speed = 9, spread = 10, seed = 5, size = 0.9 } = {}) {
  const g = new THREE.Group(), r = rng(seed), m = new THREE.MeshBasicMaterial({ color: 0x1a1c20, side: THREE.DoubleSide });
  const D = new THREE.Vector3(...dir).normalize(), list = [];
  for (let i = 0; i < count; i++) {
    const b = new THREE.Group();
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.28), m); w.geometry.rotateX(-Math.PI / 2); w.geometry.translate(size / 2, 0, 0);
      const pivot = new THREE.Group(); pivot.add(w); pivot.rotation.y = s < 0 ? Math.PI : 0; pivot.userData.s = s; b.add(pivot);
    }
    b.userData.off = new THREE.Vector3((r() - 0.5) * spread, (r() - 0.5) * spread * 0.4, (r() - 0.5) * spread); b.userData.ph = r() * 6;
    g.add(b); list.push(b);
  }
  g.userData.update = (t) => list.forEach((b) => {
    b.position.set(...from).add(b.userData.off).addScaledVector(D, t * speed);
    b.lookAt(b.position.clone().add(D));
    const f = Math.sin(t * 9 + b.userData.ph) * 0.6;
    b.children.forEach((p) => { p.rotation.z = f; });
  });
  return g;
}
