// Open hands for the mannequin men (lib/arms.js shows them in place of the scanned fists in poses that ask for open
// hands, e.g. point): a scanned hand (user-supplied, assets/people/hands/), vertex-coloured. Each hand is fitted to the skeleton: placed on the wrist, every finger bent onto its bone chain
// and sized to it, the bit of forearm it carries straightened along the arm and tapered into it (like the neck), and
// skinned to the forearm, hand and finger bones, so grips and gestures work as before. The left scan is mirrored for
// the right hand. Its skin is baked to the arm scan's colours (tools/hand_bake.py), and both take skinTint, so arm
// and hand read as one skin.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = '/engine/assets/people/hands/';
const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
let cache = null;
async function source() {
  if (cache) return cache;
  const [g, LM] = await Promise.all([new GLTFLoader().loadAsync(BASE + 'male_hand.glb'), fetch(BASE + 'male_hand.json').then((r) => r.json())]);
  let mesh = null; g.scene.traverse((o) => { if (o.isMesh) mesh = o; });
  g.scene.updateWorldMatrix(true, true);
  const geo = mesh.geometry.clone(); geo.applyMatrix4(mesh.matrixWorld);
  if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
  // skin: vertex colours baked and recoloured exactly like the arm scan (tools/hand_bake.py); sRGB bytes → linear
  { const C = geo.attributes.color, c = new THREE.Color(), F = new Float32Array(C.count * 3);
    for (let i = 0; i < C.count; i++) { c.setRGB(C.getX(i), C.getY(i), C.getZ(i), THREE.SRGBColorSpace); F.set([c.r, c.g, c.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(F, 3)); }
  for (const a of ['uv', 'uv1']) if (geo.attributes[a]) geo.deleteAttribute(a);
  // which finger each vertex belongs to (nearest centreline) and how far past the knuckle it is (model units)
  const P = geo.attributes.position, n = P.count, lab = new Int8Array(n), along = new Float32Array(n);
  const dist5 = new Float32Array(n * 5), along5 = new Float32Array(n * 5);
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i); let best = 1e9;
    FINGERS.forEach((f, fi) => {
      const pts = LM[f];
      let acc = 0; dist5[i * 5 + fi] = 1e9;
      for (let k = 0; k < pts.length - 1; k++) {
        a.fromArray(pts[k]); b.fromArray(pts[k + 1]); d.subVectors(b, a); const L = d.length();
        const t = THREE.MathUtils.clamp(v.clone().sub(a).dot(d) / (L * L), k === 0 ? -1 : 0, 1);
        const dist = v.distanceTo(a.clone().addScaledVector(d, t));
        if (dist < best) { best = dist; lab[i] = fi; along[i] = acc + t * L; }
        if (dist < dist5[i * 5 + fi]) { dist5[i * 5 + fi] = dist; along5[i * 5 + fi] = acc + t * L; }
        acc += L;
      }
    });
  }
  // the landmark lines run along the back of the fingers: each point is re-centred on the finger's own cross-section
  // there (the mean of that finger's vertices in a thin slab across it), so the joints sit inside the finger and it
  // bends about its middle rather than about its skin
  const LMc = { ...LM };
  for (const [fi, f] of FINGERS.entries()) {
    const pts = LM[f].map((p) => new THREE.Vector3().fromArray(p));
    LMc[f] = pts.map((c, k) => {
      const dir = pts[Math.min(k + 1, pts.length - 1)].clone().sub(pts[Math.max(k - 1, 0)]).normalize();
      const m = new THREE.Vector3(); let cnt = 0;
      for (let i = 0; i < n; i++) {
        if (lab[i] !== fi) continue;
        v.fromBufferAttribute(P, i); d.subVectors(v, c);
        const ax = d.dot(dir); if (Math.abs(ax) > 0.006) continue;
        if (d.addScaledVector(dir, -ax).length() > 0.05) continue;
        m.add(v); cnt++;
      }
      if (cnt < 6) return c.toArray();
      m.multiplyScalar(1 / cnt); m.addScaledVector(dir, -m.clone().sub(c).dot(dir));   // keep it at this point along the finger
      return m.toArray();
    });
  }
  cache = { geo, LM: LMc, lab, along, dist5, along5 };
  return cache;
}

// remove the mannequin's own hands (triangles bound to hand / finger bones), cached per geometry
const cuts = new WeakMap();
function cutHands(body) {
  const g = body.geometry;
  if (cuts.has(g)) { body.geometry = cuts.get(g); return; }
  const names = body.skeleton.bones.map((x) => x.name), SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  const isHand = new Uint8Array(SI.count);
  for (let i = 0; i < SI.count; i++) {
    let bi = 0, bw = -1; for (let k = 0; k < 4; k++) if (SW.getComponent(i, k) > bw) { bw = SW.getComponent(i, k); bi = SI.getComponent(i, k); }
    isHand[i] = /^(hand|thumb|index|middle|ring|pinky)_/.test(names[bi]) ? 1 : 0;
  }
  const ix = g.index.array, keep = [];
  for (let t = 0; t < ix.length; t += 3) if (!(isHand[ix[t]] && isHand[ix[t + 1]] && isHand[ix[t + 2]])) keep.push(ix[t], ix[t + 1], ix[t + 2]);
  const c = g.clone(); c.setIndex(keep); cuts.set(g, c); cuts.set(c, c); body.geometry = c;
}

/** fit both hands. body: the skinned 'body' mesh (rest pose, world matrices up to date) */
export async function fitHands(model, bones, body, { skinTint = 0xffffff, cutBody = true, cuffFit = 1.01, cuff = null, cuffLen = 0.075, cuffEdge = -0.03, cuffBlend = [-0.01, -0.06] } = {}) {
  const src = await source();
  model.updateMatrixWorld(true);   // (the skinned meshes' own update: their bindMatrixInverse, as the renderer has it)
  const JB = 0.006;   // a finger joint's blend, each side of its plane (m)
  model.updateWorldMatrix(true, true);
  if (cutBody) cutHands(body);
  const names = body.skeleton.bones.map((x) => x.name), bi = (nm) => names.indexOf(nm);
  const W = (nm) => bones[nm].getWorldPosition(new THREE.Vector3());
  // (the hand renders a little yellower than the arm and face for the same mean texel: balanced here)
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color(skinTint).multiplyScalar(0.92), roughness: 0.85, side: THREE.DoubleSide });   // as the arm's (both sides: skin folded into a deep bend stays skin, not a hole)
  const out = {}, trims = [];
  for (const side of ['l', 'r']) {
    const mx = side === 'r' ? -1 : 1;                         // the scan is a left hand: mirror it for the right
    const M = (p) => new THREE.Vector3(p[0] * mx, p[1], p[2]);
    const LM = src.LM;
    // model frame: wrist, knuckle centre, across the knuckles (pinky → index)
    const Wm = M(LM.wrist), base = (f) => M(LM[f][0]), tip = (f) => M(LM[f][LM[f].length - 1]);
    const Km = ['index', 'middle', 'ring', 'pinky'].map(base).reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(0.25);
    // bone frame
    const Wb = W('hand_' + side), Kb = ['index', 'middle', 'ring', 'pinky'].map((f) => W(`${f}_01_${side}`)).reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(0.25);
    const frame = (o, k, x0, x1) => {
      const y = k.clone().sub(o).normalize(), x = x1.clone().sub(x0); x.addScaledVector(y, -x.dot(y)).normalize();
      return new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y));
    };
    const Rm = frame(Wm, Km, base('pinky'), base('index')), Rb = frame(Wb, Kb, W('pinky_01_' + side), W('index_01_' + side));
    const scale = Kb.distanceTo(Wb) / Km.distanceTo(Wm) * 0.92;   // the bone knuckles sit wide: a true-to-life palm
    // model → world (rest): S(p) = Wb + Rb · Rmᵀ · scale · (p − Wm)
    const R = Rb.clone().multiply(Rm.clone().transpose());
    const S = (p) => p.clone().sub(Wm).multiplyScalar(scale).applyMatrix4(R).add(Wb);
    const Yb = Kb.clone().sub(Wb).normalize();
    // per finger: the skeleton is fitted to the scan, not the scan to the skeleton. Its joints are laid along the
    // scanned finger's own centreline (knuckle to tip) in the mannequin chain's proportions, and the finger bones are
    // moved there below, so the scan keeps its shape exactly (no web folds) and bends at its own knuckles
    const fit = FINGERS.map((f) => {
      const J0 = [1, 2, 3].map((k) => W(`${f}_0${k}_${side}`)).concat([W(`${f}_04_leaf_${side}`)]);
      const L = [0, 1, 2].map((k) => J0[k + 1].distanceTo(J0[k])), Lt = L[0] + L[1] + L[2];
      const C = LM[f].map((p) => S(M(p))), cum = [0];
      for (let k = 1; k < C.length; k++) cum.push(cum[k - 1] + C[k].distanceTo(C[k - 1]));
      const at = (d) => { let k = 1; while (k < C.length - 1 && cum[k] < d) k++; const t = (d - cum[k - 1]) / Math.max(cum[k] - cum[k - 1], 1e-9); return C[k - 1].clone().lerp(C[k], THREE.MathUtils.clamp(t, 0, 1)); };
      // (the mannequin's phalanges are near equal; a real finger's run about 47 : 28 : 25 of its length from the
      // knuckle to the tip, the thumb's 36 : 36 : 28 from its root. Bent anywhere else, the scan creases mid-bone)
      const R = f === 'thumb' ? [0.36, 0.36, 0.28] : [0.47, 0.28, 0.25];
      const Ls = cum[cum.length - 1], J = [0, R[0], R[0] + R[1], 1].map((x) => at(x * Ls));
      return { J, bones: [1, 2, 3].map((k) => bi(`${f}_0${k}_${side}`)), names: [1, 2, 3].map((k) => `${f}_0${k}_${side}`).concat([`${f}_04_leaf_${side}`]) };
    });
    // the scan's bit of forearm: straightened onto the mannequin's forearm axis
    const foreB = Wb.clone().sub(W('lowerarm_' + side)).normalize();
    const foreM = Wb.clone().sub(S(M(LM.forearm))).normalize();
    const iHand = bi('hand_' + side), iFore = bi('lowerarm_' + side);
    // the mannequin forearm, slice by slice (1 cm) up from the wrist: true cross-sections (its triangles cut by
    // each plane), so a coarse mesh still gives the right centre and mean radius
    const slices = (() => {
      const BP = body.geometry.attributes.position, ix = body.geometry.index.array, q = new THREE.Vector3();
      const wp = new Map(), get = (i) => { if (!wp.has(i)) { body.getVertexPosition(i, q); wp.set(i, q.clone().applyMatrix4(body.matrixWorld)); } return wp.get(i); };
      const near = []; for (let t = 0; t < ix.length; t += 3) { const a2 = get(ix[t]); if (a2.distanceTo(Wb) < 0.2) near.push(t); }
      return Array.from({ length: 14 }, (_, j) => {
        const h = -j * 0.01, pts = [];
        for (const t of near) {
          const T = [get(ix[t]), get(ix[t + 1]), get(ix[t + 2])], D = T.map((p2) => p2.clone().sub(Wb).dot(foreB) - h);
          for (const [a2, b2] of [[0, 1], [1, 2], [2, 0]]) if ((D[a2] < 0) !== (D[b2] < 0)) {
            const x = T[a2].clone().lerp(T[b2], D[a2] / (D[a2] - D[b2]));
            const off = x.clone().sub(Wb); off.addScaledVector(foreB, -off.dot(foreB));
            if (off.length() < 0.07) pts.push(x);
          }
        }
        if (pts.length < 6) return null;
        const c = pts.reduce((a2, p2) => a2.add(p2), new THREE.Vector3()).multiplyScalar(1 / pts.length);
        const r = pts.reduce((a2, p2) => a2 + p2.distanceTo(c), 0) / pts.length;
        return { c, r };
      });
    })();
    // the mannequin forearm's own axis (through its slice centres, pointing to the hand): the scan's bit of forearm
    // is straightened onto it, which is a few degrees and up to 3 cm off the bone line
    const armAxis = (() => {
      const ok = slices.map((x, j) => x && [j, x.c]).filter(Boolean);
      if (ok.length < 3) return foreB.clone();
      const lo = ok.slice(0, Math.ceil(ok.length / 2)), hi = ok.slice(Math.floor(ok.length / 2));
      const m = (L) => L.reduce((a2, [, c]) => a2.add(c), new THREE.Vector3()).multiplyScalar(1 / L.length);
      return m(lo).sub(m(hi)).normalize();
    })();
    const qf = new THREE.Quaternion().setFromUnitVectors(foreM, armAxis);
    const sliceAt = (h) => cuff ? cuff[side](h) : sliceAtBody(h);   // the arm to meet: given (arms.js), else the mannequin's
    const sliceAtBody = (h) => {
      const t = THREE.MathUtils.clamp(-h / 0.01, 0, 13), j0 = Math.floor(t), j1 = Math.min(13, j0 + 1), f = t - j0;
      const A2 = slices[j0] || slices[j1], B2 = slices[j1] || slices[j0];
      if (!A2 || !B2) return null;
      return { c: A2.c.clone().lerp(B2.c, f), r: A2.r * (1 - f) + B2.r * f };
    };
    const g = src.geo.clone(), P = g.attributes.position, n = P.count;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const toLocal = body.matrixWorld.clone().invert();
    const wpos = new Float32Array(n * 3);
    const v = new THREE.Vector3(), r = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i); v.x *= mx;
      const p = S(v), f = src.lab[i];
      // forearm part: straightened onto the arm (the bridge to the mannequin's forearm is made below)
      const sW = p.clone().sub(Wb).dot(Yb);
      if (sW < 0.01) {
        const k = ss(0.01, -0.03, sW);
        r.copy(p).sub(Wb).applyQuaternion(new THREE.Quaternion().slerp(qf, k)).add(Wb); p.copy(r);
      }
      // weights
      const wts = new Map(), add = (b, w) => { if (b >= 0 && w > 0) wts.set(b, (wts.get(b) || 0) + w); };
      const fore = ss(0.012, -0.02, p.clone().sub(Wb).dot(Yb));
      add(iFore, fore);
      const rest = 1 - fore;
      // the fingers: each vertex rides its own, but where two are about as near (a web: within a few mm) it is
      // shared between them, so the web stretches instead of tearing when they bend apart
      const share = []; let stot = 0, dmin = 1e9;
      for (let fi = 0; fi < 5; fi++) dmin = Math.min(dmin, src.dist5[i * 5 + fi]);
      for (let fi = 0; fi < 5; fi++) { const wgt = Math.exp(-(((src.dist5[i * 5 + fi] - dmin) / 0.003) ** 2)); if (wgt > 0.02) { share.push([fi, wgt]); stot += wgt; } }
      if (!stot) { share.push([f, 1]); stot = 1; }
      for (const [fi, wgt] of share) {
        const G = fit[fi], part = rest * wgt / stot, wfi = ss(fi === 0 ? -0.02 : -0.04, fi === 0 ? 0.07 : 0.06, src.along5[i * 5 + fi]);
        add(iHand, part * (1 - wfi));
        if (wfi <= 0) continue;
        // along the chain: which phalanx, by the side of each joint's plane it lies on (the plane halves the bend
        // between the two bones), blended ±JB across it, so the weights are continuous over the whole finger
        const J = G.J, u = [0, 1, 2].map((k) => J[k + 1].clone().sub(J[k]).normalize());
        const a1 = ss(-JB, JB, p.clone().sub(J[1]).dot(u[0].clone().add(u[1]).normalize()));
        const a2 = ss(-JB, JB, p.clone().sub(J[2]).dot(u[1].clone().add(u[2]).normalize()));
        add(G.bones[0], part * wfi * (1 - a1));
        add(G.bones[1], part * wfi * a1 * (1 - a2));
        add(G.bones[2], part * wfi * a1 * a2);
      }
      const top = [...wts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((s2, e) => s2 + e[1], 0) || 1;
      for (let k = 0; k < 4; k++) { si[i * 4 + k] = top[k] ? top[k][0] : 0; sw[i * 4 + k] = top[k] ? top[k][1] / sum : 0; }
      wpos[i * 3] = p.x; wpos[i * 3 + 1] = p.y; wpos[i * 3 + 2] = p.z;
    }
    // the bridge: from 2 cm above the wrist the scan's forearm takes the mannequin forearm's own centre and size
    // (1 % over it), so hand, wrist and arm are one smooth tube; past 7.5 cm the scan is trimmed off, and the
    // mannequin's forearm is trimmed back to 6 cm from the wrist, leaving a 1.5 cm overlap with the scan outside
    const own = (h) => {                               // the scan's own centre and radius in this slice
      let c = new THREE.Vector3(), k = 0; const pts = [];
      for (let i = 0; i < n; i++) { v.fromArray(wpos, i * 3); if (Math.abs(v.clone().sub(Wb).dot(foreB) - h) < 0.004) { c.add(v); k++; pts.push(v.clone()); } }
      if (!k) return null; c.multiplyScalar(1 / k); c.addScaledVector(foreB, h - c.clone().sub(Wb).dot(foreB));
      const r = pts.reduce((t, p2) => { const d3 = p2.clone().sub(c); return t + d3.addScaledVector(foreB, -d3.dot(foreB)).length(); }, 0) / k;
      return { c, r };
    };
    const dl = new THREE.Vector3();
    { const o0 = own(-0.005), m0 = sliceAt(-0.005);
      if (o0 && m0) { dl.copy(m0.c).sub(o0.c); for (let i = 0; i < n; i++) { wpos[i * 3] += dl.x; wpos[i * 3 + 1] += dl.y; wpos[i * 3 + 2] += dl.z; } } }
    const OWN = Array.from({ length: 9 }, (_, j) => own(-j * 0.01));
    const ownAt = (h) => { const t = THREE.MathUtils.clamp(-h / 0.01, 0, 8), j0 = Math.floor(t), j1 = Math.min(8, j0 + 1), f = t - j0; const A2 = OWN[j0] || OWN[j1], B2 = OWN[j1] || OWN[j0]; return A2 && B2 ? { c: A2.c.clone().lerp(B2.c, f), r: A2.r * (1 - f) + B2.r * f } : null; };
    const keepV = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      v.fromArray(wpos, i * 3);
      const h = v.clone().sub(Wb).dot(foreB);
      keepV[i] = h > -cuffLen ? 1 : 0;
      const k = ss(cuffBlend[0], cuffBlend[1], h);
      if (k > 0) {
        const o = ownAt(h), m2 = sliceAt(h);
        if (o && m2) {
          const rad = v.clone().sub(o.c); rad.addScaledVector(foreB, -rad.dot(foreB));
          const along = v.clone().sub(o.c).dot(foreB);
          let scl = THREE.MathUtils.lerp(1, (m2.r * cuffFit) / Math.max(o.r, 1e-3), k);
          const cen = o.c.clone().lerp(m2.c, k);
          // given the arm's own outline (arms.js): onto it at this angle, just over it where the arm's edge is
          // (cuffEdge) and tucking just under it by the cuff's end, so neither open edge shows
          const m3 = cuff && cuff[side](h, cen.clone().add(rad));
          if (m3 && m3.rA && rad.length() > 1e-6) {
            const over = THREE.MathUtils.lerp(cuffFit, 0.985, ss(cuffEdge, -cuffLen, h));
            scl = THREE.MathUtils.lerp(1, (m3.rA * over) / rad.length(), k);
            // and the arm's weights, so the two bend alike where they lap
            const kw = ss(cuffBlend[0], cuffEdge + 0.004, h);
            if (kw > 0) {
              const w = new Map();
              for (let c2 = 0; c2 < 4; c2++) if (sw[i * 4 + c2] > 0) w.set(si[i * 4 + c2], sw[i * 4 + c2] * (1 - kw));
              let t2 = 0; for (const x of m3.w.values()) t2 += x;
              for (const [bb, x] of m3.w) w.set(bb, (w.get(bb) || 0) + (x / (t2 || 1)) * kw);
              const top = [...w.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((s2, e) => s2 + e[1], 0) || 1;
              for (let c2 = 0; c2 < 4; c2++) { si[i * 4 + c2] = top[c2] ? top[c2][0] : 0; sw[i * 4 + c2] = top[c2] ? top[c2][1] / sum : 0; }
            }
          }
          v.copy(cen).addScaledVector(foreB, along).addScaledVector(rad, scl);
        }
      }
      v.applyMatrix4(toLocal); unskin(body, v, si, sw, i); P.setXYZ(i, v.x, v.y, v.z);
    }
    { const ix = g.index.array, keep = []; for (let t = 0; t < ix.length; t += 3) if (keepV[ix[t]] || keepV[ix[t + 1]] || keepV[ix[t + 2]]) keep.push(ix[t], ix[t + 1], ix[t + 2]); g.setIndex(keep); }
    trims.push({ Wb, foreB });
    if (mx < 0) { const ix = g.index.array; for (let t = 0; t < ix.length; t += 3) { const tmp = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = tmp; } }
    g.deleteAttribute('normal'); g.computeVertexNormals();
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    // the finger bones onto the scan's joints (moved with the hand's shift above). The hand gets its own copy of the
    // bind matrices: a moved bone's is set so its skinning matrix in this (fitting) pose is unchanged, so the
    // vertices placed above stay put, and from here each finger turns about its own scanned knuckles
    const sk = new THREE.Skeleton(body.skeleton.bones, body.skeleton.boneInverses.map((x) => x.clone()));
    { const qa = new THREE.Quaternion(), qp = new THREE.Quaternion(), a2 = new THREE.Vector3(), b2 = new THREE.Vector3();
      for (const F of fit) {
        const ch = F.names.map((nm) => bones[nm]), J = F.J.map((p) => p.clone().add(dl));
        const before = ch.map((b) => b.matrixWorld.clone());
        for (let k = 0; k < 4; k++) {
          const b = ch[k]; b.parent.updateWorldMatrix(true, false);
          b.position.copy(b.parent.worldToLocal(J[k].clone())); b.updateWorldMatrix(false, true);
          if (k < 3) {
            b.getWorldPosition(a2); ch[k + 1].getWorldPosition(b2);
            qa.setFromUnitVectors(b2.sub(a2).normalize(), J[k + 1].clone().sub(J[k]).normalize());
            b.getWorldQuaternion(qp); b.parent.getWorldQuaternion(new THREE.Quaternion());
            const nw = qa.multiply(qp), pw = b.parent.getWorldQuaternion(new THREE.Quaternion());
            b.quaternion.copy(pw.invert().multiply(nw)); b.updateWorldMatrix(false, true);
          }
        }
        ch.forEach((b, k) => { const j = sk.bones.indexOf(b); if (j >= 0) sk.boneInverses[j] = b.matrixWorld.clone().invert().multiply(before[k]).multiply(sk.boneInverses[j]); });
      }
    }
    const m = new THREE.SkinnedMesh(g, mat); m.name = 'hand_' + side;
    m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    body.parent.add(m); m.bind(sk, body.bindMatrix);
    out[side] = m;
  }
  if (cutBody) trimForearms(body, trims);
  return out;
}

// cut the mannequin's forearm back to 6 cm above each wrist (the scanned hand carries the rest), cached per geometry
const trimCache = new WeakMap();
function trimForearms(body, trims) {
  const g = body.geometry;
  if (trimCache.has(g)) { body.geometry = trimCache.get(g); return; }
  const BP = g.attributes.position, q = new THREE.Vector3(), cut = new Uint8Array(BP.count);
  for (let i = 0; i < BP.count; i++) {
    body.getVertexPosition(i, q); q.applyMatrix4(body.matrixWorld);
    for (const { Wb, foreB } of trims) {
      const d2 = q.clone().sub(Wb), h = d2.dot(foreB), off = d2.addScaledVector(foreB, -h).length();
      if (h > -0.06 && h < 0.08 && off < 0.07) cut[i] = 1;
    }
  }
  const ix = g.index.array, keep = [];
  for (let t = 0; t < ix.length; t += 3) if (!(cut[ix[t]] && cut[ix[t + 1]] && cut[ix[t + 2]])) keep.push(ix[t], ix[t + 1], ix[t + 2]);
  const c = g.clone(); c.setIndex(keep); trimCache.set(g, c); trimCache.set(c, c); body.geometry = c;
}

/** a point fitted on the body as it stands now (body-local) → the body's bind space, for its skin weights (vertex k of
 *  si / sw), so that once skinned it lands where it was fitted. The men are fitted in a pose a few cm off their bind
 *  pose, so without this anything fitted drifts off the body when it moves. */
const _S = new THREE.Matrix4(), _M = new THREE.Matrix4(), _B = new THREE.Matrix4();
export function unskin(body, p, si, sw, k) {
  const sk = body.skeleton; _S.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  for (let j = 0; j < 4; j++) {
    const w = sw[k * 4 + j]; if (!w) continue;
    const b = si[k * 4 + j]; _M.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]);
    for (let e = 0; e < 16; e++) _S.elements[e] += _M.elements[e] * w;
  }
  // the renderer skins (attached mode) as matrixWorld · bindMatrixInverse(= matrixWorld⁻¹) · S · bindMatrix · v,
  // i.e. world = S · bindMatrix · v: so v = bindMatrix⁻¹ · S⁻¹ · (matrixWorld · p)
  p.applyMatrix4(body.matrixWorld).applyMatrix4(_S.invert()).applyMatrix4(_B.copy(body.bindMatrix).invert());
  return p;
}
