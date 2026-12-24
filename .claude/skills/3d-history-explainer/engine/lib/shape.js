// Different people from one head and one body: bones, flesh and age as numbers. Used by lib/heads.js and lib/humans.js.
//
//   humans.human({ live: true, sex: 'f', who: 'oval', age: 0.4, weight: 0.3, clothes: … })
//   humans.human({ live: true, who: { jaw: 0.8, nose: -0.4, … }, build: { shoulders: 0.5 }, … })
//
// who:    a name from FACES, or numbers (about -1 … 1, 0 = the plain head):
//   jaw (wide), chin (long), chinF (forward), nose (long), noseW (wide), hump (bridge), cheek (bones), brow (ridge),
//   lips (full), mouth (wide), ears (big), headW, headH (whole skull), fat (cheeks, jowls), lid (heavy eyelids),
//   browH / browT (eyebrow height, thickness)
// age:    0 young … 1 old: folds beside the nose, forehead lines, bags, crow's feet, thinner lips, jowls
// weight: -1 thin … 1.4 heavy: belly, limbs, neck, face
import * as THREE from 'three';
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const g3 = (x, y, z, r) => Math.exp(-(x * x + y * y + z * z) / (r * r)), G = (x, w) => Math.exp(-(x / w) * (x / w)), lerp = (a, b, t) => a + (b - a) * t;

export const FACES = {
  // men
  plain: {},
  square: { jaw: 1, chin: 0.3, chinF: 0.5, brow: 0.8, nose: -0.2, noseW: 0.3, headW: 0.4, headH: -0.2, browT: 0.6, browH: -0.6 },
  long: { jaw: -0.4, chin: 1, nose: 0.9, hump: 0.7, headW: -0.7, headH: 0.8, cheek: 0.5, ears: 0.4, lips: -0.4, lid: 0.4 },
  round: { jaw: 0.4, chin: -0.7, chinF: -0.4, nose: -0.6, noseW: 0.6, headW: 0.8, headH: -0.5, fat: 0.7, lips: 0.2, brow: -0.4, browH: 0.4 },
  sharp: { jaw: -0.7, chin: 0.5, chinF: 0.6, nose: 0.5, noseW: -0.7, cheek: 0.9, headW: -0.4, brow: 0.3, lips: -0.3, browH: -0.3, fat: -0.7 },
  broad: { jaw: 0.6, chin: 0, nose: -0.1, noseW: 1.1, headW: 0.5, lips: 1, mouth: 0.6, cheek: 0.6, brow: 0.2, browT: 0.2 },
  hawk: { jaw: 0.1, chin: 0.2, chinF: -0.3, nose: 1.1, hump: 1.2, noseW: -0.2, brow: 1, headW: -0.3, ears: 0.6, browT: 0.9, browH: -0.4, lid: 0.3 },
  boyish: { jaw: -0.4, chin: -0.5, nose: -0.8, noseW: -0.1, headW: 0.2, headH: 0.1, fat: 0.3, lips: 0.4, brow: -0.7, ears: 0.4, browH: 0.3 },
  // women
  oval: { jaw: -0.2, chin: 0.1, lips: 0.2 },
  heart: { jaw: -0.7, chin: 0.2, cheek: 0.7, lips: 0.6, nose: -0.3, headW: 0.3, browH: 0.4 },
  strong: { jaw: 0.7, chin: 0.4, nose: 0.6, hump: 0.4, cheek: 0.6, headH: 0.3, browT: 0.6 },
  soft: { jaw: 0.5, chin: -0.5, fat: 0.6, noseW: 0.6, nose: -0.3, headW: 0.5, lips: 0.6, mouth: 0.3 },
};
/** what makes the head a woman's, added to any of the above */
const FEM = { jaw: -0.75, chin: -0.55, chinF: -0.35, nose: -0.6, noseW: -0.75, cheek: 0.35, brow: -1.2, lips: 0.75, mouth: -0.25, ears: -0.5, headW: -0.25, browT: -0.8, browH: 0.55, neck: -1, eyes: 1 };
const MEN = ['plain', 'square', 'long', 'round', 'sharp', 'broad', 'hawk', 'boyish'], WOMEN = ['oval', 'heart', 'strong', 'soft'];

/** the full set of numbers for one person */
export function faceShape({ who, sex = 'm', age = 0.25, weight = 0, seed = 1 } = {}) {
  const base = who == null ? FACES[(sex === 'f' ? WOMEN : MEN)[seed % (sex === 'f' ? 4 : 8)]] : typeof who === 'string' ? FACES[who] : who; if (!base) throw new Error(`no face "${who}" (see FACES in lib/shape.js)`);
  const s = { ...base }; if (sex === 'f') for (const k in FEM) s[k] = (s[k] || 0) * 0.8 + FEM[k];
  s.fat = (s.fat || 0) + Math.max(-0.8, weight) * 0.75; s.lips = (s.lips || 0) - 0.6 * ss(0.45, 1, age); s.ears = (s.ears || 0) + 0.5 * ss(0.5, 1, age); s.lid = (s.lid || 0) + 0.6 * ss(0.45, 1, age); s.age = age; s.sex = sex; return s;
}

/** moves a point of the head (head space, metres: y up from the neck, face to +z). The eyes keep their shape. */
export function headWarp(s) {
  const v = (k) => s[k] || 0, wx = 1 + 0.045 * v('headW'), wy = 1 + 0.035 * v('headH');
  return (p) => {
    const { x, y, z } = p, ax = Math.abs(x), S = Math.sign(x), face = ss(-0.02, 0.05, z), eye = Math.hypot(ax - 0.029, (y - 0.2267) * 1.15, (z - 0.07) * 0.8), free = ss(0.017, 0.034, eye), neck = ss(0.118, 0.085, y); let dx = 0, dy = 0, dz = 0;
    // jaw: its corners, and the line down to the chin
    const jw = ss(0.195, 0.16, y) * (1 - neck) * ss(-0.06, -0.01, z) * ss(0.012, 0.045, ax); dx += S * jw * 0.0085 * v('jaw'); dy -= jw * 0.002 * v('jaw');
    const cn = ss(0.152, 0.125, y) * ss(0.02, 0.07, z) * ss(0.05, 0.02, ax) * (1 - 0.6 * neck); dy -= cn * 0.0085 * v('chin'); dz += cn * 0.007 * v('chinF'); dx += S * cn * ss(0, 0.02, ax) * 0.004 * v('jaw');
    // nose: tip, wings, bridge
    const tip = g3(x * 0.9, y - 0.183, (z - 0.108) * 0.7, 0.02); dz += tip * 0.0075 * v('nose'); dy -= tip * 0.0055 * v('nose');
    const wing = g3((ax - 0.013) * 0.9, y - 0.181, (z - 0.095) * 0.7, 0.014); dx += S * ss(0, 0.008, ax) * wing * 0.0048 * v('noseW'); dy += wing * 0.001 * v('noseW');
    const br = g3(x * 1.3, (y - 0.208) * 0.85, (z - 0.1) * 0.6, 0.0145); dz += br * (0.0048 * v('hump') + 0.002 * v('nose'));
    // cheekbones, brow ridge
    const cb = g3(ax - 0.052, y - 0.197, (z - 0.066) * 0.7, 0.024); dx += S * cb * 0.0055 * v('cheek'); dz += cb * 0.0025 * v('cheek'); const hol = g3(ax - 0.05, y - 0.165, (z - 0.055) * 0.7, 0.02); dx -= S * hol * (v('eyes') ? 0.0006 : 0.0035) * Math.max(0, v('cheek'));
    const rg = G(y - 0.2455, 0.011) * ss(0.055, 0.085, z) * ss(0.062, 0.045, ax); dz += rg * 0.0042 * v('brow'); const fh = ss(0.25, 0.28, y) * ss(0.02, 0.08, z); dz += fh * 0.003 * -Math.min(0, v('brow')) - fh * 0.0035 * Math.max(0, v('brow'));
    // lips and mouth
    const lipY = y - 0.1605, lp = G(lipY, 0.0095) * ss(0.029, 0.017, ax) * ss(0.075, 0.088, z); dz += lp * 0.0028 * v('lips'); dy += lp * Math.sign(lipY) * ss(0, 0.004, Math.abs(lipY)) * 0.0021 * v('lips');
    const mw = g3(ax - 0.021, y - 0.16, (z - 0.088) * 0.6, 0.017); dx += S * mw * 0.0045 * v('mouth');
    // ears
    const er = ss(0.066, 0.078, ax) * G(y - 0.21, 0.034) * G(z + 0.017, 0.032); dx += S * er * 0.006 * v('ears'); dy += er * (y - 0.208) * 0.22 * v('ears');
    // flesh: cheeks, jowls, a full underchin; or hollow
    const fa = v('fat'), ck = g3((ax - 0.05) * 0.8, (y - 0.163) * 0.9, (z - 0.05) * 0.6, 0.034), un = G(y - 0.112, 0.02) * ss(-0.02, 0.03, z) * ss(0.075, 0.05, z); dx += S * ss(0.01, 0.035, ax) * ck * 0.0088 * fa; dz += ck * 0.0035 * Math.max(0, fa); dy -= un * 0.0075 * Math.max(0, fa); dx += S * un * ss(0, 0.03, ax) * 0.006 * Math.max(0, fa);
    const jl = ss(0.5, 1, v('age')) * g3(ax - 0.04, y - 0.138, (z - 0.06) * 0.6, 0.016); dx += S * jl * 0.003; dy -= jl * 0.0045;
    const nk = neck * ss(0.084, 0.104, y) * (0.09 * Math.max(-0.5, fa) + 0.07 * Math.min(0, v('neck'))); dx += x * nk; dz += (z + 0.035) * nk; if (v('neck') < 0) dz -= G(y - 0.098, 0.014) * ss(0.02, 0.0, ax) * ss(0, 0.03, z) * 0.003;   // no Adam's apple
    p.set((x + dx * free) * wx, 0.2267 + (y + dy * free - 0.2267) * wy, z + dz * free); return p;
  };
}

/** lines and tone of a face, painted into the skin: returns [darkness 0…1, lip colour 0…1, blush 0…1] at a point */
export function skinMarks(s) {
  const a = s.age ?? 0.25, m = ss(0.3, 0.85, a), young = 1 - ss(0.2, 0.5, a), fem = s.sex === 'f';
  const seg = (x, y, P) => { let b = 1e9, at = 0; for (let k = 1; k < P.length; k++) { const [x0, y0] = P[k - 1], [x1, y1] = P[k], dx = x1 - x0, dy = y1 - y0, t = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy))), d = Math.hypot(x - x0 - dx * t, y - y0 - dy * t); if (d < b) { b = d; at = (k - 1 + t) / (P.length - 1); } } return [b, at]; };
  const NL = [[0.0175, 0.187], [0.024, 0.178], [0.0295, 0.168], [0.0315, 0.157], [0.0305, 0.15]], BAG = [[0.0165, 0.2175], [0.024, 0.2125], [0.033, 0.212], [0.041, 0.2165]], CR = [[[0.0475, 0.229], [0.0585, 0.234]], [[0.0485, 0.2255], [0.0605, 0.2255]], [[0.0475, 0.222], [0.058, 0.2165]]], MAR = [[0.0285, 0.153], [0.0305, 0.142], [0.0285, 0.133]];
  const ln = (q, P, w, taper = 1) => { const [d, t] = seg(q[0], q[1], P); return Math.exp(-((d / w) ** 2)) * (taper ? Math.sin(Math.PI * (0.12 + 0.76 * t)) : 1); };
  return (p) => {
    if (p.z < 0.02) return [0, 0, 0]; const q = [Math.abs(p.x), p.y]; let k = 0;
    k += ln(q, NL, 0.0013) * (0.12 + 0.75 * m) * (fem ? 0.75 : 1); k += ln(q, BAG, 0.0012) * (0.05 + 0.6 * m);
    for (const c of CR) k += ln(q, c, 0.0008) * 0.65 * ss(0.45, 0.8, a); k += ln(q, MAR, 0.0012) * 0.55 * ss(0.5, 0.9, a);
    if (q[0] < 0.046) for (let i = 0; i < 3; i++) { const y = 0.2655 + i * 0.0085 + 0.0016 * Math.cos(p.x * 90 + i) - 0.004 * (q[0] / 0.046) ** 2; k += Math.exp(-(((p.y - y) / 0.0008) ** 2)) * ss(0.046, 0.03, q[0]) * 0.55 * ss(0.42 + 0.06 * i, 0.85, a); }
    k += Math.exp(-(((q[0] - 0.0065) / 0.0008) ** 2)) * ss(0.233, 0.238, p.y) * ss(0.252, 0.246, p.y) * 0.5 * ss(0.4, 0.8, a);       // between the brows
    if (fem) k += Math.exp(-(((Math.hypot((q[0] - 0.03) / 1.55, p.y - 0.2262) - 0.0092) / 0.0013) ** 2)) * ss(0.2262, 0.231, p.y) * 0.75;   // lashes
    const lx = q[0] / 0.0255, up = 0.1605 + 0.0072 * (1 - lx * lx) - 0.0016 * G(q[0], 0.004), lo = 0.1605 - 0.0088 * (1 - lx ** 2.4), lip = p.z > 0.075 && lx < 1 ? ss(0, 0.0012, Math.min(up - p.y, p.y - lo)) : 0;
    const bl = g3(q[0] - 0.045, p.y - 0.188, 0, 0.017) * young; return [Math.min(0.85, k), lip, bl];
  };
}

/** the body: { weight, shoulders, hips, bust, sex } → a move for a point of the rest pose. J: joints, metres, own frame */
export function bodyWarp({ sex = 'm', weight = 0, build = {} }, J) {
  const f = sex === 'f', w = Math.max(-1, Math.min(1.4, weight)), pos = Math.max(0, w), sh = (f ? -0.024 : 0) + 0.016 * (build.shoulders || 0), torso = (f ? 0.9 : 1) + 0.035 * w, limb = (f ? 0.88 : 1) * (1 + (w > 0 ? 0.1 : 0.04) * w), thigh = (f ? 1.03 : 1) * (1 + 0.1 * w);
  const hip = (f ? 0.075 : 0) + 0.05 * (build.hips || 0) + 0.05 * w, bust = f ? 0.03 * (1 + 0.6 * (build.bust || 0) + 0.25 * w) : 0, belly = (build.belly ?? 1) * (0.15 * pos ** 1.2 - 0.008 * Math.max(0, -w)), H = J.Head.y, u = H / 1.55;
  const cx = 0, cz = J.spine_02.z, by = J.spine_03.y + 0.02 * u, ny = J.spine_01.y, sx = J.upperarm_l.x;
  const shift = (x) => Math.sign(x) * sh * ss(0.05 * u, sx * 0.9, Math.abs(x));
  /** joints only slide in or out with the shoulders */
  const joint = (p) => { p.x += p.y > J.spine_01.y ? shift(p.x) : 0; return p; };
  const point = (p) => {
    const { x, y, z } = p, ax = Math.abs(x), S = Math.sign(x), arm = ss(sx * 0.8, sx * 1.15, ax) * (y > ny ? 1 : 0); let X = x, Y = y, Z = z;
    if (arm > 0) { const A = J.upperarm_l, B = J.lowerarm_l, C = J.hand_l, t = ax < B.x ? [A, B, (ax - A.x) / (B.x - A.x)] : [B, C, (ax - B.x) / (C.x - B.x)], ay = lerp(t[0].y, t[1].y, t[2]), az = lerp(t[0].z, t[1].z, t[2]), k = lerp(1, limb, arm * ss(C.x + 0.02, C.x - 0.05, ax)); Y = ay + (Y - ay) * k; Z = az + (Z - az) * k; }
    const tr = 1 - arm, up = ss(J.pelvis.y - 0.12 * u, J.pelvis.y + 0.02 * u, y), top = ss(H - 0.07 * u, J.neck_01.y - 0.05 * u, y);
    if (tr > 0 && up > 0) {
      const waist = f ? -0.06 * G(y - ny - 0.03 * u, 0.09 * u) : 0, kx = lerp(1, torso + waist, up * tr * top), kz = lerp(1, lerp(torso, 1, 0.4), up * tr * top); X = X * kx; Z = cz + (Z - cz) * kz;
      const b = G(y - ny - 0.005 * u, 0.13 * u) * ss(-0.03, 0.09, z - cz) * tr; Z += belly * b * Math.sqrt(Math.max(0, 1 - (x / (0.2 * u)) ** 2)); X += S * belly * 0.36 * G(y - ny, 0.12 * u) * ss(0.02, 0.12 * u, ax) * tr;
      if (bust) Z += bust * tr * ss(0, 0.07, z - cz) * (Math.exp(-(((ax - 0.078 * u) / (0.06 * u)) ** 2)) + 0.25 * G(x, 0.05 * u)) * (y < by ? G(y - by, 0.055 * u) : G(y - by, 0.095 * u));
    }
    const lg = ss(J.pelvis.y + 0.14 * u, J.pelvis.y - 0.02 * u, y) * tr;
    if (lg > 0) { const T = J.thigh_l, K = J.calf_l, F = J.foot_l, a = y > K.y ? [T, K, (T.y - y) / (T.y - K.y)] : [K, F, Math.min(1, (K.y - y) / (K.y - F.y))], lx = S * lerp(a[0].x, a[1].x, Math.max(0, a[2])), lz = lerp(a[0].z, a[1].z, Math.max(0, a[2])), dn = ss(J.pelvis.y - 0.02 * u, J.pelvis.y - 0.16 * u, y), foot = ss(F.y + 0.02, F.y + 0.1, y), k = lerp(1, lerp(limb, thigh, ss(K.y, T.y, y)), dn * foot); X = lx + (X - lx) * k; Z = lz + (Z - lz) * k; X += S * hip * 0.6 * ss(0.03, 0.13 * u, ax) * G(y - J.pelvis.y + 0.09 * u, 0.13 * u); Z -= hip * 0.35 * G(y - J.pelvis.y + 0.05 * u, 0.1 * u) * ss(0, -0.09, z - cz); }
    if (y > ny) X += shift(x); p.set(X, Y, Z); return p;
  };
  return { point, joint, girth: { arm: limb, leg: lerp(limb, thigh, 0.6) }, hand: f ? 0.9 : 1 + 0.03 * w, key: JSON.stringify([sex, w, build]) };
}
const geos = new WeakMap();
/** reshape the skinned body mesh and its skeleton in the rest pose (before the head, arms and clothes are fitted) */
export function shapeBody(root, model, bones, body, o) {
  root.updateMatrixWorld(true);   // (not updateWorldMatrix: the skinned mesh's own bind matrix has to follow)
  const inv = root.matrixWorld.clone().invert(), J = {}; for (const n in bones) J[n] = bones[n].getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
  const W = bodyWarp(o, J), g0 = body.geometry; let by = geos.get(g0); if (!by) geos.set(g0, (by = new Map())); let g = by.get(W.key + model.scale.x);
  const v = new THREE.Vector3(), M = body.matrixWorld, Mi = M.clone().invert(), R = root.matrixWorld;
  if (!g) { g = g0.clone(); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { body.getVertexPosition(i, v); v.applyMatrix4(M).applyMatrix4(inv); W.point(v); v.applyMatrix4(R).applyMatrix4(Mi); P.setXYZ(i, v.x, v.y, v.z); } P.needsUpdate = true; const N0 = g.attributes.normal && g.attributes.normal.clone(); g.computeVertexNormals(); weld(g); by.set(W.key + model.scale.x, g); }
  // the joints, parents first
  const order = []; model.traverse((b) => { if (b.isBone && J[b.name]) order.push(b); });
  for (const b of order) { const T = W.joint(J[b.name].clone()).applyMatrix4(R); b.parent.updateWorldMatrix(true, false); b.position.copy(b.parent.worldToLocal(T)); b.updateWorldMatrix(false, false); }
  root.updateWorldMatrix(true, true); body.geometry = g; const sk = new THREE.Skeleton(body.skeleton.bones); body.bind(sk, body.matrixWorld); body.updateMatrixWorld(true); g.computeBoundingSphere(); return W;
}
function weld(g) { const P = g.attributes.position, N = g.attributes.normal, m = new Map(), key = (i) => `${Math.round(P.getX(i) * 1e4)}_${Math.round(P.getY(i) * 1e4)}_${Math.round(P.getZ(i) * 1e4)}`; for (let i = 0; i < P.count; i++) { const k = key(i), a = m.get(k) || [0, 0, 0]; a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); m.set(k, a); } for (let i = 0; i < P.count; i++) { const a = m.get(key(i)), l = Math.hypot(...a) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } }
