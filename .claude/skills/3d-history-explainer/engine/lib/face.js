// A face that lives: blinking, eyes that turn, a jaw and lips that speak, brows that worry. Works on the textured
// head every man wears (lib/heads.js), whose eyeballs, eyelid edges and lips are real separate edges in the mesh.
// Nothing is baked: every channel moves the head's own vertices, and the brows and beard ride along.
//
//   const f = faceRig(src, toLocal, { head, brows, beard })       // heads.js does this
//   f.set({ blinkL, blinkR, wide, squint, jaw, smile, stretch, pucker, press, upper, browIn, browOut, browDown, eyeX, eyeY })
//
// Channels are 0..1 (smile, stretch: -1..1). eyeX / eyeY are radians: + = to the character's left / up.
// EXPRESSIONS and speech() below make channel sets; lib/life.js drives them over time.
const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const gauss = (dx, dy, dz, r) => Math.exp(-(dx * dx + dy * dy + dz * dz) / (r * r));

export const EYE = { x: 0.028, y: 0.2267, z: 0.0645, r: 0.0168 };
const HINGE = { y: 0.19, z: 0.0 }, CORNER = { x: 0.0255, y: 0.1602, z: 0.086 }, JAW = 0.30;

export const EXPRESSIONS = {
  calm: {},
  worried: { browIn: 0.85, browDown: 0.15, squint: 0.12, smile: -0.35, press: 0.35 },
  shocked: { browIn: 0.9, browOut: 1, wide: 1, jaw: 0.42, stretch: -0.1 },
  afraid: { browIn: 1, browOut: 0.5, wide: 0.8, jaw: 0.16, stretch: 0.45, smile: -0.2 },
  angry: { browDown: 1, squint: 0.35, press: 0.6, smile: -0.25 },
  effort: { browDown: 0.8, squint: 0.75, stretch: 0.55, jaw: 0.14, upper: 0.5 },
  focus: { browDown: 0.45, squint: 0.3, press: 0.25 },
  sad: { browIn: 0.8, smile: -0.6, wide: -0.15 },
  smile: { smile: 0.8, squint: 0.25, stretch: 0.45, browOut: 0.12 },
};
/** a blend of channel sets: mixFace([[EXPRESSIONS.worried, 0.7], [viseme, 1]]) adds them up */
export function mixFace(list) { const o = {}; for (const [e, k] of list) for (const c in e) o[c] = (o[c] || 0) + e[c] * k; return o; }

// ------------------------------------------------------------------ analysis of the head mesh (once)
let info = null;
function analyse(src) {
  if (info) return info;
  const P = src.geo.attributes.position, n = P.count, ix = src.geo.index.array;
  // weld uv seams, build the neighbour graph
  const id = new Int32Array(n), keys = new Map(), pts = [];
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 1e5)}_${Math.round(P.getY(i) * 1e5)}_${Math.round(P.getZ(i) * 1e5)}`; let v = keys.get(k); if (v === undefined) { v = pts.length; keys.set(k, v); pts.push([P.getX(i), P.getY(i), P.getZ(i)]); } id[i] = v; }
  const N = pts.length, adj = Array.from({ length: N }, () => new Set()), edges = new Map();
  for (let t = 0; t < ix.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = id[ix[t + k]], b = id[ix[t + (k + 1) % 3]]; if (a === b) continue; adj[a].add(b); adj[b].add(a);
    const e = a < b ? a * N + b : b * N + a; edges.set(e, (edges.get(e) || 0) + 1);
  }
  // pieces: 0 skin, ±1 the eyeballs
  const piece = new Int8Array(N), seen = new Uint8Array(N);
  for (let s = 0; s < N; s++) {
    if (seen[s]) continue; const st = [s], all = []; seen[s] = 1;
    while (st.length) { const v = st.pop(); all.push(v); for (const w of adj[v]) if (!seen[w]) { seen[w] = 1; st.push(w); } }
    let far = 0, sx = 0; for (const v of all) { sx += pts[v][0]; far = Math.max(far, Math.abs(Math.abs(pts[v][0]) - EYE.x)); }
    if (far < 0.02 && all.length > 50) for (const v of all) piece[v] = sx > 0 ? 1 : -1;
  }
  const rim = new Set(); for (const [e, c] of edges) if (c === 1) { rim.add(Math.floor(e / N)); rim.add(e % N); }
  // the mouth's edge, split into its upper and lower half between the two corners
  const mouth = [...rim].filter((v) => !piece[v] && Math.abs(pts[v][0]) < 0.024 && pts[v][1] > 0.155 && pts[v][1] < 0.168 && pts[v][2] > 0.08);
  const L = mouth.reduce((a, b) => (pts[b][0] > pts[a][0] ? b : a)), R = mouth.reduce((a, b) => (pts[b][0] < pts[a][0] ? b : a));
  const mid = (x) => pts[R][1] + (pts[L][1] - pts[R][1]) * (x - pts[R][0]) / (pts[L][0] - pts[R][0]);
  // walk the edge from corner to corner both ways, so upper and lower are true even where the lips overlap
  const rimAdj = new Map(mouth.map((v) => [v, [...adj[v]].filter((w) => rim.has(w) && edges.get(v < w ? v * N + w : w * N + v) === 1)]));
  const walk = (first) => { const path = [L]; let prev = L, cur = first; while (cur !== R && path.length < 200) { path.push(cur); const nx = (rimAdj.get(cur) || []).find((w) => w !== prev); if (nx === undefined) break; prev = cur; cur = nx; } path.push(R); return path; };
  const [wa, wb] = rimAdj.get(L).slice(0, 2).map(walk), my = (q) => q.reduce((s, v) => s + pts[v][1], 0) / q.length;
  const upper = my(wa) > my(wb) ? wa : wb, lower = upper === wa ? wb : wa;
  // distance along the skin from each half: which lip (and how firmly) a vertex belongs to
  const dist = (seeds) => {
    const d = new Float32Array(N).fill(1e3), B = 0.0004, buckets = []; const put = (v, x) => { d[v] = x; (buckets[Math.floor(x / B)] ||= []).push(v); };
    seeds.forEach((v) => put(v, 0));
    for (let k = 0; k < buckets.length; k++) for (let q = 0; q < (buckets[k]?.length || 0); q++) { const v = buckets[k][q]; if (Math.floor(d[v] / B) < k) continue; for (const w of adj[v]) { const x = d[v] + Math.hypot(pts[v][0] - pts[w][0], pts[v][1] - pts[w][1], pts[v][2] - pts[w][2]); if (x < d[w] - 1e-7 && x < 0.16) put(w, x); } }
    return d;
  };
  const dU = dist(upper), dL = dist(lower);
  // eyelid edges: elevation (about the eyeball's centre) of the upper and lower lid along x
  const lids = [1, -1].map((s) => {
    const e = [...rim].filter((v) => !piece[v] && Math.abs(pts[v][0] * s - 0.031) < 0.0145 && Math.abs(pts[v][1] - 0.226) < 0.0085 && pts[v][2] > 0.068);
    const el = (v) => Math.atan2(pts[v][1] - EYE.y, pts[v][2] - EYE.z), X = (v) => pts[v][0] * s;
    const xs = e.map(X), x0 = Math.min(...xs), x1 = Math.max(...xs), c0 = e[xs.indexOf(x0)], c1 = e[xs.indexOf(x1)];
    const line = (x) => el(c0) + (el(c1) - el(c0)) * (x - x0) / (x1 - x0);
    const curve = (up) => { const q = e.filter((v) => v === c0 || v === c1 || (el(v) > line(X(v))) === up).map((v) => [X(v), el(v)]).sort((a, b) => a[0] - b[0]); return (x) => { if (x <= q[0][0]) return q[0][1]; for (let k = 1; k < q.length; k++) if (x <= q[k][0]) { const [a, ea] = q[k - 1], [b, eb] = q[k]; return b - a < 1e-7 ? eb : ea + (eb - ea) * (x - a) / (b - a); } return q[q.length - 1][1]; }; };
    return { s, x0, x1, up: curve(true), lo: curve(false) };
  });
  // per-vertex weights, only for vertices that ever move
  const vs = [], W = [];
  for (let i = 0; i < n; i++) {
    const v = id[i], [x, y, z] = pts[v], w = { eye: piece[v] };
    if (!piece[v]) {
      if (z < -0.03 || y > 0.31 || y < 0.075) continue;
      const near = Math.min(dU[v], dL[v]) < 0.15;
      if (near) {
        const side = (dU[v] - dL[v]) / 0.017;                                    // <0 upper lip, >0 lower
        w.jaw = ss(-1, 1, side) * ss(-0.03, 0.035, z) * ss(0.088, 0.118, y) * ss(0.192, 0.165, y);
        w.up = side < 0 ? ss(0.02, 0.002, dU[v]) * ss(0.026, 0.012, Math.abs(x)) : 0;
        w.lo = side > 0 ? ss(0.02, 0.002, dL[v]) * ss(0.026, 0.012, Math.abs(x)) : 0;
        w.mouth = gauss(x * 0.8, y - 0.158, (z - 0.092) * 0.6, 0.024);
      }
      w.cl = gauss(x - CORNER.x, y - CORNER.y, (z - CORNER.z) * 0.5, 0.019); w.cr = gauss(x + CORNER.x, y - CORNER.y, (z - CORNER.z) * 0.5, 0.019);
      if (z > 0.05) { w.bi = gauss((Math.abs(x) - 0.017) * 0.8, (y - 0.25) * 0.9, 0, 0.017); w.bo = gauss((Math.abs(x) - 0.044) * 0.8, (y - 0.251) * 0.9, 0, 0.017); }
      const L2 = lids[x > 0 ? 0 : 1], ax = Math.abs(x), rho = Math.hypot(y - EYE.y, z - EYE.z), el = Math.atan2(y - EYE.y, z - EYE.z);
      if (rho < 0.036 && z > EYE.z - 0.004 && ax > L2.x0 - 0.002 && ax < L2.x1 + 0.004) {
        const u = L2.up(ax), l = L2.lo(ax), gap = Math.max(0, u - l), m = (u + l) / 2, fr = ss(0.032, 0.022, rho);
        if (el >= m) w.lu = gap * (el <= u ? 1 : ss(0.4, 0.0, el - u)) * fr; else w.ll = gap * (el >= l ? 1 : ss(0.5, 0, l - el)) * fr;
      }
      if (!(w.jaw > 0.002 || w.up || w.lo || w.mouth > 0.01 || w.cl > 0.01 || w.cr > 0.01 || w.bi > 0.01 || w.bo > 0.01 || w.lu || w.ll)) continue;
    }
    vs.push(i); W.push(w);
  }
  info = { vs, W, n, mouthLine: mid }; return info;
}

// ------------------------------------------------------------------ the rig of one man
/** parts: { head, brows, beard } skinned meshes whose geometry shares the head's vertex order */
export function faceRig(src, toLocal, parts, normals = null) {
  const { vs, W } = analyse(src), HP = src.geo.attributes.position, HN = normals || src.geo.attributes.normal, m = toLocal.elements;
  const k = Math.hypot(m[0], m[1], m[2]);
  const meshes = Object.values(parts).filter(Boolean).map((q) => ({ q, p0: q.geometry.attributes.position.array.slice(), n0: q.geometry.attributes.normal.array.slice() }));
  let last = '';
  const set = (c) => {
    const g = (n) => c[n] || 0, key = ['blinkL', 'blinkR', 'wide', 'squint', 'jaw', 'smile', 'stretch', 'pucker', 'press', 'upper', 'browIn', 'browOut', 'browDown', 'eyeX', 'eyeY'].map((n) => g(n).toFixed(4)).join();
    if (key === last) return; last = key;
    const jaw = Math.max(0, g('jaw')) * JAW, sm = g('smile'), st = g('stretch'), pk = g('pucker'), pr = g('press'), up = g('upper'), bi = g('browIn'), bo = g('browOut'), bd = g('browDown'), wide = g('wide'), sq = g('squint');
    const ey = -g('eyeY'), ex = g('eyeX'), ce = Math.cos(ey), se = Math.sin(ey), cx = Math.cos(ex), sx = Math.sin(ex);
    // the upper lid follows the eye when it looks up or down
    const lidL = Math.min(1, Math.max(-0.42, g('blinkL') - 0.5 * wide - 0.75 * g('eyeY') * (1 - g('blinkL')))), lidR = Math.min(1, Math.max(-0.42, g('blinkR') - 0.5 * wide - 0.75 * g('eyeY') * (1 - g('blinkR'))));
    for (let a = 0; a < vs.length; a++) {
      const i = vs[a], w = W[a], x0 = HP.getX(i), y0 = HP.getY(i), z0 = HP.getZ(i), nx = HN.getX(i), ny = HN.getY(i), nz = HN.getZ(i); let x = x0, y = y0, z = z0, nX = nx, nY = ny, nZ = nz;
      if (w.eye) {
        x -= w.eye * EYE.x; y -= EYE.y; z -= EYE.z;
        let y1 = y * ce - z * se, z1 = y * se + z * ce; y = y1 + EYE.y; const x1 = x * cx + z1 * sx; z = -x * sx + z1 * cx + EYE.z; x = x1 + w.eye * EYE.x;
        y1 = ny * ce - nz * se; z1 = ny * se + nz * ce; nY = y1; nX = nx * cx + z1 * sx; nZ = -nx * sx + z1 * cx;
      } else {
        if (w.jaw && jaw) { const t = jaw * w.jaw, cs = Math.cos(t), sn = Math.sin(t), dy = y - HINGE.y, dz = z - HINGE.z; y = HINGE.y + dy * cs - dz * sn; z = HINGE.z + dy * sn + dz * cs; nY = ny * cs - nz * sn; nZ = ny * sn + nz * cs; }
        if (w.cl > 0.01 || w.cr > 0.01) { const s = w.cl > w.cr ? 1 : -1, c2 = Math.max(w.cl, w.cr); x += s * c2 * (0.0055 * st + 0.002 * sm); y += c2 * 0.0062 * sm + c2 * 0.0; z -= c2 * 0.0035 * (Math.max(0, st) + 0.5 * Math.max(0, sm)); }
        if (w.mouth > 0.01 && pk) { x *= 1 - 0.34 * pk * w.mouth; z += 0.0075 * pk * w.mouth; }
        if (w.up) y += w.up * (0.0032 * up - 0.0006 - 0.0011 * pr); if (w.lo) { y += w.lo * (0.0011 + 0.0016 * pr - 0.001 * up); z -= w.lo * 0.0015 * pr; }
        if (w.bi || w.bo) { y += w.bi * (0.0068 * bi - 0.0062 * bd) + w.bo * (0.0062 * bo - 0.0028 * bd); if (w.bi && bd) x -= Math.sign(x) * w.bi * 0.0035 * bd; }
        const lk = w.lu ? w.lu * (x0 > 0 ? lidL : lidR) * 0.42 : w.ll ? -w.ll * (0.12 * Math.max(0, x0 > 0 ? lidL : lidR) + 0.32 * sq - 0.1 * wide) : 0;
        if (lk) { const cs = Math.cos(lk), sn = Math.sin(lk), dy = y - EYE.y, dz = z - EYE.z; y = EYE.y + dy * cs - dz * sn; z = EYE.z + dy * sn + dz * cs; if (w.lu) z += 0.0007 * Math.max(0, lidL); const n1 = nY * cs - nZ * sn; nZ = nY * sn + nZ * cs; nY = n1; }
      }
      const dx = x - x0, dy = y - y0, dz = z - z0, ex2 = m[0] * dx + m[4] * dy + m[8] * dz, ey2 = m[1] * dx + m[5] * dy + m[9] * dz, ez2 = m[2] * dx + m[6] * dy + m[10] * dz, j = i * 3;
      const q0 = (m[0] * nX + m[4] * nY + m[8] * nZ) / k, q1 = (m[1] * nX + m[5] * nY + m[9] * nZ) / k, q2 = (m[2] * nX + m[6] * nY + m[10] * nZ) / k;
      for (const e of meshes) { const A = e.q.geometry.attributes.position.array, B = e.q.geometry.attributes.normal.array; A[j] = e.p0[j] + ex2; A[j + 1] = e.p0[j + 1] + ey2; A[j + 2] = e.p0[j + 2] + ez2; if (e.q === parts.head) { B[j] = q0; B[j + 1] = q1; B[j + 2] = q2; } }
    }
    for (const e of meshes) { e.q.geometry.attributes.position.needsUpdate = true; if (e.q === parts.head) e.q.geometry.attributes.normal.needsUpdate = true; }
  };
  return { set };
}

// ------------------------------------------------------------------ speech
const VIS = { a: { jaw: 0.62 }, e: { jaw: 0.36, stretch: 0.45 }, i: { jaw: 0.22, stretch: 0.55, upper: 0.2 }, o: { jaw: 0.45, pucker: 0.6 }, u: { jaw: 0.22, pucker: 0.9 }, y: { jaw: 0.2, stretch: 0.5 }, m: { press: 1 }, b: { press: 1 }, p: { press: 1 }, f: { jaw: 0.08, upper: 0.55, press: 0.2 }, v: { jaw: 0.08, upper: 0.55, press: 0.2 }, w: { jaw: 0.12, pucker: 0.95 }, r: { jaw: 0.2, pucker: 0.4 }, l: { jaw: 0.3, upper: 0.2 }, s: { jaw: 0.08, stretch: 0.35, upper: 0.35 }, z: { jaw: 0.08, stretch: 0.35, upper: 0.35 }, c: { jaw: 0.14, stretch: 0.2 }, t: { jaw: 0.16, stretch: 0.15, upper: 0.2 }, d: { jaw: 0.18, upper: 0.15 }, n: { jaw: 0.16 }, k: { jaw: 0.26 }, g: { jaw: 0.26 }, h: { jaw: 0.32 }, j: { jaw: 0.16, pucker: 0.4 }, q: { jaw: 0.2, pucker: 0.6 }, x: { jaw: 0.12, stretch: 0.3 } };
const LEN = (ch) => ('aeiou'.includes(ch) ? 1.7 : ' '.includes(ch) ? 0.9 : ',.;:!?'.includes(ch) ? 3.2 : 1);
/** the mouth for spoken words: speech('Shots fired, shots fired', 1.0, 2.4) → (t) => channels. Sounds are spread over
 *  the time by their usual length, each one easing into the next, as lips really do (they never stop between sounds) */
export function speech(text, at, dur, { loud = 1 } = {}) {
  const ch = text.toLowerCase().replace(/th/g, 'd').replace(/sh|ch/g, 'j').replace(/oo/g, 'u').replace(/ee|ea/g, 'i').replace(/ck/g, 'k').replace(/(.)\1/g, '$1').replace(/e\b/g, '').replace(/[^a-z ,.;:!?]/g, '').split('');
  const tot = ch.reduce((s, c) => s + LEN(c), 0), keys = []; let u = at;
  for (const c of ch) { const l = LEN(c) * dur / tot; keys.push([u + l / 2, VIS[c] || {}, l]); u += l; }
  return (t) => {
    if (t < at - 0.12 || t > at + dur + 0.2) return {};
    const o = {}; let W = 0.02;
    for (const [c, v, l] of keys) { const w = Math.exp(-(((t - c) / (0.045 + l * 0.42)) ** 2)); if (w < 0.01) continue; W += w; for (const n in v) o[n] = (o[n] || 0) + v[n] * w; }
    for (const n in o) o[n] = o[n] / W * (n === 'jaw' ? loud : 1); return o;
  };
}
