// Arms for the mannequin men: a scanned arm (user-supplied, assets/people/arms/), shoulder to clenched fist, replaces
// the mannequin's own arms and hands. The scan was straightened along its centreline offline (tools: x = distance along
// the arm, y/z = offset from the centreline), so here it is laid along each man's arm bones in the bind (T) pose:
// wrist on the wrist, elbow on the elbow, its length stretched to the bones and its thickness to the mannequin arm's
// own thickness, slice by slice (so sleeves built for the mannequin still cover it). It is skinned with the weights of
// the mannequin arm surface it replaces, so it bends at shoulder, elbow and wrist exactly as the sleeves over it do;
// the fist rides the hand bone. The scan is a left arm, mirrored for the right. Its colour is the face's skin tone.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fitHands, unskin } from './hands.js';

const BASE = '/engine/assets/people/arms/';
const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
/** tuning: roll of the scan about the arm (radians, + turns the fist's knuckles from up toward the front), fist size
 *  relative to the forearm's length scale, how far the thickness is pulled under the mannequin's (sleeves cover it) */
export const ARMS = { roll: Math.PI / 2, fist: 0.9, fit: 0.9, mirror: false };
let cache = null;
async function source() {
  if (cache) return cache;
  const [g, LM] = await Promise.all([new GLTFLoader().loadAsync(BASE + 'male_arm.glb'), fetch(BASE + 'male_arm.json').then((r) => r.json())]);
  let mesh = null; g.scene.traverse((o) => { if (o.isMesh) mesh = o; });
  const geo = mesh.geometry.clone();
  // the baked colours were written as sRGB bytes: to linear, as three.js expects of vertex colours
  { const C = geo.attributes.color, c = new THREE.Color(), F = new Float32Array(C.count * 3);
    for (let i = 0; i < C.count; i++) { c.setRGB(C.getX(i), C.getY(i), C.getZ(i), THREE.SRGBColorSpace); F.set([c.r, c.g, c.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(F, 3)); }
  const prof = (S) => {                          // the scan's mean radius at S (m)
    const t = (S - LM.profileStart) / LM.profileStep, j = Math.floor(t), f = t - j, P = LM.profile;
    const a = P[Math.max(0, Math.min(P.length - 1, j))], b = P[Math.max(0, Math.min(P.length - 1, j + 1))];
    return (a ?? b ?? 0.03) * (1 - f) + (b ?? a ?? 0.03) * f;
  };
  cache = { geo, LM, prof };
  return cache;
}

const ARMBONE = (side) => new RegExp(`^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)(_twist)?\\w*_${side}$`);

/** fit both arms. body: the skinned 'body' mesh, in its rest pose, after wear() (sleeves are built from it) */
export async function fitArms(model, bones, body, { skinTint = 0xffffff } = {}) {
  const src = await source(), LM = src.LM;
  model.updateWorldMatrix(true, true);
  model.updateMatrixWorld(true);   // (also the skinned meshes' bindMatrixInverse, as the renderer has it: measured and fitted in that frame)
  const names = body.skeleton.bones.map((x) => x.name), bi = (nm) => names.indexOf(nm);
  const W = (nm) => bones[nm].getWorldPosition(new THREE.Vector3());
  const g0 = body.geometry, BP = g0.attributes.position, SI = g0.attributes.skinIndex, SW = g0.attributes.skinWeight;
  const nB = BP.count, wp = new Float32Array(nB * 3), dom = new Int16Array(nB), q = new THREE.Vector3();
  for (let i = 0; i < nB; i++) {
    body.getVertexPosition(i, q); q.applyMatrix4(body.matrixWorld); q.toArray(wp, i * 3);
    let b = 0, bw = -1; for (let k = 0; k < 4; k++) if (SW.getComponent(i, k) > bw) { bw = SW.getComponent(i, k); b = SI.getComponent(i, k); }
    dom[i] = b;
  }
  const ix = g0.index.array, toLocal = body.matrixWorld.clone().invert();
  const col = new THREE.Color(skinTint).multiplyScalar(0.92);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, color: col, roughness: 0.85 });
  const cuffs = {};
  const out = {}, dcut = new Float32Array(nB).fill(NaN), keys = [];
  for (const side of ['l', 'r']) {
    const re = ARMBONE(side);
    const Psh = W('upperarm_' + side), Pel = W('lowerarm_' + side), Pwr = W('hand_' + side);
    const A = Pwr.clone().sub(Psh).normalize();
    const hOf = (p) => p.clone().sub(Pwr).dot(A);                  // 0 at the wrist, − toward the shoulder
    const hEl = hOf(Pel), hSh = hOf(Psh);
    // frame across the arm: e1 up, e2 forward on the left arm (mirrored on the right)
    const mir = side === 'r';                                  // e2 flips on the right: a true mirror image
    const e1 = new THREE.Vector3(0, 1, 0).addScaledVector(A, -A.y).normalize();
    const e2 = new THREE.Vector3().crossVectors(A, e1).normalize(); if (side === 'r') e2.negate();
    // the mannequin arm, sliced every cm across A: true cross-sections of its triangles (centre, mean radius)
    const tris = [];
    for (let t = 0; t < ix.length; t += 3) {
      if (![ix[t], ix[t + 1], ix[t + 2]].some((v) => re.test(names[dom[v]]))) continue;
      tris.push(t);
    }
    const P3 = (v) => new THREE.Vector3(wp[v * 3], wp[v * 3 + 1], wp[v * 3 + 2]);
    const NS = Math.ceil((-hSh + 0.03) / 0.01) + 1, slices = [];
    for (let j = 0; j < NS; j++) {
      const h = 0.02 - j * 0.01, pts = [];
      for (const t of tris) {
        const T = [P3(ix[t]), P3(ix[t + 1]), P3(ix[t + 2])], D = T.map((p) => hOf(p) - h);
        for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) if ((D[a] < 0) !== (D[b] < 0)) pts.push(T[a].clone().lerp(T[b], D[a] / (D[a] - D[b])));
      }
      if (pts.length < 6) { slices.push(null); continue; }
      const c = pts.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
      const r = pts.reduce((s, p) => s + p.distanceTo(c), 0) / pts.length;
      slices.push({ h, c, r, pts });
    }
    // fill gaps, then smooth centres and radii along the arm
    for (let j = 0; j < NS; j++) if (!slices[j]) {
      let k = -1; for (let d = 1; d < NS && k < 0; d++) k = slices[j - d] ? j - d : slices[j + d] ? j + d : -1;
      const s0 = slices[k] || { c: Pwr.clone(), r: 0.03 }; slices[j] = { h: 0.02 - j * 0.01, c: s0.c.clone().addScaledVector(A, (k - j) * 0.01), r: s0.r };
    }
    for (let pass = 0; pass < 2; pass++) {
      const C = slices.map((x) => x.c.clone()), R = slices.map((x) => x.r);
      for (let j = 1; j < NS - 1; j++) { slices[j].c = C[j - 1].clone().add(C[j]).add(C[j]).add(C[j + 1]).multiplyScalar(0.25); slices[j].r = (R[j - 1] + 2 * R[j] + R[j + 1]) / 4; }
    }
    // up at the shoulder the cut picks up the chest: hold the radius from 4 cm inside the joint
    const jSh = Math.round((0.02 - (hSh + 0.04)) / 0.01);
    for (let j = jSh + 1; j < NS; j++) if (slices[jSh]) slices[j].r = Math.min(slices[j].r, slices[jSh].r);
    // the outline of each slice, angle by angle (24 bins round e1/e2): the scan is kept inside it, so it never
    // pokes through sleeves fitted to the mannequin arm, however its own cross-section differs
    const NA = 24;
    for (const sl of slices) {
      const sum = new Float32Array(NA), cnt = new Float32Array(NA);
      for (const p of sl.pts || []) {
        const d = p.clone().sub(sl.c), a = Math.atan2(d.dot(e2), d.dot(e1)), b = ((Math.round(a / (2 * Math.PI) * NA) % NA) + NA) % NA;
        sum[b] += Math.hypot(d.dot(e1), d.dot(e2)); cnt[b]++;
      }
      let ang = Array.from(sum, (x, b) => cnt[b] ? x / cnt[b] : null);
      if (ang.every((x) => x == null)) ang = ang.map(() => sl.r);
      for (let it = 0; it < NA && ang.some((x) => x == null); it++) ang = ang.map((x, b) => x ?? ang[(b + 1) % NA] ?? ang[(b + NA - 1) % NA]);
      for (let pass = 0; pass < 2; pass++) ang = ang.map((x, b) => (ang[(b + NA - 1) % NA] + 2 * x + ang[(b + 1) % NA]) / 4);
      sl.ang = ang; delete sl.pts;
    }
    for (let j = jSh + 1; j < NS; j++) if (slices[jSh]) slices[j].ang = slices[j].ang.map((x, b) => Math.min(x, slices[jSh].ang[b]));
    const outline = (h, a) => {
      const t = THREE.MathUtils.clamp((0.02 - h) / 0.01, 0, NS - 1), j0 = Math.floor(t), j1 = Math.min(NS - 1, j0 + 1), f = t - j0;
      const u = ((a / (2 * Math.PI) * NA) % NA + NA) % NA, b0 = Math.floor(u) % NA, b1 = (b0 + 1) % NA, g2 = u - Math.floor(u);
      const R = (sl) => sl.ang[b0] * (1 - g2) + sl.ang[b1] * g2;
      return R(slices[j0]) * (1 - f) + R(slices[j1]) * f;
    };
    // the join to the body: a plane across the middle of the upper arm (on a slice, whose outline is exact), where the
    // arm is a plain tube moved by the upper-arm bone alone, so the join stays closed in every pose (at the shoulder,
    // with its deltoid, armpit and blended weights, it can't); it is also where a t-shirt sleeve ends. The mannequin
    // keeps its shoulder and is clipped cleanly at the plane (cutArms); the scan meets it with that same outline
    // and the body's own skin colour, so shoulder and arm are one surface
    const jc = Math.round((0.02 - (hSh + 0.62 * (hEl - hSh))) / 0.01), hc = 0.02 - jc * 0.01;
    const dside = new Float32Array(nB).fill(NaN);     // this side's own (the right arm must not see the left's rim)
    { const q = new THREE.Vector3();
      for (let i = 0; i < nB; i++) {
        q.fromArray(wp, i * 3); const h = hOf(q); if (h < hc - 0.05) continue;
        const d = q.clone().sub(Psh); d.addScaledVector(A, -d.dot(A));
        if (d.length() < 0.16) dcut[i] = dside[i] = h - (hc + 0.006);   // the body laps 6 mm over the scan's edge
      } }
    keys.push(hc.toFixed(4));
    const at = (h) => {
      const t = THREE.MathUtils.clamp((0.02 - h) / 0.01, 0, NS - 1), j0 = Math.floor(t), j1 = Math.min(NS - 1, j0 + 1), f = t - j0;
      return { c: slices[j0].c.clone().lerp(slices[j1].c, f), r: slices[j0].r * (1 - f) + slices[j1].r * f };
    };
    // frame across the arm: e1 up, e2 forward on the left arm (mirrored on the right), turned by roll
    const cr = Math.cos(ARMS.roll), sr = Math.sin(ARMS.roll);
    // scan S → h: the forearm stretched to the bones, the upper arm at the same scale
    const kf = -hEl / (LM.elbow - LM.wrist);
    const hS = (S) => S < LM.wrist ? (LM.wrist - S) * kf * ARMS.fist : -(S - LM.wrist) * kf;
    const cWr = at(0);
    const radial = (S, h) => {
      const arm = THREE.MathUtils.clamp(at(Math.min(h, 0)).r * ARMS.fit / Math.max(src.prof(S), 1e-3), 0.55, 1.4);
      const fistS = kf * ARMS.fist;
      return THREE.MathUtils.lerp(arm, fistS, ss(LM.wrist + 0.012, LM.wrist - 0.012, S));
    };
    const g = src.geo.clone(), P = g.attributes.position, n = P.count;
    const CA = g.attributes.color, C0 = new THREE.Color(), NECK = new THREE.Color(0xc89e8c);   // = heads.js HEAD.neckColor (the body's skin)
    const pressed = new Uint8Array(n), radN = new Float32Array(n * 3);
    const pos = new Float32Array(n * 3), keepV = new Uint8Array(n), hv = new Float32Array(n), v = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i);
      const S = v.x, h = Math.max(hS(S), hc), s = radial(S, h);   // the last few mm before the join are pressed onto its plane
      let y = v.y, z = v.z; if (ARMS.mirror) z = -z;
      let yy = (y * cr - z * sr) * s, zz = (y * sr + z * cr) * s;
      if (h < 0.01) {                                   // soft limit: inside 90 % of the mannequin's outline
        const ang = Math.atan2(zz, yy), O = outline(Math.min(h, 0), ang), rr = Math.hypot(yy, zz), L = O * 0.9, k0 = L * 0.85;
        let r2 = rr;
        if (rr > k0) r2 = THREE.MathUtils.lerp(k0 + (L - k0) * Math.tanh((rr - k0) / (L - k0)), rr, ss(-0.005, 0.01, h));
        // toward the join, onto the mannequin's own outline: exactly on it at the plane
        const e = ss(hc + 0.06, hc + 0.004, h);
        if (e > 0) r2 = THREE.MathUtils.lerp(r2, O * 0.985, e);   // a hair under the body's lap
        if (rr > 1e-6) { yy *= r2 / rr; zz *= r2 / rr; }
        if (e > 0) { C0.fromBufferAttribute(CA, i).lerp(NECK, e); CA.setXYZ(i, C0.r, C0.g, C0.b); }
      }
      const c = h <= 0 ? at(h).c : cWr.c.clone().addScaledVector(A, h);
      p.copy(c).addScaledVector(e1, yy).addScaledVector(e2, zz);
      pos.set(p.toArray(), i * 3); hv[i] = h; keepV[i] = hS(S) > hc - 0.06 ? 1 : 0; pressed[i] = hS(S) <= hc + 0.0005 ? 1 : 0;
      { const r = p.clone().sub(at(hc).c); r.addScaledVector(A, -r.dot(A)).normalize().transformDirection(toLocal); radN.set(r.toArray(), i * 3); }
    }
    // weights: those of the nearest mannequin arm vertices (so scan and sleeves bend alike); the fist rides the hand
    const cand = [];
    for (let i = 0; i < nB; i++) { const b = dom[i]; if (re.test(names[b]) || /^clavicle_/.test(names[b]) && names[b].endsWith(side)) cand.push(i); }
    const iHand = bi('hand_' + side), handish = new RegExp(`^(thumb|index|middle|ring|pinky)\\w*_${side}$`);
    // the stump's rim: where the body's triangles cross the join plane, each point with its angle round the arm and
    // its interpolated skin weights. Scan vertices at and past the join take the rim's weights (by angle), so arm and
    // shoulder bend together and the join never opens
    const rim = [];
    { const cc = at(hc).c, seen = new Set();
      for (let t = 0; t < ix.length; t += 3) for (let e = 0; e < 3; e++) {
        const a = ix[t + e], b = ix[t + (e + 1) % 3], da = dside[a], db = dside[b];
        if (Number.isNaN(da) || Number.isNaN(db) || (da > 0) === (db > 0)) continue;
        const k2 = a < b ? a + ',' + b : b + ',' + a; if (seen.has(k2)) continue; seen.add(k2);
        const f = da / (da - db), q = new THREE.Vector3().fromArray(wp, a * 3).lerp(new THREE.Vector3().fromArray(wp, b * 3), f).sub(cc);
        const w = new Map();
        for (const [v2, fw] of [[a, 1 - f], [b, f]]) for (let c = 0; c < 4; c++) { const bw = SW.getComponent(v2, c); if (bw > 0) { const bb = SI.getComponent(v2, c); w.set(bb, (w.get(bb) || 0) + bw * fw); } }
        rim.push({ ang: Math.atan2(q.dot(e2), q.dot(e1)), w });
      }
      rim.sort((x, y) => x.ang - y.ang); }
    const rimW = (ang) => {                       // weights at an angle: the two nearest rim points, blended
      if (!rim.length) return null;
      let j = rim.findIndex((r) => r.ang >= ang); if (j < 0) j = 0;
      const B2 = rim[j], A2 = rim[(j - 1 + rim.length) % rim.length];
      let span = B2.ang - A2.ang; if (span <= 0) span += 2 * Math.PI;
      let off = ang - A2.ang; if (off < 0) off += 2 * Math.PI;
      const f = THREE.MathUtils.clamp(off / span, 0, 1), w = new Map();
      for (const [R, fw] of [[A2, 1 - f], [B2, f]]) for (const [bb, x] of R.w) w.set(bb, (w.get(bb) || 0) + x * fw);
      return w;
    };
    let si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      p.fromArray(pos, i * 3);
      const best = [[1e9, -1], [1e9, -1], [1e9, -1], [1e9, -1]];
      for (const k of cand) {
        const dx = wp[k * 3] - p.x, dy = wp[k * 3 + 1] - p.y, dz = wp[k * 3 + 2] - p.z, d = dx * dx + dy * dy + dz * dz;
        if (d < best[3][0]) { best[3] = [d, k]; best.sort((a, b) => a[0] - b[0]); }
      }
      const wts = new Map(), add = (b, w) => wts.set(b, (wts.get(b) || 0) + w);
      for (const [d, k] of best) {
        if (k < 0) continue; const w0 = 1 / (Math.sqrt(d) + 0.004);
        for (let c = 0; c < 4; c++) { const w = SW.getComponent(k, c); if (w > 0) { let b = SI.getComponent(k, c); if (handish.test(names[b])) b = iHand; add(b, w * w0); } }
      }
      const h = p.clone().sub(Pwr).dot(A), fistW = ss(-0.005, 0.025, h);
      let tot = 0; for (const w of wts.values()) tot += w;
      for (const [b, w] of wts) wts.set(b, (w / tot) * (1 - fistW));
      const jw = ss(hc + 0.05, hc + 0.008, h);       // near the join: the rim's own weights
      if (jw > 0) {
        const q = p.clone().sub(at(Math.max(h, hc)).c), rw = rimW(Math.atan2(q.dot(e2), q.dot(e1)));
        if (rw) {
          let rt = 0; for (const x of rw.values()) rt += x;
          for (const [b, w] of wts) wts.set(b, w * (1 - jw));
          for (const [b, x] of rw) add(b, (x / rt) * jw);
        }
      }
      add(iHand, fistW);
      const top = [...wts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((s2, e) => s2 + e[1], 0) || 1;
      for (let k = 0; k < 4; k++) { si[i * 4 + k] = top[k] ? top[k][0] : 0; sw[i * 4 + k] = top[k] ? top[k][1] / sum : 0; }
      p.applyMatrix4(toLocal); unskin(body, p, si, sw, i); P.setXYZ(i, p.x, p.y, p.z);
    }
    // the scanned forearm's cross-sections near the wrist, for the open hand's cuff to meet: per 1 cm slice its
    // centre, mean radius, radius in 24 bins round the arm, and skin weights (mean, per bin)
    { const F = Pwr.clone().sub(Pel).normalize(), sl = [], NB = 24;
      const u1 = e1.clone().addScaledVector(F, -e1.dot(F)).normalize(), u2 = new THREE.Vector3().crossVectors(F, u1);
      const angOf = (d) => Math.atan2(d.dot(u2), d.dot(u1)), binOf = (a2) => ((Math.floor((a2 + Math.PI) / (2 * Math.PI) * NB) % NB) + NB) % NB;
      for (let j = 0; j <= 10; j++) {
        const h0 = -j * 0.01, c = new THREE.Vector3(); const pts = [];
        for (let i = 0; i < n; i++) { p.fromArray(pos, i * 3); if (Math.abs(p.clone().sub(Pwr).dot(F) - h0) < 0.003) { c.add(p); pts.push([p.clone(), i]); } }
        if (pts.length < 8) { sl.push(null); continue; }
        c.multiplyScalar(1 / pts.length); c.addScaledVector(F, h0 - c.clone().sub(Pwr).dot(F));
        const rb = new Float32Array(NB), nb = new Float32Array(NB), wb = Array.from({ length: NB }, () => new Map());
        let r = 0;
        for (const [q2, i] of pts) {
          const d = q2.sub(c); d.addScaledVector(F, -d.dot(F)); const rr = d.length(), k = binOf(angOf(d));
          r += rr; rb[k] += rr; nb[k]++;
          for (let c2 = 0; c2 < 4; c2++) if (sw[i * 4 + c2] > 0) wb[k].set(si[i * 4 + c2], (wb[k].get(si[i * 4 + c2]) || 0) + sw[i * 4 + c2]);
        }
        r /= pts.length;
        for (let k = 0; k < NB; k++) if (nb[k]) { rb[k] /= nb[k]; for (const [bb, w] of wb[k]) wb[k].set(bb, w / nb[k]); }
        for (let pass = 0; pass < NB; pass++) for (let k = 0; k < NB; k++) if (!nb[k]) {      // empty bins: from a neighbour
          const o = nb[(k + 1) % NB] ? (k + 1) % NB : nb[(k + NB - 1) % NB] ? (k + NB - 1) % NB : -1;
          if (o >= 0) { rb[k] = rb[o]; wb[k] = wb[o]; nb[k] = -1; }
        }
        sl.push({ c, r, rb, wb });
      }
      const lerpW = (A2, B2, f) => { const w = new Map(); for (const [M, fw] of [[A2, 1 - f], [B2, f]]) for (const [bb, x] of M) w.set(bb, (w.get(bb) || 0) + x * fw); return w; };
      // at h (m from the wrist, negative up the arm): centre and mean radius; with a point q also the radius and
      // weights at q's angle round the arm
      cuffs[side] = (h, q) => { const t = THREE.MathUtils.clamp(-h / 0.01, 0, 10), j0 = Math.floor(t), j1 = Math.min(10, j0 + 1), f = t - j0;
        const a = sl[j0] || sl[j1], b = sl[j1] || sl[j0]; if (!a || !b) return null;
        const c = a.c.clone().lerp(b.c, f), o = { c, r: a.r * (1 - f) + b.r * f };
        if (q) {
          const x = (angOf(q.clone().sub(c)) + Math.PI) / (2 * Math.PI) * NB - 0.5, k0 = ((Math.floor(x) % NB) + NB) % NB, k1 = (k0 + 1) % NB, g2 = x - Math.floor(x);
          const R = (s2) => s2.rb[k0] * (1 - g2) + s2.rb[k1] * g2, W = (s2) => lerpW(s2.wb[k0], s2.wb[k1], g2);
          o.rA = R(a) * (1 - f) + R(b) * f; o.w = lerpW(W(a), W(b), f);
        }
        return o; };
    }
    { const gi = g.index.array, keep = [];
      for (let t = 0; t < gi.length; t += 3) if (keepV[gi[t]] && keepV[gi[t + 1]] && keepV[gi[t + 2]] && !(pressed[gi[t]] && pressed[gi[t + 1]] && pressed[gi[t + 2]])) keep.push(gi[t], gi[t + 1], gi[t + 2]);   // (flat in the join plane: dropped)
      // (laying the scan along the bones mirrors it: S runs up the arm, h down it, so the left arm turns its faces
      // back to front; the right arm, mirrored again, keeps them)
      // close the open shoulder end with a cap (seen inside a raised sleeve): a fan from the rim's centre
      const once = new Map();
      for (let t = 0; t < keep.length; t += 3) for (let e = 0; e < 3; e++) {
        const a = keep[t + e], b = keep[t + (e + 1) % 3], k = a < b ? a + ',' + b : b + ',' + a;
        if (once.has(k)) once.delete(k); else once.set(k, [a, b]);
      }
      const rim = [...once.values()];
      if (rim.length > 2 && ARMS.cap !== false) {
        const nv = n + 1, P2 = new Float32Array(nv * 3), cen = new THREE.Vector3(), cw = new Map();
        P2.set(P.array.subarray(0, n * 3));
        const vs = new Set(rim.flat());
        for (const i of vs) {
          cen.x += P.getX(i); cen.y += P.getY(i); cen.z += P.getZ(i);
          for (let k = 0; k < 4; k++) cw.set(si[i * 4 + k], (cw.get(si[i * 4 + k]) || 0) + sw[i * 4 + k]);
        }
        cen.multiplyScalar(1 / vs.size); P2.set(cen.toArray(), n * 3);
        const top = [...cw.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((s2, e) => s2 + e[1], 0);
        const si2 = new Uint16Array(nv * 4), sw2 = new Float32Array(nv * 4); si2.set(si); sw2.set(sw);
        top.forEach(([b, w], k) => { si2[n * 4 + k] = b; sw2[n * 4 + k] = w / sum; });
        const C = g.attributes.color, C2 = new Float32Array(nv * C.itemSize); C2.set(C.array.subarray(0, n * C.itemSize));
        for (let k = 0; k < C.itemSize; k++) C2[n * C.itemSize + k] = C.getComponent(rim[0][0], k);
        g.setAttribute('position', new THREE.BufferAttribute(P2, 3)); g.setAttribute('color', new THREE.BufferAttribute(C2, C.itemSize));
        for (const a of ['uv', 'uv1', 'normal']) if (g.attributes[a]) g.deleteAttribute(a);
        si = si2; sw = sw2;
        for (const [a, b] of rim) keep.push(b, a, n);   // the rim edge runs a→b in its face: reversed here, facing out
      }
      if (mir === ARMS.mirror) for (let t = 0; t < keep.length; t += 3) { const tmp = keep[t + 1]; keep[t + 1] = keep[t + 2]; keep[t + 2] = tmp; }
      g.setIndex(keep); }
    g.deleteAttribute('normal'); g.computeVertexNormals();
    { const NA = g.attributes.normal; for (let i = 0; i < n; i++) if (pressed[i]) NA.setXYZ(i, radN[i * 3], radN[i * 3 + 1], radN[i * 3 + 2]); }   // the join's edge: shaded as the tube it closes
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    // two meshes on one geometry: the arm, and the fist past the wrist (swapped for the open hand when asked)
    const all = g.index.array, armI = [], fistI = [], wristI = [];
    for (let t = 0; t < all.length; t += 3) {
      const a = all[t], b = all[t + 1], c = all[t + 2];
      const hm = ((a < n ? hv[a] : -1) + (b < n ? hv[b] : -1) + (c < n ? hv[c] : -1)) / 3;
      (hm > 0.012 ? fistI : hm > -0.03 ? wristI : armI).push(a, b, c);
    }
    const sub = (geo, index) => { const x = new THREE.BufferGeometry(); for (const k in geo.attributes) x.setAttribute(k, geo.attributes[k]); x.setIndex(index); return x; };
    const mk = (geo, material, name) => {
      const m = new THREE.SkinnedMesh(geo, material); m.name = name;
      m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale);
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
      body.parent.add(m); m.bind(body.skeleton, body.bindMatrix);
      return m;
    };
    const arm = mk(sub(g, armI), mat, 'arm_' + side), fist = mk(sub(g, fistI), mat, 'fist_' + side), wrist = mk(sub(g, wristI), mat, 'wrist_' + side);
    out[side] = { arm, fist, wrist };
  }
  // the open hands: the scanned hand (lib/hands.js), its fingers rigged, so point extends the index. Fitted while the
  // mannequin arm is still there (it measures the forearm), its cuff shaped to the scanned forearm's own cross-sections
  // (just over them) and lapping 1 cm over it; the forearm's last 3 cm hide with the fist; hidden until a pose asks for open hands
  const hands = await fitHands(model, bones, body, { skinTint, cutBody: false, cuff: cuffs, cuffFit: 1.006, cuffLen: 0.04, cuffBlend: [-0.004, -0.026] });
  for (const side of ['l', 'r']) { out[side].open = hands[side]; hands[side].visible = false; }
  cutArms(body, dcut, keys.join());
  /** open hands instead of fists: true / false for both, or 'l' / 'r' / ['l', 'r'] */
  out.setOpen = (which) => {
    for (const side of ['l', 'r']) {
      const o = which === true || which === side || (Array.isArray(which) && which.includes(side));
      out[side].open.visible = o; out[side].fist.visible = !o; out[side].wrist.visible = !o;   // the hand's cuff covers the last 3 cm
    }
  };
  return out;
}

// clip the mannequin's arms off at the join planes: triangles past a plane go, triangles across it are cut along it
// (new vertices on the plane, every attribute interpolated, skin weights blended), so the stump ends in a clean ring
// that the scan meets exactly. dcut: signed distance past the plane per vertex (NaN = away from the arms).
// Cached per geometry and plane positions.
const cuts = new WeakMap();
function cutArms(body, dcut, key) {
  const g = body.geometry;
  let byKey = cuts.get(g); if (!byKey) cuts.set(g, (byKey = new Map()));
  if (byKey.has(key)) { body.geometry = byKey.get(key); return; }
  const ix = g.index.array, A = g.attributes, n0 = A.position.count;
  const d = (v) => (Number.isNaN(dcut[v]) ? -1 : dcut[v]);
  const extra = [], edgeV = new Map();          // new vertices: [a, b, t]
  const onEdge = (a, b) => {
    const k = a < b ? a + ',' + b : b + ',' + a;
    if (!edgeV.has(k)) { const t = d(a) / (d(a) - d(b)); edgeV.set(k, n0 + extra.length); extra.push([a, b, t]); }
    return edgeV.get(k);
  };
  const keep = [];
  for (let t = 0; t < ix.length; t += 3) {
    const T = [ix[t], ix[t + 1], ix[t + 2]], out = T.map((v) => d(v) > 0);
    const no = out.filter(Boolean).length;
    if (no === 0) { keep.push(...T); continue; }
    if (no === 3) continue;
    // walk the triangle, keeping the inside part (a triangle or a quad)
    const poly = [];
    for (let e = 0; e < 3; e++) {
      const a = T[e], b = T[(e + 1) % 3];
      if (!out[e]) poly.push(a);
      if (out[e] !== out[(e + 1) % 3]) poly.push(onEdge(a, b));
    }
    for (let k = 1; k + 1 < poly.length; k++) keep.push(poly[0], poly[k], poly[k + 1]);
  }
  const c = new THREE.BufferGeometry(), N = n0 + extra.length;
  for (const name in A) {
    const src = A[name], sz = src.itemSize, arr = new src.array.constructor(N * sz);
    arr.set(src.array.subarray(0, n0 * sz));
    extra.forEach(([a, b, t], k) => {
      const o = (n0 + k) * sz;
      if (name === 'skinIndex' || name === 'skinWeight') return;
      for (let q = 0; q < sz; q++) arr[o + q] = src.array[a * sz + q] * (1 - t) + src.array[b * sz + q] * t;
    });
    c.setAttribute(name, new THREE.BufferAttribute(arr, sz, src.normalized));
  }
  if (A.skinIndex) {
    const SI = c.attributes.skinIndex, SW = c.attributes.skinWeight;
    extra.forEach(([a, b, t], k) => {
      const w = new Map();
      for (const [v, f] of [[a, 1 - t], [b, t]]) for (let q = 0; q < 4; q++) { const bw = A.skinWeight.getComponent(v, q); if (bw > 0) { const bi = A.skinIndex.getComponent(v, q); w.set(bi, (w.get(bi) || 0) + bw * f); } }
      const top = [...w.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((s2, e) => s2 + e[1], 0) || 1;
      for (let q = 0; q < 4; q++) { SI.setComponent(n0 + k, q, top[q] ? top[q][0] : 0); SW.setComponent(n0 + k, q, top[q] ? top[q][1] / sum : 0); }
    });
  }
  if (A.normal) { const NA = c.attributes.normal, v = new THREE.Vector3(); for (let k = n0; k < N; k++) { v.fromBufferAttribute(NA, k).normalize(); NA.setXYZ(k, v.x, v.y, v.z); } }
  c.setIndex(keep); c.morphAttributes = g.morphAttributes; c.groups = g.groups;
  byKey.set(key, c); cuts.set(c, byKey); body.geometry = c;
}
