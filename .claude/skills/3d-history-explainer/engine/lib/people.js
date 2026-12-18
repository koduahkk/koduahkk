// Ready-made dressed people (scanned/low-poly character packs) auto-rigged onto the engine's human skeleton, so
// every pose, walk and gesture in humans.js works on them. Use through humans.human({ person: 'citizen04', ... }).
//
// How the auto-rig works (no rig needed in the source model, only a standing A- or T-pose facing +z):
//   1. a MakeHuman donor of the same sex is scaled to the person's height;
//   2. the donor's arms and legs are swung through a range of angles and left where their surface best overlaps the
//      person's, so both stand in the same pose;
//   3. every vertex of the person copies the skin weights of the nearest donor vertices (body and clothes); a vertex
//      inside an arm's capsule may only copy from that arm, so sleeves never stick to the ribs;
//   4. the person is bound to the donor's bones in that pose and the donor's own meshes are hidden.
// Library: engine/assets/people/index.json (id → file, sex, height, look). Add packs with scripts/import_people.py.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = '/engine/assets/people/';
const loader = new GLTFLoader();
let indexP = null;
const cache = {};
export const library = () => (indexP ??= fetch(BASE + 'index.json').then((r) => r.json()));
const loadPerson = async (id) => {
  const lib = await library();
  const p = lib[id];
  if (!p) throw new Error(`people: unknown person "${id}" (see engine/assets/people/index.json)`);
  return { def: p, gltf: await (cache[p.file] ??= loader.loadAsync(BASE + p.file)) };
};
export const personDef = async (id) => (await loadPerson(id)).def;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const fitCache = new Map();

/** spatial hash for nearest-vertex lookups: near(p, k, filter?) → [[dist², index] …] */
function grid(points, cell) {
  const g = new Map(), key = (x, y, z) => `${x},${y},${z}`;
  points.forEach((p, i) => {
    const k = key(Math.floor(p.x / cell), Math.floor(p.y / cell), Math.floor(p.z / cell));
    (g.get(k) || g.set(k, []).get(k)).push(i);
  });
  return (p, k, ok = null, maxR = 12) => {
    const cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell), cz = Math.floor(p.z / cell);
    for (let r = 1; r < maxR; r++) {
      const found = [];
      for (let x = cx - r; x <= cx + r; x++) for (let y = cy - r; y <= cy + r; y++) for (let z = cz - r; z <= cz + r; z++)
        for (const i of g.get(key(x, y, z)) || []) if (!ok || ok(i)) found.push([points[i].distanceToSquared(p), i]);
      if (found.length >= k) return found.sort((a, b) => a[0] - b[0]).slice(0, k);
    }
    return [];
  };
}

const ARM = { l: /^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)(_\w+)?_l$/, r: /^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)(_\w+)?_r$/ };
const LEG = { l: /^(thigh|calf|foot|ball)(_\w+)?_l$/, r: /^(thigh|calf|foot|ball)(_\w+)?_r$/ };
const LIMBS = [
  ['l', ARM.l, [['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'], ['hand_l', 'middle_01_l']], 1],
  ['r', ARM.r, [['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r'], ['hand_r', 'middle_01_r']], -1],
  ['L', LEG.l, [['thigh_l', 'calf_l'], ['calf_l', 'foot_l']], 1],
  ['R', LEG.r, [['thigh_r', 'calf_r'], ['calf_r', 'foot_r']], -1],
];

/**
 * Replace the donor's look with the person's. model = the donor clone (already height-scaled, rest pose),
 * bones = its bones by name, point = humans.js point(). Returns { meshes, def }.
 */
export async function wearPerson(model, bones, id, point, debug = false, { asBody = false } = {}) {
  const { def, gltf } = await loadPerson(id);
  let body = null;
  model.traverse((m) => { if (m.isSkinnedMesh && m.name === 'body') body = m; });
  model.updateWorldMatrix(true, true);
  const H = new THREE.Box3().setFromObject(model).getSize(V(0, 0, 0)).y;
  const u = H / 1.75;   // length unit scaled to this height

  // the person, in the donor model's local space at the donor's height
  const src = []; gltf.scene.traverse((m) => { if (m.isMesh) src.push(m); });
  const h0 = new THREE.Box3().setFromObject(gltf.scene).getSize(V(0, 0, 0)).y;
  const k = H / h0 / model.scale.x;
  const meshes = src.map((m) => {
    const geo = m.geometry.clone(); geo.scale(k, k, k);
    const mats = [].concat(m.material).map((x) => { const c = x.clone(); c.side = THREE.FrontSide; return c; });
    const sm = new THREE.SkinnedMesh(geo, Array.isArray(m.material) ? mats : mats[0]);
    sm.name = 'person_' + m.name; sm.castShadow = sm.receiveShadow = true; sm.frustumCulled = false;
    model.add(sm); return sm;
  });
  model.updateWorldMatrix(true, true);

  // donor vertices (body + clothes) with their skin weights, in a shared bone list
  const donors = []; model.traverse((m) => { if (m.isSkinnedMesh && !m.name.startsWith('person_') && !/eye|brow|lash|teeth|tongue|hair/i.test(m.name)) donors.push(m); });
  const boneList = [...body.skeleton.bones];
  const dsrc = [], dw = [];
  for (const d of donors) {
    const map = d.skeleton.bones.map((bn) => { let i = boneList.indexOf(bn); if (i < 0) { boneList.push(bn); i = boneList.length - 1; } return i; });
    const si = d.geometry.attributes.skinIndex, sw = d.geometry.attributes.skinWeight;
    for (let i = 0; i < d.geometry.attributes.position.count; i++) {
      dsrc.push([d, i]);
      const w = []; for (let c = 0; c < 4; c++) { const x = sw.getComponent(i, c); if (x > 0) w.push([map[si.getComponent(i, c)], x]); }
      dw.push(w);
    }
  }
  const dreg = dw.map((w) => { if (!w.length) return ''; const nm = boneList[w.reduce((a, b) => (b[1] > a[1] ? b : a))[0]].name;
    for (const [tag, re] of LIMBS) if (re.test(nm)) return tag; return ''; });
  const _v = new THREE.Vector3();
  const donorPos = (j) => { const [d, i] = dsrc[j]; d.getVertexPosition(i, _v); return _v.applyMatrix4(d.matrixWorld).clone(); };

  // the person's vertices in world space, and a lookup for "how far is the person's surface from here"
  const verts = [];
  for (const m of meshes) { const pos = m.geometry.attributes.position; for (let i = 0; i < pos.count; i++) verts.push(V(0, 0, 0).fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld)); }
  const pnear = grid(verts, 0.03 * u);
  const P = (b) => bones[b].getWorldPosition(V(0, 0, 0));

  // 1-2. swing each limb (straight) through a fan of directions; keep the one whose donor surface lies on the person
  const ck = `${id}|${body.geometry.uuid}`;
  let fit = fitCache.get(ck);
  // always swing a limb from its rest pose, as humans.js poses do, so no twist creeps in about the bone's axis
  const rest = Object.fromEntries(Object.entries(bones).map(([n, b]) => [n, b.quaternion.clone()]));
  const aim = (chain, dir) => { for (const [bn] of chain) bones[bn].quaternion.copy(rest[bn]); model.updateWorldMatrix(true, true);
    for (const [bn, cn] of chain) point(model, bones[bn], bones[cn], dir); model.updateWorldMatrix(true, true); };
  if (!fit) {
    fit = {};
    // the person's arm vertices: high enough, and clear of the donor's torso, head and legs
    for (const d of donors) d.skeleton.update();
    const coreIdx = dreg.map((r, j) => (r === 'l' || r === 'r' ? -1 : j)).filter((j) => j >= 0);
    const core = grid(coreIdx.map((j) => donorPos(j)), 0.03 * u);
    const sh = P('upperarm_l').y, shx = Math.abs(P('upperarm_l').x);
    const pArm = { l: [], r: [] };
    for (const v of verts) {
      if (v.y < 0.3 * H || v.y > sh - 0.04 * u || Math.abs(v.x) < 0.8 * shx) continue;   // below the shoulder, outside the neck/hair
      const r = core(v, 1, null, 3);
      if (!r.length || r[0][0] > (0.035 * u) ** 2) pArm[v.x > 0 ? 'l' : 'r'].push(v);
    }
    const pArmS = { l: pArm.l.filter((_, n) => n % 3 === 0), r: pArm.r.filter((_, n) => n % 3 === 0) };
    for (const [tag, , chain, side] of LIMBS) {
      const idx = dreg.map((r, j) => (r === tag ? j : -1)).filter((j) => j >= 0).filter((_, n) => n % 7 === 0);
      const arm = tag === 'l' || tag === 'r';
      const cap = 0.08 * u;
      const score = () => {
        for (const d of donors) d.skeleton.update();
        const dp = idx.map((j) => donorPos(j));
        let s = 0; for (const p of dp) { const r = pnear(p, 1, null, 4); s += r.length ? Math.min(Math.sqrt(r[0][0]), cap) : cap; }
        s /= dp.length;
        const theirs = arm ? pArmS[tag] : null;    // two-way for arms: the person's arm must lie on the donor's too
        if (theirs?.length) {
          const dg = grid(dp, 0.03 * u);
          const ds = theirs.map((v) => { const r = dg(v, 1, null, 4); return r.length ? Math.min(Math.sqrt(r[0][0]), cap) : cap; }).sort((x, y) => x - y);
          const keep = ds.slice(0, Math.max(1, Math.floor(ds.length * 0.6)));   // trimmed: stray hair/cloth points don't vote
          s += keep.reduce((a, x) => a + x, 0) / keep.length;
        }
        return s;
      };
      let best = null;
      const tryDir = (a, b) => {
        const ra = a * Math.PI / 180, rb = b * Math.PI / 180;
        const dir = V(side * Math.sin(ra) * Math.cos(rb), -Math.cos(ra) * Math.cos(rb), Math.sin(rb));
        aim(chain, dir);
        const s = score();
        if (!best || s < best.s) best = { s, dir, a, b };
      };
      if (arm) {
        // arms: point at the person's hand — the arm point furthest out sideways (arm points are clear of the
        // donor's torso, below the shoulder and outside the neck and hair, so hips, skirts and hair don't count)
        const pts = pArm[tag], S = P(chain[0][0]);
        const tipPts = pts.slice().sort((x, y) => Math.abs(y.x) - Math.abs(x.x)).slice(0, Math.max(3, Math.round(pts.length * 0.01)));
        const tip = tipPts.reduce((acc, v) => acc.add(v), V(0, 0, 0)).divideScalar(tipPts.length || 1);
        const dir = pts.length ? tip.sub(S).normalize() : V(side * 0.7, -0.7, 0);
        aim(chain, dir);
        best = { s: 0, dir, a: Math.round(Math.acos(-dir.y) * 180 / Math.PI), b: Math.round(Math.asin(dir.z) * 180 / Math.PI) };
      } else {
        // legs: small spread and forward/back tilt, keep the one whose surface lies on the person
        for (const a of [-4, 0, 4, 8, 12]) for (const b of [-6, 0, 6]) tryDir(a, b);
        const { a: a0, b: b0 } = best;
        for (const da of [-2, 0, 2]) for (const db of [-2, 0, 2]) if (da || db) tryDir(a0 + da, b0 + db);
      }
      aim(chain, best.dir);
      if (globalThis.PEOPLE_DEBUG) console.warn(`people fit ${id} ${tag}: a=${best.a} b=${best.b} score=${best.s.toFixed(4)} personArmPts=${arm ? pArmS[tag].length : '-'}`);
      fit[tag] = best.dir.toArray();
    }
  } else {
    for (const [tag, , chain] of LIMBS) aim(chain, V(...fit[tag]));
  }
  model.updateWorldMatrix(true, true);
  for (const d of donors) d.skeleton.update();

  if (debug) { meshes.forEach((m) => { const g = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: 0xff2020, wireframe: true })); g.userData.keepMaterial = true; model.add(g); m.visible = false; });
    model.traverse((m) => { if (m.isMesh && !m.name.startsWith('person_') && !m.material.wireframe) { m.material = new THREE.MeshBasicMaterial({ color: 0x3060ff, transparent: true, opacity: 0.5 }); m.userData.keepMaterial = true; } });
    return { meshes, def, debug: true }; }

  // 3. skin weights from the nearest donor vertices whose surface faces the same way (cached with the fit): the
  //    inside of a sleeve faces the ribs while the ribs face the sleeve, so arms and torso never swap weights
  if (!fit.skin) {
    const dv = dsrc.map((_, j) => donorPos(j));
    const dn = [];
    { let o = 0;
      for (const d of donors) {
        const n = d.geometry.attributes.position.count, g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(dv.slice(o, o + n).flatMap((v) => v.toArray()), 3));
        if (d.geometry.index) g.setIndex(d.geometry.index);
        g.computeVertexNormals();
        const na = g.attributes.normal; for (let i = 0; i < n; i++) dn.push(V(0, 0, 0).fromBufferAttribute(na, i));
        o += n;
      } }
    const near = grid(dv, 0.04 * u);
    // low-poly hands are mittens: finger weights go to the hand bone, so finger curls can't tear them
    // arm capsules along the fitted bones (shoulder → elbow → wrist → past the fingertips): a vertex well inside one
    // may only copy from that arm
    const seg = (v, A, B) => { const ab = B.clone().sub(A), t = Math.max(0, Math.min(1, v.clone().sub(A).dot(ab) / ab.lengthSq())); return [t, v.distanceTo(A.clone().add(ab.multiplyScalar(t)))]; };
    const caps = ['l', 'r'].map((sd) => {
      const S = P(`upperarm_${sd}`), E = P(`lowerarm_${sd}`), W = P(`hand_${sd}`), M = P(`middle_01_${sd}`);
      const T = M.clone().add(M.clone().sub(W).multiplyScalar(2.0));
      const out = V(sd === 'l' ? 1 : -1, 0, 0);
      const thick = verts.filter((v) => { const [t, d] = seg(v, S, E); return t > 0.3 && t < 0.9 && d < 0.1 * u && v.clone().sub(S).dot(out) > 0; })
        .map((v) => seg(v, S, E)[1]).sort((x, y) => x - y);
      const R = Math.min(0.075 * u, (thick[Math.floor(thick.length * 0.8)] || 0.045 * u) * 1.1);
      return { sd, R, S, E, W, T };
    });
    const near3 = (v, A, B) => { const ab = B.clone().sub(A), t = Math.max(0, Math.min(1, v.clone().sub(A).dot(ab) / ab.lengthSq())); return A.clone().add(ab.multiplyScalar(t)); };
    // separate garment shells (library people): distance to the arm capsules alone; 1 inside a capsule (past the
    // shoulder), falling to 0 at 1.8 radii: the band between is webbing
    const shellArmness = (v) => {
      let best = { sd: '', f: 0 };
      for (const c of caps) {
        const a = seg(v, c.S, c.E), d = Math.min(a[0] > 0.25 ? a[1] : Infinity, seg(v, c.E, c.W)[1], seg(v, c.W, c.T)[1] / 1.3);
        const f = d < c.R ? 1 : (a[0] > 0.25 || d === seg(v, c.E, c.W)[1]) ? Math.max(0, Math.min(1, (1.8 * c.R - d) / (0.8 * c.R))) : 0;
        if (f > best.f) best = { sd: c.sd, f };
      }
      return best;
    };
    const notArm = (j) => dreg[j] !== 'l' && dreg[j] !== 'r';
    const fold = boneList.map((b, i) => { const m = /^(thumb|index|middle|ring|pinky)_.*_(l|r)$/.exec(b.name); return m ? boneList.indexOf(bones[`hand_${m[2]}`]) : i; });
    // arms by connectivity: grow each arm along mesh edges from its forearm, never back past the shoulder and never
    // far from the arm's bones. A hand resting on a thigh touches it but shares no edge with it, so it stays arm.
    // Vertices are joined by position first (UV seams split them in most files).
    const armOf = new Map();          // `${mesh}:${vertex}` → 'l' | 'r'
    // only for a one-piece welded body (the base bodies): people made of separate garment shells keep the capsule rule
    if (asBody) {
      const keyOf = (v) => `${Math.round(v.x * 2e4)},${Math.round(v.y * 2e4)},${Math.round(v.z * 2e4)}`;
      const node = new Map(), nodes = [], members = [], norms = [];
      meshes.forEach((m, mi) => {
        const pos = m.geometry.attributes.position, nor = m.geometry.attributes.normal, v = new THREE.Vector3();
        const nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          const k = keyOf(v); let n = node.get(k);
          if (n == null) { n = nodes.length; node.set(k, n); nodes.push(v.clone()); members.push([]); norms.push(nor ? V(0, 0, 0).fromBufferAttribute(nor, i).applyMatrix3(nm).normalize() : null); }
          members[n].push(`${mi}:${i}`);
        }
      });
      const adj = nodes.map(() => new Set());
      meshes.forEach((m, mi) => {
        const pos = m.geometry.attributes.position, v = new THREE.Vector3();
        const nid = (i) => node.get(keyOf(v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld)));
        const ix = m.geometry.index ? m.geometry.index.array : [...Array(pos.count).keys()];
        for (let t = 0; t + 2 < ix.length; t += 3) {
          const a = nid(ix[t]), b = nid(ix[t + 1]), c = nid(ix[t + 2]);
          adj[a].add(b); adj[a].add(c); adj[b].add(a); adj[b].add(c); adj[c].add(a); adj[c].add(b);
        }
      });
      for (const c of caps) {
        const poly = (v) => Math.min(seg(v, c.S, c.E)[1], seg(v, c.E, c.W)[1], seg(v, c.W, c.T)[1]);
        // skin of a limb faces away from the limb's bone; the flank or thigh it lies against faces toward it
        const faces = (n) => { const v = nodes[n], nn = norms[n]; if (!nn) return true;
          const cs = [[seg(v, c.S, c.E)[1], c.S, c.E], [seg(v, c.E, c.W)[1], c.E, c.W], [seg(v, c.W, c.T)[1], c.W, c.T]].sort((x, y) => x[0] - y[0]);
          return nn.dot(v.clone().sub(near3(v, cs[0][1], cs[0][2])).normalize()) > -0.3; };
        const ok = (n) => { const v = nodes[n]; const d = poly(v); return seg(v, c.S, c.E)[0] > 0.2 && d < 1.7 * c.R && (d < 0.9 * c.R || faces(n)); };
        const seen = new Uint8Array(nodes.length), queue = [];
        nodes.forEach((v, n) => { const e = seg(v, c.E, c.W); if (e[0] > 0.2 && e[0] < 0.8 && e[1] < c.R) { seen[n] = 1; queue.push(n); } });
        for (let h = 0; h < queue.length; h++) for (const nb of adj[queue[h]]) if (!seen[nb] && ok(nb)) { seen[nb] = 1; queue.push(nb); }
        // close the gaps the facing test leaves (elbow points, finger webs): a vertex most of whose neighbours are arm is arm
        for (let pass = 0; pass < 8; pass++) {
          const add = [];
          for (const n of queue) for (const nb of adj[n]) if (!seen[nb] && seg(nodes[nb], c.S, c.E)[0] > 0.2 && poly(nodes[nb]) < 2 * c.R) {
            let k = 0; for (const x of adj[nb]) k += seen[x]; if (k * 2 > adj[nb].size) add.push(nb);
          }
          if (!add.length) break;
          for (const nb of add) if (!seen[nb]) { seen[nb] = 1; queue.push(nb); }
        }
        for (const n of queue) for (const id of members[n]) armOf.set(id, c.sd);
      }
    }
    fit.skin = meshes.map((m, mi) => {
      const pos = m.geometry.attributes.position, nor = m.geometry.attributes.normal, cnt = pos.count;
      const idx = new Uint16Array(cnt * 4), wts = new Float32Array(cnt * 4), p = new THREE.Vector3(), q = new THREE.Vector3();
      for (let i = 0; i < cnt; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        // weights from nearby donor vertices facing the same way (not much further than the nearest one)
        const gather = (ok) => {
          let cand = near(p, 24, ok);
          if (!cand.length) return null;
          if (nor) {
            const lim = (Math.sqrt(cand[0][0]) + 0.03 * u) ** 2;
            const facing = cand.filter(([d2, j]) => d2 <= lim && dn[j].dot(q) > 0.3);
            if (facing.length) cand = facing;
          }
          const acc = new Map();
          for (const [d2, j] of cand.slice(0, 6)) { const w0 = 1 / (Math.sqrt(d2) + 0.004); for (const [b0, w] of dw[j]) { const bi = fold[b0]; acc.set(bi, (acc.get(bi) || 0) + w * w0); } }
          const sum = [...acc.values()].reduce((a, x) => a + x, 0) || 1;
          for (const [k2, x] of acc) acc.set(k2, x / sum);
          return acc;
        };
        if (nor) q.fromBufferAttribute(nor, i).normalize();
        const conn = armOf.get(`${mi}:${i}`);
        if (globalThis.PEOPLE_ARMVIS && mi === 0) (fit.armVis ??= [])[i] = conn === 'l' ? 1 : conn === 'r' ? 2 : 0;
        // 0 body, 1 arm above the elbow, 2 forearm or hand (the part that rests on the thigh)
        if (mi === 0) (fit.armLab ??= new Uint8Array(cnt))[i] = !conn ? 0 : (() => { const c = caps.find((x) => x.sd === conn); const ab = c.E.clone().sub(c.S); return p.clone().sub(c.S).dot(ab) / ab.lengthSq() > 0.85 ? 2 : 1; })();
        // one-piece body: arm or not is decided by mesh connectivity; shells: by the capsules
        let sd, f;
        if (asBody) { sd = conn || ''; f = conn ? 1 : 0; } else ({ sd, f } = shellArmness(p));
        let acc;
        if (f >= 1) acc = gather((j) => dreg[j] === sd) || gather(null);
        else {
          acc = (asBody && gather(notArm)) || gather(null) || new Map();
          if (f > 0) {   // webbing between arm and body: blend toward the arm, so it folds in instead of sticking out
            const am = gather((j) => dreg[j] === sd);
            if (am) { const m2 = new Map(); for (const [k2, x] of acc) m2.set(k2, x * (1 - f)); for (const [k2, x] of am) m2.set(k2, (m2.get(k2) || 0) + x * f); acc = m2; }
          }
        }
        if (!acc.size) acc.set(boneList.indexOf(bones.pelvis), 1);
        const top = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, t) => a + t[1], 0) || 1;
        top.forEach(([b, w], c) => { idx[i * 4 + c] = b; wts[i * 4 + c] = w / sum; });
      }
      return { idx, wts };
    });
    fit.boneNames = boneList.map((b) => b.name);
    fitCache.set(ck, fit);
  }
  // 4. bind in this pose (bone inverses taken from it), then hide the donor
  const skeleton = new THREE.Skeleton(fit.boneNames.map((n) => bones[n]));
  meshes.forEach((m, i) => {
    m.geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(fit.skin[i].idx, 4));
    m.geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(fit.skin[i].wts, 4));
    m.bind(skeleton, m.matrixWorld);
  });
  if (asBody) return becomeBody(model, bones, meshes, body, rest, fit, def);
  model.traverse((m) => { if (m.isMesh && !m.name.startsWith('person_')) m.visible = false; });
  return { meshes, def };
}

/**
 * asBody: re-pose the rigged person into the donor's rest pose (the T-pose) and put it in place of the donor's body
 * mesh — same skeleton, bind matrices and local space — then delete every donor mesh. To the rest of the engine
 * (wardrobe shells, hats, headFit) it then simply IS the body: clothes are cut from its own surface.
 */
function becomeBody(model, bones, meshes, body, rest, fit, def) {
  const m = meshes[0];
  if (!fit.bodyGeo) {
    for (const [n, q] of Object.entries(rest)) bones[n].quaternion.copy(q);
    model.updateWorldMatrix(true, true);
    m.skeleton.update();
    const inv = body.matrixWorld.clone().invert(), n = m.geometry.attributes.position.count, v = new THREE.Vector3();
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv); pos.set([v.x, v.y, v.z], i * 3); }
    const names = body.skeleton.bones.map((b) => b.name);
    const remap = fit.boneNames.map((nm) => { const k = names.indexOf(nm); return k >= 0 ? k : names.indexOf('pelvis'); });
    const si = m.geometry.attributes.skinIndex.array, idx = new Uint16Array(si.length);
    for (let k = 0; k < si.length; k++) idx[k] = remap[si[k]];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
    g.setAttribute('skinWeight', m.geometry.attributes.skinWeight.clone());
    // faces that join a forearm or hand to the body (scans are one closed skin where a hand rests on a thigh) stretch
    // into sheets once the arms lift: drop them, then close each hole they leave with a fan
    const lab = fit.armLab || new Uint8Array(n), ix = m.geometry.index.array, keep = [];
    for (let t = 0; t < ix.length; t += 3) {
      const ls = [lab[ix[t]], lab[ix[t + 1]], lab[ix[t + 2]]];
      if (ls.includes(2) && ls.includes(0)) continue;
      keep.push(ix[t], ix[t + 1], ix[t + 2]);
    }
    const cut = ix.length / 3 - keep.length / 3;
    { // boundary loops that the cut opened
      const ek = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`), cntE = new Map(), dir = new Map();
      for (let t = 0; t < keep.length; t += 3) for (let k = 0; k < 3; k++) {
        const a = keep[t + k], b = keep[t + (k + 1) % 3]; cntE.set(ek(a, b), (cntE.get(ek(a, b)) || 0) + 1); dir.set(`${a}>${b}`, 1);
      }
      const next = new Map();   // boundary edge a→b walked so the face is on the left: use b→a of the face edge
      for (const k of dir.keys()) { const [a, b] = k.split('>').map(Number); if (cntE.get(ek(a, b)) === 1) next.set(b, a); }
      const P3 = new Float32Array(pos), extra = [], sIdx = [...g.attributes.skinIndex.array], sW = [...g.attributes.skinWeight.array];
      const done = new Set();
      for (const st of next.keys()) {
        if (done.has(st)) continue;
        const loop = []; let v0 = st;
        while (v0 != null && !done.has(v0) && loop.length < 400) { done.add(v0); loop.push(v0); v0 = next.get(v0); }
        if (v0 !== st || loop.length < 3 || !loop.some((x) => lab[x] === 0 || lab[x] === 2)) continue;
        const c = [0, 0, 0]; for (const x of loop) for (let k = 0; k < 3; k++) c[k] += P3[x * 3 + k] / loop.length;
        const ci = n + extra.length / 3; extra.push(...c);
        for (let k = 0; k < 4; k++) { sIdx.push(sIdx[loop[0] * 4 + k]); sW.push(sW[loop[0] * 4 + k]); }
        for (let k = 0; k < loop.length; k++) keep.push(loop[(k + 1) % loop.length], loop[k], ci);
      }
      if (extra.length) {
        g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from([...pos, ...extra]), 3));
        g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sIdx, 4));
        g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sW, 4));
      }
      if (globalThis.PEOPLE_DEBUG) console.warn(`body: cut ${cut} hand-to-body faces, filled ${extra.length / 3} holes`);
    }
    g.setIndex(keep);
    g.computeVertexNormals();
    fit.bodyGeo = g;
  }
  if (fit.armVis && !fit.bodyGeo.attributes.color) {
    const col = new Float32Array(fit.bodyGeo.attributes.position.count * 3);
    fit.armVis.forEach((k, i) => col.set(k === 1 ? [1, 0.2, 0.2] : k === 2 ? [0.2, 0.4, 1] : [1, 1, 1], i * 3));
    fit.bodyGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const sm = new THREE.SkinnedMesh(fit.bodyGeo, new THREE.MeshStandardMaterial({ color: 0xd2a58a, roughness: 0.85, vertexColors: !!fit.armVis }));
  if (fit.armVis) sm.userData.keepMaterial = true;
  sm.name = 'body'; sm.castShadow = sm.receiveShadow = true; sm.frustumCulled = false;
  sm.position.copy(body.position); sm.quaternion.copy(body.quaternion); sm.scale.copy(body.scale);
  body.parent.add(sm);
  sm.bind(body.skeleton, body.bindMatrix);
  // drop the donor's meshes; its eyes stay (hidden) as the head landmark hats are fitted to
  const old = []; model.traverse((o) => { if (o.isMesh && o !== sm) old.push(o); });
  for (const o of old) { if (/eyes/.test(o.name)) o.visible = false; else o.removeFromParent(); }
  return { meshes: [sm], def, body: sm };
}
