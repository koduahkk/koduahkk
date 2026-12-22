// The sea: an animated ocean surface, ships' wakes and rotor wash, and the world under it (deep water, marine snow,
// lamp beams, sea floor). Everything is a pure function of t. Use with style 'sea' (overcast, foggy ocean),
// 'seanight' or 'deep' (abyss, lamps only).
import * as THREE from 'three';

const rng = (seed) => { let s = seed * 7919 + 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

/** the wave set: long swell plus chop. amp ~ metres (0.4 calm, 1 moderate, 2 heavy) */
function waves(amp, dir, seed) {
  const R = rng(seed), out = [];
  for (const [len, a, spread] of [[95, 0.9, 0.15], [58, 0.55, 0.3], [31, 0.34, 0.5], [17, 0.2, 0.8], [9, 0.11, 1.2]]) {
    const th = dir + (R() - 0.5) * 2 * spread, k = (2 * Math.PI) / len;
    out.push({ kx: Math.cos(th) * k, kz: Math.sin(th) * k, w: Math.sqrt(9.81 * k), a: a * amp, p: R() * 6.28, dx: Math.cos(th), dz: Math.sin(th) });
  }
  return out;
}

/**
 * ocean({ size, div, amp, dir, color, crest, seed, follow }) -> Group with userData.height(x, z, t) so ships can ride it.
 * One dense patch (size metres square, div cells) round `follow` (an object or [x, z]) set in a flat far sheet that
 * the fog hides. Crests are lightened by vertex colour, so the swell reads in the cel look.
 */
export function ocean({ size = 420, div = 150, amp = 1, dir = 0.6, color = 0x24434f, crest = 0x7fa0a6, seed = 3, far = 3000, washes = [] } = {}) {
  const W = waves(amp, dir, seed), g = new THREE.Group();
  const height = (x, z, t) => { let y = 0; for (const w of W) y += w.a * Math.sin(w.kx * x + w.kz * z - w.w * t + w.p); return y; };
  const geo = new THREE.PlaneGeometry(size, size, div, div); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, base = p.array.slice(), col = new Float32Array(p.count * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const lo = new THREE.Color(color), hi = new THREE.Color(crest), foam = new THREE.Color(0xdfe9ea), c = new THREE.Color();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 });
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.frustumCulled = false; g.add(m);
  const sheet = new THREE.Mesh(new THREE.RingGeometry(size * 0.49, far, 64, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: lo.clone().lerp(hi, 0.18), roughness: 1 }));
  sheet.position.y = -amp * 1.2; g.add(sheet);
  const peak = W.reduce((s, w) => s + w.a, 0);
  g.userData.height = height;
  g.userData.washes = washes;                       // [{ pos: Vector3, r }] rotor wash: rings of flattened, foaming water
  g.userData.update = (t) => {
    const e = size * 0.5;
    for (let i = 0; i < p.count; i++) {
      const x0 = base[i * 3], z0 = base[i * 3 + 2]; let x = x0, y = 0, z = z0;
      const edge = Math.min(1, (e - Math.max(Math.abs(x0), Math.abs(z0))) / (e * 0.25));
      for (const w of W) { const ph = w.kx * (x0 + g.position.x) + w.kz * (z0 + g.position.z) - w.w * t + w.p; y += w.a * Math.sin(ph); x -= w.dx * w.a * 0.8 * Math.cos(ph); z -= w.dz * w.a * 0.8 * Math.cos(ph); }
      const k = THREE.MathUtils.clamp((y / peak) * 1.1 + 0.32, 0, 1); let f = Math.max(0, y / peak - 0.62) * 2.2;
      for (const s of g.userData.washes) {
        const d = Math.hypot(x0 + g.position.x - s.pos.x, z0 + g.position.z - s.pos.z), low = THREE.MathUtils.clamp(1 - s.pos.y / 45, 0, 1);
        if (d < s.r * 1.6) { const ring = 0.5 + 0.5 * Math.sin(d * 1.5 - t * 16); f = Math.max(f, low * (1 - d / (s.r * 1.6)) * (0.12 + 0.5 * ring)); y *= 1 - low * 0.5 * (1 - d / (s.r * 1.6)); }
      }
      p.setXYZ(i, x, y * edge - amp * 1.2 * (1 - edge), z);
      c.copy(lo).lerp(hi, k * k); if (f > 0) c.lerp(foam, Math.min(0.9, f));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    p.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
  };
  return g;
}

/** set a vessel on the swell: heave, pitch and roll from the heights under bow, stern and beams */
export function ride(obj, sea, t, { len = 100, beam = 20, draft = 0, yaw = 0, x = 0, z = 0, k = 1 } = {}) {
  const c = Math.cos(yaw), s = Math.sin(yaw), H = sea.userData.height, L = len * 0.35, B = beam * 0.5;
  const bow = H(x + c * L, z - s * L, t), stern = H(x - c * L, z + s * L, t), st = H(x + s * B, z + c * B, t), pt = H(x - s * B, z - c * B, t);
  obj.position.set(x, ((bow + stern + st + pt) / 4) * k - draft, z);
  obj.rotation.order = 'YXZ'; obj.rotation.set(Math.atan2(pt - st, 2 * B) * 0.35 * k, yaw, Math.atan2(bow - stern, 2 * L) * k);
}

/** drifting fog banks: soft sprites that slide past the camera. area = half-extent [x, y, z] */
export function fogBanks({ count = 30, area = [160, 14, 120], centre = [0, 8, 0], size = [50, 110], color = 0xb6c0c3, opacity = 0.22, drift = [3, 0], seed = 2 } = {}) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const q = cv.getContext('2d'), gr = q.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(cv), R = rng(seed), g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity: opacity * (0.5 + R()), depthWrite: false, fog: false }));
    const w = size[0] + R() * (size[1] - size[0]); s.scale.set(w, w * 0.32, 1);
    s.userData.o = [(R() * 2 - 1) * area[0], (R() * 2 - 1) * area[1], (R() * 2 - 1) * area[2]]; g.add(s);
  }
  g.position.set(...centre); g.userData.sprites = g.children;
  g.userData.update = (t) => g.children.forEach((s) => { const [x, y, z] = s.userData.o, w = 2 * area[0]; s.position.set(((((x + area[0] + drift[0] * t) % w) + w) % w) - area[0], y, z + drift[1] * t); });
  return g;
}

let _dot; const dotTex = () => { if (_dot) return _dot; const c = document.createElement('canvas'); c.width = c.height = 32; const q = c.getContext('2d'), g = q.createRadialGradient(16, 16, 1, 16, 16, 15); g.addColorStop(0, '#fff'); g.addColorStop(0.45, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 32, 32); return (_dot = new THREE.CanvasTexture(c)); };
/** marine snow: particles that sink slowly past the camera in a box round `centre` */
export function snow({ count = 1400, area = [40, 24, 40], centre = [0, 0, 0], fall = 0.35, size = 0.09, color = 0xa9c7cf, opacity = 0.75, seed = 5 } = {}) {
  const R = rng(seed), a = new Float32Array(count * 3), o = [];
  for (let i = 0; i < count; i++) o.push([R() * area[0], R() * area[1], R() * area[2], 0.5 + R(), R() * 6.28]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.Points(geo, new THREE.PointsMaterial({ map: dotTex(), alphaTest: 0.02, color, size, transparent: true, opacity, depthWrite: false, sizeAttenuation: true })); m.frustumCulled = false;
  m.userData.centre = new THREE.Vector3(...centre);
  m.userData.update = (t) => {
    const c = m.userData.centre, W = (v, w) => ((v % w) + w) % w;
    o.forEach(([x, y, z, k, p], i) => { a[i * 3] = c.x - area[0] / 2 + W(x - c.x + Math.sin(t * 0.3 + p) * 0.4, area[0]); a[i * 3 + 1] = c.y - area[1] / 2 + W(y - c.y - t * fall * k, area[1]); a[i * 3 + 2] = c.z - area[2] / 2 + W(z - c.z, area[2]); });
    geo.attributes.position.needsUpdate = true;
  };
  return m;
}

/** the sea floor: silt dunes with scattered manganese nodules; userData.h(x, z) = ground height. map: a found texture */
export function seabed({ size = 400, div = 160, relief = 2.2, color = 0x6f7f80, map = null, nodules = 500, area = 70, seed = 4, flat = null } = {}) {
  const R = rng(seed), ph = [...Array(8)].map(() => R() * 6.28), g = new THREE.Group();
  const h = (x, z) => { let y = Math.sin(x * 0.035 + ph[0]) * Math.cos(z * 0.031 + ph[1]) * 0.55 + Math.sin(x * 0.09 + z * 0.05 + ph[2]) * 0.22 + Math.sin(z * 0.13 - x * 0.04 + ph[3]) * 0.16 + Math.sin(x * 0.4 + ph[4]) * Math.cos(z * 0.33 + ph[5]) * 0.05;
    if (flat) y *= THREE.MathUtils.smoothstep(Math.hypot((x - flat[0]) / flat[2], (z - flat[1]) / flat[3]), 0.7, 1.6); return y * relief; };
  const geo = new THREE.PlaneGeometry(size, size, div, div); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i))); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, map, roughness: 1 })); m.receiveShadow = true; g.add(m);
  if (nodules) {
    const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x2c3335, roughness: 1 }), nodules), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < nodules; i++) { const x = (R() * 2 - 1) * area, z = (R() * 2 - 1) * area, s = 0.06 + R() * R() * 0.32; q.setFromEuler(e.set(R() * 6, R() * 6, R() * 6)); M.compose(new THREE.Vector3(x, h(x, z) + s * 0.3, z), q, new THREE.Vector3(s * 1.3, s * 0.8, s)); im.setMatrixAt(i, M); }
    im.castShadow = true; g.add(im);
  }
  g.userData.h = h; return g;
}

/** a lamp under water: spotlight plus a visible beam. Point it with userData.aim(from, to) */
export function lamp({ color = 0xd8f4ff, intensity = 900, length = 40, angle = 0.36, beam = 0.1, shadow = false } = {}) {
  const g = new THREE.Group(), l = new THREE.SpotLight(color, intensity, length * 2.2, angle, 0.75, 1.35); l.castShadow = shadow; if (shadow) l.shadow.mapSize.set(1024, 1024);
  const cg = new THREE.ConeGeometry(Math.tan(angle) * length, length, 40, 1, true); cg.translate(0, -length / 2, 0); cg.rotateX(-Math.PI / 2);
  const al = document.createElement('canvas'); al.width = 4; al.height = 128; const q = al.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, '#666'); gr.addColorStop(1, '#000'); q.fillStyle = gr; q.fillRect(0, 0, 4, 128);
  const cone = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color, alphaMap: new THREE.CanvasTexture(al), transparent: true, opacity: beam, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); cone.userData.keepMaterial = true;
  g.add(l, l.target, cone);
  g.userData.light = l;
  g.userData.aim = (from, to) => { l.position.copy(from); l.target.position.copy(to); cone.position.copy(from); cone.lookAt(to); };
  return g;
}
