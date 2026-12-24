// The face every man wears: a textured male head (bald head + neck, uploaded asset) fitted onto the mannequin body,
// skinned to its neck and head bones, with hair, eyebrows and facial hair grown from the head mesh itself as thin
// shells (so they always fit this face). Styles vary per man; see HAIR and BEARD below.
//
//   import { fitHead, randomLook } from './heads.js'
//   fitHead(model, bones, bodyMesh, { hair: 'side', beard: 'full', hairColor: 0x3a281c, skinTint: 0xffffff })
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { faceRig } from './face.js';
import { headWarp, skinMarks } from './shape.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = '/engine/assets/people/heads/';
const loader = new GLTFLoader();
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// landmarks of male_head.glb in its own space (metres, y up from the base of the neck, face towards +z)
export const HEAD = {
  eye: 0.232, eyeX: 0.037, eyeZ: 0.067,          // eyeball centres (surface ~1.2 cm in front)
  brow: 0.2408, browZ: 0.103, nose: 0.182, noseZ: 0.1106, mouth: 0.1554, mouthZ: 0.0995,
  chin: 0.117, top: 0.338, earY: 0.208, earX: 0.08, earZ: -0.017, trim: 0.074, cut: 0.1, neckZ: -0.035,
  neckColor: 0xc89e8c,                            // the texture's neck skin: the body is painted to match
};

let cache = null;
async function source() {
  if (cache) return cache;
  const g = await loader.loadAsync(BASE + 'male_head.glb');
  let mesh = null; g.scene.traverse((o) => { if (o.isMesh) mesh = o; });
  g.scene.updateWorldMatrix(true, true);
  let geo = mesh.geometry.clone(); geo.applyMatrix4(mesh.matrixWorld);
  for (const k of Object.keys(geo.attributes)) if (!['position', 'uv'].includes(k)) geo.deleteAttribute(k);
  geo = mergeVertices(geo, 1e-5);
  // drop the shoulder flare below the neck: the body's own neck carries on under the collar
  const P = geo.attributes.position, ix = geo.index.array, keep = [];
  for (let t = 0; t < ix.length; t += 3) if (P.getY(ix[t]) > HEAD.trim && P.getY(ix[t + 1]) > HEAD.trim && P.getY(ix[t + 2]) > HEAD.trim) keep.push(ix[t], ix[t + 1], ix[t + 2]);
  geo.setIndex(keep);
  // the bottom of the neck tucks in, so its ragged edge sits inside the body's own neck instead of on the collar
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i), k = 1 - 0.16 * ss(HEAD.cut, HEAD.trim, y);
    if (k < 1) P.setXYZ(i, P.getX(i) * k, y, HEAD.neckZ + (P.getZ(i) - HEAD.neckZ) * k);
  }
  geo.computeVertexNormals();
  // normals welded across uv seams (the shells are pushed out along these, so they don't crack at the seams)
  const key = (i) => `${Math.round(P.getX(i) * 1e4)}_${Math.round(P.getY(i) * 1e4)}_${Math.round(P.getZ(i) * 1e4)}`;
  const acc = new Map(), N = geo.attributes.normal;
  for (let i = 0; i < P.count; i++) { const k = key(i), a = acc.get(k) || [0, 0, 0]; a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); acc.set(k, a); }
  const wn = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const a = acc.get(key(i)), l = Math.hypot(...a) || 1; wn.set([a[0] / l, a[1] / l, a[2] / l], i * 3); }
  const map = await new THREE.TextureLoader().loadAsync(BASE + 'male_skin.jpg');   // uv v runs up from the image bottom
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  cache = { geo, wn, map };
  return cache;
}

// ---------------------------------------------------------------- hair, brows, facial hair
// per-vertex thickness (m) of each shell, from the vertex's place on the head. θ = angle round the head (0 = front).
const hairline = (th, recede = 0) => {         // height of the hairline above the eyes, by angle round the head
  const a = Math.abs(th);
  const pts = [[0, 0.06 + recede * (recede > 0.0105 ? 0.75 : 1)], [0.45, 0.057 + recede * 1.6], [0.8, 0.044 + recede * 1.2], [1.05, 0.012], [1.25, -0.03], [1.45, 0.008],
    [1.95, 0.0], [2.3, -0.06], [2.7, -0.09], [Math.PI, -0.095]];
  for (let k = 1; k < pts.length; k++) if (a <= pts[k][0]) { const [a0, h0] = pts[k - 1], [a1, h1] = pts[k]; return h0 + (h1 - h0) * (a - a0) / (a1 - a0); }
  return -0.095;
};

/** hair styles: thickness on top / sides, hairline recession, special shapes */
export const HAIR = {
  none: null,
  buzz: { top: 0.0022, side: 0.0018 },
  cropped: { top: 0.007, side: 0.004 },
  short: { top: 0.016, side: 0.007 },
  side: { top: 0.02, side: 0.0075, part: 0.03, sweep: 0.006 },          // side parting, volume swept across
  slick: { top: 0.011, side: 0.005, recede: 0.006, back: 0.004 },        // combed straight back, flat
  quiff: { top: 0.015, side: 0.006, front: 0.018 },                        // volume up at the front
  curly: { top: 0.026, side: 0.016, bumps: 0.008 },
  long: { top: 0.018, side: 0.013, nape: 0.05, napeT: 0.018 },          // over the ears to the collar
  // women's (they need live: true): `fall` hangs behind and beside the face to that height above the base of the neck
  bob: { top: 0.014, side: 0.011, part: 0.022, recede: 0.002, sweep: 0.004, fall: 0.108, tuck: 1 },
  shoulder: { top: 0.013, side: 0.011, part: 0.02, recede: 0.002, sweep: 0.004, fall: 0.05 },
  bun: { top: 0.0125, side: 0.0075, recede: 0.004, back: 0.002, bun: true },
  ponytail: { top: 0.0135, side: 0.0075, recede: 0.004, back: 0.002, tail: true },
  receding: { top: 0.009, side: 0.006, recede: 0.022 },
  balding: { top: 0.007, side: 0.007, crown: true },                    // horseshoe: bald on top
};

/** facial hair styles */
export const BEARD = {
  none: null,
  stubble: { t: 0.0011, cheeks: true, chin: true, lip: true, stubble: true },
  moustache: { t: 0.0045, lip: true },
  handlebar: { t: 0.005, lip: true, curl: true },
  goatee: { t: 0.006, lip: true, goatee: true },
  chinstrap: { t: 0.004, jaw: true },
  short: { t: 0.005, cheeks: true, chin: true, lip: true },
  full: { t: 0.009, cheeks: true, chin: true, lip: true, under: true },
  long: { t: 0.011, cheeks: true, chin: true, lip: true, under: true, drop: 0.045 },
  muttonchops: { t: 0.006, cheeks: true, lip: true },
};

function hairT(p, n, st, seed) {
  if (!st) return 0;
  const dy = p.y - HEAD.eye, th = Math.atan2(p.x, p.z + 0.01), a = Math.abs(th);
  let hl = hairline(th, st.recede || 0); if (st.natural && a < 1.1) hl += 0.0075 * Math.exp(-(((a - 0.58) / 0.24) ** 2)) - 0.0025 * Math.exp(-((a / 0.2) ** 2));
  if (st.nape && a > 2.0) hl -= st.nape * ss(2.0, 2.8, a);
  if (dy < hl) return 0;
  // the ears stay bare (long hair covers their top)
  const de = Math.hypot(Math.abs(p.x) - HEAD.earX, p.y - HEAD.earY, p.z - HEAD.earZ);
  if (Math.abs(p.x) > 0.062 && de < (st.nape ? 0.02 : 0.027)) return 0;
  if (st.crown && dy > 0.055 && a < 2.35) return 0;
  const up = ss(0.02, 0.07, dy);                                    // 0 at the sides … 1 on top
  let t = st.side + (st.top - st.side) * up;
  if (st.front) t += st.front * ss(0.9, 0.2, a) * ss(0.05, 0.085, dy);
  if (st.part) { const d = Math.abs(p.x - st.part); t *= 0.55 + 0.45 * ss(0.002, 0.012, d); if (p.x < st.part) t += st.sweep * up; }
  if (st.back && a > 2.4) t += st.back;
  if (st.napeT && a > 1.6) t += st.napeT * ss(1.6, 2.6, a) * ss(0.03, -0.04, dy);
  if (st.bumps) t += st.bumps * (0.5 + 0.5 * Math.sin(p.x * 260 + seed) * Math.sin(p.y * 240 + seed * 2) * Math.sin(p.z * 250));
  return t * ss(0, 0.008, dy - hl) + 0.0006;                         // soft hairline edge
}

function browT(p, bh = 0, bt = 0) {
  const ax = Math.abs(p.x), dy = p.y - HEAD.eye;
  if (p.z < 0.05 || dy < -0.01 || dy > 0.035) return 0;
  // a smooth profile (negative outside), so the brow's edge is where it sinks under the skin: a clean line
  const axc = Math.min(Math.max(ax, 0.009), 0.058);
  const yc = 0.0115 + 0.006 * Math.sin(Math.PI * (axc - 0.009) / 0.049) - 0.004 * ss(0.045, 0.058, axc) + 0.0022 * bh + 0.0012 * Math.max(0, bh) * ss(0.02, 0.042, axc);
  const h = 0.0045 * (1 + 0.3 * bt) * (1 - 0.5 * ss(0.03, 0.058, axc));
  const across = 1 - ((dy - yc) / h) ** 2, along = 1 - ((ax - 0.0335) / 0.0245) ** 6;
  return 0.0018 * Math.min(across, along);
}

function beardT(p, st, seed) {
  if (!st) return 0;
  const ax = Math.abs(p.x), th = Math.atan2(p.x, p.z + 0.01), a = Math.abs(th);
  const lip = Math.abs(p.y - HEAD.mouth) < 0.0075 && ax < 0.026 && p.z > 0.08;   // the lips stay bare
  if (lip) return 0;
  let on = false;
  // moustache: between the nose and the upper lip
  if (st.lip && p.z > 0.075 && ax < 0.03 && p.y > HEAD.mouth + 0.006 && p.y < HEAD.nose - 0.011) on = true;
  if (st.curl && p.z > 0.06 && ax >= 0.022 && ax < 0.042 && p.y > HEAD.mouth - 0.002 + (ax - 0.022) * 0.5 && p.y < HEAD.mouth + 0.012 + (ax - 0.022) * 0.6) on = true;
  // chin and goatee
  if ((st.chin || st.goatee) && p.y < HEAD.mouth - 0.007 && p.y > HEAD.chin - (st.under ? 0.02 : 0.004) && ax < (st.goatee ? 0.022 : 0.05) && p.z > (st.under ? 0.0 : 0.04)) on = true;
  if (st.goatee && st.lip && p.z > 0.075 && ax < 0.031 && ax > 0.022 && p.y > HEAD.mouth - 0.012 && p.y < HEAD.mouth + 0.01) on = true;
  // cheeks and jaw, from the sideburns down; under the jaw for the full beards
  const cheekTop = HEAD.eye - 0.05 + 0.02 * ss(0.6, 1.2, a);
  if (st.cheeks && p.y < cheekTop && p.y > HEAD.chin - (st.under ? 0.025 : 0.0) && a > 0.32 && a < 1.32 && p.z > -0.03) on = true;
  if (st.jaw && a > 0.3 && a < 1.32 && p.y < HEAD.mouth - 0.012 && p.y > HEAD.chin - 0.01) {
    // a narrow strap along the jawline
    const jaw = HEAD.chin + (HEAD.eye - 0.06 - HEAD.chin) * ss(0.4, 1.3, a);
    if (Math.abs(p.y - jaw) < 0.008) on = true;
  }
  if (st.jaw && p.y < HEAD.mouth - 0.02 && p.y > HEAD.chin - 0.006 && ax < 0.03 && p.z > 0.05) on = true;
  if (st.under && p.y < HEAD.chin + 0.01 && p.y > HEAD.chin - 0.035 && p.z > -0.005 && a < 1.3) on = true;
  if (!on) return 0;
  let t = st.t;
  if (st.stubble) return t;
  if (st.lip && p.y > HEAD.mouth) t *= 0.8;
  return t * (0.85 + 0.15 * Math.sin(p.x * 400 + seed) * Math.sin(p.y * 380));
}

/** hair that hangs: a sheet with a thickness, from inside the scalp hair down past the ears, straight from the widest point */
function fallHair(src, st) {
  const P = src.geo.attributes.position, AX = -0.012, NA = 60, NY = 26, C = 48, y0 = 0.292, y1 = st.fall, ang = (x, z) => Math.atan2(x, z - AX), R = Array.from({ length: NY }, () => new Float32Array(NA));
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < 0.08 || y > 0.33) continue; const j = Math.min(NY - 1, Math.floor((y - 0.08) / 0.25 * NY)), a = Math.floor((ang(P.getX(i), P.getZ(i)) + Math.PI) / (2 * Math.PI) * NA) % NA; if (Math.abs(P.getX(i)) > 0.074 && Math.hypot(P.getY(i) - 0.208, P.getZ(i) + 0.017) < 0.036) continue; R[j][a] = Math.max(R[j][a], Math.hypot(P.getX(i), P.getZ(i) - AX)); }
  const rad = (a, y) => { const f = ((a + Math.PI) / (2 * Math.PI) * NA + NA) % NA, j = Math.max(0, Math.min(NY - 1, Math.floor((y - 0.08) / 0.25 * NY))); let s = 0, w = 0; for (let d = -3; d <= 3; d++) for (let e = -1; e <= 1; e++) { const q = R[Math.max(0, Math.min(NY - 1, j + e))][(Math.floor(f) + d + NA) % NA]; if (q) { s += q; w++; } } return w ? s / w : 0.06; };
  const rows = 26, pos = [], uv = [], ix = [], run = new Float32Array(C + 1);
  for (let r = 0; r <= rows; r++) { const t = r / rows, y = y0 + (y1 - y0) * t, front = 1.32 - 0.24 * ss(0.05, 0.4, t) + 0.12 * ss(0.6, 1, t);
    for (const layer of [0, 1]) for (let c = 0; c <= C; c++) {
      const a = front + (2 * Math.PI - 2 * front) * c / C, aa = a > Math.PI ? a - 2 * Math.PI : a, back = ss(1.5, 2.6, Math.abs(aa)); if (!layer) run[c] = Math.max(rad(aa, y), run[c] * (0.992 - 0.006 * back));
      const edge = Math.min(c, C - c) / 4, wave = 0.0022 * Math.sin(a * 23 + Math.sin(a * 9) * 2) + 0.0014 * Math.sin(a * 51 + y * 60), vol = 0.004 + 0.012 * ss(0.05, 0.45, t) + 0.004 * back, tuck = (st.tuck || 0) * 0.016 * ss(0.72, 1, t), th = (layer ? -0.004 : vol + wave) * Math.min(1, 0.35 + edge * 0.65);
      const q = run[c] + th - tuck + (st.tuck ? 0 : 0.012 * ss(0.6, 1, t) * (1 - back)); pos.push(Math.sin(aa) * q, y + (r === rows ? 0.004 * Math.sin(a * 17) : 0), AX + Math.cos(aa) * q); uv.push(a * 0.85, t * 0.9);
    } }
  const W = C + 1, I = (r, l, c) => r * 2 * W + l * W + c; for (let r = 0; r < rows; r++) { for (let c = 0; c < C; c++) { ix.push(I(r, 0, c), I(r + 1, 0, c), I(r, 0, c + 1), I(r, 0, c + 1), I(r + 1, 0, c), I(r + 1, 0, c + 1), I(r, 1, c), I(r, 1, c + 1), I(r + 1, 1, c), I(r, 1, c + 1), I(r + 1, 1, c + 1), I(r + 1, 1, c)); } for (const [c, f] of [[0, 1], [C, 0]]) { const q = [I(r, 0, c), I(r, 1, c), I(r + 1, 0, c), I(r + 1, 1, c)]; ix.push(...(f ? [q[0], q[1], q[2], q[1], q[3], q[2]] : [q[0], q[2], q[1], q[1], q[2], q[3]])); } } for (let c = 0; c < C; c++) ix.push(I(rows, 0, c), I(rows, 1, c), I(rows, 0, c + 1), I(rows, 0, c + 1), I(rows, 1, c), I(rows, 1, c + 1));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const knot = (r, y, z) => { const g = new THREE.SphereGeometry(r, 28, 18); g.scale(1, 0.92, 0.82); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getX(i), P.getY(i)), k = 1 + 0.05 * Math.sin(a * 5 + P.getZ(i) * 60); P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i)); } g.translate(0, y, z); g.computeVertexNormals(); return g; };
const ponytail = () => { const c = new THREE.CatmullRomCurve3([V(0, 0.279, -0.1), V(0, 0.277, -0.13), V(0, 0.24, -0.155), V(0.004, 0.17, -0.158), V(0.002, 0.11, -0.142), V(0, 0.082, -0.136)]), g = new THREE.TubeGeometry(c, 28, 1, 14), P = g.attributes.position, q = V(0, 0, 0); for (let i = 0; i < P.count; i++) { const t = Math.floor(i / 15) / 28, o = c.getPointAt(t), r = 0.007 + 0.019 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.08)) ** 0.8; q.fromBufferAttribute(P, i).sub(o).multiplyScalar(r * (t > 0.99 ? 0.2 : 1)).add(o); P.setXYZ(i, q.x, q.y, q.z); } const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getY(i), U.getX(i)); g.computeVertexNormals(); return g; };

/** a shell: the head's triangles where every corner has thickness > 0, pushed out along the welded normal */
function shell(src, thick, color, name, { drop = 0, roughness = 0.95 } = {}) {
  const { geo, wn } = src, P = geo.attributes.position, n = P.count, ix = geo.index.array;
  const pos = new Float32Array(n * 3), on = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    // outside the shape the shell dips just under the skin, so its edge is where it crosses the skin: a smooth line
    // across the triangles, not the saw-tooth of whole triangles dropping out
    on[i] = thick[i] > 0 ? 1 : 0; const t = on[i] ? thick[i] : Math.max(-0.0025, thick[i] || -0.0025);   // (negative = how far under)
    let x = P.getX(i) + wn[i * 3] * t, y = P.getY(i) + wn[i * 3 + 1] * t, z = P.getZ(i) + wn[i * 3 + 2] * t;
    if (drop && t > 0 && y < HEAD.mouth - 0.01 && Math.abs(x) < 0.05) {          // long beard: hangs below the chin
      const k = ss(HEAD.mouth - 0.01, HEAD.chin - 0.01, y) * (1 - Math.abs(x) / 0.05);
      y -= drop * k; z += drop * 0.35 * k;
    }
    pos.set([x, y, z], i * 3);
  }
  const keep = [];
  for (let t = 0; t < ix.length; t += 3) if (on[ix[t]] || on[ix[t + 1]] || on[ix[t + 2]]) keep.push(ix[t], ix[t + 1], ix[t + 2]);
  if (!keep.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(keep);
  g.setAttribute('normal', new THREE.BufferAttribute(wn.slice(), 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness })); m.name = name;
  return m;
}

// ---------------------------------------------------------------- variety
export const HAIR_COLORS = { black: 0x1c1814, darkbrown: 0x33241a, brown: 0x553a25, lightbrown: 0x7a5a3a, auburn: 0x5e3020,
  ginger: 0x7a4a30, blond: 0x9c8a6c, sandy: 0x9a8058, grey: 0x8a8a86, saltpepper: 0x5e5c58, white: 0xc8c6c0 };
export const SKIN = [0xffffff, 0xf4ece6, 0xe0d6cc, 0xc2b6a8, 0x9a9080, 0x787062, 0x5a544a];   // multipliers, kept low in red so dark skin stays brown

/** a random but plausible look for man number `seed`: hair, its colour, facial hair, skin */
export function randomLook(seed = 1, { era } = {}) {
  let s = seed * 9301 + 49297; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  r(); r();
  const hairs = ['short', 'side', 'cropped', 'slick', 'quiff', 'receding', 'balding', 'buzz', 'curly', 'long', 'side', 'short'];
  const beards = ['none', 'none', 'stubble', 'moustache', 'full', 'short', 'goatee', 'none', 'handlebar', 'stubble', 'chinstrap', 'long', 'muttonchops'];
  const cols = Object.keys(HAIR_COLORS);
  const hair = hairs[Math.floor(r() * hairs.length)];
  const beard = beards[Math.floor(r() * beards.length)];
  let col = cols[Math.floor(r() * cols.length)];
  if (hair === 'balding' || hair === 'receding') col = ['grey', 'saltpepper', 'brown', 'white', 'darkbrown'][Math.floor(r() * 5)];
  const skinTint = SKIN[Math.floor(Math.pow(r(), 1.6) * SKIN.length)];
  if (skinTint <= 0x8a6044 && ['blond', 'ginger', 'sandy', 'auburn'].includes(col)) col = 'black';
  return { hair, beard, hairColor: HAIR_COLORS[col], skinTint, colorName: col };
}

// ---------------------------------------------------------------- fitting
// living faces carry their brows, and a soft edge under the hair and beard, painted into the skin itself: they stretch
// with the skin and have a clean line, where a shell of triangles would show a saw-tooth
const painted = new Map();
function paintSkin(src, { st, bst, seed, hairColor, browColor, beardColor, shape }) {
  const marks = shape && skinMarks(shape);
  const key = JSON.stringify([st, bst, hairColor, browColor, beardColor, st?.bumps ? seed : 0, shape && [shape.age, shape.sex, shape.browH, shape.browT]]); if (painted.has(key)) return painted.get(key);
  const img = src.map.image, S = 2048, cv = document.createElement('canvas'); cv.width = cv.height = S; const q = cv.getContext('2d', { willReadFrequently: true }); q.drawImage(img, 0, 0, S, S);
  const D = q.getImageData(0, 0, S, S); let soft = null; if (shape) { q.filter = 'blur(9px)'; q.drawImage(img, 0, 0, S, S); q.filter = 'none'; soft = q.getImageData(0, 0, S, S).data; }
  const P = src.geo.attributes.position, U = src.geo.attributes.uv, ix = src.geo.index.array, rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  const bc = rgb(browColor), hc = rgb(hairColor), fc = rgb(beardColor), p = V(0, 0, 0), flip = src.map.flipY, n0 = V(0, 0, 0);
  let bare = null; if (soft) { const c = [0, 0, 0]; let k = 0; for (let i = 0; i < P.count; i++) if (P.getZ(i) > 0.05 && P.getY(i) > 0.258 && P.getY(i) < 0.27 && Math.abs(P.getX(i)) < 0.025) { const o = (Math.round((flip ? 1 - U.getY(i) : U.getY(i)) * S) * S + Math.round(U.getX(i) * S)) * 4; for (let e = 0; e < 3; e++) c[e] += soft[o + e]; k++; } bare = c.map((x) => x / Math.max(1, k)); }
  const wob = (x, y) => Math.sin(x * 2100 + y * 900) * Math.sin(x * 1300 - y * 1700);
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]], ya = P.getY(a); if (ya < 0.09 || ((Math.abs(P.getX(a)) < 0.045 && Math.abs(ya - 0.2267) < 0.0068) && P.getZ(a) > 0.06)) continue;
    const X = [a, b, c].map((i) => U.getX(i) * S), Y = [a, b, c].map((i) => (flip ? 1 - U.getY(i) : U.getY(i)) * S), det = (Y[1] - Y[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Y[0] - Y[2]); if (Math.abs(det) < 1e-6) continue;
    for (let y = Math.max(0, Math.floor(Math.min(...Y))); y <= Math.min(S - 1, Math.ceil(Math.max(...Y))); y++) for (let x = Math.max(0, Math.floor(Math.min(...X))); x <= Math.min(S - 1, Math.ceil(Math.max(...X))); x++) {
      const u = ((Y[1] - Y[2]) * (x - X[2]) + (X[2] - X[1]) * (y - Y[2])) / det, v = ((Y[2] - Y[0]) * (x - X[2]) + (X[0] - X[2]) * (y - Y[2])) / det, w = 1 - u - v; if (u < -0.02 || v < -0.02 || w < -0.02) continue;
      p.set(P.getX(a) * u + P.getX(b) * v + P.getX(c) * w, P.getY(a) * u + P.getY(b) * v + P.getY(c) * w, P.getZ(a) * u + P.getZ(b) * v + P.getZ(c) * w);
      const o = (y * S + x) * 4, put = (col, k) => { for (let e = 0; e < 3; e++) D.data[o + e] = D.data[o + e] * (1 - k) + col[e] * k; };
      if (soft) {   // clean skin: the scan's pores and speckles become blotches in a drawn look. Eyes, nostrils and lips stay sharp
        const ax = Math.abs(p.x), eye = Math.hypot((ax - 0.03) / 1.7, p.y - 0.2262), nos = Math.hypot(ax - 0.007, p.y - 0.176) , ms = Math.hypot(ax / 2.4, p.y - 0.1605), k = p.z < 0.045 ? 0.9 : 0.92 * Math.min(ss(0.0085, 0.013, eye), ss(0.006, 0.011, nos), ss(0.0095, 0.0125, ms)); put([soft[o], soft[o + 1], soft[o + 2]], k);
        if (p.z > 0.05 && p.y > 0.234 && p.y < 0.263) put(bare, 0.9 * ss(0.2335, 0.237, p.y) * ss(0.263, 0.256, p.y) * ss(0.066, 0.056, ax));   // the scan's own eyebrows go
        const [dk, lip, bl] = marks(p); if (bl > 0.01) put([206, 120, 104], bl * (shape.sex === 'f' ? 0.26 : 0.12)); if (lip > 0.01) put(shape.sex === 'f' ? [172, 84, 80] : [168, 108, 94], lip * (shape.sex === 'f' ? 0.6 : 0.3)); if (dk > 0.01) for (let e = 0; e < 3; e++) D.data[o + e] *= 1 - dk * [0.55, 0.66, 0.68][e];
      }
      if (p.z > 0.05 && p.y > 0.232 && p.y < 0.262) { const ax = Math.abs(p.x), g = browT({ x: p.x, y: p.y + 0.0075, z: p.z }, shape?.browH, shape?.browT) / 0.0018, st2 = 0.5 + 0.5 * Math.sin((ax * 0.8 + (p.y - 0.24) * (ax < 0.03 ? 1.4 : 0.35)) * 5200); if (g > -0.25 && g !== 0) put(bc, ss(-0.25, 0.35, g) * (0.72 + 0.28 * st2) * (shape ? 0.3 + 0.62 * ss(0.01, 0.022, ax) : 1)); }
      if (st) { n0.copy(p); n0.y += 0.0026 + 0.0012 * wob(p.x + p.z, p.y); const h = hairT(n0, null, st, seed); if (h > 0) put(hc, ss(0.0005, 0.0028, h)); }
      if (bst) { const h = beardT(p, bst, seed); if (h > 0) put(fc, bst.stubble ? (shape ? 0.2 : 0.34) + 0.12 * wob(p.x, p.y) : shape ? 0.8 + 0.14 * Math.sin((Math.abs(p.x) * 0.7 + p.y * 0.2) * 5200) : 0.85); }
    }
  }
  q.putImageData(D, 0, 0); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; tx.flipY = flip; tx.channel = src.map.channel; painted.set(key, tx); return tx;
}
/** strands: a streaked map for the hair shell, laid from the crown outwards */
let strandTex = null;
function strands() {
  if (strandTex) return strandTex; const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const q = cv.getContext('2d'); q.fillStyle = '#6a6a6a'; q.fillRect(0, 0, 1024, 256); let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900; i++) { const x = r() * 1024, k = r(); q.strokeStyle = k > 0.55 ? `rgba(255,255,255,${0.15 + r() * 0.5})` : `rgba(40,40,40,${0.15 + r() * 0.4})`; q.lineWidth = 0.8 + r() * 3.4; const y0 = r() * 200 - 30, l = 60 + r() * 180, d = (r() - 0.5) * 30; q.beginPath(); q.moveTo(x, y0); q.quadraticCurveTo(x + d, y0 + l / 2, x + d * 0.6, y0 + l); q.stroke(); }
  strandTex = new THREE.CanvasTexture(cv); strandTex.wrapS = strandTex.wrapT = THREE.RepeatWrapping; strandTex.colorSpace = THREE.SRGBColorSpace; strandTex.anisotropy = 4; strandTex.userData.keep = true; return strandTex;
}
const bodyCuts = new WeakMap();
/** replace the mannequin's blank head with the textured one. body = the skinned 'body' mesh (rest pose). */
export async function fitHead(model, bones, body, eyes, { hair = 'short', beard = 'none', hairColor = 0x33241a, beardColor, browColor, skinTint = 0xffffff, seed = 1, hat = false, live = false, shape = null } = {}) {
  const src = await source();
  model.updateWorldMatrix(true, true);
  // size: true to life, not to the scanned mannequin's oversized skull. Eye height is ~0.936 of stature and a man is
  // ~7.5 heads tall (chin to crown), so k follows from where his eyes are.
  const stature = eyes.y / 0.936, k = (stature / 7.5) / (HEAD.top - HEAD.chin);
  // place: eyes at the mannequin's eye height, neck centred on the body's own neck (front to back) so it rises
  // straight out of the shoulders instead of sitting in front of them
  const BP = body.geometry.attributes.position, w = new THREE.Vector3();
  // the body is cut just above the wardrobe's neckline (neck_01 + 1 cm), so shirts keep their clean top edge
  const neckB = bones.neck_01 ? bones.neck_01.getWorldPosition(new THREE.Vector3()).y : -1e9;
  const cutY = Math.max(eyes.y - (HEAD.eye - HEAD.cut) * k, neckB + 0.01);
  let z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < BP.count; i++) {
    body.getVertexPosition(i, w); w.applyMatrix4(body.matrixWorld);
    if (Math.abs(w.x - eyes.x) < 0.03 && w.y > cutY - 0.04 && w.y < cutY) { z0 = Math.min(z0, w.z); z1 = Math.max(z1, w.z); }
  }
  const neckZ = z1 > z0 ? (z0 + z1) / 2 : eyes.z - (HEAD.eyeZ - HEAD.neckZ) * k;
  const toWorld = new THREE.Matrix4().makeTranslation(eyes.x, eyes.y, neckZ).multiply(new THREE.Matrix4().makeScale(k, k, k))
    .multiply(new THREE.Matrix4().makeTranslation(0, -HEAD.eye, -HEAD.neckZ));
  const toLocal = body.matrixWorld.clone().invert().multiply(toWorld);           // head space → body bind space

  // cut the mannequin's own head off above the new neck (cached per body geometry and cut height)
  const cg = body.geometry, ck = Math.round(cutY * 1000);
  let byCut = bodyCuts.get(cg); if (!byCut) bodyCuts.set(cg, (byCut = new Map()));
  let cut = byCut.get(ck);
  if (!cut) {
    const ix = cg.index.array, keep = [], wy = new Float32Array(BP.count), wx = new Float32Array(BP.count);
    for (let i = 0; i < BP.count; i++) { body.getVertexPosition(i, w); w.applyMatrix4(body.matrixWorld); wy[i] = w.y; wx[i] = w.x; }
    for (let t = 0; t < ix.length; t += 3) {
      const hi = [ix[t], ix[t + 1], ix[t + 2]].every((v) => wy[v] > cutY && Math.abs(wx[v] - eyes.x) < 0.12);
      if (!hi) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    }
    cut = cg.clone(); cut.setIndex(keep); byCut.set(ck, cut);
  }
  body.geometry = cut;
  body.material.color.set(HEAD.neckColor).multiply(new THREE.Color(skinTint)).multiplyScalar(0.92);

  // his own face (lib/shape.js): every part of the head goes through the same warp
  const warp = shape && headWarp(shape); let wNorm = null;
  if (warp) {
    const A = src.geo.attributes.position, a = new THREE.Vector3(), g = new THREE.BufferGeometry(), F = new Float32Array(A.count * 3); for (let i = 0; i < A.count; i++) { warp(a.fromBufferAttribute(A, i)); a.toArray(F, i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(F, 3)); g.setIndex(src.geo.index); g.computeVertexNormals(); const N = g.attributes.normal, m = new Map(), key = (i) => `${Math.round(A.getX(i) * 1e4)}_${Math.round(A.getY(i) * 1e4)}_${Math.round(A.getZ(i) * 1e4)}`;
    for (let i = 0; i < A.count; i++) { const k = key(i), q = m.get(k) || [0, 0, 0]; q[0] += N.getX(i); q[1] += N.getY(i); q[2] += N.getZ(i); m.set(k, q); } for (let i = 0; i < A.count; i++) { const q = m.get(key(i)), l = Math.hypot(...q) || 1; N.setXYZ(i, q[0] / l, q[1] / l, q[2] / l); } wNorm = N;
  }
  // skinning: head bone above the jaw, neck bone below, blended through the neck
  const names = body.skeleton.bones.map((b) => b.name);
  const iHead = names.indexOf('Head'), iNeck = Math.max(0, names.indexOf('neck_01'));
  const iSpine = Math.max(0, names.indexOf('spine_03'));
  const skinned = (geo, name, material, wfn, rigid = false) => {
    const P = geo.attributes.position, n = P.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const g = geo.clone(), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i);
      let wh = rigid ? 1 : ss(0.085, 0.125, v.y); if (v.z > 0.04 && v.y > 0.105) wh = 1;
      const wf = wfn && wfn(v.y);
      if (wf) { si.set([wf[0], wf[1], 0, 0], i * 4); sw.set([1 - wf[2], wf[2], 0, 0], i * 4); }
      else { si.set([iHead, iNeck, 0, 0], i * 4); sw.set([wh, 1 - wh, 0, 0], i * 4); }
      if (warp && !wfn) warp(v); v.applyMatrix4(toLocal); g.attributes.position.setXYZ(i, v.x, v.y, v.z);
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const nm = new THREE.Matrix3().getNormalMatrix(toLocal), NA = g.attributes.normal, NS = wNorm && n === wNorm.count ? wNorm : NA;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(NS, i).applyMatrix3(nm).normalize(); NA.setXYZ(i, v.x, v.y, v.z); }
    const m = new THREE.SkinnedMesh(g, material); m.name = name;
    m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    body.parent.add(m); m.bind(body.skeleton, body.bindMatrix);
    return m;
  };
  const skinMat = new THREE.MeshStandardMaterial({ map: src.map, color: new THREE.Color(skinTint).multiplyScalar(0.92), roughness: 0.85 });   // a touch under 1 so cheeks don't clip to white
  const head = skinned(src.geo, 'head', skinMat);   // (the head keeps its own vertex normals)

  // shells
  const P = src.geo.attributes.position, n = P.count, p = new THREE.Vector3(), nn = new THREE.Vector3();
  let st = HAIR[hat && !['none', 'buzz', 'cropped', 'balding'].includes(hair) ? (hair === 'long' ? 'long' : 'cropped') : hair];   // under a hat: flattened
  if (shape && st) st = { ...st, natural: true };
  const bst = BEARD[beard];
  const th = new Float32Array(n), tb = new Float32Array(n), tw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(P, i); nn.fromArray(src.wn, i * 3);
    th[i] = hairT(p, nn, st, seed); tb[i] = browT(p); tw[i] = beardT(p, bst, seed);
  }
  const out = { head, fit: { k, neckZ, eyes: eyes.toArray(), cutY } };
  const hairM = st && shell(src, th, hairColor, 'hair');
  if (hairM && live) {   // strands run from the crown down; the seam of the map is at the back
    const g = hairM.geometry, A = g.attributes.position, uv = new Float32Array(A.count * 2);
    for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i) - HEAD.eye, z = A.getZ(i) + 0.02; uv.set([Math.atan2(x, z + (st.part || st.back ? 0.05 : 0)) / (2 * Math.PI) * 3, Math.acos(Math.min(1, Math.max(-1, y / Math.hypot(x, y, z)))) * 1.1], i * 2); }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); hairM.material.map = strands(); hairM.material.color.multiplyScalar(2.6); if (shape) { const h = {}; hairM.material.color.getHSL(h); hairM.material.color.setHSL(h.h, h.s * 0.62, h.l); }
  }
  if (hairM) out.hair = skinned(hairM.geometry, 'hair', hairM.material);
  if (st && live && (st.fall != null || st.bun || st.tail)) { const hm = hairM.material, add = (g, rigid) => { const q = skinned(g, 'hair_fall', hm, null, rigid); (out.locks ??= []).push(q); }; if (st.fall != null) add(fallHair(src, st), false); if (st.bun) add(knot(0.036, 0.283, -0.108), true); if (st.tail) { add(knot(0.017, 0.279, -0.106), true); add(ponytail(), true); } }
  const bc = browColor ?? new THREE.Color(hairColor).lerp(new THREE.Color(0x2a2018), 0.25).getHex();
  if (live) { skinMat.map = paintSkin(src, { st, bst, seed, hairColor, browColor: bc, beardColor: beardColor ?? hairColor, shape }); skinMat.needsUpdate = true; }
  const brows = !live && shell(src, tb, bc, 'brows');
  if (brows) out.brows = skinned(brows.geometry, 'brows', brows.material);
  if (bst && !(live && bst.stubble) && !(shape && !bst.under && bst.t < 0.0061 && beard !== 'handlebar')) {   // (a short beard on a shaped face is painted: no saw-tooth edge)
    const col = beardColor ?? hairColor;
    const c = bst.stubble ? new THREE.Color(HEAD.neckColor).multiply(new THREE.Color(skinTint)).lerp(new THREE.Color(col), 0.8).getHex() : col;
    const b = shell(src, tw, c, 'beard', { drop: bst.drop || 0 });
    if (b) out.beard = skinned(b.geometry, 'beard', b.material);
  }
  // a living face (lib/face.js): blinking, gaze, speech. Behind the lips: a dark mouth with teeth, the lower row on the jaw
  if (live) {
    const lin = new THREE.Matrix4().copy(toLocal), add = (geo, name, color, o = {}) => { geo.computeVertexNormals(); for (const a of ['uv']) geo.deleteAttribute(a); return skinned(geo, name, new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide, ...o })); };
    const bag = new THREE.SphereGeometry(1, 24, 16).scale(0.027, 0.021, 0.03).translate(0, 0.1585, 0.0585); add(bag, 'mouthbag', 0x3a1212, { side: THREE.BackSide });
    const arch = (y, h, r, col) => { const g = new THREE.CylinderGeometry(r, r * 0.97, h, 24, 1, true, -1.05, 2.1); g.scale(0.92, 1, 1.0); g.translate(0, y, 0.0855 - r); return add(g, 'teeth', col); };
    arch(0.1636, 0.0084, 0.024, 0xa89f90); const low = arch(0.1535, 0.007, 0.0225, 0x8f8676);
    const L0 = low.geometry.attributes.position.array.slice(), inv = lin.clone().invert(), q = new THREE.Vector3();
    const onJaw = (a) => { const A = low.geometry.attributes.position; for (let i = 0; i < A.count; i++) { q.fromArray(L0, i * 3).applyMatrix4(inv); const dy = q.y - 0.19, dz = q.z, c = Math.cos(a), sn = Math.sin(a); q.y = 0.19 + dy * c - dz * sn; q.z = dy * sn + dz * c; q.applyMatrix4(lin); A.setXYZ(i, q.x, q.y, q.z); } A.needsUpdate = true; };
    out.face = faceRig(src, toLocal, { head, brows: out.brows, beard: out.beard }, wNorm); const s0 = out.face.set; let la = -1; const lid = 0.16 * (shape?.lid || 0), wd = shape?.sex === 'f' ? 0.16 : 0; out.face.set = (c) => { if (lid || wd) c = { ...c, blinkL: Math.max(c.blinkL || 0, 0) * (1 - lid) + lid, blinkR: Math.max(c.blinkR || 0, 0) * (1 - lid) + lid, wide: (c.wide || 0) + wd }; s0(c); const a = Math.max(0, c.jaw || 0) * 0.3; if (a !== la) { onJaw(a); la = a; } }; out.face.set({});
  }
  // the neckline: a fitted collar tube round the neck, measured ring by ring from the head's neck and the body's
  // neck and shoulders below it. Its bottom sits just under the shirt, its top hugs the neck, so the join of head
  // and body is always covered by cloth. style 'crew' (round neck) | 'collar' (stand collar)
  out.neckband = (color, style = 'crew') => {
    const inv = toWorld.clone().invert(), q = new THREE.Vector3(), pts = [];
    const yB = HEAD.trim - 0.03, NB = 36;
    const SP = src.geo.attributes.position;
    for (let i = 0; i < SP.count; i++) { q.fromBufferAttribute(SP, i); if (q.y < 0.125 && !(q.y > 0.095 && q.z > 0.0 && Math.abs(q.x) > 0.02)) pts.push([q.x, q.y, q.z]); }   // not the jaw
    const CP = body.geometry.attributes.position, used = new Uint8Array(CP.count);
    for (const v of body.geometry.index.array) used[v] = 1;
    for (let i = 0; i < CP.count; i++) {
      if (!used[i]) continue;
      body.getVertexPosition(i, q); q.applyMatrix4(body.matrixWorld).applyMatrix4(inv);
      if (q.y > yB - 0.01 && q.y < 0.125 && Math.hypot(q.x, q.z - HEAD.neckZ) < 0.2) pts.push([q.x, q.y, q.z]);
    }
    // radius by height (every 4 mm) and angle round the neck axis
    const dy = 0.004, NY = Math.ceil((0.125 - yB) / dy) + 1, R = [];
    for (let j = 0; j < NY; j++) {
      const y = yB + j * dy, bins = new Array(NB).fill(0);
      for (const [x, py, z] of pts) if (Math.abs(py - y) < 0.005) {
        const a = Math.atan2(x, z - HEAD.neckZ), b = ((Math.round(a / (2 * Math.PI) * NB) % NB) + NB) % NB;
        bins[b] = Math.max(bins[b], Math.hypot(x, z - HEAD.neckZ));
      }
      for (let pass = 0; pass < NB; pass++) for (let b = 0; b < NB; b++) if (!bins[b]) bins[b] = Math.max(bins[(b + 1) % NB], bins[(b + NB - 1) % NB]);
      let sm = bins; for (let k2 = 0; k2 < 3; k2++) sm = sm.map((_, b) => (sm[(b + NB - 1) % NB] + 2 * sm[b] + sm[(b + 1) % NB]) / 4);
      R.push(sm);
    }
    // a neck, not the shoulders: no wider than the neck above it allows (a collar spreading onto the shoulders
    // would poke through jackets); smoothed between heights
    const jT = Math.round((HEAD.trim + 0.012 - yB) / dy);
    for (let j = 0; j < NY; j++) for (let b = 0; b < NB; b++) {
      const cap = R[jT][b] * (1 + 0.35 * ss(HEAD.trim + 0.012, yB, yB + j * dy));
      R[j][b] = Math.min(R[j][b], cap);
    }
    for (let pass = 0; pass < 2; pass++) for (let j = 1; j < NY - 1; j++) for (let b = 0; b < NB; b++) R[j][b] = (R[j - 1][b] + 2 * R[j][b] + R[j + 1][b]) / 4;
    const rAt = (y, b) => { const t = Math.min(NY - 1.001, Math.max(0, (y - yB) / dy)), j = Math.floor(t), f = t - j; return R[j][b] * (1 - f) + R[j + 1][b] * f; };
    const tall = style === 'collar';
    const rings = 12, pos = [], idx = [];
    for (let i = 0; i <= rings + 1; i++) for (let b = 0; b < NB; b++) {
      const a = b / NB * 2 * Math.PI, back = ss(0.5, 2.6, Math.abs(a > Math.PI ? 2 * Math.PI - a : a));
      const yT = (tall ? 0.108 : 0.098) + back * (tall ? 0.02 : 0.016);
      const f = Math.min(i, rings) / rings, y = yB + (yT - yB) * f;
      // off: 0 at the bottom (under the shirt) → cloth thickness above the head's trim; the last ring folds inward
      let off = (tall ? 0.006 : 0.0045) * ss(yB, HEAD.trim, y);
      if (i === rings + 1) off -= 0.004;
      const r = rAt(y, b) + off;
      pos.push(Math.sin(a) * r, i === rings + 1 ? y - 0.002 : y, HEAD.neckZ + Math.cos(a) * r);
    }
    for (let i = 0; i <= rings; i++) for (let b = 0; b < NB; b++) {
      const a0 = i * NB + b, a1 = i * NB + (b + 1) % NB, c0 = a0 + NB, c1 = a1 + NB;
      idx.push(a0, a1, c1, a0, c1, c0);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    g.computeVertexNormals();
    const m = skinned(g, 'neckband', new THREE.MeshStandardMaterial({ color, roughness: 0.9 }), (y) => [iSpine, iNeck, 0.15 + 0.85 * ss(yB, 0.105, y)]);   // stretches from chest to neck as the head bends
    return (out.collar = m);
  };
  return out;
}
