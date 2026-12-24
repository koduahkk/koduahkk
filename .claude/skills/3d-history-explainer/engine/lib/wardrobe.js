// Wardrobe: real clothes for the rigged humans, skinned to the same skeleton so they bend with every joint.
//
//   shirt / jacket / waistcoat / trousers / collar : "shells" cut out of the body mesh itself (by the bone that
//                                                    drives each vertex), pushed out along the normals
//   skirt (coat tails, smocks, tunics, dresses)    : a flared tube from the waist down, each side weighted to its
//                                                    thigh so the cloth swings with the legs instead of the legs
//                                                    poking through a rigid cone
//   buttons                                         : small discs riding the spine bones
//
// Everything is built in the mesh's bind space (the MakeHuman body is stored in a T-pose), so the garments follow
// any pose or the walk cycle exactly like the skin does. Used by humans.human({ clothes }) — see PRESETS.
import * as THREE from 'three';
import { TAILOR, OUTFIT, hideSkin } from './tailor.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** bind-space facts about one body: bone positions, scale, cross-sections */
export function rig(body) {
  const sk = body.skeleton, idx = {};
  sk.bones.forEach((b, i) => { idx[b.name] = i; });
  const P = {};
  sk.bones.forEach((b, i) => {
    const m = sk.boneInverses[i].clone().invert().premultiply(body.bindMatrixInverse);
    P[b.name] = new THREE.Vector3().setFromMatrixPosition(m);
  });
  const g = body.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const n = pos.count, dom = new Array(n);
  for (let i = 0; i < n; i++) {
    let best = 0, bi = 0;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > best) { best = w; bi = si.getComponent(i, k); } }
    dom[i] = sk.bones[bi].name;
  }
  const unit = (P.Head.y - P.foot_l.y) / 1.52;     // geometry units per metre (head joint ≈1.52 m above the ankle)
  // horizontal half-widths of the body around a height, from vertices driven by the given bones
  const section = (y, band, names) => {
    let x = 0, zf = -1e9, zb = 1e9, p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      if (!names.test(dom[i])) continue;
      p.fromBufferAttribute(pos, i); if (Math.abs(p.y - y) > band) continue;
      x = Math.max(x, Math.abs(p.x)); zf = Math.max(zf, p.z); zb = Math.min(zb, p.z);
    }
    if (zf < zb) { zf = 0.1 * unit; zb = -0.1 * unit; x = x || 0.16 * unit; }
    return { x, zf, zb, zc: (zf + zb) / 2, zr: (zf - zb) / 2 };
  };
  return { body, sk, idx, P, dom, n, unit, section };
}

// position along a limb segment a→b (0 at a, 1 at b)
const along = (p, a, b) => { const d = b.clone().sub(a); return p.clone().sub(a).dot(d) / d.lengthSq(); };

/**
 * cut a shell out of a source mesh. field(p) ≥ 0 keeps a point (bind space); triangles crossing the edge are
 * clipped exactly on field = 0, so hems, cuffs and necklines are clean lines rather than a triangle zigzag.
 * off = metres out along the normal; shade(p) → colour multiplier (folds); returns a SkinnedMesh on the skeleton
 */
function shell(R, field, off, color, { shade, rough = 0.95 } = {}) {
  const g = R.body.geometry, pos = g.attributes.position, nor = g.attributes.normal;
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const p = new THREE.Vector3(), F = new Float32Array(R.n);
  for (let i = 0; i < R.n; i++) { p.fromBufferAttribute(pos, i); F[i] = R.mask && !R.mask[i] ? -1 : field(p); }
  const P = [], N = [], C = [], SI = [], SW = [], tris = [], ids = new Map(), d = (R.isSkin ? Math.max(off - 0.002, 0.006) : off) * R.unit;
  const vert = (i) => ({ p: new THREE.Vector3().fromBufferAttribute(pos, i), n: new THREE.Vector3().fromBufferAttribute(nor, i), f: F[i], i,
    w: [0, 1, 2, 3].map((k) => [si.getComponent(i, k), sw.getComponent(i, k)]) });
  const emit = (v) => {
    if (v.i != null && ids.has(v.i)) return ids.get(v.i);
    const j = P.length / 3, n = v.n.clone().normalize();
    P.push(v.p.x + n.x * d, v.p.y + n.y * d, v.p.z + n.z * d); N.push(n.x, n.y, n.z);
    const s = shade ? shade(v.p) : 1; C.push(s, s, s);
    const w = v.w.slice().sort((x, y) => y[1] - x[1]).slice(0, 4); while (w.length < 4) w.push([0, 0]);
    const tot = w.reduce((t, x) => t + x[1], 0) || 1;
    for (const [bi, bw] of w) { SI.push(bi); SW.push(bw / tot); }
    if (v.i != null) ids.set(v.i, j);
    return j;
  };
  const cut = (a, b) => {          // point on edge a→b where the field crosses zero
    const t = a.f / (a.f - b.f), acc = new Map();
    for (const [bi, bw] of a.w) acc.set(bi, (acc.get(bi) || 0) + bw * (1 - t));
    for (const [bi, bw] of b.w) acc.set(bi, (acc.get(bi) || 0) + bw * t);
    return { p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t), f: 0, w: [...acc], i: null };
  };
  const src = g.index.array;
  for (let t = 0; t < src.length; t += 3) {
    const fa = F[src[t]], fb = F[src[t + 1]], fc = F[src[t + 2]];
    if (fa < 0 && fb < 0 && fc < 0) continue;
    if (fa >= 0 && fb >= 0 && fc >= 0) { tris.push(emit(vert(src[t])), emit(vert(src[t + 1])), emit(vert(src[t + 2]))); continue; }
    const vs = [vert(src[t]), vert(src[t + 1]), vert(src[t + 2])], poly = [];
    for (let k = 0; k < 3; k++) {
      const a = vs[k], b = vs[(k + 1) % 3];
      if (a.f >= 0) poly.push(a);
      if ((a.f >= 0) !== (b.f >= 0)) poly.push(cut(a, b));
    }
    const ix = poly.map(emit);
    for (let k = 1; k + 1 < ix.length; k++) tris.push(ix[0], ix[k], ix[k + 1]);
  }
  if (!tris.length) return null;
  return bound(R, new Float32Array(P), new Float32Array(N), new Float32Array(C), new Uint16Array(SI), new Float32Array(SW), tris, color, rough);
}

function bound(R, P, N, C, SI, SW, tris, color, rough) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  if (N) geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
  geo.setIndex(tris);
  if (!N) geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: rough, vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const b = R.body;
  mesh.position.copy(b.position); mesh.quaternion.copy(b.quaternion); mesh.scale.copy(b.scale);
  b.parent.add(mesh);
  mesh.bind(R.sk, b.bindMatrix);
  return mesh;
}

// ---------- regions ----------
const TORSO = /^(pelvis|spine_0[123]|clavicle_[lr])$/;
const ARM = /^(clavicle|upperarm|lowerarm)_[lr]$/;
const LEG = /^(thigh|calf)_[lr]$/;
const side = (p) => (p.x >= 0 ? 'l' : 'r');

/** body heights (bind space) every garment is measured against */
function marks(R) {
  const P = R.P, u = R.unit;
  return {
    neck: P.neck_01.y - 0.01 * u,                         // collar line
    chest: P.spine_03.y,
    waist: P.spine_01.y + 0.02 * u,                       // natural waist (trouser top)
    hip: P.pelvis.y - 0.10 * u,                           // jacket hem
    crotch: P.pelvis.y - 0.17 * u,
    knee: P.calf_l.y,
  };
}

// in the T-pose bind space the arms run along x and the legs along y, so cuffs and hems are planes
const lerp = (a, b, t) => a + (b - a) * t;
const cuffX = (R, sleeves, cuff) => {
  const P = R.P;
  if (sleeves === 'none') return P.upperarm_l.x - 0.012 * R.unit;
  if (sleeves === 'short') return lerp(P.upperarm_l.x, P.lowerarm_l.x, 0.5);
  return lerp(P.lowerarm_l.x, P.hand_l.x, cuff);
};

// soft fold shading: darker under the arms, at the sides and towards hems, so flat colours still read as cloth
const folds = (R, top, bottom) => (p) => {
  const u = R.unit, sideDark = 1 - 0.12 * sstep(0.10 * u, 0.17 * u, Math.abs(p.x));
  const hem = 1 - 0.08 * sstep(top, bottom, p.y);
  return sideDark * hem;
};

/**
 * shirt({color, sleeves:'long'|'short'|'none', cuff}), jacket({color, length:'hip'|'waist', vneck}), waistcoat,
 * trousers({color, cuff}), collar({color}), skirt({color, top, length:'thigh'|'knee'|'shin'|'ankle', flare, open})
 */
export function shirt(R, { color = 0xd9d4c8, sleeves = 'long', cuff = 0.97, hem, off = 0.004 } = {}) {
  const M = marks(R), u = R.unit, bottom = hem ?? M.crotch, cx = cuffX(R, sleeves, cuff);
  return shell(R, (p) => Math.min(M.neck + 0.01 * u - p.y, p.y - bottom, cx - Math.abs(p.x)), off, color, { shade: folds(R, M.chest, bottom) });
}

/** V opening at the front, from the collar down to below the chest (the shirt shows through) */
const vField = (R, M, vneck) => {
  const u = R.unit, front = R.section(M.chest, 0.03 * u, TORSO), vTop = M.neck, vBot = M.chest - (M.chest - M.waist) * 0.45;
  return (p) => {
    if (vneck <= 0 || p.y < vBot || p.z < front.zc || Math.abs(p.x) > 0.2 * u) return 1;
    return Math.abs(p.x) - ((p.y - vBot) / (vTop - vBot)) * vneck * 0.25 * u;
  };
};

export function jacket(R, { color = 0x2d2b2c, length = 'hip', vneck = 0.3, cuff = 0.9, sleeves = true, off = 0.013 } = {}) {
  const M = marks(R), u = R.unit;
  const hem = length === 'waist' ? M.waist - 0.03 * u : M.hip;
  const cx = cuffX(R, sleeves ? 'long' : 'none', cuff), V = vField(R, M, vneck);
  return shell(R, (p) => Math.min(M.neck - p.y, p.y - hem, cx - Math.abs(p.x), V(p)), off, color, { shade: folds(R, M.chest, hem) });
}

export const waistcoat = (R, o = {}) => jacket(R, { color: 0x3a3530, length: 'waist', sleeves: false, vneck: 0.5, off: 0.009, ...o });

export function trousers(R, { color = 0x34322f, cuff = 0.93, off = 0.008, hem } = {}) {
  const M = marks(R), u = R.unit;
  const ankle = hem === 'shorts' ? M.knee + 0.1 * u : hem === 'knee' ? M.knee - 0.03 * u : lerp(R.P.calf_l.y, R.P.foot_l.y, cuff);
  // y < waist also leaves out the T-posed arms and hands (they sit at shoulder height in bind space)
  return shell(R, (p) => Math.min(M.waist - p.y, p.y - ankle), off, color, { shade: (p) => 1 - 0.1 * sstep(0.02 * u, 0.0, Math.abs(p.x)) });
}

/** shoes: a shell over the feet up to just above the ankle bone (for bare-footed base bodies) */
export function shoes(R, { color = 0x2a2420, top = 0.07, off = 0.01 } = {}) {
  const u = R.unit, y = Math.max(R.P.foot_l.y, R.P.foot_r.y) + top * u;
  return shell(R, (p) => y - p.y, off, color, { rough: 0.5, shade: (p) => 1 - 0.15 * sstep(y - 0.04 * u, y, p.y) });
}

/** hair: a cap over the skull, the hairline high at the forehead and low at the nape (style 'short' | 'cropped') */
export function hair(R, { color = 0x2e2620, style = 'short', off = 0.006 } = {}) {
  const u = R.unit, H = R.P.Head, top = R.section(H.y + 0.12 * u, 0.03 * u, /^(Head|neck_01)$/);
  const front = style === 'cropped' ? 0.135 : 0.115, back = style === 'cropped' ? 0.03 : -0.01;
  return shell(R, (p) => {
    const f = Math.max(-1, Math.min(1, (p.z - top.zc) / (top.zr || 0.1 * u)));    // -1 nape … +1 forehead
    const line = H.y + u * (lerp(back, front, sstep(-0.6, 0.85, f)));
    return p.y - line;
  }, off, color, { rough: 0.8 });
}

/** a stand-up collar band round the base of the neck */
export function collar(R, { color = 0xe2ded4, height = 0.035, off = 0.009 } = {}) {
  const M = marks(R), u = R.unit;
  return shell(R, (p) => Math.min(p.y - (M.neck - 0.012 * u), M.neck + height * u - p.y, 0.085 * u - Math.abs(p.x)), off, color);
}

/**
 * skirt: coat tails / smock / tunic / dress. A tube from `top` down to `length`, flaring out; each side is weighted to
 * its own thigh (more towards the hem) so it swings with the stride. open: front opening half-angle (radians) for
 * coats worn open; 0 = closed.
 */
export function skirt(R, { color = 0x2d2b2c, top, length = 'knee', flare = 0.07, open = 0, off = 0.02, swing = 0.5, segs = 40, rows = 12 } = {}) {
  const M = marks(R), u = R.unit, P = R.P;
  const y0 = top ?? M.hip + 0.06 * u;
  const y1 = { thigh: M.crotch - 0.12 * u, knee: M.knee - 0.04 * u, shin: M.knee - 0.2 * u, ankle: P.foot_l.y + 0.1 * u }[length] ?? length;
  const hipS = R.section(M.crotch + 0.04 * u, 0.04 * u, /^(pelvis|thigh_[lr])$/);
  const topS = R.section(y0, 0.03 * u, TORSO);
  const iL = R.idx.thigh_l, iR = R.idx.thigh_r, iP = R.idx.pelvis, iS = R.idx.spine_01;
  const pos = [], col = [], si = [], sw = [], tris = [];
  const a0 = open, a1 = Math.PI * 2 - open, cols = segs + 1;
  for (let r = 0; r <= rows; r++) {
    const v = r / rows, y = y0 + (y1 - y0) * v;
    const k = sstep(0, 0.35, v);                                    // waist → hip width
    const rx = (topS.x + off * u) * (1 - k) + (hipS.x + off * u + 0.015 * u) * k + flare * u * v * v;
    const rz = (topS.zr + off * u) * (1 - k) + (hipS.zr + off * u + 0.02 * u) * k + flare * 0.8 * u * v * v;
    const zc = topS.zc * (1 - k) + hipS.zc * k;
    for (let c = 0; c < cols; c++) {
      const a = a0 + (a1 - a0) * (c / segs);                         // a=0 is the front (+z)
      const x = Math.sin(a) * rx, z = zc + Math.cos(a) * rz;
      pos.push(x, y, z);
      const s = 1 - 0.14 * Math.pow(Math.abs(Math.sin(a)), 3) - 0.06 * v; col.push(s, s, s);
      // weights: the top rides the spine/pelvis; lower down each side follows its thigh
      const legW = swing * sstep(0.15, 1, v) * (0.75 + 0.25 * v);
      const lw = legW * sstep(-0.6, 0.6, x / rx), rw = legW * sstep(-0.6, 0.6, -x / rx);
      const top = Math.max(0, 1 - lw - rw);
      si.push(iL, iR, v < 0.15 ? iS : iP, iP); sw.push(lw, rw, top, 0);
    }
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < segs; c++) {
    const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
    tris.push(a, d, b, b, d, e);
  }
  return bound(R, new Float32Array(pos), null, new Float32Array(col), new Uint16Array(si), new Float32Array(sw), tris, color, 0.95);
}

/** buttons down the front (rigid discs on the spine bones) */
export function buttons(R, { color = 0x1c1a18, from, to, count = 4, off = 0.016 } = {}) {
  const M = marks(R), u = R.unit, out = [];
  const y0 = from ?? M.chest - (M.chest - M.waist) * 0.45, y1 = to ?? M.hip + 0.03 * u;
  const geo = new THREE.CylinderGeometry(0.008 * u, 0.008 * u, 0.004 * u, 10).rotateX(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5 });
  for (let k = 0; k < count; k++) {
    const y = y0 + (y1 - y0) * (count === 1 ? 0 : k / (count - 1));
    const z = R.section(y, 0.012 * u, TORSO).zf + off * u;
    // skinned to the nearest spine bone so they ride the chest
    const bone = y > R.P.spine_03.y ? 'spine_03' : y > R.P.spine_02.y ? 'spine_02' : y > R.P.spine_01.y ? 'spine_01' : 'pelvis';
    const g = geo.clone().translate(0, y, z);
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).fill(0).map((_, j) => (j % 4 === 0 ? R.idx[bone] : 0)), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, j) => (j % 4 === 0 ? 1 : 0)), 4));
    const m = new THREE.SkinnedMesh(g, mat); const b = R.body;
    m.position.copy(b.position); m.quaternion.copy(b.quaternion); m.scale.copy(b.scale); m.frustumCulled = false;
    b.parent.add(m); m.bind(R.sk, b.bindMatrix); out.push(m);
  }
  return out;
}

// ---------- presets ----------
// Each entry: list of [garment, options]. Colours are deliberately not pure white/black: the cel shader clips those.
export const PRESETS = {
  // 1900s–1930s European working man: collarless shirt, dark waistcoat, wool trousers
  worker: [['shirt', { color: 0xcfc8b8 }], ['trousers', { color: 0x3b3833 }], ['waistcoat', { color: 0x37322d }], ['buttons', { count: 4, from: null }]],
  // long work smock (the Louvre staff's white blouse, a painter's smock): knee length, buttoned
  smock: [['trousers', { color: 0x3b3833 }], ['shirt', { color: 0xbcb5a5, hem: null, cuff: 0.95, off: 0.012 }],
    ['skirt', { color: 0xbcb5a5, length: 'knee', flare: 0.06, off: 0.018 }], ['collar', { color: 0xc2bcad }], ['buttons', { color: 0x8a8478, count: 5 }]],
  // plumber / labourer: shirt with sleeves, dark jacket, trousers
  labourer: [['shirt', { color: 0x8f9aa6 }], ['trousers', { color: 0x2f3a4a }], ['jacket', { color: 0x4a4238, vneck: 0.35 }], ['buttons', { count: 3 }]],
  // three-piece suit, white stand collar (1900s–40s)
  gentleman: [['shirt', { color: 0xdcd8cc }], ['collar', { color: 0xe4e0d6 }], ['trousers', { color: 0x2c2b2e }], ['waistcoat', { color: 0x2c2b2e }],
    ['jacket', { color: 0x2a292c, vneck: 0.42 }], ['buttons', { count: 2 }]],
  // modern suit (shirt + jacket + trousers)
  suit: [['shirt', { color: 0xd8dade }], ['trousers', { color: 0x26282e }], ['jacket', { color: 0x262830, vneck: 0.4 }], ['buttons', { count: 2, color: 0x111111 }]],
  // knee-length overcoat over a suit
  coat: [['shirt', { color: 0xd8d4ca }], ['collar', { color: 0xe0dcd2 }], ['trousers', { color: 0x2c2b2e }], ['jacket', { color: 0x2e2c2c, vneck: 0.3, off: 0.02, cuff: 0.92 }],
    ['skirt', { color: 0x2e2c2c, length: 'knee', open: 0.12, flare: 0.08, off: 0.03 }], ['buttons', { count: 3, off: 0.026 }]],
  // kameez-like tunic over trousers (knee length, closed)
  tunic: [['trousers', { color: 0xbdb6a4 }], ['shirt', { color: 0xb8b1a0, hem: null, off: 0.01 }], ['skirt', { color: 0xb8b1a0, length: 'knee', flare: 0.05, off: 0.016 }]],
  // military-style uniform: tunic jacket to the hip, trousers
  uniform: [['shirt', { color: 0x4f5a3e }], ['trousers', { color: 0x4a5439 }], ['jacket', { color: 0x4f5a3e, vneck: 0.15 }], ['buttons', { count: 4, color: 0x8a7a4a }]],
  // present-day casual: T-shirt and shorts, or T-shirt and trousers; open-neck shirt and trousers
  tee_shorts: [['shirt', { color: 0x9c9c9c, sleeves: 'short', hem: null }], ['trousers', { color: 0x2a2a2c, hem: 'shorts', off: 0.012 }]],
  tee: [['shirt', { color: 0x8a8f96, sleeves: 'short' }], ['trousers', { color: 0x3a3f4a }]],
  casual: [['shirt', { color: 0x7d8b9a }], ['trousers', { color: 0x3a3a3c }]],
  // real garments (textured clothing models, lib/garments.js; ['garment', {id, color}] recolours the main cloth)
  sweater: [['trousers', { color: 0x34363c }], ['garment', { id: 'sweater_zip' }]],
  leather: [['garment', { id: 'leather_jeans' }]],
  open_jacket: [['trousers', { color: 0x3a3a3c }], ['garment', { id: 'jacket_shirt' }]],
  suit2: [['garment', { id: 'suit_2pc' }]],
  // the same garments recoloured (the main cloth only: the suit's shirt stays white, the jacket's shirt too)
  sweater_navy: [['trousers', { color: 0x3a3a3c }], ['garment', { id: 'sweater_zip', color: 0x1d2538 }]],
  sweater_green: [['trousers', { color: 0x34363c }], ['garment', { id: 'sweater_zip', color: 0x2e4433 }]],
  sweater_grey: [['trousers', { color: 0x2a2a2e }], ['garment', { id: 'sweater_zip', color: 0x707274 }]],
  sweater_cream: [['trousers', { color: 0x4a4038 }], ['garment', { id: 'sweater_zip', color: 0xd6ccb4 }]],
  jacket_khaki: [['trousers', { color: 0x3a3a3c }], ['garment', { id: 'jacket_shirt', color: 0x8e7c5c }]],
  jacket_navy: [['trousers', { color: 0x4a4a4e }], ['garment', { id: 'jacket_shirt', color: 0x232b3f }]],
  jacket_olive: [['trousers', { color: 0x2e2e30 }], ['garment', { id: 'jacket_shirt', color: 0x4f5236 }]],
  suit_grey: [['garment', { id: 'suit_2pc', color: 0x5a5d63 }]],
  suit_navy: [['garment', { id: 'suit_2pc', color: 0x1b2234 }]],
  suit_brown: [['garment', { id: 'suit_2pc', color: 0x4e3d2e }]],
  // women: long-sleeved blouse and an ankle-length skirt (1900s), or a knee-length dress
  blouse_skirt: [['shirt', { color: 0xd8d0c4 }], ['collar', { color: 0xe0d8cc, height: 0.05 }], ['skirt', { color: 0x2f2b30, top: null, length: 'ankle', flare: 0.12, off: 0.025 }]],
  dress: [['shirt', { color: 0x5a3a3a, sleeves: 'long' }], ['skirt', { color: 0x5a3a3a, length: 'shin', flare: 0.12, off: 0.02 }]],
};

Object.assign(PRESETS, OUTFIT);

/** body vertices with no garment vertex within r metres (the skin the garment leaves bare) */
function uncovered(B, G, r) {
  const cell = r * G.unit, key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  const gp = G.body.geometry.attributes.position, grid = new Set();
  for (let i = 0; i < gp.count; i++) grid.add(key(gp.getX(i), gp.getY(i), gp.getZ(i)));
  const bp = B.body.geometry.attributes.position, out = new Uint8Array(B.n);
  for (let i = 0; i < B.n; i++) {
    const x = Math.floor(bp.getX(i) / cell), y = Math.floor(bp.getY(i) / cell), z = Math.floor(bp.getZ(i) / cell);
    let hit = false;
    for (let a = -1; a <= 1 && !hit; a++) for (let b = -1; b <= 1 && !hit; b++) for (let c = -1; c <= 1 && !hit; c++) if (grid.has(`${x + a},${y + b},${z + c}`)) hit = true;
    out[i] = hit ? 0 : 1;
  }
  return out;
}

const MAKERS = { shirt, jacket, waistcoat, trousers, collar, skirt, buttons, shoes, hair, ...TAILOR };

/**
 * dress a loaded human. clothes = preset name or [[garment, opts], ...]; colours = { garmentName: colour } overrides.
 * Hides the model's own (modern) garment; recolours the shoes. Returns the meshes added.
 */
export function wear(model, clothes, { colours = {}, shoes = 0x2a2420 } = {}) {
  // MakeHuman deletes the skin under the clothes, so shells are cut from the model's own garment (the outer
  // surface) and from the body (wherever the garment leaves skin bare); the body copy sits inside and is harmless.
  let body = null, cloth = null;
  model.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    if (m.name === 'body') body = m;
    else if (/garment_shoes/.test(m.name)) m.material = new THREE.MeshStandardMaterial({ color: shoes, roughness: 0.55 });
    else if (/garment_/.test(m.name)) { cloth = m; m.visible = false; }
  });
  if (!body) return [];
  const srcs = [cloth, body].filter(Boolean).map(rig);
  // the skin copy sits a little lower than the garment copy, so it only shows where the garment leaves skin bare
  if (srcs.length > 1) srcs[1].isSkin = true;
  const R = srcs[0];
  const list = typeof clothes === 'string' ? PRESETS[clothes] : clothes;
  if (!list) throw new Error('unknown clothes preset: ' + clothes);
  const out = [];
  for (const [name, o = {}] of list) {
    const opts = { ...o }; if (colours[name] != null) opts.color = colours[name];
    for (const k of Object.keys(opts)) if (opts[k] === null) delete opts[k];
    const shellish = !/^(skirt|buttons|t_\w+)$/.test(name);
    for (const S of shellish ? srcs : [R]) {
      const r = MAKERS[name](S, opts);
      out.push(...(Array.isArray(r) ? r : [r]).filter(Boolean));
    }
  }
  if (list.some(([n]) => n.startsWith('t_'))) hideSkin(R, list);
  return out;
}
