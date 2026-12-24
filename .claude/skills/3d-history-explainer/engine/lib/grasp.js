// Hands that do something. Every live person has man.userData.hands:
//
//   man.userData.hands.set({ r: [[0, 'relaxed'], [1.2, 'point'], [3, 'relaxed', 0.5]], l: 'desk' });   // [second, shape, how long the change takes]
//   man.userData.hands.hold('r', cup, { r: 0.04 });         // the fingers close until they touch it; it stays in the hand
//   man.userData.hands.wrist('r', point, { palm: [0,-1,0], fingers: [0,0,1], by: 'index' })   // where the wrist must be
//                                                               for the fingertip ('index'), 'palm' or 'grip' to be at that point
//
// Shapes: the names in SHAPES, or { index, middle, ring, pinky, thumb } (0 straight … 1 closed). Fingers never move all
// at once: closing starts at the little finger, opening at the first; and they are never quite still.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), F = ['index', 'middle', 'ring', 'pinky'], ALL = [...F, 'thumb'];
const f5 = (index, middle, ring, pinky, thumb) => ({ index, middle, ring, pinky, thumb });
export const SHAPES = {
  relaxed: f5(0.2, 0.29, 0.37, 0.43, 0.22), talk: f5(0.09, 0.17, 0.25, 0.31, 0.1), flat: f5(0.02, 0.02, 0.03, 0.05, 0.02), desk: f5(0.1, 0.12, 0.16, 0.2, 0.08),
  point: f5(0.02, 0.72, 0.86, 0.92, 0.72), tap: f5(0.12, 0.42, 0.6, 0.7, 0.4), fist: f5(1, 1, 1, 1, 1), tense: f5(0.42, 0.5, 0.58, 0.62, 0.45), claw: f5(0.3, 0.32, 0.36, 0.4, 0.15),
  pen: f5(0.4, 0.5, 0.72, 0.8, 0.5), phone: f5(0.38, 0.42, 0.46, 0.5, 0.3), two: f5(0.02, 0.03, 0.9, 0.95, 0.8), wide: f5(0.04, 0.03, 0.05, 0.06, 0),
};
const ss = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const shape = (s) => (s == null ? SHAPES.relaxed : typeof s === 'string' ? SHAPES[s] || (() => { throw new Error(`no hand shape "${s}" (see SHAPES in lib/grasp.js)`); })() : typeof s === 'number' ? f5(s, s, s, s, s) : { ...f5(s.fingers ?? 0.25, s.fingers ?? 0.25, s.fingers ?? 0.25, s.fingers ?? 0.25, 0.25), ...s });

export function makeHands({ bones, seed = 1, curl, restFingers }) {
  let keys = { l: null, r: null }; const held = {}, frame = {};
  const P = (n, s) => bones[`${n}_${s}`].getWorldPosition(V());
  /** the hand's own axes: along the fingers, out of the palm, and across; origin at the wrist */
  const axes = (s) => { const o = P('hand', s), al = P('middle_01', s).sub(o).normalize(), n = V().crossVectors(P('index_01', s).sub(P('pinky_01', s)), al).multiplyScalar(s === 'r' ? 1 : -1).normalize(); n.addScaledVector(al, -n.dot(al)).normalize(); return { o, al, n, c: V().crossVectors(al, n) }; };
  // measured once, on the open hand: where knuckles and the fingertip are, in those axes
  const measure = (s) => frame[s] ??= (() => { return open(s, () => { const A = axes(s), loc = (p) => { const d = p.sub(A.o); return [d.dot(A.al), d.dot(A.n), d.dot(A.c)]; }, k = P('index_01', s).add(P('pinky_01', s)).multiplyScalar(0.5); return { palm: loc(k.clone().lerp(A.o, 0.22)), index: loc(P('index_04_leaf', s)), tips: loc(P('middle_04_leaf', s)), up: Math.sign(P('index_01', s).sub(P('pinky_01', s)).dot(A.c)) || 1 }; }); })();
  const open = (s, f) => { const keep = {}; for (const n in restFingers) if (n.endsWith('_' + s)) { keep[n] = bones[n].quaternion.clone(); bones[n].quaternion.copy(restFingers[n]); } bones[`hand_${s}`].updateWorldMatrix(true, true); const r = f(); for (const n in keep) bones[n].quaternion.copy(keep[n]); bones[`hand_${s}`].updateWorldMatrix(true, true); return r; };
  // between thumb and first finger, or between first and second finger, in a given shape of the hand
  const spots = {}, spot = (s, by, sh) => spots[s + by + JSON.stringify(sh)] ??= open(s, () => { curl(s, shape(sh ?? 'pen')); bones[`hand_${s}`].updateWorldMatrix(true, true); const A = axes(s), p = by === 'pinch' ? P('thumb_04_leaf', s).add(P('index_04_leaf', s)).multiplyScalar(0.5) : P('index_03', s).add(P('middle_03', s)).multiplyScalar(0.5), d = p.sub(A.o); return [d.dot(A.al), d.dot(A.n), d.dot(A.c)]; });
  /** close each finger until it lies on a bar of radius r held in the palm */
  const close = (s, r) => { const M = measure(s), out = {}, pad = 0.0085, done = {};
    for (let g = 0.1; g <= 1.0001; g += 0.03) { const now = {}; for (const f of F) now[f] = done[f] ?? g; now.thumb = 0.3;
      open(s, () => { curl(s, now); bones[`hand_${s}`].updateWorldMatrix(true, true); const A = axes(s), c = A.o.clone().addScaledVector(A.al, M.palm[0]).addScaledVector(A.n, M.palm[1] + r + 0.011); for (const f of F) { if (done[f] != null) continue; let d = 1e9; for (const [a, b] of [['02', '03'], ['03', '04_leaf']]) { const p = P(`${f}_${a}`, s), q = P(`${f}_${b}`, s); for (const t of [0.25, 0.6, 1]) { const x = p.clone().lerp(q, t).sub(c); x.addScaledVector(A.c, -x.dot(A.c)); d = Math.min(d, x.length()); } } if (d < r + pad || g > 0.97) done[f] = g; } }); }
    Object.assign(out, done); out.thumb = Math.min(0.95, 0.35 + 0.5 * done.index); return out; };
  const at = (s, t) => {   // the shape at second t, finger by finger
    if (held[s] && !(t < held[s].from) && !(t > held[s].to)) { const h = held[s], k = Math.min(ss((t - h.from) / 0.22 + 1), 1); return mixIn(base(s, t), h.shape, k); } const h = held[s]; if (h && t > h.from - 0.35 && t < h.from) return mixIn(base(s, t), h.shape, ss((t - h.from + 0.3) / 0.3)); return base(s, t); };
  const mixIn = (a, b, k) => { const o = {}; for (const f of ALL) o[f] = a[f] + (b[f] - a[f]) * k; return o; };
  const base = (s, t) => { const L = keys[s]; let i = 0; while (i < L.length - 1 && t >= L[i + 1][0]) i++; const b = shape(L[i][1]), a = i ? shape(L[i - 1][1]) : b, d = L[i][2] ?? 0.32, u = i ? (t - L[i][0]) / d : 1, closing = F.reduce((q, f) => q + b[f] - a[f], 0) > 0, o = {};
    ALL.forEach((f, j) => { const lag = (f === 'thumb' ? 0.3 : closing ? (3 - j) * 0.11 : j * 0.11), k = ss((u - lag) / 0.6); o[f] = a[f] + (b[f] - a[f]) * k; const ph = seed * 7.3 + j * 1.9 + (s === 'l' ? 11 : 0); o[f] = Math.max(0, o[f] + (1 - o[f]) * (0.022 * Math.sin(t * 1.1 + ph) + 0.013 * Math.sin(t * 2.6 + ph * 2.1))); }); return o; };
  return {
    set: (o) => { for (const s of ['l', 'r']) if (o[s] !== undefined) keys[s] = o[s] == null ? null : Array.isArray(o[s]) ? o[s] : [[0, o[s]]]; },
    /** put a thing in the hand. Its own up (+y) goes along the grip, thumb side up; kind 'bar' (cup, radio, rail, phone) or
     *  'pen' (between thumb and first fingers). r: half its thickness; turn: about its own axis; shift: [x, y, z] in its own frame (m) */
    hold: (s, obj, { r = 0.03, kind = 'bar', turn = 0, tilt = [0, 0, 0], shift = [0, 0, 0], from = 0, to = 1e9, shape: sh = null } = {}) => {
      const M = measure(s), h = bones[`hand_${s}`]; h.updateWorldMatrix(true, true); const A = axes(s), up = A.c.clone().multiplyScalar(M.up); let p, y, z;
      if (kind === 'pen') { p = A.o.clone().addScaledVector(A.al, M.index[0] * 0.86).addScaledVector(A.n, 0.05).addScaledVector(up, 0.012); y = A.al.clone().multiplyScalar(-0.55).addScaledVector(A.n, -0.72).addScaledVector(up, 0.35).normalize(); z = A.al.clone(); } else { p = A.o.clone().addScaledVector(A.al, M.palm[0]).addScaledVector(A.n, M.palm[1] + r + 0.011); y = up; z = A.n.clone(); }
      const x = V().crossVectors(y, z).normalize(); z.crossVectors(x, y).normalize(); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt[0], turn + tilt[1], tilt[2]))); p.add(V(...shift).applyQuaternion(q));
      const g = new THREE.Group(); new THREE.Matrix4().compose(p, q, V(1, 1, 1)).premultiply(h.matrixWorld.clone().invert()).decompose(g.position, g.quaternion, g.scale); h.add(g); g.add(obj); obj.position.set(0, 0, 0); obj.quaternion.identity();
      held[s] = { shape: sh ? shape(sh) : kind === 'pen' ? SHAPES.pen : close(s, r), from, to, group: g }; if (!keys[s]) keys[s] = [[0, 'relaxed']]; return g; },
    /** where the wrist has to be so that the fingertip, the palm or a held bar is at `point` */
    wrist: (s, point, { palm, fingers, by = 'palm', r = 0.03, shape: sh = null }) => { const M = measure(s), al = V(...fingers).normalize(), n = V(...palm); n.addScaledVector(al, -n.dot(al)).normalize(); const c = V().crossVectors(al, n), k = by === 'index' ? M.index : by === 'tips' ? M.tips : by === 'pinch' || by === 'between' ? spot(s, by, sh) : [M.palm[0], M.palm[1] + (by === 'grip' ? r + 0.011 : 0.012), 0]; return point.clone().addScaledVector(al, -k[0]).addScaledVector(n, -k[1]).addScaledVector(c, -k[2]); },
    /** (humans.js) the finger curl for this frame, or what the pose asked for */
    value: (s, t, g) => { for (const q in held) held[q].group.visible = !!held[q].always || t >= held[q].from && t <= held[q].to; return keys[s] ? at(s, t) : g; },
    keys: (s) => keys[s] && keys[s].map((k) => [...k]),
    until: (s, t) => { if (held[s]) held[s].to = t; },
    active: () => !!(keys.l || keys.r), asked: (s) => !!keys[s], close,
  };
}
