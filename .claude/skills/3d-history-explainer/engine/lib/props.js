// Low-poly prop kit in the "miniature diorama" look: matte clay materials, stained concrete,
// flat-shaded foliage. Every builder returns a THREE.Group (units ≈ metres); animated props
// also get group.userData.update(t).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------- deterministic randomness & noise ----------
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise2(x, y, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const s = (t) => t * t * (3 - 2 * t);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed), c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * s(xf) + (c - a) * s(yf) + (a - b - c + d) * s(xf) * s(yf);
}
export function fbm(x, y, oct = 5, seed = 0) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += a * noise2(x * f, y * f, seed + i * 17); a *= 0.5; f *= 2; }
  return v;
}

// ---------- procedural textures ----------
const texCache = {};
/** stained concrete / plaster: streaks running down, blotches, edge grime */
export function concreteTexture(base = '#d8dbe8', seed = 3, size = 512) {
  const k = base + seed;
  if (texCache[k]) return texCache[k];
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  const img = g.getImageData(0, 0, size, size), d = img.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = fbm(x / 60, y / 60, 4, seed) * 0.6 + fbm(x / 8, y / 200, 3, seed + 9) * 0.4; // vertical streaks
    const v = (n - 0.5) * 70;
    const i = (y * size + x) * 4;
    d[i] += v; d[i + 1] += v; d[i + 2] += v * 0.9;
  }
  g.putImageData(img, 0, 0);
  const r = rng(seed);
  for (let i = 0; i < 40; i++) { // drips
    g.fillStyle = `rgba(40,40,50,${0.05 + r() * 0.08})`;
    g.fillRect(r() * size, r() * size * 0.3, 1 + r() * 4, 40 + r() * 200);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return (texCache[k] = t);
}

export function groundTexture(base = '#2a3326', seed = 5, size = 512) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size), d = img.data;
  const hx = parseInt(base.slice(1), 16), col = { r: (hx >> 16) & 255, g: (hx >> 8) & 255, b: hx & 255 }; // sRGB bytes
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = fbm(x / 40, y / 40, 5, seed) * 0.7 + fbm(x / 6, y / 6, 2, seed + 3) * 0.3;
    const i = (y * size + x) * 4, m = 0.55 + n * 0.9;
    d[i] = col.r * m; d[i + 1] = col.g * m; d[i + 2] = col.b * m; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- materials ----------
export const mat = {
  clay: (color = 0xd6d9e6, rough = 0.95) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }),
  concrete: (base = '#d8dbe8', seed = 3, repeat = 1) => {
    const map = concreteTexture(base, seed).clone(); map.needsUpdate = true; map.repeat.set(repeat, repeat);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
  },
  dark: (color = 0x15171f) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 }),
  metal: (color = 0x2a2d33, rough = 0.5) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.6 }),
  flat: (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true }),
  glow: (color = 0xffb060, intensity = 2) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity }),
};

function shadowed(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }
function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); return m;
}

// ---------- terrain & ground ----------
/** flat-ish ground plane with subtle undulation and texture */
export function ground({ size = 200, color = '#3a4436', relief = 0.3, seed = 5, repeat = 8 } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, 128, 128); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, (fbm(p.getX(i) / 30, p.getZ(i) / 30, 4, seed) - 0.5) * relief);
  geo.computeVertexNormals();
  const map = groundTexture(color, seed); map.repeat.set(repeat, repeat);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 1 }));
  m.receiveShadow = true; return m;
}

/** mountains / hills for aerial shots. flatRadius keeps the centre flat for a town. */
export function terrain({ size = 2000, height = 120, seg = 256, seed = 11, color = '#4a524c', scale = 400, flatRadius = 0, flatCentre = [0, 0] } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, cols = [];
  const lo = new THREE.Color(color), hi = new THREE.Color(color).offsetHSL(0, -0.1, 0.18);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    let hgt = Math.pow(fbm(x / scale, z / scale, 6, seed), 2.0) * height * 2.0;
    if (flatRadius) hgt *= THREE.MathUtils.smoothstep(Math.hypot(x - flatCentre[0], z - flatCentre[1]), flatRadius, flatRadius * 2.2);
    p.setY(i, hgt);
    const c = lo.clone().lerp(hi, Math.min(1, hgt / height)); cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  m.receiveShadow = true; return m;
}

/** scattered warm/white points = a town at night seen from the air */
export function cityLights({ count = 4000, radius = 300, seed = 2, color = 0xffc98a, size = 1.6, centre = [0, 0], roads = 14 } = {}) {
  const r = rng(seed), pos = [];
  // clustered houses: rejection-sample against a noise density that falls off from the centre
  while (pos.length < count * 3) {
    const x = (r() * 2 - 1) * radius, z = (r() * 2 - 1) * radius, d = Math.hypot(x, z) / radius;
    if (d > 1) continue;
    const dens = fbm(x / 60 + 3, z / 60 + 7, 4, seed) * (1 - d * d);
    if (r() < dens * dens * 3) pos.push(x + centre[0], 0.5, z + centre[1]);
  }
  for (let k = 0; k < roads; k++) { // a few bright arterial roads radiating out
    const a = r() * Math.PI * 2, bend = (r() - 0.5) * 0.6;
    for (let i = 0; i < 120; i++) {
      const t = i / 120, ang = a + bend * t, d = t * radius * 1.2;
      pos.push(centre[0] + Math.cos(ang) * d + (r() - 0.5) * 2, 0.5, centre[1] + Math.sin(ang) * d + (r() - 0.5) * 2);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
}

// ---------- architecture ----------
/**
 * house({ floors, w, d, floorH, seed, balconyFloors, tank, windows })
 * Flat-roof concrete house with recessed dark windows, parapet, slab lips per floor.
 */
export function house({ floors = 3, w = 14, d = 10, floorH = 3.2, seed = 3, balcony = true, tank = true, windows = 4, base = '#d6d9e6' } = {}) {
  const g = new THREE.Group();
  const wall = mat.concrete(base, seed);
  const win = mat.dark(0x101218);
  for (let f = 0; f < floors; f++) {
    const y = f * floorH;
    const inset = f === floors - 1 && floors > 2 ? 1.2 : 0; // top floor slightly smaller
    const fw = w - inset * 2, fd = d - inset * 2;
    g.add(box(fw, floorH, fd, wall, 0, y + floorH / 2, 0));
    g.add(box(fw + 0.5, 0.25, fd + 0.5, wall, 0, y + floorH, 0)); // slab lip
    for (let side of [-1, 1]) for (let i = 0; i < windows; i++) { // front/back windows
      const x = -fw / 2 + (i + 0.5) * (fw / windows);
      g.add(box(1.1, 1.3, 0.12, win, x, y + floorH * 0.55, side * (fd / 2 + 0.02)));
    }
    for (let side of [-1, 1]) for (let i = 0; i < Math.max(1, windows - 2); i++) {
      const z = -fd / 2 + (i + 0.5) * (fd / Math.max(1, windows - 2));
      g.add(box(0.12, 1.3, 1.1, win, side * (fw / 2 + 0.02), y + floorH * 0.55, z));
    }
    if (balcony && f > 0 && f < floors) { // continuous balcony wall on the front
      g.add(box(fw + 0.6, 1.0, 0.2, wall, 0, y + 0.5 + 0.12, fd / 2 + 0.9));
      g.add(box(fw + 0.6, 0.15, 1.1, wall, 0, y + 0.08, fd / 2 + 0.45));
    }
  }
  const top = floors * floorH, inset = floors > 2 ? 1.2 : 0;
  // parapet
  const pw = w - inset * 2, pd = d - inset * 2;
  g.add(box(pw, 1.1, 0.25, wall, 0, top + 0.55, pd / 2), box(pw, 1.1, 0.25, wall, 0, top + 0.55, -pd / 2));
  g.add(box(0.25, 1.1, pd, wall, pw / 2, top + 0.55, 0), box(0.25, 1.1, pd, wall, -pw / 2, top + 0.55, 0));
  if (tank) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.2, 16), mat.clay(0x2f6fd0, 0.6));
    t.position.set(pw / 2 - 1.2, top + 0.6, -pd / 2 + 1.2); g.add(t);
  }
  return shadowed(g);
}

/** small one-storey outbuilding / annex */
export function annex({ w = 6, d = 5, h = 3, seed = 8, base = '#cfd2df' } = {}) {
  return house({ floors: 1, w, d, floorH: h, seed, balcony: false, tank: false, windows: 2, base });
}

/** perimeter wall following points [[x,z],...]; closed=true joins last to first */
export function wall(points, { height = 4, thickness = 0.4, closed = true, seed = 4, base = '#c9ccd8', wire = true } = {}) {
  const g = new THREE.Group(), m = mat.concrete(base, seed, 2);
  const pts = closed ? [...points, points[0]] : points;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const seg = box(len + thickness, height, thickness, m, (x0 + x1) / 2, height / 2, (z0 + z1) / 2);
    seg.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    g.add(seg);
    if (wire) {
      const w = box(len, 0.08, 0.08, mat.metal(0x55585f), (x0 + x1) / 2, height + 0.35, (z0 + z1) / 2);
      w.rotation.y = seg.rotation.y; g.add(w);
    }
  }
  return shadowed(g);
}

/** a compound: main house + annex + perimeter wall + inner wall + trees. Returns group with userData.points of interest */
export function compound({ seed = 7 } = {}) {
  const g = new THREE.Group();
  const main = house({ floors: 3, seed }); main.position.set(4, 0, -6); g.add(main);
  const guest = annex({ w: 7, d: 5 }); guest.position.set(-12, 0, 6); g.add(guest);
  const shed = annex({ w: 4, d: 4, h: 2.6, seed: 12 }); shed.position.set(14, 0, 10); g.add(shed);
  g.add(wall([[-22, -18], [22, -18], [26, 16], [-8, 22], [-22, 14]], { height: 4.5 }));
  g.add(wall([[-22, -2], [-2, -2]], { closed: false, height: 3.5 }));
  const r = rng(seed);
  for (let i = 0; i < 10; i++) { const t = tree({ h: 4 + r() * 3, seed: i }); t.position.set(-18 + r() * 36, 0, 8 + r() * 10); g.add(t); }
  const gardenBeds = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 6), mat.flat(0x2e4a26)); gardenBeds.position.set(10, 0.15, 12); g.add(gardenBeds);
  g.userData.poi = { roof: new THREE.Vector3(4, 10, -6), courtyard: new THREE.Vector3(-10, 0, -10), gate: new THREE.Vector3(22, 0, -2) };
  return shadowed(g);
}

// ---------- nature ----------
export function tree({ h = 5, seed = 1, color = 0x2f4a2a } = {}) {
  const g = new THREE.Group(), r = rng(seed + 100);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, h * 0.45, 6), mat.flat(0x3a2e24));
  trunk.position.y = h * 0.22; g.add(trunk);
  for (let i = 0; i < 3; i++) {
    const s = h * (0.28 - i * 0.05);
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), mat.flat(new THREE.Color(color).offsetHSL(0, 0, (r() - 0.5) * 0.06)));
    f.position.set((r() - 0.5) * s * 0.6, h * (0.55 + i * 0.16), (r() - 0.5) * s * 0.6); f.rotation.set(r() * 3, r() * 3, 0);
    g.add(f);
  }
  return shadowed(g);
}

// ---------- vehicles ----------
/** military-style transport helicopter, low poly. userData.update(t) spins rotors. */
export function helicopter({ color = 0x1c1f24, scale = 1 } = {}) {
  const g = new THREE.Group(), m = mat.metal(color, 0.7), dk = mat.dark(0x0b0c10);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 4.2, 6, 12), m); body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 0.85); body.position.y = 1.6; g.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 10), m); nose.scale.set(1.3, 0.85, 0.8); nose.position.set(2.9, 1.45, 0); g.add(nose);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8, 0, Math.PI, 0, Math.PI / 2), mat.metal(0x0a0d14, 0.15));
  glass.rotation.set(0, Math.PI / 2, -0.5); glass.position.set(3.1, 1.8, 0); glass.scale.set(0.8, 0.7, 1); g.add(glass);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.5, 6, 8), m); boom.rotation.z = Math.PI / 2; boom.position.set(-5, 2.0, 0); g.add(boom);
  const fin = box(1.2, 2.0, 0.15, m, -7.9, 2.9, 0); fin.rotation.z = 0.35; g.add(fin);
  g.add(box(0.6, 0.1, 2.6, m, -7.2, 2.2, 0)); // stabiliser
  const hump = box(2.4, 0.7, 1.3, m, 0.4, 2.85, 0); g.add(hump);
  for (const z of [-0.9, 0.9]) { // gear
    g.add(box(0.15, 0.6, 0.15, dk, 1.8, 0.4, z), box(0.15, 0.6, 0.15, dk, -1.0, 0.4, z));
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12), dk); wheel.rotation.x = Math.PI / 2; wheel.position.set(1.8, 0.2, z * 1.1); g.add(wheel);
  }
  const rotor = new THREE.Group(); rotor.position.set(0.4, 3.35, 0);
  for (let i = 0; i < 4; i++) { const b = box(7.8, 0.05, 0.35, dk, 3.9, 0, 0); const arm = new THREE.Group(); arm.add(b); arm.rotation.y = i * Math.PI / 2; rotor.add(arm); }
  const blur = new THREE.Mesh(new THREE.CircleGeometry(7.8, 48), new THREE.MeshBasicMaterial({ color: 0x0a0b0e, transparent: true, opacity: 0.18, depthWrite: false }));
  blur.rotation.x = -Math.PI / 2; rotor.add(blur);
  g.add(rotor);
  const tail = new THREE.Group(); tail.position.set(-8.0, 2.9, 0.15);
  for (let i = 0; i < 4; i++) { const b = box(0.05, 1.3, 0.12, dk, 0, 0.65, 0); const a = new THREE.Group(); a.add(b); a.rotation.x = i * Math.PI / 2; tail.add(a); }
  g.add(tail);
  // small red/white nav lights
  const nav = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), mat.glow(0xff2020, 4)); nav.position.set(-8.4, 3.8, 0); g.add(nav);
  g.scale.setScalar(scale);
  g.userData.update = (t) => { rotor.rotation.y = t * 26; tail.rotation.z = t * 60; };
  return shadowed(g);
}

/**
 * Utility helicopter in the Black Hawk family (generic, faceted "stealth" panels). Nose +x, up +y, ~19 m rotor span.
 * opts: doorOpen (dark open cabin door on the left/+z side), light (white searchlight under the nose), color.
 * userData.update(t) spins the rotors.
 */
export function blackhawk({ color = 0x2b3036, scale = 1, doorOpen = true, light = false } = {}) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.3, flatShading: true });
  const dk = mat.dark(0x0b0c10), glass = mat.metal(0x0b1018, 0.2);
  // side profile, extruded across the width with a small faceted bevel
  const pr = [[4.1, 0.95], [3.7, 1.75], [2.6, 2.45], [-1.7, 2.6], [-3.4, 2.3], [-3.6, 1.6], [-1.8, 0.55], [3.2, 0.5]];
  const sh = new THREE.Shape(pr.map(([x, y]) => new THREE.Vector2(x, y)));
  const fus = new THREE.ExtrudeGeometry(sh, { depth: 1.7, bevelEnabled: true, bevelSize: 0.28, bevelThickness: 0.3, bevelSegments: 1, curveSegments: 1 });
  fus.translate(0, 0, -0.85);
  const body = new THREE.Mesh(fus, skin); g.add(body);
  // windscreen panes (front + sides)
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), glass); ws.position.set(3.25, 2.05, 0); ws.rotation.set(0, Math.PI / 2, 0); ws.rotateX(-0.75); ws.scale.set(1.25, 1, 1); g.add(ws);
  for (const z of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), glass); sw.position.set(2.75, 1.95, z * 1.16); if (z < 0) sw.rotation.y = Math.PI; g.add(sw);
    // cabin door: open (dark hole) or closed (window)
    const d = new THREE.Mesh(new THREE.PlaneGeometry(doorOpen && z > 0 ? 2.2 : 0.7, doorOpen && z > 0 ? 1.45 : 0.55), doorOpen && z > 0 ? dk : glass);
    d.position.set(0.4, 1.55, z * 1.16); if (z < 0) d.rotation.y = Math.PI; g.add(d);
  }
  // engine deck + exhausts
  g.add(box(3.4, 0.55, 1.5, skin, 0.2, 2.95, 0), box(1.2, 0.45, 1.0, skin, -1.6, 2.85, 0));
  for (const z of [-0.85, 0.85]) { const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.9, 6), dk); ex.rotation.z = Math.PI / 2; ex.position.set(-1.8, 2.95, z); g.add(ex); }
  // tail boom, fin, stabilator
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.5, 6.6, 6), skin); boom.rotation.z = Math.PI / 2; boom.position.set(-6.6, 2.35, 0); g.add(boom);
  const finS = new THREE.Shape([[0, 0], [1.2, 0], [0.3, 2.3], [-0.5, 2.3]].map(([x, y]) => new THREE.Vector2(x, y)));
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finS, { depth: 0.18, bevelEnabled: false }), skin); fin.position.set(-10.2, 2.2, -0.09); g.add(fin);
  g.add(box(1.1, 0.08, 3.6, skin, -9.6, 2.45, 0));
  // landing gear
  for (const z of [-1, 1]) {
    const st = box(0.12, 0.75, 0.12, dk, 2.3, 0.3, z * 1.25); st.rotation.x = -z * 0.35; g.add(st);
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 10), dk); wh.rotation.x = Math.PI / 2; wh.position.set(2.3, 0.05, z * 1.45); g.add(wh);
  }
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 8), dk); tw.rotation.x = Math.PI / 2; tw.position.set(-8.4, 1.6, 0); g.add(tw, box(0.08, 0.7, 0.08, dk, -8.4, 1.95, 0));
  // rotors
  const rotor = new THREE.Group(); rotor.position.set(0.2, 3.5, 0);
  rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.4, 8), dk));
  for (let i = 0; i < 4; i++) { const arm = new THREE.Group(); const b = box(8.2, 0.06, 0.5, dk, 4.1, 0, 0); b.rotation.x = 0.08; arm.add(b); arm.rotation.y = i * Math.PI / 2; rotor.add(arm); }
  g.add(rotor);
  const tail = new THREE.Group(); tail.position.set(-10.0, 3.6, 0.32);
  for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.add(box(0.06, 1.5, 0.22, dk, 0, 0.75, 0)); a.rotation.z = i * Math.PI / 2; tail.add(a); }
  g.add(tail);
  // nav lights (red left/port = +z? port is the pilot's left: nose +x → port is -z... use red -z, green +z)
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), mat.glow(0xff2a2a, 5)); red.position.set(0.4, 2.7, -1.2);
  const green = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), mat.glow(0x40ff70, 5)); green.position.set(0.4, 2.7, 1.2);
  const tl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), mat.glow(0xffffff, 4)); tl.position.set(-10.3, 4.5, 0);
  g.add(red, green, tl);
  if (light) {
    const lm = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), mat.glow(0xffffff, 12)); lm.position.set(3.4, 0.55, 0); g.add(lm);
  }
  g.scale.setScalar(scale);
  g.userData.update = (t) => { rotor.rotation.y = -t * 27; tail.rotation.z = t * 70; };
  return shadowed(g);
}

export function car({ color = 0xb8bcc6 } = {}) {
  const g = new THREE.Group(), m = mat.clay(color, 0.5), dk = mat.dark();
  g.add(box(4.2, 0.8, 1.8, m, 0, 0.7, 0), box(2.2, 0.7, 1.6, m, -0.2, 1.4, 0));
  g.add(box(2.25, 0.55, 1.62, mat.metal(0x0b0e14, 0.2), -0.2, 1.42, 0));
  for (const x of [-1.3, 1.3]) for (const z of [-0.85, 0.85]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.25, 12), dk); w.rotation.x = Math.PI / 2; w.position.set(x, 0.36, z); g.add(w);
  }
  for (const z of [-0.6, 0.6]) g.add(box(0.05, 0.15, 0.3, mat.glow(0xfff2d0, 3), 2.11, 0.8, z));
  return shadowed(g);
}

// ---------- people ----------
/**
 * figure({ kind: 'operator'|'civilian'|'suit', pose: 'stand'|'walk'|'aim'|'sit', nvg, color })
 * Low-poly person, ~1.8 m. userData.update(t) animates walk / breathing.
 * Faces stay generic (no likeness of real people).
 */
export function figure({ kind = 'operator', pose = 'stand', nvg = kind === 'operator', color, seed = 1, speed = 1 } = {}) {
  const g = new THREE.Group(), r = rng(seed + 40);
  const skin = mat.clay([0xc8a184, 0x9c7356, 0x7a5640, 0xd8b498][Math.floor(r() * 4)], 0.8);
  const cloth = mat.clay(color ?? { operator: 0x5b6150, civilian: 0xcfc8b8, suit: 0x34373f }[kind], 0.95);
  const gear = mat.clay(0x3a3e35, 0.85), dk = mat.dark(0x0c0d10), boot = mat.clay(0x1e1c1a, 0.8);
  const hips = new THREE.Group(); hips.position.y = 0.95; g.add(hips);
  const torso = new THREE.Group(); hips.add(torso);
  if (kind === 'civilian') { // long robe
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.35, 10), cloth); robe.position.y = -0.1; torso.add(robe);
  } else {
    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 8), cloth);
    chest.position.y = 0.33; chest.scale.set(1.15, 1, 0.8); torso.add(chest);
  }
  if (kind === 'operator') { // plate carrier, pouches, backpack
    torso.add(box(0.44, 0.36, 0.3, gear, 0, 0.36, 0.02));
    for (const x of [-0.13, 0, 0.13]) torso.add(box(0.1, 0.12, 0.06, gear, x, 0.26, 0.19));
    torso.add(box(0.32, 0.38, 0.14, gear, 0, 0.36, -0.2));
    for (const x of [-0.22, 0.22]) { const sh = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), cloth); sh.position.set(x, 0.56, 0); torso.add(sh); }
  }
  if (kind === 'suit') {
    torso.add(box(0.09, 0.15, 0.02, mat.clay(0xd8d8de), 0, 0.53, 0.165)); // shirt
    torso.add(box(0.045, 0.24, 0.025, mat.clay([0x7a1a22, 0x1e2a50, 0x333333][Math.floor(r() * 3)]), 0, 0.42, 0.172)); // tie
  }
  const neck = new THREE.Group(); neck.position.y = 0.68; torso.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), skin); head.scale.set(0.9, 1.1, 1); head.position.y = 0.14; neck.add(head);
  if (kind === 'operator') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 10, 0, Math.PI * 2, 0, Math.PI / 1.65), gear); helm.position.y = 0.15; helm.rotation.x = -0.35; neck.add(helm);
    neck.add(box(0.3, 0.05, 0.05, gear, 0, 0.1, -0.12)); // strap/counterweight
    if (nvg) {
      const mount = new THREE.Group(); mount.position.set(0, 0.24, 0.13); neck.add(mount);
      for (const x of [-0.04, 0.04]) { const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.12, 8), dk); tube.rotation.x = Math.PI / 2; tube.position.set(x, 0, 0.04); mount.add(tube); }
    }
  } else if (kind === 'suit') {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2.1), mat.clay([0x1a1614, 0x3a2c22, 0x8a8680, 0x2a2420][Math.floor(r() * 4)], 1));
    hair.position.y = 0.155; hair.rotation.x = -0.25; neck.add(hair);
  } else if (kind === 'civilian') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), mat.clay(0xeeeeee)); cap.position.y = 0.18; neck.add(cap);
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat.clay(0x2a2420)); beard.scale.set(1, 1.1, 0.7); beard.position.set(0, 0.04, 0.06); neck.add(beard);
  }
  const limb = (len, rad, m) => { const l = new THREE.Group(); const s = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len, 3, 6), m); s.position.y = -len / 2 - rad; l.add(s); return l; };
  const armL = limb(0.48, 0.07, cloth), armR = limb(0.48, 0.07, cloth);
  armL.position.set(0.27, 0.6, 0); armR.position.set(-0.27, 0.6, 0); torso.add(armL, armR);
  const legL = limb(0.7, 0.1, cloth), legR = limb(0.7, 0.1, cloth);
  for (const l of [legL, legR]) l.add(box(0.13, 0.1, 0.26, boot, 0, -0.9, 0.04));
  if (kind !== 'civilian') hips.add(box(0.36, 0.2, 0.24, cloth, 0, 0.0, 0));
  legL.position.set(0.1, -0.02, 0); legR.position.set(-0.1, -0.02, 0); hips.add(legL, legR);
  if (kind === 'civilian') { legL.visible = legR.visible = false; }
  let rifle = null;
  if (kind === 'operator') {
    rifle = new THREE.Group();
    rifle.add(box(0.06, 0.1, 0.75, dk, 0, 0, 0.2), box(0.05, 0.14, 0.05, dk, 0, -0.1, 0.05), box(0.06, 0.06, 0.2, dk, 0, 0.07, 0.25));
    rifle.position.set(-0.05, 0.35, 0.3); torso.add(rifle);
  }
  const aim = pose === 'aim' || (kind === 'operator' && pose !== 'sit');
  if (aim && rifle) { armR.rotation.set(-1.3, 0, 0.3); armL.rotation.set(-1.2, 0, -0.5); rifle.position.set(-0.08, 0.5, 0.35); }
  if (pose === 'sit') { hips.position.y = 0.5; legL.rotation.x = legR.rotation.x = -1.5; }
  const phase = r() * 6;
  g.userData.update = (t) => {
    const s = t * 6 * speed + phase;
    if (pose === 'walk') {
      legL.rotation.x = Math.sin(s) * 0.5; legR.rotation.x = -Math.sin(s) * 0.5;
      hips.position.y = 0.95 + Math.abs(Math.cos(s)) * 0.03;
      if (!aim) { armL.rotation.x = -Math.sin(s) * 0.4; armR.rotation.x = Math.sin(s) * 0.4; }
      torso.rotation.y = Math.sin(s) * 0.05;
    } else {
      torso.rotation.x = Math.sin(t * 1.4 + phase) * 0.015; // breathing
    }
  };
  return shadowed(g);
}

// ---------- interiors & objects ----------
/** open-top room box (floor + walls, one side open toward +z), optional door gap in back wall */
export function room({ w = 6, d = 5, h = 2.8, base = '#bfc3d2', floor = 0x3a3530, door = true } = {}) {
  const g = new THREE.Group(), wm = mat.concrete(base, 21, 2);
  const f = box(w, 0.1, d, mat.clay(floor, 0.9), 0, -0.05, 0); g.add(f);
  g.add(box(0.15, h, d, wm, -w / 2, h / 2, 0), box(0.15, h, d, wm, w / 2, h / 2, 0));
  if (door) {
    const dw = 1.0;
    g.add(box((w - dw) / 2 - 0.5, h, 0.15, wm, -w / 2 + ((w - dw) / 2 - 0.5) / 2, h / 2, -d / 2));
    g.add(box((w - dw) / 2 + 0.5, h, 0.15, wm, w / 2 - ((w - dw) / 2 + 0.5) / 2, h / 2, -d / 2));
    g.add(box(dw, h - 2.1, 0.15, wm, -0.5 + 0, 2.1 + (h - 2.1) / 2, -d / 2));
  } else g.add(box(w, h, 0.15, wm, 0, h / 2, -d / 2));
  g.add(box(w, 0.1, d, wm, 0, h, 0)); // ceiling
  return shadowed(g);
}

/** narrow corridor of length len along -z, walls each side, ceiling light every 4 m */
export function corridor({ len = 14, w = 1.8, h = 2.7, base = '#b9bdcc' } = {}) {
  const g = new THREE.Group(), wm = mat.concrete(base, 31, 3);
  g.add(box(w, 0.1, len, mat.clay(0x47423c), 0, -0.05, -len / 2));
  g.add(box(0.15, h, len, wm, -w / 2, h / 2, -len / 2), box(0.15, h, len, wm, w / 2, h / 2, -len / 2));
  g.add(box(w, 0.1, len, wm, 0, h, -len / 2));
  g.add(box(w, h, 0.15, wm, 0, h / 2, -len));
  const door = box(0.9, 2.05, 0.06, mat.clay(0x5a3f2c, 0.7), 0, 1.03, -len + 0.1); g.add(door);
  return shadowed(g);
}

export function table({ w = 2, d = 1, h = 0.76, color = 0x4a3426 } = {}) {
  const g = new THREE.Group(), m = mat.clay(color, 0.6);
  g.add(box(w, 0.06, d, m, 0, h, 0));
  for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) for (const z of [-d / 2 + 0.06, d / 2 - 0.06]) g.add(box(0.06, h, 0.06, m, x, h / 2, z));
  return shadowed(g);
}

export function monitor({ on = false } = {}) {
  const g = new THREE.Group();
  g.add(box(0.5, 0.4, 0.42, mat.clay(0xc9c4b4, 0.7), 0, 0.3, 0)); // CRT body
  g.add(box(0.36, 0.28, 0.02, on ? mat.glow(0x6a8aff, 1.2) : mat.dark(0x101418), 0, 0.31, 0.22));
  g.add(box(0.22, 0.08, 0.22, mat.clay(0xc9c4b4, 0.7), 0, 0.05, 0));
  return shadowed(g);
}

export function hardDrive() {
  const g = new THREE.Group();
  g.add(box(0.1, 0.025, 0.146, mat.metal(0xb4b8c0, 0.45), 0, 0.0125, 0));
  g.add(box(0.07, 0.001, 0.09, mat.clay(0xe8e8f0, 0.6), 0, 0.0255, 0.02)); // label
  g.add(box(0.1, 0.002, 0.04, mat.dark(0x0a3a20), 0, 0.026, -0.05));
  return shadowed(g);
}

export function laptop({ open = 1.9 } = {}) {
  const g = new THREE.Group(), m = mat.clay(0x2a2c32, 0.5);
  g.add(box(0.34, 0.02, 0.24, m, 0, 0.01, 0));
  const lid = new THREE.Group(); lid.position.set(0, 0.02, -0.12); lid.rotation.x = -open + Math.PI / 2; g.add(lid);
  lid.add(box(0.34, 0.24, 0.012, m, 0, 0.12, 0), box(0.31, 0.2, 0.002, mat.glow(0x9fc0ff, 0.9), 0, 0.12, 0.007));
  return shadowed(g);
}

export function papers(n = 8, seed = 2) {
  const g = new THREE.Group(), r = rng(seed);
  for (let i = 0; i < n; i++) {
    const p = box(0.21, 0.002, 0.297, mat.clay(0xe8e4d8, 1), (r() - 0.5) * 0.5, i * 0.003, (r() - 0.5) * 0.3);
    p.rotation.y = (r() - 0.5) * 0.8; g.add(p);
  }
  return shadowed(g);
}

/** warm practical light: bulb mesh + point light */
export function lamp({ color = 0xffb066, intensity = 6, distance = 12 } = {}) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), mat.glow(color, 6)));
  const l = new THREE.PointLight(color, intensity, distance, 2); l.castShadow = true; l.shadow.mapSize.set(512, 512); g.add(l);
  return g;
}

export const geometry = { mergeGeometries };

/**
 * Studio "hero" stage (2nd reference): dark seamless floor, a round turntable platform with a thin
 * glowing rim, and spotlights from above. Put the subject on g.userData.platform and rotate that.
 * opts: radius (platform), rim (rim colour), lights (count), intensity.
 */
export function studio({ radius = 6, rim = 0xdfe6ff, floor = 0x101115, platform = 0x3a3d45, lights = 3, intensity = 900, height = 14 } = {}) {
  const g = new THREE.Group();
  const fl = new THREE.Mesh(new THREE.CircleGeometry(radius * 8, 64), new THREE.MeshStandardMaterial({ color: floor, roughness: 0.55, metalness: 0.1 }));
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; g.add(fl);
  const plat = new THREE.Group(); g.add(plat);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.02, 0.3, 96), new THREE.MeshStandardMaterial({ color: platform, roughness: 0.35, metalness: 0.4 }));
  disc.position.y = 0.15; disc.receiveShadow = true; disc.castShadow = true; plat.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.01, 0.025, 6, 128), mat.glow(rim, 2.5));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; plat.add(ring);
  const top = new THREE.Group(); top.position.y = 0.3; plat.add(top);
  for (let i = 0; i < lights; i++) {
    const a = (i / lights) * Math.PI * 2 + 0.6, r = radius * 1.3;
    const s = new THREE.SpotLight(0xffffff, intensity, height * 3, 0.42, 0.55, 2);
    s.position.set(Math.cos(a) * r, height, Math.sin(a) * r); s.target.position.set(0, 0.5, 0);
    s.castShadow = i === 0; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0004;
    g.add(s, s.target);
  }
  g.userData.platform = top;  // add the subject here
  g.userData.turntable = plat; // rotate this (plat.rotation.y = t * speed)
  return g;
}

// ---------- interiors: museum / public-building furniture ----------

/**
 * stanchions(points, { height, rope, post, sag }) — brass rope posts (weighted round base, turned shaft, ball top)
 * with a sagging velvet rope between consecutive points [[x, z], ...]. Museum queues, cordons, roped-off paintings.
 */
export function stanchions(points, { height = 0.95, rope = 0x6e1420, post = 0xb8913e, sag = 0.16 } = {}) {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: post, metalness: 0.6, roughness: 0.35 });
  const velvet = new THREE.MeshStandardMaterial({ color: rope, roughness: 0.9 });
  const prof = [[0, 0], [0.16, 0], [0.165, 0.02], [0.12, 0.05], [0.03, 0.08], [0.025, 0.12], [0.022, height - 0.08],
    [0.035, height - 0.06], [0.03, height - 0.04]].map(([r, y]) => new THREE.Vector2(r, y));
  const postGeo = new THREE.LatheGeometry(prof, 20);
  for (const [x, z] of points) {
    const p = new THREE.Mesh(postGeo, brass); p.position.set(x, 0, z); g.add(p);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), brass); ball.position.set(x, height, z); g.add(ball);
  }
  for (let i = 0; i + 1 < points.length; i++) {
    const [x0, z0] = points[i], [x1, z1] = points[i + 1], y = height - 0.06;
    const pts = [];
    for (let k = 0; k <= 16; k++) { const t = k / 16; pts.push(new THREE.Vector3(x0 + (x1 - x0) * t, y - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t)); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.018, 8), velvet));
  }
  return shadowed(g);
}

/**
 * staircase({ steps, rise, run, width, down, nosing, rail, material, railColor }) — a straight flight with proper
 * treads (rounded nosing overhang), risers, a stringer each side and a handrail on balusters ('left' | 'right' |
 * 'both' | 'wall' = a rail on brackets along the wall | 'none'). Origin at the top of the flight's first tread
 * front edge; with down: true the flight descends away from the viewer along -z (a stairwell), else climbs along -z.
 */
export function staircase({ steps = 14, rise = 0.17, run = 0.3, width = 1.6, down = true, nosing = 0.03, rail = 'wall',
  material, railColor = 0x3a2a1e } = {}) {
  const g = new THREE.Group();
  const stone = material ?? new THREE.MeshStandardMaterial({ color: 0xb0a794, roughness: 0.9 });
  const edge = new THREE.MeshStandardMaterial({ color: stone.color.clone().multiplyScalar(0.82), roughness: 0.9, map: stone.map ?? null });
  const dir = down ? -1 : 1;
  for (let i = 0; i < steps; i++) {
    // down: tread i sits at -i·rise and its riser drops from its back edge; up: tread i at (i+1)·rise, riser in front
    const top = down ? -i * rise : (i + 1) * rise;
    const tread = new THREE.Mesh(new RoundedBoxGeometry(width, 0.05, run + nosing, 2, 0.015), stone);
    tread.position.set(0, top - 0.025, -i * run - run / 2 + nosing / 2); g.add(tread);
    const riser = new THREE.Mesh(new THREE.BoxGeometry(width - 0.02, rise, 0.04), edge);
    riser.position.set(0, down ? top - rise / 2 : top - rise / 2, down ? -(i + 1) * run + 0.02 : -i * run - 0.02); g.add(riser);
  }
  // stringers: a sloped slab each side
  const len = Math.hypot(steps * run, steps * rise), ang = Math.atan2(rise, run) * (down ? 1 : -1);
  for (const s of [-1, 1]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, len), edge);
    st.position.set(s * (width / 2 + 0.04), dir * steps * rise / 2 - 0.05, -steps * run / 2); st.rotation.x = ang; g.add(st);
  }
  const wood = new THREE.MeshStandardMaterial({ color: railColor, roughness: 0.6 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x1e1c1b, roughness: 0.5, metalness: 0.4 });
  const railAt = (x, wall) => {
    const h = 0.9, y0 = h, y1 = dir * steps * rise + h;
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 10), wood);
    r.rotation.x = Math.PI / 2 + ang; r.position.set(x, (y0 + y1) / 2, -steps * run / 2); g.add(r);
    for (let i = 0; i < steps; i += wall ? 4 : 1) {
      const y = dir * i * rise + (down ? 0 : rise);
      const b = new THREE.Mesh(wall ? new THREE.BoxGeometry(0.1, 0.03, 0.03) : new THREE.CylinderGeometry(0.012, 0.012, h, 6), iron);
      if (wall) b.position.set(x + Math.sign(x) * 0.05, y + h - 0.04, -i * run - run / 2);
      else b.position.set(x, y + h / 2, -i * run - run / 2);
      g.add(b);
    }
  };
  if (rail === 'left' || rail === 'both') railAt(-width / 2 + 0.06, false);
  if (rail === 'right' || rail === 'both') railAt(width / 2 - 0.06, false);
  if (rail === 'wall') railAt(width / 2 + 0.02, true);
  return shadowed(g);
}
