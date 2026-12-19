// Open hands for the mannequin men (lib/arms.js shows them in place of the scanned fists in poses that ask for open
// hands, e.g. point): a textured scanned hand (user-supplied, assets/people/hands/). Each hand is fitted to the skeleton: placed on the wrist, every finger bent onto its bone chain
// and sized to it, the bit of forearm it carries straightened along the arm and tapered into it (like the neck), and
// skinned to the forearm, hand and finger bones, so grips and gestures work as before. The left scan is mirrored for
// the right hand. Its skin is recoloured to the face's, and both take skinTint, so neck and hands read as one skin.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = '/engine/assets/people/hands/';
const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
let cache = null;
async function source() {
  if (cache) return cache;
  const [g, LM, map] = await Promise.all([new GLTFLoader().loadAsync(BASE + 'male_hand.glb'),
    fetch(BASE + 'male_hand.json').then((r) => r.json()), new THREE.TextureLoader().loadAsync(BASE + 'male_hand_skin.jpg')]);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  let mesh = null; g.scene.traverse((o) => { if (o.isMesh) mesh = o; });
  g.scene.updateWorldMatrix(true, true);
  const geo = mesh.geometry.clone(); geo.applyMatrix4(mesh.matrixWorld);
  if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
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
  cache = { geo, LM, map, lab, along, dist5, along5 };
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
export async function fitHands(model, bones, body, { skinTint = 0xffffff, cutBody = true, cuffFit = 1.01 } = {}) {
  const src = await source();
  model.updateWorldMatrix(true, true);
  if (cutBody) cutHands(body);
  const names = body.skeleton.bones.map((x) => x.name), bi = (nm) => names.indexOf(nm);
  const W = (nm) => bones[nm].getWorldPosition(new THREE.Vector3());
  // (the hand renders a little yellower than the arm and face for the same mean texel: balanced here)
  const mat = new THREE.MeshStandardMaterial({ map: src.map, color: new THREE.Color(skinTint).multiplyScalar(0.92).multiply(new THREE.Color(0.94, 0.97, 1.32)), roughness: 0.8 });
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
    // per finger: bend the scanned finger onto its bone chain (rotation about its knuckle) and size it to the chain
    const fit = FINGERS.map((f) => {
      const B0 = S(base(f)), T0 = S(tip(f)), J = [1, 2, 3].map((k) => W(`${f}_0${k}_${side}`)).concat([W(`${f}_04_leaf_${side}`)]);
      const q = new THREE.Quaternion().setFromUnitVectors(T0.clone().sub(B0).normalize(), J[3].clone().sub(J[0]).normalize());
      const s = THREE.MathUtils.clamp(J[3].distanceTo(J[0]) / T0.distanceTo(B0) * 1.08, 0.8, 1.25);
      return { B0, J, q, s, bones: [1, 2, 3].map((k) => bi(`${f}_0${k}_${side}`)) };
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
    const sliceAt = (h) => {
      const t = THREE.MathUtils.clamp(-h / 0.01, 0, 13), j0 = Math.floor(t), j1 = Math.min(13, j0 + 1), f = t - j0;
      const A2 = slices[j0] || slices[j1], B2 = slices[j1] || slices[j0];
      if (!A2 || !B2) return null;
      return { c: A2.c.clone().lerp(B2.c, f), r: A2.r * (1 - f) + B2.r * f };
    };
    const g = src.geo.clone(), P = g.attributes.position, n = P.count;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const toLocal = body.matrixWorld.clone().invert();
    const wpos = new Float32Array(n * 3);
    const v = new THREE.Vector3(), r = new THREE.Vector3(), seg = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i); v.x *= mx;
      const p = S(v), f = src.lab[i], F = fit[f];
      const wf = ss(f === 0 ? -0.02 : -0.04, f === 0 ? 0.07 : 0.06, src.along[i]);            // 0 palm … 1 finger
      // fingers: each is turned about its knuckle onto its bone chain and sized to it. A vertex takes a blend of the
      // nearest fingers' moves (by distance), so the webs between fingers stretch smoothly instead of tearing
      {
        let tot = 0; const disp = new THREE.Vector3();
        for (let fi = 0; fi < 5; fi++) {
          const dd = src.dist5[i * 5 + fi], wgt = Math.exp(-((dd / 0.035) ** 2));
          if (wgt < 1e-3) continue;
          const a5 = ss(fi === 0 ? -0.02 : -0.04, fi === 0 ? 0.07 : 0.06, src.along5[i * 5 + fi]), G = fit[fi];
          r.copy(p).sub(G.B0).multiplyScalar(G.s).applyQuaternion(G.q).add(G.J[0]).sub(p);
          disp.addScaledVector(r, wgt * a5); tot += wgt;
        }
        if (tot > 0) p.addScaledVector(disp, 1 / tot);
      }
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
      add(iHand, rest * (1 - wf));
      if (wf > 0) {
        // along the chain: which phalanx, blended ±5 mm round each joint
        let best = 1e9, bk = 0, bt = 0;
        for (let k = 0; k < 3; k++) {
          seg.subVectors(F.J[k + 1], F.J[k]); const L2 = seg.lengthSq();
          const t = THREE.MathUtils.clamp(p.clone().sub(F.J[k]).dot(seg) / L2, 0, 1);
          const dd = p.distanceTo(F.J[k].clone().addScaledVector(seg, t));
          if (dd < best) { best = dd; bk = k; bt = t * Math.sqrt(L2); }
        }
        const Lk = F.J[bk + 1].distanceTo(F.J[bk]);
        const toPrev = bk > 0 ? ss(0.005, -0.005, bt) * 0.5 : 0, toNext = bk < 2 ? ss(Lk - 0.005, Lk + 0.005, bt) * 0.5 : 0;
        add(F.bones[bk], rest * wf * (1 - toPrev - toNext));
        if (toPrev) add(F.bones[bk - 1], rest * wf * toPrev);
        if (toNext) add(F.bones[bk + 1], rest * wf * toNext);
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
    { const o0 = own(-0.005), m0 = sliceAt(-0.005);
      if (o0 && m0) { const dl = m0.c.clone().sub(o0.c); for (let i = 0; i < n; i++) { wpos[i * 3] += dl.x; wpos[i * 3 + 1] += dl.y; wpos[i * 3 + 2] += dl.z; } } }
    const OWN = Array.from({ length: 9 }, (_, j) => own(-j * 0.01));
    const ownAt = (h) => { const t = THREE.MathUtils.clamp(-h / 0.01, 0, 8), j0 = Math.floor(t), j1 = Math.min(8, j0 + 1), f = t - j0; const A2 = OWN[j0] || OWN[j1], B2 = OWN[j1] || OWN[j0]; return A2 && B2 ? { c: A2.c.clone().lerp(B2.c, f), r: A2.r * (1 - f) + B2.r * f } : null; };
    const keepV = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      v.fromArray(wpos, i * 3);
      const h = v.clone().sub(Wb).dot(foreB);
      keepV[i] = h > -0.075 ? 1 : 0;
      const k = ss(-0.01, -0.06, h);
      if (k > 0) {
        const o = ownAt(h), m2 = sliceAt(h);
        if (o && m2) {
          const rad = v.clone().sub(o.c); rad.addScaledVector(foreB, -rad.dot(foreB));
          const along = v.clone().sub(o.c).dot(foreB);
          const scl = THREE.MathUtils.lerp(1, (m2.r * cuffFit) / Math.max(o.r, 1e-3), k);
          v.copy(o.c.clone().lerp(m2.c, k)).addScaledVector(foreB, along).addScaledVector(rad, scl);
        }
      }
      v.applyMatrix4(toLocal); P.setXYZ(i, v.x, v.y, v.z);
    }
    { const ix = g.index.array, keep = []; for (let t = 0; t < ix.length; t += 3) if (keepV[ix[t]] || keepV[ix[t + 1]] || keepV[ix[t + 2]]) keep.push(ix[t], ix[t + 1], ix[t + 2]); g.setIndex(keep); }
    trims.push({ Wb, foreB });
    if (mx < 0) { const ix = g.index.array; for (let t = 0; t < ix.length; t += 3) { const tmp = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = tmp; } }
    g.deleteAttribute('normal'); g.computeVertexNormals();
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const m = new THREE.SkinnedMesh(g, mat); m.name = 'hand_' + side;
    m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    body.parent.add(m); m.bind(body.skeleton, body.bindMatrix);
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
