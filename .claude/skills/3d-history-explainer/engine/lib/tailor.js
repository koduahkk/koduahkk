// Tailored clothes: cloth that hangs off the body instead of a coat of paint on it.
//
//   humans.human({ clothes: 'dress_suit' | 'police_shirt' | 'fatigues' | 'shirt_trousers' | …, live: true })
//   or a list: clothes: [['t_trousers', {color}], ['t_shirt', {color, pockets: true}], ['t_belt'], ['t_jacket', {color, lapel: 'notch'}], ['t_tie']]
//
// How a garment is made (bind space, so it follows every pose):
//   1. the part of the body it covers is lifted off, refined to ~6 mm triangles;
//   2. it is let out: sleeves and trouser legs become tubes round the bone, the body a barrel that falls straight from
//      the chest, then the cloth is relaxed so that it bridges hollows, never closer to the skin than its lining;
//   3. folds are pressed in where cloth folds: elbows, armpits, knees, the break over the shoes, the blouse over a belt;
//   4. it is cut on clean lines. Lapels, pockets, flaps, plackets, belts, patches are further layers cut from the same cloth.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t, G = (x, w) => Math.exp(-(x / w) * (x / w));
const table = (T, t) => { if (t <= T[0][0]) return T[0][1]; for (let k = 1; k < T.length; k++) if (t <= T[k][0]) { const [a, x] = T[k - 1], [b, y] = T[k]; return lerp(x, y, (t - a) / (b - a)); } return T[T.length - 1][1]; };
/** a fold: rounded ridge, sharp valley (0 … 1) */
const fold = (x) => 1 - Math.abs(Math.sin(x)) ** 0.75;
const TORSO = /^(pelvis|spine_0[123]|clavicle_[lr]|neck_01|Head)$/, ARM = /^(upperarm|lowerarm|hand)_[lr]$/, LEG = /^(thigh|calf|foot|ball)_[lr]$/;

/** measurements every cut uses, metres above the ground line of the bind pose */
export function measure(R) {
  const P = R.P, u = R.unit, M = { u, neck: P.neck_01.y - 0.012 * u, chest: P.spine_03.y, waist: P.spine_01.y + 0.0 * u, belt: P.spine_01.y - 0.035 * u, hip: P.pelvis.y - 0.10 * u, crotch: P.pelvis.y - 0.17 * u, knee: P.calf_l.y, ankle: P.foot_l.y, sh: P.upperarm_l.x, el: P.lowerarm_l.x, wr: P.hand_l.x, armY: P.upperarm_l.y };
  M.secChest = R.section(M.chest - 0.02 * u, 0.03 * u, TORSO); M.secHip = R.section(M.hip + 0.05 * u, 0.04 * u, /^(pelvis|thigh_[lr])$/); M.secWaist = R.section(M.belt, 0.025 * u, TORSO); return M;
}

const LET = {   // how far the cloth stands from the bone (m): sleeves by s (0 shoulder … 1 wrist), legs by s (0 hip … 1 ankle)
  shirt: { sleeve: [[0, 0.073], [0.3, 0.067], [0.5, 0.06], [0.85, 0.05], [0.97, 0.041], [1, 0.039]], chest: 1.03, waist: 0.98, lin: 0.006 },
  under: { sleeve: [[0, 0.05], [0.9, 0.044], [1, 0.043]], chest: 0.98, waist: 0.86, lin: 0.004 },
  jacket: { sleeve: [[0, 0.068], [0.3, 0.067], [0.5, 0.063], [0.85, 0.055], [1, 0.053]], chest: 1.09, waist: 1.0, hem: 1.1, over: 0.014, lin: 0.019 },
  fatigue: { sleeve: [[0, 0.073], [0.3, 0.074], [0.5, 0.072], [0.85, 0.062], [0.95, 0.052], [1, 0.05]], chest: 1.1, waist: 1.08, hem: 1.12, over: 0.024, lin: 0.014 },
  trousers: { leg: [[0, 0.098], [0.25, 0.092], [0.5, 0.079], [0.75, 0.074], [1, 0.077]], lin: 0.007 },
  boots: { leg: [[0, 0.09], [0.9, 0.06], [1, 0.05]], lin: 0.011 },
  combat: { leg: [[0, 0.106], [0.25, 0.1], [0.5, 0.093], [0.8, 0.088], [0.93, 0.072], [1, 0.055]], lin: 0.009 },
};

/** the folds of each kind of cloth: metres in or out along the normal */
function folds(kind, M, seed) {
  const u = M.u, r = (k) => Math.sin(seed * 12.9 + k * 78.2) * 3.1, wob = (p, f) => Math.sin(p.x * f / u + seed) * 0.5 + Math.sin(p.y * f * 1.3 / u + seed * 2) * 0.5 + Math.sin(p.z * f * 0.9 / u) * 0.5;
  const soft = kind === 'jacket' ? 0.6 : 1;
  return (p, z) => {
    const x = Math.abs(p.x), S = p.x > 0 ? 1 : -1; let d = 0;
    if (z.arm > 0.01) {
      const s = (x - M.sh) / (M.wr - M.sh), a = Math.atan2(p.z - z.az, p.y - z.ay), inn = 0.55 + 0.45 * Math.cos(a - 1.2), w = wob(p, 26) * 0.5;
      d += z.arm * soft * (0.0105 * G(s - 0.5, 0.13) * inn * fold(s * 27 + 0.9 * Math.sin(a + S * 0.6) + w + r(S)) + 0.006 * ss(0.62, 0.95, s) * (kind === 'jacket' ? 0.4 : 1) * fold(s * 34 + Math.sin(a * 2 + r(S + 3)) + w) + 0.006 * G(s - 0.1, 0.13) * fold(a * 1.6 + s * 14 + w + r(S + 5)));
    }
    if (z.leg > 0.01 && kind !== 'boots') {
      const s = (M.crotch + 0.08 * u - p.y) / (M.crotch + 0.08 * u - M.ankle), a = Math.atan2(p.x - z.lx, p.z - z.lz), w = wob(p, 21) * 0.5, sharp = kind === 'trousers' ? 0.75 : 1.25;
      d += z.leg * sharp * (0.009 * G(s - 0.5, 0.085) * (0.45 + 0.55 * Math.abs(Math.sin(a))) * fold(s * 38 + 0.8 * Math.cos(a) + w + r(S + 7)) + 0.0115 * ss(0.76, 0.98, s) * fold(s * 46 + 0.8 * Math.sin(a + r(S + 8)) + w) + 0.008 * G(s - 0.07, 0.09) * fold(a * 2.2 * S + s * 24 + w));
      if (kind === 'trousers') d += z.leg * 0.0065 * ss(0.06, 0.2, s) * (G(a, 0.16) + 0.8 * G(Math.abs(a) - Math.PI, 0.16));   // the pressed crease
    }
    if (z.torso > 0.01) {
      const a = Math.atan2(p.x, p.z - M.secChest.zc), w = wob(p, 17) * 0.5, pit = Math.hypot(x - M.sh * 0.93, p.y - (M.armY - 0.11 * u)) / u, pa = Math.atan2(p.y - (M.armY - 0.11 * u), M.sh * 0.95 - x);
      d += z.torso * soft * 0.0085 * ss(0.02, 0.06, pit) * G(pit, 0.17) * fold(pa * 4.2 + w + r(11));
      if (kind === 'shirt') d += z.torso * (0.008 * G((p.y - M.belt) / u - 0.035, 0.055) * fold(a * 7 + w * 1.6 + r(12)) + 0.005 * fold(a * 3.2 + p.y * 4 / u + w + r(13)) * ss(M.chest, M.waist, p.y));
      if (kind === 'fatigue') d += z.torso * (0.007 * fold(a * 3.4 + p.y * 5 / u + w * 1.4 + r(14)) * ss(M.chest + 0.05 * u, M.waist, p.y) + 0.005 * G((p.y - M.waist) / u, 0.08) * fold(p.y * 60 / u + a + w));
      if (kind === 'jacket') { const by = (p.y - M.waist - 0.03 * u) / u; if (p.z > M.secChest.zc) d += z.torso * 0.0055 * G(Math.hypot(x / u, by), 0.13) * ss(0.015, 0.05, x / u) * fold(Math.atan2(by, x / u) * 3.6 + w); d += z.torso * 0.004 * fold(a * 2.4 + w) * ss(M.waist, M.hip, p.y); }
    }
    return d * u * (kind === 'under' ? 0 : 1.55);
  };
}

/** the let-out, relaxed, folded cloth over part of the body: { p0 (skin, for cutting), p, n, w (weights), tris } */
const baseCache = new WeakMap();
function cloth(R, kind, seed = 1) {
  const g0 = R.body.geometry; let C = baseCache.get(g0); if (!C) baseCache.set(g0, (C = {})); if (C[kind + seed]) return { ...C[kind + seed], R };   // (the cloth is shared, the skeleton is his own)
  let gir = R.body; while (gir && !gir.userData.build) gir = gir.parent; gir = gir?.userData.build.girth || { arm: 1, leg: 1 };
  const M = measure(R), u = M.u, L = LET[kind], legs = !!L.leg, pos = g0.attributes.position, nor = g0.attributes.normal, si = g0.attributes.skinIndex, sw = g0.attributes.skinWeight, src = g0.index.array;
  // 1. weld and refine
  const map = new Map(), P = [], N = [], W = [], id = new Int32Array(R.n), nb = R.sk.bones.length, names = R.sk.bones.map((b) => b.name);
  for (let i = 0; i < R.n; i++) {
    const k = `${Math.round(pos.getX(i) / u * 2e4)}_${Math.round(pos.getY(i) / u * 2e4)}_${Math.round(pos.getZ(i) / u * 2e4)}`; let v = map.get(k);
    if (v === undefined) { v = P.length; map.set(k, v); P.push(V(pos.getX(i), pos.getY(i), pos.getZ(i))); N.push(V(0, 0, 0)); const w = new Map(); for (let q = 0; q < 4; q++) { const x = sw.getComponent(i, q); if (x > 0) w.set(si.getComponent(i, q), (w.get(si.getComponent(i, q)) || 0) + x); } W.push(w); }
    N[v].add(V(nor.getX(i), nor.getY(i), nor.getZ(i))); id[i] = v;
  }
  N.forEach((n) => n.normalize());
  const keepY0 = kind === 'boots' ? -1e9 : legs ? M.ankle - 0.03 * u : M.crotch - 0.1 * u, keepY1 = legs ? M.waist + 0.08 * u : 1e9, keep = P.map((p) => p.y > keepY0 && p.y < keepY1 && (!legs || Math.abs(p.x) < M.sh * 1.6) && Math.abs(p.x) < M.wr + 0.06 * u);
  let T = []; for (let t = 0; t < src.length; t += 3) { const a = id[src[t]], b = id[src[t + 1]], c = id[src[t + 2]]; if (a !== b && b !== c && a !== c && keep[a] && keep[b] && keep[c]) T.push(a, b, c); }
  for (let pass = 0; pass < 2; pass++) {
    const mid = new Map(), Q = [], m = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let v = mid.get(k); if (v === undefined) { v = P.length; mid.set(k, v); P.push(P[a].clone().add(P[b]).multiplyScalar(0.5)); N.push(N[a].clone().add(N[b]).normalize()); const w = new Map(); for (const [s, W0] of [[0.5, W[a]], [0.5, W[b]]]) for (const [i, x] of W0) w.set(i, (w.get(i) || 0) + x * s); W.push(w); } return v; };
    for (let t = 0; t < T.length; t += 3) { const [a, b, c] = [T[t], T[t + 1], T[t + 2]], ab = m(a, b), bc = m(b, c), ca = m(c, a); Q.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); } T = Q;
  }
  const used = new Uint8Array(P.length); T.forEach((v) => { used[v] = 1; });
  const n = P.length, adj = Array.from({ length: n }, () => []), ec = new Map();
  for (let t = 0; t < T.length; t += 3) for (let k = 0; k < 3; k++) { const a = T[t + k], b = T[t + (k + 1) % 3], e = a < b ? a * 1e6 + b : b * 1e6 + a; if (!ec.has(e)) { adj[a].push(b); adj[b].push(a); } ec.set(e, (ec.get(e) || 0) + 1); }
  const edge = new Uint8Array(n); for (const [e, c] of ec) if (c === 1) { edge[Math.floor(e / 1e6)] = 1; edge[e % 1e6] = 1; }
  // smooth skin normals and a smooth map of what part of the body each point belongs to
  for (let k = 0; k < 4; k++) { const N2 = N.map((q, i) => { if (!used[i]) return q; const s = q.clone(); for (const j of adj[i]) s.add(N[j]); return s.normalize(); }); for (let i = 0; i < n; i++) N[i] = N2[i]; }
  let Z = P.map((p, i) => { let a = 0, l = 0; for (const [b, x] of W[i]) { if (ARM.test(names[b])) a += x; if (LEG.test(names[b])) l += x; } return [a, l]; });
  // 2. let out: at least this far from the bone's axis
  const arm = (p) => { const S = p.x > 0 ? 'l' : 'r', A = R.P[`upperarm_${S}`], B = R.P[`lowerarm_${S}`], C2 = R.P[`hand_${S}`], x = Math.abs(p.x), t = x < Math.abs(B.x) ? (x - Math.abs(A.x)) / Math.abs(B.x - A.x) : 0, t2 = (x - Math.abs(B.x)) / Math.abs(C2.x - B.x); return x < Math.abs(B.x) ? [lerp(A.y, B.y, t), lerp(A.z, B.z, t)] : [lerp(B.y, C2.y, t2), lerp(B.z, C2.z, t2)]; };
  const leg = (p) => { const S = p.x > 0 ? 'l' : 'r', A = R.P[`thigh_${S}`], B = R.P[`calf_${S}`], C2 = R.P[`foot_${S}`], t = (A.y - p.y) / (A.y - B.y), t2 = (B.y - p.y) / (B.y - C2.y); return p.y > B.y ? [lerp(A.x, B.x, t), lerp(A.z, B.z, t)] : [lerp(B.x, C2.x, t2), lerp(B.z, C2.z, t2)]; };
  const zone = P.map((p, i) => { const [ay, az] = arm(p), [lx, lz] = leg(p); return { arm: legs ? 0 : ss(M.sh - 0.02 * u, M.sh + 0.09 * u, Math.abs(p.x)), leg: legs ? ss(M.crotch + 0.13 * u, M.crotch - 0.02 * u, p.y) * (kind === 'boots' ? ss(M.ankle + 0.01 * u, M.ankle + 0.06 * u, p.y) : 1) : 0, torso: legs ? 0 : 1 - ss(M.sh - 0.02 * u, M.sh + 0.04 * u, Math.abs(p.x)), ay, az, lx, lz }; });
  const X = P.map((p, i) => {
    const q = p.clone().addScaledVector(N[i], L.lin * u), z = zone[i];
    if (z.arm > 0) { const s = (Math.abs(p.x) - M.sh) / (M.wr - M.sh), dy = q.y - z.ay, dz = q.z - z.az, r = Math.hypot(dy, dz) || 1e-6, R1 = Math.max(r, table(L.sleeve, s) * u * gir.arm); const k = lerp(1, R1 / r, z.arm); q.y = z.ay + dy * k - (R1 - r) * 0.12 * z.arm; q.z = z.az + dz * k; }
    if (z.leg > 0) { const s = (M.crotch + 0.08 * u - p.y) / (M.crotch + 0.08 * u - M.ankle), dx = q.x - z.lx, dz = q.z - z.lz, r = Math.hypot(dx, dz) || 1e-6, k = lerp(1, Math.max(r, table(L.leg, s) * u * gir.leg) / r, z.leg); q.x = z.lx + dx * k; q.z = z.lz + dz * k; }
    if (z.torso > 0 && p.y < M.armY - 0.09 * u) {   // the body: a barrel from the chest down
      const t = ss(M.chest, M.belt, p.y), h = ss(M.waist, M.hip, p.y), zc = lerp(M.secChest.zc, M.secHip.zc, t), rx = lerp(lerp(M.secChest.x * 0.9, Math.max(M.secWaist.x, M.secChest.x * 0.8), t), M.secHip.x, h) * lerp(L.chest, lerp(L.waist, L.hem || L.waist, h), t), rz = lerp(lerp(M.secChest.zr * 0.93, Math.max(M.secWaist.zr, M.secChest.zr * 0.92), t), M.secHip.zr, h) * lerp(L.chest, lerp(L.waist, L.hem || L.waist, h), t);
      const dx = q.x, dz = q.z - zc, r = Math.hypot(dx / rx, dz / rz) || 1e-6; if (r < 1) { const k = lerp(1, 1 / r, z.torso * ss(M.armY - 0.09 * u, M.armY - 0.16 * u, p.y)); q.x = dx * k; q.z = zc + dz * k; }
      if (L.over && p.y < M.crotch + 0.24 * u) {   // clear of the trousers underneath
        const w = ss(M.crotch + 0.24 * u, M.crotch + 0.1 * u, p.y), dx = q.x - z.lx, dz = q.z - z.lz, r = Math.hypot(dx, dz) || 1e-6, R1 = Math.max(r, (0.1 + L.over) * u); q.x = z.lx + dx * lerp(1, R1 / r, w); q.z = z.lz + dz * lerp(1, R1 / r, w); }
      if (kind === 'shirt') { const y = (p.y - M.belt) / u, b = 0.02 * u * G(y - 0.075, 0.04) - 0.014 * u * ss(0.045, 0.005, y), l = Math.hypot(q.x, q.z - zc) || 1; q.x += q.x / l * b; q.z += (q.z - zc) / l * b; if (y < 0.12) q.y -= 0.006 * u * G(y - 0.04, 0.05); }
    }
    return q;
  });
  // relax: the cloth spans hollows; it may not come closer to the skin than the lining
  const relax = (times, min) => { const tmp = X.map((q) => q.clone()), d = V(0, 0, 0); for (let k = 0; k < times; k++) { for (let i = 0; i < n; i++) { if (!used[i] || edge[i]) continue; tmp[i].set(0, 0, 0); for (const j of adj[i]) tmp[i].add(X[j]); tmp[i].multiplyScalar(1 / adj[i].length).lerp(X[i], 0.35); const o = d.copy(tmp[i]).sub(P[i]).dot(N[i]); if (o < min) tmp[i].addScaledVector(N[i], min - o); } for (let i = 0; i < n; i++) if (used[i] && !edge[i]) X[i].copy(tmp[i]); } };
  relax(14, L.lin * u * 0.8);
  // 3. folds, along the cloth's own normal
  const norm = () => { const O = P.map(() => V(0, 0, 0)), a = V(0, 0, 0), b = V(0, 0, 0); for (let t = 0; t < T.length; t += 3) { const A = X[T[t]]; a.copy(X[T[t + 1]]).sub(A); b.copy(X[T[t + 2]]).sub(A).crossVectors(a, b.clone()); O[T[t]].add(b); O[T[t + 1]].add(b); O[T[t + 2]].add(b); } O.forEach((q) => q.normalize()); return O; };
  const F = folds(kind, M, seed), n1 = norm(); for (let i = 0; i < n; i++) if (used[i]) X[i].addScaledVector(n1[i], F(P[i], zone[i]));
  relax(1, L.lin * u * 0.6);
  // the weights spread over the cloth, so it bends in curves, not at a hinge
  for (let k = 0; k < 5; k++) { const W2 = W.map((w, i) => { if (!used[i]) return w; const o = new Map(); for (const [b, x] of w) o.set(b, x * 0.4); for (const j of adj[i]) for (const [b, x] of W[j]) o.set(b, (o.get(b) || 0) + 0.6 * x / adj[i].length); return o; }); for (let i = 0; i < n; i++) W[i] = W2[i]; }
  return (C[kind + seed] = { P0: P, X, N: norm(), W, T, M, R, kind });
}

/** cut a piece out of a cloth where field(p0) ≥ 0, lifted by `out` metres. uv(p0) → [u, v] for printed pieces */
function cut(B, field, color, { out = 0, rough = 0.95, uv, map, shade = 1, band = 0, mask = null, stiff = false } = {}) {
  const { P0, X, N, T, M, R } = B, W = stiff ? (B.WS ??= B.W.map((w) => { const o = new Map(), arm = ['upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r', 'clavicle_l', 'clavicle_r'].map((k) => R.idx[k]); let a = 0, b = 0; for (const [i, x] of w) if (arm.includes(i)) a += x; else { o.set(i, x); b += x; } if (a) o.set(R.idx.spine_03, (o.get(R.idx.spine_03) || 0) + a); return o; })) : B.W, n = P0.length, F = new Float32Array(n).fill(NaN), f = (i) => (Number.isNaN(F[i]) ? (F[i] = field(P0[i])) : F[i]);
  const p = [], nn = [], I = [], S = [], tri = [], U = [], ids = new Map(), d = out * M.u;
  const push = (x, q, m, w) => { p.push(x.x + m.x * d, x.y + m.y * d, x.z + m.z * d); nn.push(m.x, m.y, m.z); if (uv) U.push(...uv(q, x)); const e = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), s = e.reduce((a, b) => a + b[1], 0) || 1; for (let k = 0; k < 4; k++) { I.push(e[k]?.[0] ?? 0); S.push((e[k]?.[1] ?? 0) / s); } return p.length / 3 - 1; };
  const at = (i) => { let v = ids.get(i); if (v === undefined) ids.set(i, (v = push(X[i], P0[i], N[i], W[i]))); return v; }, em = new Map();
  const cross = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let v = em.get(k); if (v !== undefined) return v; const t = f(a) / (f(a) - f(b)), w = new Map(); for (const [i, x] of W[a]) w.set(i, x * (1 - t)); for (const [i, x] of W[b]) w.set(i, (w.get(i) || 0) + x * t); v = push(X[a].clone().lerp(X[b], t), P0[a].clone().lerp(P0[b], t), N[a].clone().lerp(N[b], t).normalize(), w); em.set(k, v); return v; };
  // band: only the strip within `band` metres of the edge (a seam), cut exactly even where it is finer than the triangles
  const bw = band * M.u, mixW = (A, Bw, t) => { const w = new Map(); for (const [i, x] of A) w.set(i, x * (1 - t)); for (const [i, x] of Bw) w.set(i, (w.get(i) || 0) + x * t); return w; };
  if (band) for (let t = 0; t < T.length; t += 3) {
    let q = [0, 1, 2].map((k) => ({ i: T[t + k], g: f(T[t + k]) })); if (q.every((v) => v.g < 0) || q.every((v) => v.g > bw) || (mask && mask(P0[T[t]]) < 0)) continue;
    q = q.map(({ i, g }) => ({ g, x: X[i], q: P0[i], m: N[i], w: W[i] }));
    for (const [sg, c] of [[1, 0], [-1, -bw]]) { const o = []; for (let k = 0; k < q.length; k++) { const A = q[k], C = q[(k + 1) % q.length], ga = A.g * sg - c, gc = C.g * sg - c; if (ga >= 0) o.push(A); if ((ga >= 0) !== (gc >= 0)) { const e = ga / (ga - gc); o.push({ g: A.g + (C.g - A.g) * e, x: A.x.clone().lerp(C.x, e), q: A.q, m: A.m.clone().lerp(C.m, e).normalize(), w: mixW(A.w, C.w, e) }); } } q = o; if (q.length < 3) break; }
    if (q.length < 3) continue; const v = q.map((z) => push(z.x, z.q, z.m, z.w)); for (let k = 1; k + 1 < v.length; k++) tri.push(v[0], v[k], v[k + 1]);
  }
  else for (let t = 0; t < T.length; t += 3) { const q = [T[t], T[t + 1], T[t + 2]], g = q.map(f); if (g[0] < 0 && g[1] < 0 && g[2] < 0) continue; const poly = []; for (let k = 0; k < 3; k++) { const a = k, b = (k + 1) % 3; if (g[a] >= 0) poly.push(at(q[a])); if ((g[a] >= 0) !== (g[b] >= 0)) poly.push(cross(q[a], q[b])); } for (let k = 1; k + 1 < poly.length; k++) tri.push(poly[0], poly[k], poly[k + 1]); }
  return tri.length ? skin(R, p, nn, I, S, tri, color, { rough, U: uv ? U : null, map, shade }) : null;
}
function skin(R, p, nn, I, S, tri, color, { rough = 0.95, U, map, side = THREE.DoubleSide } = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(tri); if (nn) g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); else g.computeVertexNormals(); if (U) g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(S, 4));
  const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ color, roughness: rough, side, map: map || null })), b = R.body; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.position.copy(b.position); m.quaternion.copy(b.quaternion); m.scale.copy(b.scale); b.parent.add(m); m.bind(R.sk, b.bindMatrix); return m;
}
/** a piece with its edge drawn: the seam line you see round a pocket, a lapel, a placket */
function sewn(B, field, color, o = {}) { return [cut(B, field, color, o), cut(B, field, tone(color, 0.3), { ...o, uv: null, map: null, band: o.line ?? 0.0016, out: (o.out || 0) + 0.0008 })]; }
/** something rigid pinned on the cloth: a badge, a pin. geo faces +z, sized in metres */
function pin(B, x, y, geo, color, out = 0.006) { const { R, M } = B, f = front(B, x, y), g = geo.clone(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), f.n), P = g.attributes.position, v = V(0, 0, 0), p = [], I = [], S = [], e = [...f.w].sort((a, b) => b[1] - a[1]).slice(0, 4), s = e.reduce((a, b) => a + b[1], 0); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).multiplyScalar(M.u).applyQuaternion(q).add(f.p).addScaledVector(f.n, out * M.u); p.push(v.x, v.y, v.z); for (let k = 0; k < 4; k++) { I.push(e[k]?.[0] ?? 0); S.push((e[k]?.[1] ?? 0) / s); } } return skin(R, p, null, I, S, g.index ? [...g.index.array] : [...Array(P.count).keys()], color, { rough: 0.35, U: g.attributes.uv ? [...g.attributes.uv.array] : null, map: geo.userData.map }); }
const shield = (w) => { const s = new THREE.Shape(); s.moveTo(0, w * 1.15); s.quadraticCurveTo(w * 0.45, w * 0.8, w * 0.95, w * 0.95); s.quadraticCurveTo(w * 0.8, w * 0.35, w, 0); s.quadraticCurveTo(w * 0.8, -w * 0.9, 0, -w * 1.25); s.quadraticCurveTo(-w * 0.8, -w * 0.9, -w, 0); s.quadraticCurveTo(-w * 0.8, w * 0.35, -w * 0.95, w * 0.95); s.quadraticCurveTo(-w * 0.45, w * 0.8, 0, w * 1.15); return new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 1 }); };
const tone = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
/** a rectangle on the front (or back) of the cloth: centre x, y, half sizes (m); r = how far the lower corners are cut */
const rect = (M, x, y, w, h, back = false, cutc = 0) => (p) => { const u = M.u; if ((p.z > M.secChest.zc) === back) return -1; const dx = Math.abs(p.x - x), dy = p.y - y; return Math.min(w * u - dx, h * u - Math.abs(dy), cutc ? (w + h - cutc) * u - dx - Math.max(0, -dy) : 1); };

// ------------------------------------------------------------------ the garments
/** the front surface of a cloth at x, y: a point on it, for buttons and ties */
function front(B, x, y) { let best = -1, bd = 1e9; const { P0, X, M } = B; for (let i = 0; i < P0.length; i++) { if (X[i].z < M.secChest.zc) continue; const d = (X[i].x - x) ** 2 + (X[i].y - y) ** 2; if (d < bd) { bd = d; best = i; } } return { p: X[best].clone(), n: B.N[best], w: B.W[best] }; }
function buttonRow(B, x, ys, color, out = 0.004, r = 0.0062) {
  const { R, M } = B, u = M.u, p = [], I = [], S = [], tri = [], N = [];
  for (const y of ys) { const f = front(B, x, y), z = f.n.clone(), ax = V(1, 0, 0).addScaledVector(z, -z.x).normalize(), ay = V(0, 0, 0).crossVectors(z, ax), e = [...f.w].sort((a, b) => b[1] - a[1]).slice(0, 4), s = e.reduce((a, b) => a + b[1], 0), o = p.length / 3, C = 12, put = (q) => { p.push(q.x, q.y, q.z); N.push(z.x, z.y, z.z); for (let k = 0; k < 4; k++) { I.push(e[k]?.[0] ?? 0); S.push((e[k]?.[1] ?? 0) / s); } }; put(f.p.clone().addScaledVector(z, (out + 0.0025) * u)); for (let k = 0; k < C; k++) { const a = k / C * 2 * Math.PI; put(f.p.clone().addScaledVector(z, (out + 0.0015) * u).addScaledVector(ax, Math.cos(a) * r * u).addScaledVector(ay, Math.sin(a) * r * u)); tri.push(o, o + 1 + k, o + 1 + (k + 1) % C); } }
  return skin(R, p, N, I, S, tri, color, { rough: 0.5 });
}
/** the neck of the man as he is (the textured head's, else the body's): radius by angle at height y, bind space */
function neckRing(R, y, NB = 48) {
  const src = []; R.body.parent.traverse((m) => { if (m.isSkinnedMesh && (m.name === 'head' || m === R.body)) src.push(m.geometry.attributes.position); }); const c = R.P.neck_01, u = R.unit, bins = new Array(NB).fill(0), zc = c.z + 0.012 * u;
  for (const A of src) for (let i = 0; i < A.count; i++) { if (Math.abs(A.getY(i) - y) > 0.012 * u) continue; const x = A.getX(i) - c.x, z = A.getZ(i) - zc, r = Math.hypot(x, z); if (r > 0.1 * u) continue; const b = ((Math.round(Math.atan2(x, z) / (2 * Math.PI) * NB) % NB) + NB) % NB; bins[b] = Math.max(bins[b], r); }
  for (let k = 0; k < NB; k++) for (let b = 0; b < NB; b++) if (!bins[b]) bins[b] = Math.max(bins[(b + 1) % NB], bins[(b + NB - 1) % NB]); let s = bins; for (let k = 0; k < 4; k++) s = s.map((_, b) => (s[(b + NB - 1) % NB] + s[b] * 2 + s[(b + 1) % NB]) / 4);
  return { r: (a) => { const t = ((a / (2 * Math.PI) * NB) % NB + NB) % NB, i = Math.floor(t); return lerp(s[i], s[(i + 1) % NB], t - i); }, zc, x: c.x };
}
/** a turned-down shirt collar with points. gap: half-angle of the opening at the front (0.06 buttoned, 0.45 open) */
function leafCollar(R, M, { color, gap = 0.07, drop = 0.045, point = 0.075, stand = 0.042, off = 0.008, slim = 0 }) {
  const u = R.unit, y0 = M.neck - 0.004 * u, y1 = y0 + stand * u, K = neckRing(R, y1), iN = R.idx.neck_01, iS = R.idx.spine_03, p = [], I = [], S = [], tri = [], NA = 60, rows = 9;
  for (let k = 0; k <= NA; k++) { const f = k / NA, a = lerp(gap, 2 * Math.PI - gap, f), b = Math.min(a, 2 * Math.PI - a), back = ss(0.5, 2.6, b), pt = ss(0.95, 0.12, b), rr = K.r(a) + off * u, ly = lerp(y0, y1 + 0.016 * u * back - 0.004 * u * (1 - back), lerp(0.42, 1, ss(0, 0.42, b - gap))), dp = (lerp(drop, 0.05, back) + (point - drop) * pt) * u, sweep = 0.34 * pt * (a < Math.PI ? 1 : -1);
    const prof = [[0.02 * ss(0.3, 0.8, b), y0 - 0.03 * u], [0.0, lerp(y0, ly, 0.5)], [0.001, ly - 0.003 * u], [0.004, ly], [0.0085, ly - 0.004 * u]]; for (let q = 1; q <= rows - 4; q++) { const t = q / (rows - 4); prof.push([(0.0085 + t * (0.009 + 0.017 * pt) + 0.003 * Math.sin(t * Math.PI)) * (1 - slim * 0.55 * ss(0.4, 0.9, b)), ly - 0.004 * u - dp * t]); }
    prof.forEach(([o, y], q) => { const t = Math.max(0, (q - 4) / (rows - 4)), aa = a + sweep * t, r = rr + o * u; p.push(K.x + Math.sin(aa) * r, y, K.zc + Math.cos(aa) * r); const wn = q === 0 ? 0 : q < 5 ? 0.3 : lerp(0.3, 0.12, t); I.push(iS, iN, 0, 0); S.push(1 - wn, wn, 0, 0); }); }
  const C = rows + 1; for (let k = 0; k < NA; k++) for (let q = 0; q < rows; q++) { const a = k * C + q; tri.push(a, a + 1, a + C, a + 1, a + C + 1, a + C); } return skin(R, p, null, I, S, tri, color);
}
const label = (txt, bg, fg, w = 512, h = 128) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'); q.fillStyle = bg; q.fillRect(0, 0, w, h); q.fillStyle = fg; q.font = `700 ${h * 0.72}px Oswald, sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(txt, w / 2, h * 0.54, w * 0.92); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.keep = true; t.anisotropy = 8; return t; };

export function t_shirt(R, { color = 0xd9dde0, sleeves = 'long', pockets = false, collar = 'button', tucked = true, epaulettes = false, tie = false, under = false, buttons = 0xb9b6ac, patch = null, badge = null, tape = null, seed = 1 } = {}) {
  const B = cloth(R, under ? 'under' : 'shirt', seed), M = B.M, u = M.u, cx = sleeves === 'short' ? lerp(M.sh, M.el, 0.72) : M.wr - 0.002 * u, hem = tucked ? M.belt - 0.006 * u : M.hip - 0.02 * u, O = [];
  // under a jacket only the front and the cuffs show
  const body = (p) => Math.min(M.neck + 0.012 * u - p.y, p.y - hem, cx - Math.abs(p.x)); O.push(cut(B, under ? (p) => Math.min(body(p), Math.max(Math.min(0.1 * u - Math.abs(p.x), p.z - M.secChest.zc), Math.abs(p.x) - lerp(M.el, M.wr, 0.7))) : body, color));
  O.push(...sewn(B, (p) => Math.min(0.0165 * u - Math.abs(p.x), p.z - M.secChest.zc, M.neck + 0.012 * u - p.y, p.y - hem), tone(color, 1.0), { out: 0.0022 }));   // the placket
  if (sleeves === 'long') for (const s of [1, -1]) O.push(...sewn(B, (p) => Math.min(M.wr + 0.004 * u - p.x * s, p.x * s - (M.wr - 0.062 * u)), color, { out: 0.003 })); else for (const s of [1, -1]) O.push(...sewn(B, (p) => Math.min(cx + 0.001 * u - p.x * s, p.x * s - (cx - 0.022 * u)), color, { out: 0.0025 }));
  if (!tie) { const ys = []; for (let y = M.neck - 0.045 * u; y > hem + 0.05 * u; y -= 0.082 * u) ys.push(y); O.push(buttonRow(B, 0, ys, buttons)); }
  if (pockets) for (const s of [1, -1]) { const x = s * 0.078 * u, y = M.chest + 0.012 * u; O.push(...sewn(B, rect(M, x, y - 0.02 * u, 0.052, 0.062, false, 0.018), color, { out: 0.003 }), ...sewn(B, rect(M, x, y + 0.034 * u, 0.055, 0.021, false, 0.01), tone(color, 0.93), { out: 0.0065 }), buttonRow(B, x, [y + 0.024 * u], buttons, 0.0068)); }
  if (epaulettes) for (const s of [1, -1]) O.push(...sewn(B, (p) => Math.min(0.021 * u - Math.abs(p.z - R.P.upperarm_l.z - 0.004 * u), p.x * s - 0.075 * u, M.sh + 0.012 * u - p.x * s, p.y - M.armY), tone(color, 0.92), { out: 0.0085 }));
  if (patch) for (const s of [1, -1]) O.push(...sewn(B, (p) => Math.min(0.036 * u - Math.hypot((p.x * s - M.sh - 0.075 * u) * 0.86, (p.z - R.P.upperarm_l.z)), p.y - M.armY + 0.022 * u), patch, { out: 0.0035 }), ...sewn(B, (p) => Math.min(0.027 * u - Math.hypot((p.x * s - M.sh - 0.075 * u) * 0.86, (p.z - R.P.upperarm_l.z)), p.y - M.armY + 0.022 * u), tone(patch, 0.45), { out: 0.005 }));
  if (badge) O.push(pin(B, 0.082 * u, M.chest + 0.1 * u, shield(0.021), tone(badge, 0.55), 0.004), pin(B, 0.082 * u, M.chest + 0.1 * u, shield(0.0175), badge, 0.0065));
  if (tape) { const g = new THREE.PlaneGeometry(0.098, 0.021); g.userData.map = label(tape, '#22262c', '#d8d2bf', 512, 110); O.push(pin(B, -0.08 * u, M.chest + 0.082 * u, g, 0xffffff, 0.008)); }
  if (collar) O.push(leafCollar(R, M, { color, gap: tie ? 0.17 : collar === 'button' ? 0.04 : 0.4, point: collar === 'open' ? 0.08 : 0.07, slim: under ? 1 : 0 }));
  if (collar === 'open') O.push(cut(B, (p) => Math.min(p.z - M.secChest.zc, M.neck + 0.03 * u - p.y, (p.y - M.neck + 0.05 * u) * 0.32 - Math.abs(p.x)), 0xd8a585, { out: 0.0034 })), O[O.length - 1] && (O[O.length - 1].name = 'body_v');
  return O;
}
/** a tie: a knot under the collar and a blade that lies on the shirt */
export function t_tie(R, { color = 0x7a2a30, stripe = null, under = false, seed = 1 } = {}) {
  const B = cloth(R, under ? 'under' : 'shirt', seed), M = B.M, u = M.u, ky = M.neck + 0.014 * u, K = neckRing(R, M.neck + 0.02 * u), p = [], I = [], S = [], tri = [], U = [], y1 = under ? M.belt + 0.09 * u : M.belt, N = 26, zk = K.zc + K.r(0) + 0.013 * u, lift = (under ? 0.0055 : 0.008) * u;
  const rows = []; for (let k = 0; k <= N; k++) { const t = k / N, y = lerp(ky, y1, t), w = t < 0.055 ? lerp(0.021, 0.0135, t / 0.055) : lerp(0.0135, 0.036, ss(0.05, 0.9, t)), f = front(B, 0, Math.min(y, M.neck - 0.03 * u)), z = t < 0.055 ? zk + 0.004 * u : Math.max(lerp(zk, f.p.z + lift, ss(0.03, 0.16, t)), y < M.neck - 0.03 * u ? f.p.z + lift : 0); rows.push({ y, w: w * u, z, e: f.w }); }
  rows.push({ ...rows[N], y: y1 - 0.034 * u, w: 0.0006 * u });
  rows.forEach((r, k) => { for (const c of [-1, -0.5, 0, 0.5, 1]) { p.push(c * r.w, r.y, r.z + (1 - c * c) * (k < 3 ? 0.009 : 0.0045) * u); U.push(c * r.w / (0.05 * u), r.y / (0.05 * u)); const e = [...r.e].sort((a, b) => b[1] - a[1]).slice(0, 4), s = e.reduce((a, b) => a + b[1], 0); for (let q = 0; q < 4; q++) { I.push(e[q]?.[0] ?? 0); S.push((e[q]?.[1] ?? 0) / s); } } });
  for (let k = 0; k < rows.length - 1; k++) for (let c = 0; c < 4; c++) { const a = k * 5 + c; tri.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
  let map = null; if (stripe != null) { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.fillStyle = `#${new THREE.Color(color).getHexString()}`; q.fillRect(0, 0, 64, 64); q.strokeStyle = `#${new THREE.Color(stripe).getHexString()}`; q.lineWidth = 9; for (const o of [-64, 0, 64]) { q.beginPath(); q.moveTo(o, 0); q.lineTo(o + 64, 64); q.stroke(); } map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.userData.keep = true; }
  // the knot: a small wedge, broad at the top, between the collar points
  const kp = [], kt = [], kU = [], kI = [], kS = [], yt = M.neck + 0.027 * u, yb = M.neck - 0.017 * u, C = 14, H = 7;
  for (let a = 0; a <= H; a++) for (let c = 0; c < C; c++) { const t = a / H, th = c / C * 2 * Math.PI, w = lerp(0.0185, 0.011, t) * (a === 0 || a === H ? 0.72 : 1) * u, d = lerp(0.011, 0.0095, t) * (a === 0 || a === H ? 0.55 : 1) * u, y = lerp(yt, yb, t); kp.push(Math.sin(th) * w, y, zk + 0.004 * u + (yt - y) * 0.12 + Math.cos(th) * d); kU.push(Math.sin(th) * w / (0.05 * u), y / (0.05 * u)); kI.push(R.idx.spine_03, R.idx.neck_01, 0, 0); kS.push(0.7, 0.3, 0, 0); }
  for (let a = 0; a < H; a++) for (let c = 0; c < C; c++) { const i = a * C + c, j = a * C + (c + 1) % C; kt.push(i, i + C, j, j, i + C, j + C); }
  return [skin(R, p, null, I, S, tri, map ? 0xffffff : color, { U, map, rough: 0.6 }), skin(R, kp, null, kI, kS, kt, map ? 0xffffff : color, { U: kU, map, rough: 0.6 })];
}
export function t_trousers(R, { color = 0x2e323b, combat = false, crease = true, bloused = false, seed = 1 } = {}) {
  const B = cloth(R, combat ? 'combat' : 'trousers', seed), M = B.M, u = M.u, hem = bloused ? M.ankle + 0.095 * u : M.ankle - 0.012 * u, O = [cut(B, (p) => Math.min(M.belt + 0.03 * u - p.y, p.y - hem), color)];
  O.push(...sewn(B, (p) => Math.min(M.belt + 0.03 * u - p.y, p.y - (M.belt - 0.012 * u)), tone(color, 0.94), { out: 0.0025 }));                 // the waistband
  O.push(...sewn(B, (p) => Math.min(p.x, 0.021 * u - p.x, p.z - M.secHip.zc, M.belt - 0.012 * u - p.y, p.y - (M.belt - 0.15 * u)), color, { out: 0.002 }));   // the fly
  for (const s of [1, -1]) {
    O.push(...sewn(B, (p) => { const x = p.x * s / u, y = (p.y - M.belt) / u; return p.z < M.secHip.zc - 0.01 * u ? -1 : Math.min(y + 0.17, -0.012 - y, (x - 0.112 - (y + 0.17) * -0.18) * 1) * u; }, tone(color, 0.96), { out: 0.0028 }));      // slant pockets
    if (combat) { const cy = lerp(M.crotch, M.knee, 0.55), side = (p) => { const L = lerp(R.P.thigh_l.x, R.P.calf_l.x, 0.5); return (p.x * s - L) - Math.abs(p.z - R.P.calf_l.z) * 0.25; }; O.push(...sewn(B, (p) => Math.min(side(p), 0.075 * u - Math.abs(p.z - R.P.calf_l.z), 0.085 * u - Math.abs(p.y - cy)), color, { out: 0.011 }), ...sewn(B, (p) => Math.min(side(p), 0.078 * u - Math.abs(p.z - R.P.calf_l.z), 0.025 * u - Math.abs(p.y - cy - 0.066 * u)), tone(color, 0.9), { out: 0.015 })); }
  }
  return O;
}
export function t_belt(R, { color = 0x1a1714, buckle = 0xb9b4a4, wide = 0.019, out = 0.017, on = 'trousers', seed = 1 } = {}) {
  const B = cloth(R, on, seed), M = B.M, u = M.u, y = M.belt + 0.008 * u; return [cut(B, (p) => wide * u - Math.abs(p.y - y), color, { out, rough: 0.5 }), ...sewn(B, (p) => Math.min((wide + 0.004) * u - Math.abs(p.y - y), 0.026 * u - Math.abs(p.x), p.z - M.secHip.zc), buckle, { out: out + 0.004, rough: 0.35 })];
}
/** a tailored jacket: lapels with a notch, breast and flap pockets, two buttons, cuffs, the fronts cut away at the hem */
export function t_jacket(R, { color = 0x2f3644, lapel = 'notch', buttons = 0x15161a, count = 2, vent = true, square = null, seed = 1 } = {}) {
  const B = cloth(R, 'jacket', seed), M = B.M, u = M.u, zc = M.secChest.zc, hem = M.hip - 0.05 * u, by = M.belt + 0.125 * u, top = M.neck - 0.002 * u, isF = (p) => p.z > zc;
  const vx = (y) => 0.004 * u + (y - by) / (top - by) * 0.056 * u;                                                   // half width of the opening at height y
  const F = (p) => { let f = Math.min(top - p.y, p.y - hem, M.wr - 0.018 * u - Math.abs(p.x)); if (isF(p)) { if (p.y > by) f = Math.min(f, Math.abs(p.x) - vx(p.y)); const c = (by - 0.12 * u - p.y) / u; if (c > 0) f = Math.min(f, Math.abs(p.x) - (0.9 * c * c + 0.12 * c) * u * 1.4); } return f; };
  const O = [...sewn(B, F, color, { rough: 0.9, line: 0.0014 })];
  const lap2 = (p) => Math.min(F(p), isF(p) ? 1 : -1, by + 0.008 * u - p.y, p.x + 0.014 * u, 0.1 * u - p.x);   // left front over right
  O.push(cut(B, lap2, color, { out: 0.0035 }), cut(B, (p) => p.x + 0.014 * u, tone(color, 0.3), { band: 0.0016, out: 0.0043, mask: (p) => Math.min(lap2(p) + 0.004 * u, 0.03 * u - Math.abs(p.x)) }));
  const ny = top - 0.075 * u, wide = (y) => (0.012 + 0.066 * ss(by - 0.005 * u, ny, y)) * u;
  for (const s of [1, -1]) {
    const lap = (p) => (!isF(p) || p.y < by - 0.004 * u ? -1 : Math.min(p.x * s - vx(p.y) + 0.001 * u, vx(p.y) + wide(p.y) - p.x * s, ny - p.y + (p.x * s - vx(p.y)) * 0.28));
    const col = (p) => (p.y < ny - 0.01 * u || !isF(p) ? -1 : Math.min(p.x * s - vx(p.y) + 0.001 * u, vx(p.y) + (0.047 + 0.0 * s) * u - p.x * s, p.y - ny - (p.x * s - vx(p.y)) * 0.42 - 0.003 * u, top + 0.004 * u - p.y));
    O.push(...sewn(B, lap, tone(color, 1.07), { out: 0.0065 }), ...sewn(B, col, tone(color, 1.0), { out: 0.009 }));
    O.push(...sewn(B, rect(M, s * 0.098 * u, M.hip + 0.075 * u, 0.066, 0.021, false, 0.004), tone(color, 0.97), { out: 0.0055 }));                                   // flap pockets
    for (let k = 0; k < 3; k++) O.push(...sewn(B, (p) => 0.0058 * u - Math.hypot(p.x * s - (M.wr - (0.036 + 0.017 * k) * u), p.y - R.P.lowerarm_l.y + 0.012 * u) - (p.z > R.P.lowerarm_l.z ? 1 : 0), buttons, { out: 0.003 }));
  }
  O.push(...sewn(B, (p) => { const x = (p.x - 0.09 * u) / u, y = (p.y - M.chest - 0.02 * u) / u - x * 0.12; return !isF(p) ? -1 : Math.min(0.046 - Math.abs(x), 0.0105 - Math.abs(y)); }, tone(color, 0.95), { out: 0.0045 }));
  if (square) O.push(cut(B, (p) => { const x = (p.x - 0.09 * u) / u, y = (p.y - M.chest - 0.04 * u) / u - x * 0.12; return !isF(p) ? -1 : Math.min(0.03 - Math.abs(x), 0.009 - Math.abs(y)); }, square, { out: 0.003 }));
  const ys = []; for (let k = 0; k < count; k++) ys.push(by - 0.012 * u - k * 0.1 * u); O.push(buttonRow(B, 0.006 * u, ys, buttons, 0.0045, 0.0085));
  // the collar round the back of the neck
  { const K = neckRing(R, M.neck + 0.016 * u), iN = R.idx.neck_01, iS = R.idx.spine_03, p = [], I = [], S = [], tri = [], NA = 52, A0 = 0.6, prof = [[0.0155, -0.012, 0], [0.0165, 0.018, 0.2], [0.021, 0.0265, 0.3], [0.0265, 0.021, 0.35], [0.036, 0.0, 0.6], [0.05, -0.024, 1]];
    for (let k = 0; k <= NA; k++) { const a = lerp(A0, 2 * Math.PI - A0, k / NA), b = Math.min(a, 2 * Math.PI - a), h = ss(A0, 1.75, b), lie = 1 - h; prof.forEach(([o, y, q]) => { const r = K.r(a) + (o + lie * 0.012 * q) * u; p.push(K.x + Math.sin(a) * r, M.neck + (lerp(y * 0.35 - 0.02 - 0.02 * q, y + 0.004, h)) * u, K.zc + Math.cos(a) * r); I.push(iS, iN, 0, 0); const w = 0.3 * h; S.push(1 - w, w, 0, 0); }); }
    const C = prof.length; for (let k = 0; k < NA; k++) for (let q = 0; q < C - 1; q++) { const a = k * C + q; tri.push(a, a + 1, a + C, a + 1, a + C + 1, a + C); } O.push(skin(R, p, null, I, S, tri, color)); }
  return O;
}
/** a field jacket: worn over the trousers, stand collar, slanted chest pockets, sleeve pockets, zip flap, cuffs */
export function t_field(R, { color = 0x5b5f49, tape = null, patch = null, seed = 1 } = {}) {
  const B = cloth(R, 'fatigue', seed), M = B.M, u = M.u, hem = M.hip - 0.045 * u, O = [cut(B, (p) => Math.min(M.neck + 0.006 * u - p.y, p.y - hem, M.wr - Math.abs(p.x)), color), cut(B, (p) => p.y - hem - 0.016 * u, tone(color, 0.5), { band: 0.0013, out: 0.001 })];
  O.push(...sewn(B, (p) => Math.min(0.024 * u - Math.abs(p.x), p.z - M.secChest.zc, M.neck + 0.006 * u - p.y, p.y - hem), color, { out: 0.004 }));
  for (const s of [1, -1]) {
    const inside = (w, h, cy) => (p) => { const x = (p.x * s - 0.09 * u) / u, y = (p.y - M.chest - cy * u) / u + x * 0.32; return p.z < M.secChest.zc ? -1 : Math.min(w - Math.abs(x), h - Math.abs(y)); };
    O.push(...sewn(B, inside(0.056, 0.066, 0.0), color, { out: 0.006 }), ...sewn(B, inside(0.059, 0.02, 0.055), tone(color, 0.92), { out: 0.0105 }));
    O.push(...sewn(B, (p) => Math.min(M.wr + 0.001 * u - p.x * s, p.x * s - (M.wr - 0.045 * u)), tone(color, 0.95), { out: 0.004 }));
    O.push(...sewn(B, (p) => Math.min(0.052 * u - Math.abs(p.z - R.P.upperarm_l.z), 0.066 * u - Math.abs(p.x * s - M.sh - 0.125 * u), p.y - M.armY), color, { out: 0.006 }), ...sewn(B, (p) => Math.min(0.054 * u - Math.abs(p.z - R.P.upperarm_l.z), 0.018 * u - Math.abs(p.x * s - M.sh - 0.07 * u), p.y - M.armY), tone(color, 0.92), { out: 0.01 }));
    if (patch) O.push(...sewn(B, (p) => Math.min(0.026 * u - Math.abs(p.z - R.P.upperarm_l.z), 0.026 * u - Math.abs(p.x * s - M.sh - 0.125 * u), p.y - M.armY), patch, { out: 0.0085 }));
  }
  if (tape) { const g = new THREE.PlaneGeometry(0.105, 0.021); g.userData.map = label(tape, `#${new THREE.Color(tone(color, 0.8)).getHexString()}`, '#1c1d18', 512, 104); O.push(pin(B, 0.085 * u, M.chest + 0.098 * u, g, 0xffffff, 0.0125)); }
  O.push(leafCollar(R, M, { color, gap: 0.2, drop: 0.04, point: 0.066, off: 0.012, stand: 0.034 })); return O;
}
/** a load vest over the shirt: panels front and back, shoulder straps, webbing, pouches, a printed name on both sides */
export function t_vest(R, { color = 0x3a4049, text = 'POLICE', ink = '#efece0', pouches = 0x444b55, seed = 1 } = {}) {
  const B = cloth(R, 'shirt', seed), M = B.M, u = M.u, zc = M.secChest.zc, lo = M.belt + 0.05 * u, top = M.neck - 0.05 * u, arm = M.chest + 0.05 * u;
  const F = (p) => { const x = Math.abs(p.x), scoop = p.z > zc ? 0.075 : 0.03, w = p.y > arm ? 0.128 * u - x - (p.y - arm) * 0.08 : 0.185 * u - x; return Math.min(p.y - lo, M.neck + 0.02 * u - p.y, w, Math.max(top - scoop * u * 0.4 - p.y, x - 0.062 * u)); };
  const O = [cut(B, F, tone(color, 0.6), { stiff: true, out: 0.007 }), cut(B, F, tone(color, 0.75), { stiff: true, out: 0.013 }), ...sewn(B, F, color, { stiff: true, out: 0.019, line: 0.0022 })];
  for (const back of [false, true]) {
    const y = M.chest + 0.035 * u, w = back ? 0.105 : 0.082, h = back ? 0.034 : 0.026, r = rect(M, 0, y, w, h, back); O.push(cut(B, r, 0xffffff, { stiff: true, out: 0.0225, map: label(text, '#23272e', ink, 512, back ? 166 : 162), uv: (p, x) => [((back ? -x.x : x.x) / (w * u) + 1) / 2, ((x.y - y) / (h * u) + 1) / 2] }));
    for (let k = 0; k < 3; k++) O.push(...sewn(B, rect(M, 0, M.chest - (0.035 + 0.042 * k) * u, 0.125, 0.0105, back), tone(color, 0.86), { stiff: true, out: 0.0215 }));
  }
  for (const [x, w] of [[-0.09, 0.034], [-0.01, 0.034], [0.07, 0.034]]) O.push(...sewn(B, rect(M, x * u, lo + 0.062 * u, w, 0.05), pouches, { stiff: true, out: 0.036, line: 0.0022 }), ...sewn(B, rect(M, x * u, lo + 0.097 * u, w + 0.002, 0.02), tone(pouches, 1.12), { stiff: true, out: 0.041, line: 0.002 }));
  return O;
}
/** laced boots: over the ankle, a sole and a heel */
export function t_boots(R, { color = 0x1d1a17, high = 0.16, sole = 0x0f0e0d } = {}) {
  const u = R.unit, A = R.body.geometry, P = A.attributes.position; let lo = 1e9; for (let i = 0; i < P.count; i++) lo = Math.min(lo, P.getY(i));
  const B = cloth(R, 'boots'), M = B.M, top = M.ankle + high * u;
  return [cut(B, (p) => top - p.y, color, { rough: 0.5 }), cut(B, (p) => Math.min(top - p.y, p.y - (top - 0.02 * u)), color, { out: 0.004, rough: 0.5 }), cut(B, (p) => lo + 0.026 * u - p.y, sole, { out: 0.006, rough: 0.9 })];
}
export const TAILOR = { t_shirt, t_tie, t_trousers, t_belt, t_jacket, t_field, t_vest, t_boots };
/** take away the skin that the clothes cover, so it can't come through when an arm goes up */
export function hideSkin(R, list) {
  const names = list.map(([n]) => n), up = list.some(([n, o = {}]) => /^t_(shirt|jacket|field)$/.test(n) && o.sleeves !== 'short'), low = names.includes('t_trousers'); if (!up && !low) return;
  const M = measure(R), u = M.u, g = R.body.geometry.clone(), P = g.attributes.position, I = g.index.array, out = [], cov = (i) => { const x = Math.abs(P.getX(i)), y = P.getY(i); return y > M.belt ? up && (y < M.neck - 0.045 * u || x > 0.05 * u || (y < M.neck + 0.05 * u && P.getZ(i) < R.P.neck_01.z + 0.035 * u)) && x < M.wr - 0.03 * u : low && y > M.ankle + 0.07 * u && x < 0.3 * u; };
  for (let t = 0; t < I.length; t += 3) if (!(cov(I[t]) && cov(I[t + 1]) && cov(I[t + 2])) && !(up && [0, 1, 2].some((k) => P.getY(I[t + k]) > M.chest && P.getZ(I[t + k]) < R.P.neck_01.z + 0.01 * u && Math.abs(P.getX(I[t + k])) < M.sh))) out.push(I[t], I[t + 1], I[t + 2]); g.setIndex(out); g.clearGroups(); R.body.geometry = g;
}
/** ready outfits: humans.human({ clothes: 'dress_suit', colours: { t_jacket, t_trousers, t_tie, t_shirt } }) */
export const OUTFIT = {
  dress_suit: [['t_trousers', { color: 0x4a5464 }], ['t_shirt', { color: 0xdfe3e6, under: true, tie: true }], ['t_tie', { color: 0x7e2a32, stripe: 0xb58a4a, under: true }], ['t_jacket', { color: 0x4c5668 }]],
  shirt_trousers: [['t_trousers', { color: 0x565c66 }], ['t_shirt', { color: 0x93a7b8, collar: 'open' }], ['t_belt', {}]],
  shirt_tie: [['t_trousers', { color: 0x3c4048 }], ['t_shirt', { color: 0xd9dee2, tie: true }], ['t_tie', { color: 0x2f4468 }], ['t_belt', {}]],
  police_shirt: [['t_trousers', { color: 0x46536f }], ['t_shirt', { color: 0x5c7096, pockets: true, epaulettes: true, patch: 0xc9a13c, badge: 0xd9b23c, buttons: 0xcaa24a, collar: 'open' }], ['t_belt', { color: 0x15161a, wide: 0.027, out: 0.019 }]],
  police_vest: [['t_trousers', { color: 0x46536f }], ['t_shirt', { color: 0x56698f, epaulettes: true, patch: 0xc9a13c, buttons: 0xcaa24a, collar: 'open' }], ['t_vest', {}], ['t_belt', { color: 0x15161a, wide: 0.027, out: 0.019 }], ['t_boots', { color: 0x2b2a2c }]],
  fatigues: [['t_trousers', { color: 0x5f634c, combat: true, bloused: true }], ['t_field', { color: 0x666a52, tape: 'U.S. ARMY' }], ['t_boots', { color: 0x5a4833 }]],
};
