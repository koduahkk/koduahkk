// Real garments: textured clothing models (a sweater, a leather jacket and jeans, a two-piece suit…) put on the men
// (body: 'man') and skinned to his skeleton, so they bend with every pose and the walk like his own skin.
//
//   humans.human({ body: 'man', clothes: 'sweater' })                                  // a preset that uses one
//   humans.human({ body: 'man', clothes: [['trousers', {}], ['garment', { id: 'sweater_zip', color: 0x2f4a6a }]] })
//
// Library: engine/assets/people/garments/index.json (id → file, kind, covers, credit). Add one with
// tools/garment_prep.py (any .glb/.gltf/.obj/.dae/.blend → one textured GLB, y up, facing +z) and an index entry.
//
// How a garment is fitted (once per garment and process; the body is the same for every man):
//   1. the garment is scaled and placed on the body's torso: a search over scale, height and depth for the fit whose
//      cloth lies just outside the skin everywhere (cloth inside the body costs a lot, cloth far off a little);
//   2. the body's arms (and, for whole outfits, its legs) are swung through a fan of directions and left where they
//      lie inside the sleeves (trouser legs), so body and garment stand in the same pose;
//   3. every garment vertex copies the skin weights of the nearest body vertices: a vertex inside an arm's capsule only
//      from that arm, a trouser-leg vertex only from that leg; weights are then smoothed along the cloth;
//   4. the cloth is pushed out of the skin (smoothly, along the body's normals), sleeves that run past the wrist are
//      shortened to it, and the garment is bound in that pose, then read back in the body's rest pose;
//   5. cover(): body and arm triangles the garment hides are dropped, so no skin pokes through when the man bends.
// `color` recolours the garment's main cloth (the texture's dominant colour) and keeps every fold, stitch and knit.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { unskin } from './hands.js';

const BASE = '/engine/assets/people/garments/';
const loader = new GLTFLoader();
let indexP = null;
const gltfCache = {}, fitCache = new Map(), texCache = new Map();
export const library = () => (indexP ??= fetch(BASE + 'index.json').then((r) => r.json()));
export const garmentDef = async (id) => {
  const d = (await library())[id];
  if (!d) throw new Error(`garments: unknown garment "${id}" (see engine/assets/people/garments/index.json)`);
  return d;
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** spatial hash: near(p, k, ok?) → [[dist², index] …] nearest first */
function grid(points, cell) {
  const g = new Map(), key = (x, y, z) => `${x},${y},${z}`;
  points.forEach((p, i) => {
    const k = key(Math.floor(p.x / cell), Math.floor(p.y / cell), Math.floor(p.z / cell));
    (g.get(k) || g.set(k, []).get(k)).push(i);
  });
  return (p, k = 1, ok = null, maxR = 6) => {
    const cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell), cz = Math.floor(p.z / cell), found = [];
    for (let r = 0; r < maxR; r++) {
      for (let x = cx - r; x <= cx + r; x++) for (let y = cy - r; y <= cy + r; y++) for (let z = cz - r; z <= cz + r; z++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy), Math.abs(z - cz)) !== r) continue;   // the new shell only
        for (const i of g.get(key(x, y, z)) || []) if (!ok || ok(i)) found.push([points[i].distanceToSquared(p), i]);
      }
      // a hit in shell r is only certain once shell r+1 has been searched too
      if (found.length >= k && r > 0) return found.sort((a, b) => a[0] - b[0]).slice(0, k);
    }
    return found.sort((a, b) => a[0] - b[0]).slice(0, k);
  };
}

// body regions by the bone that drives a vertex most
const REGION = (n) => (/^(upperarm|lowerarm)(_\w+)?_l$/.test(n) ? 'l' : /^(upperarm|lowerarm)(_\w+)?_r$/.test(n) ? 'r'
  : /^(hand|thumb|index|middle|ring|pinky)/.test(n) ? 'h' : /^(thigh|calf|foot|ball)(_\w+)?_l$/.test(n) ? 'L'
    : /^(thigh|calf|foot|ball)(_\w+)?_r$/.test(n) ? 'R' : /^(Head|neck)/.test(n) ? 'H' : 'T');

/** the body's skinned vertices (world), their normals and regions, in the bones' current pose */
function bodyNow(body) {
  body.skeleton.update();
  const g = body.geometry, n = g.attributes.position.count, pos = new Float32Array(n * 3), v = V();
  for (let i = 0; i < n; i++) { body.getVertexPosition(i, v); v.applyMatrix4(body.matrixWorld); pos.set([v.x, v.y, v.z], i * 3); }
  const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.BufferAttribute(pos, 3)); if (g.index) t.setIndex(g.index); t.computeVertexNormals();
  const P = [], N = [];
  for (let i = 0; i < n; i++) { P.push(V().fromArray(pos, i * 3)); N.push(V().fromBufferAttribute(t.attributes.normal, i)); }
  if (!body.userData.regions) {
    const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bn = body.skeleton.bones, reg = new Array(n), names = new Array(n);
    for (let i = 0; i < n; i++) { let best = -1, bi = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > best) { best = w; bi = si.getComponent(i, c); } } names[i] = bn[bi].name; reg[i] = REGION(bn[bi].name); }
    body.userData.regions = reg;
  }
  return { P, N, reg: body.userData.regions };
}

/** weld a mesh's vertices by position (UV seams split them): node of each vertex, node positions, node adjacency */
function weld(pos, index) {
  const key = (i) => `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
  const map = new Map(), node = new Int32Array(pos.count), members = [];
  for (let i = 0; i < pos.count; i++) { const k = key(i); let n = map.get(k); if (n == null) { n = members.length; map.set(k, n); members.push([]); } node[i] = n; members[n].push(i); }
  const adj = members.map(() => new Set()), ix = index ? index.array : [...Array(pos.count).keys()];
  for (let t = 0; t + 2 < ix.length; t += 3) {
    const a = node[ix[t]], b = node[ix[t + 1]], c = node[ix[t + 2]];
    adj[a].add(b); adj[a].add(c); adj[b].add(a); adj[b].add(c); adj[c].add(a); adj[c].add(b);
  }
  return { node, members, adj: adj.map((s) => [...s]) };
}

/**
 * Fit garment `id` to this body (see the header). Returns the cached fit: rest-pose positions in the body's local
 * space, skin indices into body.skeleton.bones, weights.
 */
async function fitGarment(model, bones, body, id, point, def, src, pose = null, poseName = '', posed = null) {
  const fid = poseName ? `${id}@${poseName}` : id, key = `${fid}|${body.geometry.uuid}`;
  if (fitCache.has(key)) return fitCache.get(key);
  // fitted before (by any render): <id>.fit.bin next to the garment, valid while garment and body are unchanged
  const nG = src.geometry.attributes.position.count, nB = body.geometry.attributes.position.count;
  const saved = await loadFit(fid, nG, nB);
  if (saved) { fitCache.set(key, saved); return saved; }
  const rest = Object.fromEntries(Object.entries(bones).map(([n, b]) => [n, b.quaternion.clone()]));
  model.updateWorldMatrix(true, true);
  const Pb = (n) => bones[n].getWorldPosition(V());
  const outfit = def.kind === 'outfit';
  const geo = src.geometry, gpos = geo.attributes.position;
  const W = weld(gpos, geo.index), nN = W.members.length;
  // node positions in garment space
  const G0 = W.members.map((m) => V().fromBufferAttribute(gpos, m[0]).applyMatrix4(src.matrixWorld));
  const gb = new THREE.Box3().setFromPoints(G0), gH = gb.max.y - gb.min.y;
  const floor = Math.min(Pb('foot_l').y, Pb('foot_r').y) - 0.07, neck = Pb('neck_01'), pelvis = Pb('pelvis');
  // collar top: the highest cloth near the middle
  let yTop = -Infinity; for (const p of G0) if (Math.abs(p.x) < 0.1 * (gb.max.x - gb.min.x)) yTop = Math.max(yTop, p.y);
  const collarY = neck.y + 0.035;
  // first guess: a top is ~0.7 m from collar to hem; an outfit reaches the floor
  const s0 = outfit ? (collarY - floor) / (yTop - gb.min.y) : 0.7 / (yTop - gb.min.y);
  const place = (s, ty, tz) => (p, out = V()) => out.set(p.x * s, (p.y - yTop) * s + collarY + ty, p.z * s + tz);

  // ---- limbs: swing straight, from rest, and keep the direction whose body limb lies inside the cloth
  const aim = (chain, dir) => { for (const [bn] of chain) bones[bn].quaternion.copy(rest[bn]); model.updateWorldMatrix(true, true);
    for (const [bn, cn] of chain) point(model, bones[bn], bones[cn], dir); model.updateWorldMatrix(true, true); };
  const LIMBS = [['l', [['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l']], 1], ['r', [['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r']], -1],
    ['L', [['thigh_l', 'calf_l'], ['calf_l', 'foot_l']], 1], ['R', [['thigh_r', 'calf_r'], ['calf_r', 'foot_r']], -1]];
  const limbDir = {};
  const fitLimbs = (tf) => {
    const GW = G0.map((p) => tf(p)), near = grid(GW, 0.03);
    for (const [tag, chain, side] of LIMBS) {
      const leg = tag === 'L' || tag === 'R';
      if (leg && !outfit) continue;
      let best = null;
      const { reg } = bodyNow(body), mine = []; for (let i = 0; i < reg.length; i += 4) if (reg[i] === tag) mine.push(i);
      const q = V();
      const score = () => {
        model.updateMatrixWorld(true); body.skeleton.update();
        let s = 0, c = 0;
        for (const i of mine) {
          body.getVertexPosition(i, q); q.applyMatrix4(body.matrixWorld);
          if (leg && q.y < floor + 0.2) continue;   // feet: boots differ, the shin decides
          const r = near(q, 1, null, 4); s += r.length ? Math.min(Math.sqrt(r[0][0]), 0.1) : 0.1; c++;
        }
        return s / Math.max(1, c);
      };
      const tryDir = (a, b) => {
        const ra = a * Math.PI / 180, rb = b * Math.PI / 180;
        const dir = V(side * Math.sin(ra) * Math.cos(rb), -Math.cos(ra) * Math.cos(rb), Math.sin(rb));
        aim(chain, dir); const sc = score();
        if (!best || sc < best.s) best = { s: sc, dir, a, b };
      };
      if (leg) { for (const a of [-2, 2, 6, 10]) for (const b of [-6, 0, 6]) tryDir(a, b); }
      else { for (let a = 5; a <= 95; a += 10) for (const b of [-15, 0, 15]) tryDir(a, b); }
      const { a: a0, b: b0 } = best, st = leg ? 2 : 4;
      for (const da of [-st, 0, st]) for (const db of [-st, 0, st]) if (da || db) tryDir(a0 + da, b0 + db);
      aim(chain, best.dir); limbDir[tag] = best;
      if (globalThis.GARMENT_DEBUG) console.warn(`garment ${id} limb ${tag}: a=${best.a} b=${best.b} score=${best.s.toFixed(4)}`);
    }
  };

  // ---- torso: scale, height and depth so the cloth lies just outside the skin
  // node normals (the outward direction of the cloth); thick scans have an inner surface too, facing the body
  const gnor = geo.attributes.normal ? geo.attributes.normal : (geo.computeVertexNormals(), geo.attributes.normal);
  const GN = W.members.map((m) => { const n = V(); for (const i of m) n.add(V().fromBufferAttribute(gnor, i)); return n.normalize(); });
  const sample = []; for (let i = 0; i < nN; i += Math.max(1, Math.floor(nN / 1500))) sample.push(i);
  // the garment's separate pieces (connected parts of the cloth)
  const comp = new Int32Array(nN).fill(-1); let nc = 0;
  for (let i = 0; i < nN; i++) { if (comp[i] >= 0) continue; const st = [i]; comp[i] = nc; while (st.length) { const a = st.pop(); for (const b of W.adj[a]) if (comp[b] < 0) { comp[b] = nc; st.push(b); } } nc++; }
  // which way each piece's triangles wind: +1 if its normals point away from the body (most do), -1 if the model's
  // faces are wound inside out; decided once, at the first placement, by a vote of each piece's vertices
  let flip = null;
  const orient = (pts, nrms) => {
    if (!flip) {
      const { P, N } = bodyNow(body), near = grid(P, 0.03), vote = new Float32Array(nc);
      for (let i = 0; i < nN; i += 2) { const r = near(pts[i], 1, null, 4); if (r.length) vote[comp[i]] += Math.sign(pts[i].clone().sub(P[r[0][1]]).dot(nrms[i])); }
      flip = Array.from(vote, (v) => (v < 0 ? -1 : 1));
      if (globalThis.GARMENT_DEBUG && flip.some((f) => f < 0)) console.warn(`garment ${id}: ${flip.filter((f) => f < 0).length} of ${nc} pieces wound inside out (flipped)`);
    }
    return nrms.map((n, i) => (flip[comp[i]] < 0 ? n.negate() : n));
  };
  // outward normals of the cloth at each welded node, in its current shape
  const nodeNormals = (pts) => {
    const out = pts.map(() => V()), ix = geo.index ? geo.index.array : [...Array(gpos.count).keys()], e1 = V(), e2 = V();
    for (let t = 0; t + 2 < ix.length; t += 3) {
      const a = W.node[ix[t]], b = W.node[ix[t + 1]], c = W.node[ix[t + 2]];
      e1.subVectors(pts[b], pts[a]); e2.subVectors(pts[c], pts[a]); const f = e1.cross(e2);
      out[a].add(f); out[b].add(f); out[c].add(f);
    }
    return orient(pts, out.map((n) => n.normalize()));
  };
  const torsoFit = (s1, range) => {
    const { P, N, reg } = bodyNow(body);
    const okReg = (i) => reg[i] !== 'h' && (outfit || (reg[i] !== 'L' && reg[i] !== 'R'));
    const ids = P.map((_, i) => i).filter((i) => i % 2 === 0 && okReg(i)), pts = ids.map((i) => P[i]), near = grid(pts, 0.03);
    const off = 0.006, q = V();
    const cost = (s, ty, tz) => {
      const tf = place(s, ty, tz); let c = 0, n = 0;
      for (const j of sample) {
        tf(G0[j], q); const r = near(q, 1, null, 4);
        if (!r.length) { c += 0.05; n++; continue; }
        const b = ids[r[0][1]];
        if (GN[j].dot(N[b]) < 0.2) continue;   // inner surface / lining: not the cloth's outside
        const d = q.clone().sub(P[b]).dot(N[b]); n++;
        c += d < off ? 8 * (off - d) : Math.min(d - off, 0.05);
      }
      return c / Math.max(1, n) + (1 - n / sample.length) * 0.02;
    };
    let best = { c: Infinity };
    const [sr, yr, zr] = range;
    for (let a = -sr[1]; a <= sr[1]; a++) for (let b = -yr[1]; b <= yr[1]; b++) for (let k = -zr[1]; k <= zr[1]; k++) {
      const s = s1.s * Math.exp(a * sr[0]), ty = s1.ty + b * yr[0], tz = s1.tz + k * zr[0], c = cost(s, ty, tz);
      if (c < best.c) best = { c, s, ty, tz };
    }
    return best;
  };
  const t0 = performance.now();
  let T = { s: s0, ty: 0, tz: (Pb('spine_03').z + pelvis.z) / 2 - (gb.min.z + gb.max.z) / 2 * s0 };
  orient(G0.map((p) => place(T.s, T.ty, T.tz)(p)), GN);   // the model's own normals, turned outward piece by piece
  fitLimbs(place(T.s, T.ty, T.tz));
  T = torsoFit(T, [[0.06, 5], [0.03, 3], [0.02, 2]]);
  T = torsoFit(T, [[0.02, 2], [0.01, 2], [0.008, 2]]);
  fitLimbs(place(T.s, T.ty, T.tz));
  T = torsoFit(T, [[0.008, 2], [0.005, 2], [0.004, 2]]);
  if (globalThis.GARMENT_DEBUG) console.warn(`garment ${id}: s=${(T.s / s0).toFixed(3)}×guess ty=${T.ty.toFixed(3)} tz=${T.tz.toFixed(3)} cost=${T.c.toFixed(4)} ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  const tf = place(T.s, T.ty, T.tz);
  const GW = G0.map((p) => tf(p));
  // "smooth": n — some models carry the body's anatomy (spine groove, shoulder blades) sculpted into the back of the cloth;
  // n Taubin passes (smooth without shrinking) iron it flat, on the back panel only (not the collar, sleeves or sides)
  if (def.smooth) {
    const nrm = nodeNormals(GW), xs = Math.abs(Pb('upperarm_l').x - Pb('upperarm_r').x) / 2, topY = neck.y - 0.12;
    const back = GW.map((p, i) => nrm[i].z < -0.2 && Math.abs(p.x) < xs && p.y < topY);
    for (let pass = 0; pass < def.smooth; pass++) for (const k of [0.5, -0.53]) {
      const d = GW.map((p, i) => { if (!back[i] || !W.adj[i].length) return null; const a = V(); for (const j of W.adj[i]) a.add(GW[j]); return a.divideScalar(W.adj[i].length).sub(p).multiplyScalar(k); });
      for (let i = 0; i < nN; i++) if (d[i]) GW[i].add(d[i]);
    }
  }

  // skin weights and push-out, for the body in its current pose (run again after draping, below)
  // cloth never follows the hand: hand and finger weights go to the forearm, so a cuff doesn't twist as the wrist bends
  const bl = body.skeleton.bones, fold = bl.map((b, i) => { const m = /^(hand|thumb|index|middle|ring|pinky)(_.*)?_(l|r)$/.exec(b.name); return m ? bl.indexOf(bones[`lowerarm_${m[3]}`]) : i; });
  const bsi = body.geometry.attributes.skinIndex, bsw = body.geometry.attributes.skinWeight;
  const off = def.off ?? 0.008;
  let layer = null, rankOf = null, nRank = 0;
  let eSum = 0, eN = 0; for (let i = 0; i < nN; i += 7) for (const j of W.adj[i]) { eSum += GW[i].distanceTo(GW[j]); eN++; }
  const smoothPasses = Math.max(8, Math.min(16, Math.round(0.1 / (eSum / Math.max(1, eN)))));
  if (globalThis.GARMENT_DEBUG) console.warn(`garment ${id}: mean edge ${(eSum / Math.max(1, eN) * 100).toFixed(2)} cm, ${smoothPasses} weight smoothing passes`);
  const stage = (lock = null) => {
    // ---- skin weights from the body, by region
    const { P, N, reg } = bodyNow(body);
    const bodyNear = grid(P, 0.03);
    const seg = (v, A, B) => { const ab = B.clone().sub(A), t = Math.max(0, Math.min(1, v.clone().sub(A).dot(ab) / ab.lengthSq())); return [t, v.distanceTo(A.clone().add(ab.multiplyScalar(t)))]; };
    const caps = ['l', 'r'].map((sd) => {
      const S = Pb(`upperarm_${sd}`), E = Pb(`lowerarm_${sd}`), Wr = Pb(`hand_${sd}`);
      return { sd, S, E, W: Wr, T: Wr.clone().add(Wr.clone().sub(E).setLength(0.06)), R: 0.075 };
    });
    const crotch = (Pb('thigh_l').y + Pb('thigh_r').y) / 2 - 0.06;
    // sleeves, found along the cloth itself: grown from the cloth round each forearm over the cloth's own edges, never
    // back past the shoulder and never far from the arm's bones, and only over cloth that faces away from the arm
    // (a torso's side panel faces the arm). A hem hanging beside the hand touches the forearm but is joined to the
    // sleeve only through the armhole, so it stays torso and never lifts with the arm.
    // armness(i) → { sd, f }: f 1 along the sleeve, falling to 0 over the armhole (the top of the upper arm)
    const nrm = nodeNormals(GW), sleeveF = new Float32Array(nN), sleeveSd = new Array(nN).fill(''), foreArm = new Uint8Array(nN);
    const pieceNodes = [...Array(nc)].map(() => []); for (let i = 0; i < nN; i++) pieceNodes[comp[i]].push(i);
    if (lock) { sleeveF.set(lock.sleeveF); lock.sleeveSd.forEach((x, i) => { sleeveSd[i] = x; }); foreArm.set(lock.foreArm); }
    for (const c of lock ? [] : caps) {
      const near3 = (v, A, B) => { const ab = B.clone().sub(A), t = Math.max(0, Math.min(1, v.clone().sub(A).dot(ab) / ab.lengthSq())); return A.clone().add(ab.multiplyScalar(t)); };
      // past the wrist a sleeve may run on (long cuffs, a sleeve the fit left a little off the arm's line): more room
      const T2 = c.W.clone().add(c.W.clone().sub(c.E).setLength(0.16));
      const poly = (v) => Math.min(seg(v, c.S, c.E)[1], seg(v, c.E, T2)[1]);
      const room = (v) => (seg(v, c.E, T2)[0] > 0.8 ? 2.6 : 1.7) * c.R;
      // position along the arm (0 shoulder … 1 elbow … 2 past the wrist), for the sleeve's own centreline
      const along = (v) => { const u = seg(v, c.S, c.E), f = seg(v, c.E, T2); return u[1] < f[1] ? u[0] : 1 + f[0]; };
      let axisAt = (v) => (seg(v, c.S, c.E)[1] < seg(v, c.E, T2)[1] ? near3(v, c.S, c.E) : near3(v, c.E, T2));
      // hugging the arm, or nearer this arm's skin than the trunk's (a back or side panel beside the arm lies on the trunk)
      const armD = new Float32Array(nN).fill(-1);
      const armSide = (i) => { if (armD[i] < 0 && poly(GW[i]) < 1.15 * c.R) armD[i] = 1; if (armD[i] < 0) { const a = bodyNear(GW[i], 1, (j) => reg[j] === c.sd, 8), t = bodyNear(GW[i], 1, (j) => reg[j] === 'T', 8);
        armD[i] = !a.length ? 0 : !t.length || Math.sqrt(a[0][0]) < Math.sqrt(t[0][0]) + 0.01 ? 1 : 0; } return armD[i] === 1; };
      const grow = () => {
        const faces = (i) => nrm[i].dot(GW[i].clone().sub(axisAt(GW[i])).normalize()) > -0.3;
        const ok = (i) => { const v = GW[i], d = poly(v); return seg(v, c.S, c.E)[0] > 0.12 && d < room(v) && (d < 0.8 * c.R || faces(i)) && armSide(i); };
        const seen = new Uint8Array(nN), queue = [];
        for (let i = 0; i < nN; i++) { const e = seg(GW[i], c.E, c.W); if (e[0] > 0.2 && e[0] < 0.9 && e[1] < c.R && faces(i)) { seen[i] = 1; queue.push(i); } }
        // a separate cuff (a shirt's, showing past a jacket's sleeve), an elbow strap or an upper sleeve sewn on at the
        // elbow is not joined to the forearm's cloth: a piece lying (3/4 of it) along the arm is sleeve as a whole
        for (const m of pieceNodes) {
          let k = 0; for (const i of m) if (seg(GW[i], c.S, c.E)[0] > 0.12 && poly(GW[i]) < 1.6 * c.R) k++;
          if (k > 0.75 * m.length) for (const i of m) if (!seen[i]) { seen[i] = 1; queue.push(i); } }
        for (let h = 0; h < queue.length; h++) for (const nb of W.adj[queue[h]]) if (!seen[nb] && ok(nb)) { seen[nb] = 1; queue.push(nb); }
        for (let pass = 0; pass < 6; pass++) {   // close the gaps the facing test leaves (folds, the elbow)
          const add = [];
          for (const n of queue) for (const nb of W.adj[n]) if (!seen[nb] && seg(GW[nb], c.S, c.E)[0] > 0.12 && poly(GW[nb]) < room(GW[nb]) + 0.3 * c.R) { let k = 0; for (const x of W.adj[nb]) k += seen[x]; if (k * 2 > W.adj[nb].length) add.push(nb); }
          if (!add.length) break; for (const nb of add) if (!seen[nb]) { seen[nb] = 1; queue.push(nb); }
        }
        return queue;
      };
      let queue = grow(); const n0 = queue.length;
      // the sleeve's own centreline (centroids of its cloth in 3 cm steps along the arm), then grow again from it: the
      // arm may sit off-centre in a loose sleeve, and seen from the bone half the sleeve would seem to face inward
      { const L1 = c.S.distanceTo(c.E), bins = new Map();
        for (const i of queue) { const k = Math.round(along(GW[i]) * L1 / 0.03); const b0 = bins.get(k) || { p: V(), n: 0 }; b0.p.add(GW[i]); b0.n++; bins.set(k, b0); }
        const cl = [...bins.entries()].filter(([, b0]) => b0.n > 8).sort((x, y) => x[0] - y[0]).map(([k, b0]) => [k, b0.p.divideScalar(b0.n)]);
        if (cl.length > 3) {
          const bone = axisAt;
          axisAt = (v) => { const k = along(v) * L1 / 0.03; let j = 0; while (j < cl.length - 2 && cl[j + 1][0] < k) j++;
            const [k0, p0] = cl[j], [k1, p1] = cl[j + 1], t = Math.max(-1, Math.min(2, (k - k0) / (k1 - k0 || 1)));
            const q = p0.clone().lerp(p1, t); return q.distanceTo(bone(v)) < 1.2 * c.R ? q : bone(v); };
          queue = grow();
        } } const n1 = queue.length;
      // the sleeve's lining (a thick shell's inner surface faces the arm): cloth lying just behind sleeve cloth, within
      // 3 cm of it, part of the same piece and inside the arm's tube, is sleeve too (a torso panel beside the sleeve lies in front of it, not
      // behind; a separate shirt under a jacket's sleeve has sleeves of its own)
      for (let round = 0; round < 2; round++) { const inQ = new Uint8Array(nN); for (const i of queue) inQ[i] = 1;
        const qn = grid(queue.map((i) => GW[i]), 0.02), add = [];
        for (let i = 0; i < nN; i++) {
          if (inQ[i] || seg(GW[i], c.S, c.E)[0] < 0.12 || poly(GW[i]) > Math.min(room(GW[i]), 1.3 * c.R)) continue; const h = qn(GW[i], 1, null, 2); if (!h.length || h[0][0] > 0.03 * 0.03) continue;
          const q = queue[h[0][1]]; if (comp[q] === comp[i] && GW[q].clone().sub(GW[i]).dot(nrm[q]) > 0.3 * Math.sqrt(h[0][0])) add.push(i);
        }
        queue.push(...add); }
      for (const i of queue) {   // forearm: 1; upper arm: rising from the armhole (12 % down it) to 40 % down
        const up = seg(GW[i], c.S, c.E), fo = seg(GW[i], c.E, T2);
        const f = fo[1] < up[1] ? 1 : ss(0.12, 0.4, up[0]);
        if (f > sleeveF[i]) { sleeveF[i] = f; sleeveSd[i] = c.sd; }
        if (fo[1] < up[1] && fo[0] > 0.15) foreArm[i] = 1;
      }
      if (globalThis.GARMENT_DEBUG) console.warn(`garment ${id} sleeve ${c.sd}: ${n0} → ${n1} → ${queue.length} nodes`);
    }
    const armness = (i) => ({ sd: sleeveSd[i], f: sleeveF[i] });
    const notArm = (i) => reg[i] === 'T' || reg[i] === 'H' || (outfit && (reg[i] === 'L' || reg[i] === 'R'));
    // weights from the nearest body vertices facing the way the cloth faces (the inside of a sleeve faces the ribs, the
    // ribs face the sleeve: they never swap), not much further than the nearest one
    const gather = (p, ok, gn) => {
      let cand = bodyNear(p, 16, ok, 8); if (!cand.length) return null;
      if (gn) { const lim = (Math.sqrt(cand[0][0]) + 0.03) ** 2, f = cand.filter(([d2, j]) => d2 <= lim && N[j].dot(gn) > 0.3); if (f.length) cand = f; }
      const acc = new Map();
      for (const [d2, j] of cand.slice(0, 6)) { const w0 = 1 / (Math.sqrt(d2) + 0.004); for (let c = 0; c < 4; c++) { const w = bsw.getComponent(j, c); if (w > 0) { const bi = fold[bsi.getComponent(j, c)]; acc.set(bi, (acc.get(bi) || 0) + w * w0); } } }
      const sum = [...acc.values()].reduce((a, x) => a + x, 0) || 1; for (const [k, x] of acc) acc.set(k, x / sum);
      return acc;
    };
    const anyBody = (i) => reg[i] !== 'h' && reg[i] !== 'l' && reg[i] !== 'r';
    const armpitY = (Pb('upperarm_l').y + Pb('upperarm_r').y) / 2 - 0.09;
    const nodeW = GW.map((p, n) => {
      const { sd, f } = armness(n), gn = nrm[n];
      let acc;
      if (f >= 1) acc = gather(p, (i) => reg[i] === sd, gn) || gather(p, null);
      else if (outfit && p.y < crotch) acc = gather(p, (i) => reg[i] === (p.x > 0 ? 'L' : 'R'), gn) || gather(p, null);
      else {
        // up round the shoulder the cloth takes the skin's own blend (arm included), so an armpit opens as the skin does
        // when the arm lifts; lower down (a hem beside the hand) it keeps to the trunk
        const hi = p.y > armpitY && Math.abs(p.x) > 0.06;
        acc = gather(p, hi ? (j) => reg[j] !== 'h' && reg[j] !== 'L' && reg[j] !== 'R' : notArm, gn) || gather(p, null) || new Map();
        if (f > 0) acc = gather(p, (i) => reg[i] === sd || notArm(i), gn) || acc;   // the shoulder's own blend
      }
      return acc || new Map([[bl.indexOf(bones.pelvis), 1]]);
    });
    // smooth the weights along the cloth, so no seam tears where the region choice flips
    // (as many passes as spread it over ~10 cm of cloth, 8 at least: a fine mesh needs more)
    let cur = nodeW;
    for (let pass = 0; pass < smoothPasses; pass++) {
      cur = cur.map((m, i) => {
        const acc = new Map(); for (const [k, x] of m) acc.set(k, x * 2);
        for (const j of W.adj[i]) for (const [k, x] of cur[j]) acc.set(k, (acc.get(k) || 0) + x / Math.max(1, W.adj[i].length) * 2);
        const sum = [...acc.values()].reduce((a, x) => a + x, 0) || 1; for (const [k, x] of acc) acc.set(k, x / sum);
        return acc;
      });
    }

    // ---- out of the skin: push along the body's normal to `off` outside it, the push smoothed along the cloth
    // layers: a garment made of separate pieces (a shirt inside an open jacket, a suit's shirt under its lapels) is
    // ranked inside → out (a piece's rank: how many others it lies outside of, where they overlap), and each rank
    // keeps 4 mm more clearance from the skin (at most 1.5 cm),
    // so pushing them all out of the skin never presses one through another
    const dist0 = GW.map((p) => { const r = bodyNear(p, 1, anyBody, 5); return r.length ? p.clone().sub(P[r[0][1]]).dot(N[r[0][1]]) : 0; });
    if (!layer) { layer = new Float32Array(nN); const parts = [...Array(nc).keys()].map((c) => ({ c, d: [] })); for (let i = 0; i < nN; i++) parts[comp[i]].d.push(dist0[i]);
      // which piece lies outside which: where two overlap (within 2 cm), the side of the other's surface it is on
      const big0 = parts.filter((x) => x.d.length > 40).slice(0, 24);
      const outside = big0.map((A) => big0.map((B) => {
        if (A === B) return 0;
        const bi = []; for (let i = 0; i < nN; i++) if (comp[i] === B.c) bi.push(i);
        const near = grid(bi.map((i) => GW[i]), 0.02); let sgn = 0, n = 0;
        for (let i = 0; i < nN; i += 3) { if (comp[i] !== A.c) continue; const h = near(GW[i], 1, null, 1); if (!h.length || h[0][0] > 0.02 * 0.02) continue; const j = bi[h[0][1]]; sgn += Math.sign(GW[i].clone().sub(GW[j]).dot(GN[j])); n++; }
        return n > 10 && sgn / n > 0.2 ? 1 : 0;
      }));
      const big = big0.map((x, a) => ({ c: x.c, m: outside[a].reduce((u, v) => u + v, 0) })).sort((a, b) => a.m - b.m);
      const extra = new Map(big.map((x) => [x.c, Math.min(0.015, 0.004 * x.m)]));
      for (let i = 0; i < nN; i++) layer[i] = extra.get(comp[i]) ?? 0;
      rankOf = new Int32Array(nN).fill(-1); big.forEach((x) => { for (let i = 0; i < nN; i++) if (comp[i] === x.c) rankOf[i] = x.m; }); nRank = Math.max(0, ...big.map((x) => x.m)) + 1;
      if (globalThis.GARMENT_DEBUG) console.warn(`garment ${id}: ${nc} pieces, layer ranks ${big.map((x) => x.m).join(' ')}`); }
    // which skin a node is kept outside of: a sleeve its arm, a trouser leg its leg, the rest all of it (the seat under
    // a hem, an arm a loose back panel lies over)
    const pushOk = (p, i) => { const sideArm = armness(i); return sideArm.f >= 0.5 ? (j) => reg[j] === sideArm.sd : (outfit && p.y < crotch) ? (j) => reg[j] === (p.x > 0 ? 'L' : 'R') : (j) => reg[j] !== 'h'; };
    const push = GW.map((p, i) => {
      const ok = pushOk(p, i);
      const r = bodyNear(p, 3, ok, 5); if (!r.length) return V();
      let d = Infinity, n = null; for (const [, j] of r) { const dj = p.clone().sub(P[j]).dot(N[j]); if (dj < d) { d = dj; n = N[j]; } }
      const o = off + layer[i];
      if (d < o) return n.clone().multiplyScalar(Math.min(o - d, 0.08));
      // a garment may set `pull`: loose cloth standing further than that off an arm is drawn in to it
      // trunk cloth below the armpit standing more than `loose` (5 cm) off the trunk was under an arm held out in the
      // model (a side panel): drawn in, it folds onto the ribs instead of standing out beside the arm
      const loose = def.loose ?? 0.05;
      if (armness(i).f < 0.5 && p.y < armpitY) {
        const rt = bodyNear(p, 3, anyBody, 6); let dt = Infinity, nt = null;
        for (const [, j] of rt) { const dj = p.clone().sub(P[j]).dot(N[j]); if (dj < dt) { dt = dj; nt = N[j]; } }
        if (dt > loose && dt < 0.25) return nt.clone().multiplyScalar(loose - dt);
      }
      if (!def.pull) return V();
      const ra = bodyNear(p, 3, (j) => reg[j] === 'l' || reg[j] === 'r', 5); if (!ra.length) return V();
      let da = Infinity, na = null; for (const [, j] of ra) { const dj = p.clone().sub(P[j]).dot(N[j]); if (dj < da) { da = dj; na = N[j]; } }
      if (!(da > def.pull && da < 0.2)) return V();
      const rt = bodyNear(p, 3, (j) => reg[j] !== 'h' && reg[j] !== 'l' && reg[j] !== 'r', 5);   // only where the arm is the nearest skin
      let dt = Infinity; for (const [, j] of rt) dt = Math.min(dt, p.clone().sub(P[j]).length());
      return Math.sqrt(ra[0][0]) < dt ? na.clone().multiplyScalar(def.pull - da) : V();
    });
    // the inside of a thick shell (a hem's turn-up, a cuff's lining) faces the body: it moves with the outside next
    // to it instead of being pushed on its own (which would press it onto the outside, where they flicker)
    let inward, twin;
    { const nrm = nodeNormals(GW), outer = [], outerIx = [];
      inward = GW.map((p, i) => { const r = bodyNear(p, 1, null, 4); return r.length && nrm[i].dot(N[r[0][1]]) < -0.2; });
      for (let i = 0; i < nN; i++) if (!inward[i]) { outer.push(GW[i]); outerIx.push(i); }
      const on = grid(outer, 0.02); twin = new Int32Array(nN).fill(-1);
      for (let i = 0; i < nN; i++) if (inward[i]) { const h = on(GW[i], 1, null, 2); if (h.length && h[0][0] < 0.03 * 0.03) twin[i] = outerIx[h[0][1]]; push[i] = twin[i] >= 0 ? push[twin[i]].clone() : V(); } }
    let disp = push;
    for (let pass = 0; pass < 4; pass++) disp = disp.map((d, i) => { const a = V(); for (const j of W.adj[i]) a.add(disp[j]); if (W.adj[i].length) a.divideScalar(W.adj[i].length); return a.length() > d.length() ? a : d; });
    for (let i = 0; i < nN; i++) GW[i].add(disp[i]);
    // each outer piece stays 3 mm outside the pieces under it (along their outward normals), the push smoothed too
    for (let r = 1; r < nRank; r++) {
      const nrm = nodeNormals(GW), inner = [], innerIx = [];
      for (let i = 0; i < nN; i++) if (rankOf[i] >= 0 && rankOf[i] < r) { inner.push(GW[i]); innerIx.push(i); }
      const near = grid(inner, 0.02);
      let lp = GW.map((p, i) => {
        if (rankOf[i] !== r) return V();
        const h = near(p, 3, null, 2); if (!h.length) return V();
        let d = Infinity, n = null; for (const [, k] of h) { const j = innerIx[k], dj = p.clone().sub(GW[j]).dot(nrm[j]); if (dj < d) { d = dj; n = nrm[j]; } }
        return d < 0.003 ? n.clone().multiplyScalar(0.003 - d) : V();
      });
      for (let pass = 0; pass < 3; pass++) lp = lp.map((d, i) => { if (rankOf[i] !== r) return d; const a = V(); for (const j of W.adj[i]) a.add(lp[j]); if (W.adj[i].length) a.divideScalar(W.adj[i].length); return a.length() > d.length() ? a : d; });
      for (let i = 0; i < nN; i++) GW[i].add(lp[i]);
    }
    return { cur, caps, armness, sleeveF, sleeveSd, foreArm };
  };
  let st = stage(), sleeveLock = null; const st0 = st;
  // bend the arms (set: poses the bones), carrying the cloth along with its current weights
  const bend = (set) => {
    model.updateMatrixWorld(true);
    const B0 = bl.map((b) => b.matrixWorld.clone());
    set(); model.updateMatrixWorld(true);
    const M = bl.map((b, i) => b.matrixWorld.clone().multiply(B0[i].clone().invert())), q = V(), acc = V();
    for (let n = 0; n < nN; n++) { acc.set(0, 0, 0); for (const [b, w] of st.cur[n]) acc.addScaledVector(q.copy(GW[n]).applyMatrix4(M[b]), w); GW[n].copy(acc); }
  };
  // drape: a garment modelled with its arms held out (a T- or A-pose, over 25°) is bent, with these weights, to arms 15° out, then
  // weighed and pushed out again there, so the usual poses (arms down) stay close to the pose it was fitted in
  // (a pose fit starts instead from the arms as modelled, nearer a lifted arm)
  if (!pose && Math.max(limbDir.l?.a ?? 0, limbDir.r?.a ?? 0) > 25) {
    // in steps of at most 15°, the sleeves found and the weights taken again at each: the cloth under a T-posed arm
    // joins the sleeve as the arm comes down instead of being left standing out from the ribs
    const a0 = Math.max(limbDir.l?.a ?? 0, limbDir.r?.a ?? 0), DR = 15, nStep = Math.max(1, Math.ceil((a0 - DR) / 15));
    let lock = st;
    for (let k = 1; k <= nStep; k++) {
      const deg = a0 + (DR - a0) * k / nStep;
      bend(() => { for (const [, chain, side] of LIMBS.slice(0, 2)) { const ra = deg * Math.PI / 180; aim(chain, V(side * Math.sin(ra), -Math.cos(ra), 0.05).normalize()); } });
      // which cloth is sleeve is settled while the arms still stand clear of the trunk (below ~40° a loose side panel
      // and the sleeve beside it touch, and would be taken for one)
      st = stage(deg < 40 ? lock : null); if (deg >= 40 || !lock) lock = st;
    }
    sleeveLock = lock;
  }
  // a pose fit (aim, point, crossed…): from there the arms are bent on into the pose itself, in steps of at most 15°,
  // the cloth weighed and pushed out again at each (its sleeves kept), so in that pose nothing is left stretched
  // between arm and ribs (bending a fit for arms-down that far leaves the cloth under the arm as a web)
  let GWd = null;
  if (pose) {
    GWd = GW.map((p) => p.clone());
    // how far each node lies off the arm's skin before the bend (only cloth lying on the arm stays pinned to it below)
    const onArm = new Float32Array(nN);
    { const { P, reg } = bodyNow(body), an = grid(P.filter((_, j) => reg[j] === 'l' || reg[j] === 'r'), 0.03);
      for (let i = 0; i < nN; i++) { const h = an(GW[i], 1, null, 3); onArm[i] = h.length ? 1 - ss(0.03, 0.05, Math.sqrt(h[0][0])) : 0; } }
    const segs = [['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'], ['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r']].filter(([b]) => pose[b]);
    const from = segs.map(([b, c]) => Pb(c).sub(Pb(b)).normalize()), to = segs.map(([b]) => V(...pose[b]).normalize());
    const ang = Math.max(0, ...from.map((f, i) => f.angleTo(to[i]))) * 180 / Math.PI, nStep = Math.max(1, Math.ceil(ang / 15));
    const qs = from.map((f, i) => new THREE.Quaternion().setFromUnitVectors(f, to[i])), I = new THREE.Quaternion();
    for (let k = 1; k <= nStep; k++) {
      // the last step poses the bones exactly as the figure will be (from rest, spine and all: `posed`), so the arms'
      // twist matches too (cloth blended across a bent elbow follows it)
      bend(() => { if (k === nStep && posed) { for (const [n, q] of Object.entries(rest)) bones[n].quaternion.copy(q); model.updateWorldMatrix(true, true); posed(); model.updateWorldMatrix(true, true); return; }
        segs.forEach(([b, c], i) => { const q = I.clone().slerp(qs[i], k / nStep); point(model, bones[b], bones[c], from[i].clone().applyQuaternion(q)); model.updateWorldMatrix(true, true); }); });
      st = stage(sleeveLock || st0);
    }
    // then the cloth settles: the sleeves stay on the arms, the rest is free to fold but not to stretch (no edge
    // longer than before the bend) nor to sink into the skin, so cloth spanning arm and ribs is drawn up under the
    // arm, as a real jacket rides up when the arms lift, instead of hanging as a web
    { const armB = new Set(); bl.forEach((b, i) => { if (/^(upperarm|lowerarm|hand)(_\w+)?_[lr]$/.test(b.name)) armB.add(i); });
      const inv = new Float32Array(nN); for (let i = 0; i < nN; i++) { let w = 0; for (const [b, x] of st.cur[i]) if (armB.has(b)) w += x; inv[i] = 1 - ss(0.5, 0.9, w) * onArm[i]; }
      const E = []; for (let i = 0; i < nN; i++) for (const j of W.adj[i]) if (j > i) E.push(i, j, GWd[i].distanceTo(GWd[j]) * 1.03);
      const { P, N, reg } = bodyNow(body), near = grid(P, 0.03), cor = GW.map(() => V()), cnt = new Uint16Array(nN), d = V();
      let worst = 0;
      for (let it = 0; it < 500; it++) {
        for (let i = 0; i < nN; i++) { cor[i].set(0, 0, 0); cnt[i] = 0; }
        let over = 0;
        for (let e = 0; e < E.length; e += 3) {
          const a = E[e], b = E[e + 1], L0 = E[e + 2], wa = inv[a], wb = inv[b]; if (wa + wb === 0) continue;
          d.subVectors(GW[b], GW[a]); const L = d.length(); if (L <= L0) continue;
          over++; d.multiplyScalar((L - L0) / L / (wa + wb));
          cor[a].addScaledVector(d, wa); cnt[a]++; cor[b].addScaledVector(d, -wb); cnt[b]++;
        }
        for (let i = 0; i < nN; i++) if (cnt[i]) GW[i].addScaledVector(cor[i], 1.5 / cnt[i]);
        if (it % 5 === 4) for (let i = 0; i < nN; i++) {   // out of the skin
          if (!inv[i]) continue; const r = near(GW[i], 3, (j) => reg[j] !== 'h', 4); if (!r.length) continue;
          let dm = Infinity, n = null; for (const [, j] of r) { const dj = GW[i].clone().sub(P[j]).dot(N[j]); if (dj < dm) { dm = dj; n = N[j]; } }
          if (dm < off) GW[i].addScaledVector(n, (off - dm) * inv[i]);
        }
        if (it === 499) worst = over;
      }
      if (globalThis.GARMENT_DEBUG) console.warn(`garment ${id}: settled, ${worst / 1} edges still stretched`);
      st = stage(sleeveLock || st0); }
    if (globalThis.GARMENT_DEBUG) console.warn(`garment ${id}: bent into pose ${poseName} in ${nStep} steps (${ang.toFixed(0)}°)`);
  }
  const { cur, caps } = st;
  // sleeves past the wrist: squeeze their forearm part so the cuff ends 1 cm past the wrist
  for (const c of caps) {
    const ax = c.W.clone().sub(c.E), L = ax.length(); ax.normalize();
    let tMax = 0; const idx = [];
    // sleeve cloth: skinned mostly to this forearm and hand, and within 8 cm of the forearm's axis (not a coat's hem
    // that hangs beside the hand)
    const fore = new Set([bl.indexOf(bones[`lowerarm_${c.sd}`]), bl.indexOf(bones[`hand_${c.sd}`])]);
    for (let i = 0; i < nN; i++) {
      let w = 0; for (const [b, x] of cur[i]) if (fore.has(b)) w += x;
      if (w < 0.5) continue;
      const t = GW[i].clone().sub(c.E).dot(ax), rad = GW[i].clone().sub(c.E).addScaledVector(ax, -t).length();
      if (t > 0 && rad < 0.08) { idx.push(i); tMax = Math.max(tMax, t); }
    }
    const tEnd = L + 0.01;
    if (globalThis.GARMENT_DEBUG) console.warn(`garment ${id} sleeve ${c.sd}: forearm ${L.toFixed(3)} cloth to ${tMax.toFixed(3)}`);
    if (tMax > tEnd) for (const i of idx) { const t = GW[i].clone().sub(c.E).dot(ax); GW[i].addScaledVector(ax, t * (tEnd / tMax) - t); }
  }
  // loose sleeves: cloth that moves with an arm but hangs well off it (a baggy sleeve's underside, the side panel the
  // sleeve took in as the arm came down) swings out as a fin when the arm lifts; it is drawn in, by its arm weight, to
  // within `sleeve` (3 cm) of the arm's skin. Not up at the armhole (the top 15 % of the upper arm), where it meets the trunk.
  { const { P, reg } = bodyNow(body), gap = def.sleeve ?? 0.03, disp = GW.map(() => V());
    const onSeg = (v, A, B) => { const ab = B.clone().sub(A), t = Math.max(0, Math.min(1, v.clone().sub(A).dot(ab) / ab.lengthSq())); return [t, A.clone().add(ab.multiplyScalar(t))]; };
    for (const c of caps) {
      const axis = (v) => { const u = onSeg(v, c.S, c.E), f = onSeg(v, c.E, c.T); return v.distanceTo(u[1]) <= v.distanceTo(f[1]) ? [u[0], u[1]] : [1 + f[0], f[1]]; };
      const AJ = []; for (let j = 0; j < P.length; j++) if (reg[j] === c.sd) AJ.push(j);
      const an = grid(AJ.map((j) => P[j]), 0.03);
      const armB = new Set(); bl.forEach((b, i) => { if (new RegExp(`^(upperarm|lowerarm|hand)(_\\w+)?_${c.sd}$`).test(b.name)) armB.add(i); });
      let n = 0;
      for (let i = 0; i < nN; i++) {
        let w = 0; for (const [b, x] of cur[i]) if (armB.has(b)) w += x;
        if (w < 0.3) continue;
        const [t, q] = axis(GW[i]); if (t < 0.15) continue;
        const h = an(GW[i], 1, null, 4); if (!h.length) continue;
        const sk = P[AJ[h[0][1]]], rs = sk.distanceTo(axis(sk)[1]), d = GW[i].distanceTo(q), lim = rs + gap;
        if (d <= lim) continue;
        disp[i].copy(q).sub(GW[i]).setLength((d - lim) * ss(0.3, 0.7, w) * ss(0.15, 0.3, t)); n++;
      }
      if (globalThis.GARMENT_DEBUG) console.warn(`garment ${id} sleeve ${c.sd}: ${n} loose nodes drawn in`);
    }
    let dd = disp;
    for (let pass = 0; pass < 3; pass++) dd = dd.map((d, i) => { const a = V(); for (const j of W.adj[i]) a.add(dd[j]); if (W.adj[i].length) a.divideScalar(W.adj[i].length); return a.length() > d.length() ? a : d; });
    for (let i = 0; i < nN; i++) GW[i].add(dd[i]);
  }

  // ---- un-skin in this pose to the body's bind (rest) pose, in its local space (unskin: see lib/hands.js)
  model.updateMatrixWorld(true);
  const toLocal = body.matrixWorld.clone().invert();
  const restPos = new Float32Array(nG * 3), si = new Uint16Array(nG * 4), sw = new Float32Array(nG * 4), v = V();
  for (let i = 0; i < nG; i++) {
    const n = W.node[i], top = [...cur[n]].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, t) => a + t[1], 0) || 1;
    top.forEach(([b, w], c) => { si[i * 4 + c] = b; sw[i * 4 + c] = w / sum; });
    v.copy(GW[n]).applyMatrix4(toLocal); unskin(body, v, si, sw, i); restPos.set([v.x, v.y, v.z], i * 3);
  }
  for (const [n, q] of Object.entries(rest)) bones[n].quaternion.copy(q);
  model.updateWorldMatrix(true, true);
  // bridges: a triangle joining a forearm's sleeve to torso cloth (scans often fuse a cuff to the hem beside it) would
  // stretch into a spike as soon as the arm moves: it is dropped (the armhole, up at the shoulder, is never cut)
  const drop = [];
  { const ix = geo.index ? geo.index.array : [...Array(nG).keys()], fa = (i) => st.foreArm[W.node[i]], tor = (i) => !st.sleeveSd[W.node[i]];
    // and trunk cloth below the armpit that the arm now lies in (a side panel under an arm modelled held out): hidden by the sleeve here, it
    // would stand out of it as soon as the arm moves
    const { P, N, reg } = bodyNow(body), armNear = grid(P.filter((_, j) => reg[j] === 'l' || reg[j] === 'r'), 0.03), AJ = [];
    for (let j = 0; j < P.length; j++) if (reg[j] === 'l' || reg[j] === 'r') AJ.push(j);
    const buried = new Uint8Array(nN);
    const pitY = (Pb('upperarm_l').y + Pb('upperarm_r').y) / 2 - 0.1;
    for (let n = 0; n < nN; n++) { if (st.sleeveSd[n] || GW[n].y > pitY) continue; const h = armNear(GW[n], 3, null, 3); if (!h.length) continue;
      let d = Infinity; for (const [, k] of h) d = Math.min(d, GW[n].clone().sub(P[AJ[k]]).dot(N[AJ[k]])); if (d < -0.004) buried[n] = 1; }
    const bur = (i) => buried[W.node[i]];
    for (let t = 0; t + 2 < ix.length; t += 3) { const v = [ix[t], ix[t + 1], ix[t + 2]]; if (!pose && ((v.some(fa) && v.some(tor)) || v.every(bur))) drop.push(t / 3); }
    if (globalThis.GARMENT_DEBUG) console.warn(`garment ${id}: ${drop.length} bridge / buried triangles dropped`); }
  const rk = new Uint8Array(nG); for (let i = 0; i < nG; i++) rk[i] = Math.max(0, rankOf ? rankOf[W.node[i]] : 0);
  if (globalThis.GARMENT_RANKS === 'sleeve') for (let i = 0; i < nG; i++) rk[i] = st.sleeveSd[W.node[i]] ? (st.sleeveF[W.node[i]] >= 1 ? 1 : 2) : 0;
  const fit = { drop: Uint32Array.from(drop), rank: rk, pos: restPos, si, sw, limbs: Object.fromEntries(Object.entries(limbDir).map(([k, b]) => [k, [b.a, b.b]])), T };
  fitCache.set(key, fit);
  await saveFit(fid, fit, nB);
  return fit;
}

// <id>.fit.bin: u32 [magic, vertices, body vertices, dropped triangles], f32 positions ×3, f32 weights ×4,
// u16 bone indices ×4, u8 layer (padded to 4 bytes), u32 dropped triangle numbers
const MAGIC = 0x47524d33;   // 'GRM3'
async function loadFit(id, nG, nB) {
  try {
    const r = await fetch(`${BASE}${id}.fit.bin`); if (!r.ok) return null;
    const b = await r.arrayBuffer(), h = new Uint32Array(b, 0, 4);
    if (h[0] !== MAGIC || h[1] !== nG || h[2] !== nB) return null;
    let o = 16; const pos = new Float32Array(b.slice(o, o += nG * 12)), sw = new Float32Array(b.slice(o, o += nG * 16)), si = new Uint16Array(b.slice(o, o += nG * 8));
    const rank = new Uint8Array(b.slice(o, o += nG)); o = (o + 3) & ~3;
    const drop = new Uint32Array(b.slice(o, o + h[3] * 4));
    return { pos, sw, si, rank, drop, saved: true };
  } catch { return null; }
}
async function saveFit(id, fit, nB) {
  const nG = fit.pos.length / 3, o4 = (16 + nG * 37 + 3) & ~3, buf = new Uint8Array(o4 + fit.drop.length * 4);
  new Uint32Array(buf.buffer, 0, 4).set([MAGIC, nG, nB, fit.drop.length]);
  let o = 16;
  buf.set(new Uint8Array(fit.pos.buffer), o); o += nG * 12; buf.set(new Uint8Array(fit.sw.buffer), o); o += nG * 16;
  buf.set(new Uint8Array(fit.si.buffer), o); o += nG * 8; buf.set(fit.rank, o);
  buf.set(new Uint8Array(fit.drop.buffer), o4);
  try { await fetch(`${BASE}${id}.fit.bin`, { method: 'PUT', body: buf }); } catch { /* read-only server: fit again next time */ }
}

/** the garment's texture with its main cloth recoloured to `color` (folds, knit and stitching kept); cached */
function recolour(tex, color) {
  const k = `${tex.uuid}|${color}`;
  if (texCache.has(k)) return texCache.get(k);
  const img = tex.image, w = img.width, h = img.height;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
  const id = cx.getImageData(0, 0, w, h), d = id.data;
  // the dominant cloth colour: median of a coarse sample
  const rs = [], gs = [], bs = []; for (let i = 0; i < d.length; i += 4 * 97) { rs.push(d[i]); gs.push(d[i + 1]); bs.push(d[i + 2]); }
  const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  const D = [med(rs), med(gs), med(bs)], T = new THREE.Color(color).getRGB({}, THREE.SRGBColorSpace), Tt = [T.r * 255, T.g * 255, T.b * 255];   // texels are sRGB
  const s2 = 2 * 55 * 55;
  for (let i = 0; i < d.length; i += 4) {
    const dr = d[i] - D[0], dg = d[i + 1] - D[1], db = d[i + 2] - D[2];
    const wgt = Math.exp(-(dr * dr + dg * dg + db * db) / s2);   // how much this texel is the main cloth
    for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, d[i + c] + wgt * (Tt[c] - D[c])));
  }
  cx.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.flipY = tex.flipY; t.colorSpace = tex.colorSpace; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.anisotropy = 4; t.userData.keep = true;
  texCache.set(k, t);
  return t;
}

/**
 * Put garment `id` on a man (model = the human's model group, body = its body mesh, in the rest pose).
 * opts: color (recolour the main cloth), point (humans.js bone aimer). Returns the SkinnedMesh.
 */
export async function wearGarment(model, bones, body, id, { color, point, pose, poseName, posed } = {}) {
  const def = await garmentDef(id);
  const gltf = await (gltfCache[def.file] ??= loader.loadAsync(BASE + def.file));
  let src = null; gltf.scene.updateWorldMatrix(true, true); gltf.scene.traverse((m) => { if (m.isMesh && !src) src = m; });
  const fit = await fitGarment(model, bones, body, id, point, def, src, poseName ? pose : null, poseName ? poseName : '', poseName ? posed : null);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(fit.pos, 3));
  for (const a of ['uv']) if (src.geometry.attributes[a]) g.setAttribute(a, src.geometry.attributes[a]);
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(fit.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(fit.sw, 4));
  { const ix = src.geometry.index ? src.geometry.index.array : [...Array(fit.pos.length / 3).keys()], gone = new Set(fit.drop || []), keep = [];
    for (let t = 0; t + 2 < ix.length; t += 3) if (!gone.has(t / 3)) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    g.setIndex(keep); }
  g.computeVertexNormals();
  const sm0 = src.material, map = sm0.map && color != null ? recolour(sm0.map, color) : sm0.map;
  const mat = new THREE.MeshStandardMaterial({ map, color: map ? 0xffffff : (color ?? sm0.color), roughness: def.roughness ?? 0.9, metalness: 0, side: THREE.DoubleSide });
  if (globalThis.GARMENT_RANKS) { const c = new Float32Array(fit.rank.length * 3); fit.rank.forEach((r, i) => c.set([[1, 0.2, 0.2], [0.2, 1, 0.2], [0.2, 0.4, 1], [1, 1, 0.2]][r % 4], i * 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); mat.map = null; mat.vertexColors = true; mat.color.set(0xffffff); }
  const m = new THREE.SkinnedMesh(g, mat);
  m.name = 'garment_real_' + id; m.userData.garment = def; m.userData.rank = fit.rank;
  m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale);
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  body.parent.add(m); m.bind(body.skeleton, body.bindMatrix);
  m.userData.collarColor = collarColour(m, map);
  return m;
}

/** average colour of the cloth at the top of the collar (for the head's neckband) */
function collarColour(m, map) {
  const pos = m.geometry.attributes.position, uv = m.geometry.attributes.uv;
  if (!map || !uv || !map.image) return null;
  let top = -Infinity; for (let i = 0; i < pos.count; i++) top = Math.max(top, pos.getY(i));
  const img = map.image, cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0); const d = cx.getImageData(0, 0, cv.width, cv.height).data;
  const H = top - (top - pos.array.reduce((a, x, i) => (i % 3 === 1 ? Math.min(a, x) : a), Infinity)) * 0.04;
  const c = [0, 0, 0]; let n = 0;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < H) continue;
    const x = Math.floor((uv.getX(i) % 1) * (cv.width - 1)), y = Math.floor((map.flipY ? 1 - uv.getY(i) % 1 : uv.getY(i) % 1) * (cv.height - 1));
    const o = (y * cv.width + x) * 4; c[0] += d[o]; c[1] += d[o + 1]; c[2] += d[o + 2]; n++;
  }
  if (!n) return null;
  return new THREE.Color().setRGB(c[0] / n / 255, c[1] / n / 255, c[2] / n / 255, THREE.SRGBColorSpace).getHex();
}

/**
 * Drop the body, arm and shell-clothing triangles the real garments hide (rest pose, all in the body's local space): a skin vertex is
 * hidden when its 6 nearest cloth points all lie outside it (in the cloth's own outward direction) within 6 cm.
 */
export function cover(model) {
  const garments = [], skins = [];
  model.traverse((m) => { if (!m.isSkinnedMesh || !m.visible && !/^arm_/.test(m.name)) return; if (m.userData.garment) garments.push(m); else if (m.name === 'body' || /^arm_[lr]$/.test(m.name) || m.userData.shell) skins.push(m); });
  if (!garments.length) return;
  model.updateWorldMatrix(true, true);
  const GP = [], GN = [];
  for (const g of garments) {
    const pos = g.geometry.attributes.position, nor = g.geometry.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(g.matrixWorld);
    for (let i = 0; i < pos.count; i++) { GP.push(V().fromBufferAttribute(pos, i).applyMatrix4(g.matrixWorld)); GN.push(V().fromBufferAttribute(nor, i).applyMatrix3(nm).normalize()); }
  }
  const covered = (p, near, P, N, ok, k = 4, R = 0.12, need = k) => {
    const r = near(p, k, ok, 3), d = V();
    // covered: (all, or `need`) of the nearest cloth vertices lie outside, toward where their own surface faces out
    return r.length >= k && r.filter(([d2, j]) => d2 < R * R && d.copy(P[j]).sub(p).dot(N[j]) > 0.5 * Math.sqrt(d2)).length >= need;
  };
  const near = grid(GP, 0.04);
  const drop = (mesh, hid) => {
    const ix = mesh.geometry.index.array, keep = [];
    for (let t = 0; t < ix.length; t += 3) if (!(hid[ix[t]] && hid[ix[t + 1]] && hid[ix[t + 2]])) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    const g2 = new THREE.BufferGeometry(); for (const k in mesh.geometry.attributes) g2.setAttribute(k, mesh.geometry.attributes[k]);
    g2.setIndex(keep); g2.groups = mesh.geometry.groups; mesh.geometry = g2;
  };
  for (const s of skins) {
    const pos = s.geometry.attributes.position, n = pos.count, hid = new Uint8Array(n), p = V();
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(s.matrixWorld);
      if (covered(p, near, GP, GN, null, 6, 0.06)) { hid[i] = 1; continue; }
      // a shell (trousers under a sweater) may bulge through the cloth, the seat through a hem: where it lies within
      // 4 cm of cloth that runs on both above and below it, it is under that garment whichever side it pokes out
      if (s.userData.shell) { const r = near(p, 10, null, 2); if (r.length && r[0][0] < 0.04 * 0.04 && r.some(([, j]) => GP[j].y < p.y - 0.015) && r.some(([, j]) => GP[j].y > p.y + 0.015)) hid[i] = 1; }
    }
    drop(s, hid);
  }
  // a garment's inner pieces (a shirt's cuffs and collar under the jacket) where its outer pieces cover them
  let o = 0;
  for (const g of garments) {
    const pos = g.geometry.attributes.position, n = pos.count, rk = g.userData.rank;
    if (rk && rk.some((x) => x > 0)) {
      const hid = new Uint8Array(n);
      // or where, straight out from the body's axis, an outer piece passes within 8 cm (sampled every 1 cm)
      const ax = V().setFromMatrixPosition(model.matrixWorld), dir = V(), q = V();
      const og = grid(GP.slice(o, o + n), 0.02);
      for (let i = 0; i < n; i++) {
        if (covered(GP[o + i], near, GP, GN, (j) => j >= o && j < o + n && rk[j - o] > rk[i], 8, 0.05, 5)) { hid[i] = 1; continue; }
        dir.set(GP[o + i].x - ax.x, 0, GP[o + i].z - ax.z); if (dir.lengthSq() < 1e-6) continue; dir.normalize();
        for (let t = 0.01; t <= 0.08 && !hid[i]; t += 0.01) { q.copy(GP[o + i]).addScaledVector(dir, t); const h = og(q, 1, (j) => rk[j] > rk[i], 2); if (h.length && h[0][0] < 0.012 * 0.012) hid[i] = 1; }
      }
      if (globalThis.GARMENT_DEBUG) console.warn(`cover: ${hid.reduce((a, x) => a + x, 0)} of ${rk.filter((x) => x === 0).length} inner vertices hidden`);
      drop(g, hid);
    }
    o += n;
  }
}
