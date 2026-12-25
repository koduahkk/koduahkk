// Recorded human movement on our people. Clips: engine/assets/motion/index.json (what each one shows, and when).
//
//   const m = await motion.actor(officer, [
//     { clip: 'run_stop', at: 0, from: 0, to: 2.4 },            // film second `at`, clip seconds from … to
//     { clip: 'wait', at: 2.4, from: 1, blend: 0.4 },             // crossfaded; picks up where the last clip left him
//   ], { pos: [3, 0, 1], turn: Math.PI / 2 });
//
// A segment may also have: speed, loop (clips marked loop do by default), hold: true (stay on the last frame),
//   warp: [[film s from `at`, clip s] …] (time stretched by hand), lift: (t) => metres added to the height,
//   still: true (feet stay on the spot: the path along the ground is dropped), pos / turn (start again from here).
// opts: grip (finger curl, number or (t) => number | {l, r}), ground (height of the floor, or null in the air),
//   hands: [{ side: 'l', to: Vector3 | (t) => Vector3, k: (t) => 0…1, palm }], after: (t) => {} (last word on the bones)
//   hips: (t, p) => p  (move the hips by hand: pulled up, lifted, dropped; metres, in his own frame)
//   upright: (t) => [k, turn, lean]  (k 0…1: the whole body is swung until the chest faces `turn`, leaning `lean`)
//   along: path([[x, y, z], …], { r }) : he walks this line whatever way the clips go; the feet do not slide, corners are rounded, y may climb (stairs).
//     The clips then start at pos 0, turn 0. After: P.arrive(await motion.actor(…), t) sets the start so that he stands on the last point at second t
//   stride: hip height (m) that decides how far he gets with each step (lib/together.js: a tall and a small one stay side by side)
//   floorAt: (x, z) => height under a foot, in his own frame (steps, kerbs): building.floorAt(house) for a front door
// The clip carries hips, back, limbs; lib/life.js still adds breath, gaze and the face on top.
import * as THREE from 'three';
import { reach } from './life.js';
// long runs leave the range of the stored numbers (8 hip heights) and come back in at the other end: put the path together again
const unwrap = (a) => { const o = Int32Array.from(a); for (let i = 3; i < o.length; i++) { const d = o[i] - o[i - 3]; if (d > 32767) for (let j = i; j < o.length; j += 3) o[j] -= 65536; else if (d < -32767) for (let j = i; j < o.length; j += 3) o[j] += 65536; } return o; };
const BASE = '/engine/assets/motion/', V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), cl = THREE.MathUtils.clamp;
const BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'], NB = BONES.length;
const LIMB = { upperarm_l: 'lowerarm_l', lowerarm_l: 'hand_l', upperarm_r: 'lowerarm_r', lowerarm_r: 'hand_r', thigh_l: 'calf_l', calf_l: 'foot_l', thigh_r: 'calf_r', calf_r: 'foot_r' };
const PAR = BONES.map((n, i) => (i === 0 ? -1 : n.startsWith('clavicle') ? 3 : n.startsWith('thigh') ? 0 : i - 1));
let index = null; const cache = {};
export const library = () => (index ??= fetch(BASE + 'index.json').then((r) => r.json()));
export async function clip(name) {
  const ix = (await library())[name]; if (!ix) throw new Error(`motion: no clip "${name}" (see engine/assets/motion/index.json)`);
  return (cache[name] ??= fetch(`${BASE}${name}.bin`).then((r) => r.arrayBuffer()).then((b) => { const a = new Int16Array(b), n = ix.frames; return { ...ix, name, n, path: unwrap(a.subarray(0, n * 3)), rot: a.subarray(n * 3) }; }));
}
/** hips (in hip heights) and bone turns at clip second s */
function sample(c, s) {
  if (c.loop) s = ((s % c.dur) + c.dur) % c.dur; const f = cl(s, 0, c.dur) * c.fps, i = Math.min(c.n - 1, Math.floor(f)), j = Math.min(c.n - 1, i + 1), u = f - i, P = (k) => V(c.path[k * 3], c.path[k * 3 + 1], c.path[k * 3 + 2]).multiplyScalar(1 / 4096);
  const D = []; for (let b = 0; b < NB; b++) { const g = (k) => { const o = (k * NB + b) * 4; return new THREE.Quaternion(c.rot[o], c.rot[o + 1], c.rot[o + 2], c.rot[o + 3]).normalize(); }; D.push(g(i).slerp(g(j), u)); } return { p: P(i).lerp(P(j), u), D };
}
/** where a clip has its man at clip second s: { p in hip heights, yaw } */
export async function whereIs(name, s) { const a = sample(await clip(name), s); return { p: a.p, yaw: yawOf(a.D[0]) }; }
const yawOf = (q) => { const f = V(0, 0, 1).applyQuaternion(q); return Math.atan2(f.x, f.z); }, UP = V(0, 1, 0);

export async function actor(man, segs, opts = {}) {
  const { bones } = man.userData, root = man, rest = {}, L = [];
  // the rest pose of this body (its T-pose), in his own frame
  const R0 = man.userData.restWorld(); // { bone: { q, p } } in the group's frame, straight from the bind pose
  man.userData.live?.set({ weight: 0, sway: 0 });
  const hip = R0.pelvis.p.y - Math.min(R0.ball_l.p.y, R0.ball_r.p.y), ankle0 = R0.foot_l.p.y, ball0 = Math.min(R0.ball_l.p.y, R0.ball_r.p.y), step = opts.stride ?? hip;
  for (const s of segs) L.push({ blend: 0.3, speed: 1, from: 0, ...s, c: await clip(s.clip) });
  // how each limb lies in his rest pose, against the recorded man's
  const fit = (c) => (c.fit ??= {}, c.fit[man.uuid] ??= BONES.map((n) => { if (LIMB[n]) { const d = R0[LIMB[n]].p.clone().sub(R0[n].p).normalize(); return Q().setFromUnitVectors(d, V(...c.rest[n])).multiply(R0[n].q); } if (n.startsWith('hand')) { const f = `lowerarm_${n.slice(-1)}`, d = R0[n].p.clone().sub(R0[f].p).normalize(); return Q().setFromUnitVectors(d, V(...c.rest[f])).multiply(R0[n].q); } return R0[n].q.clone(); }));
  const time = (s, t) => { const u = t - s.at; if (s.warp) { const w = s.warp; let i = 0; while (i < w.length - 2 && u > w[i + 1][0]) i++; const [a, b] = [w[i], w[i + 1]]; return u <= w[0][0] ? w[0][1] : a[1] + (Math.min(u, w[w.length - 1][0]) - a[0]) * (b[1] - a[1]) / (b[0] - a[0]); } const x = s.from + u * s.speed; return s.to != null && !s.c.loop ? Math.min(x, s.to) : x; };
  // each clip starts where, and facing the way, the one before left him
  let place = { p: V(...(opts.pos || [0, 0, 0])), y: opts.turn || 0 };
  // a real neck: the turn is shared between neck and head, tilted less than turned, and never past what a neck can do
  const neck = (D) => { const free = man.userData.live?.options.look ? 0.3 : 1, S = D[3], r = S.clone().invert().multiply(D[5]); if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w); const e = new THREE.Euler().setFromQuaternion(r, 'YXZ'); r.setFromEuler(new THREE.Euler(cl(e.x, -0.5, 0.45), cl(e.y, -0.95, 0.95), cl(e.z * 0.5, -0.16, 0.16), 'YXZ')); r.slerp(Q(), 1 - free);   // with a gaze set, lib/life.js turns the head
    D[4] = S.clone().multiply(Q().slerp(r, 0.35)); D[5] = S.clone().multiply(r); };
  const raw = (s, t) => { const a = sample(s.c, time(s, t)); neck(a.D); a.p.set(a.p.x * step, a.p.y * hip, a.p.z * step); if (s.still) { a.p.x = a.p.z = 0; } a.p.y += ball0 + (s.lift ? s.lift(t) : 0); return a; };
  const put = (s, a) => { const q = Q().setFromAxisAngle(UP, s.y0), p = a.p.clone().sub(s.o).applyQuaternion(q).add(s.p0); p.y = a.p.y + s.p0.y; return { p, D: a.D.map((d) => q.clone().multiply(d)) }; };
  L.forEach((s, i) => { const a = raw(s, s.at); s.o = V(a.p.x, 0, a.p.z); if (i && !s.pos) { const e = put(L[i - 1], raw(L[i - 1], s.at)); place = { p: V(e.p.x, place.p.y, e.p.z), y: s.turn ?? yawOf(e.D[0]) }; } else if (s.pos) place = { p: V(...s.pos), y: s.turn ?? 0 }; s.p0 = place.p.clone(); s.y0 = place.y - (i || s.pos ? yawOf(a.D[0]) * (s.turn == null || !i ? 1 : 1) : 0); });
  const pose = (t) => {
    let i = 0; while (i < L.length - 1 && t >= L[i + 1].at) i++; const s = L[i]; let a = put(s, raw(s, t)), F = fit(s.c).map((q, b) => a.D[b].clone().multiply(q));
    if (i && t < s.at + s.blend) { const z = L[i - 1], b = put(z, raw(z, t)), G = fit(z.c), u = cl((t - s.at) / s.blend, 0, 1), k = u * u * (3 - 2 * u); a.p.copy(b.p.lerp(a.p, k)); // blended joint by joint, each against its parent: an arm goes from up to down through the shoulder, not through the body
      const O = G.map((g, n) => b.D[n].clone().multiply(g)), loc = (A, n) => (PAR[n] < 0 ? A[n].clone() : A[PAR[n]].clone().invert().multiply(A[n])), M = []; F.forEach((q, n) => { const m = loc(O, n).slerp(loc(F, n), k); M.push(PAR[n] < 0 ? m : M[PAR[n]].clone().multiply(m)); }); F = M; } if (opts.upright) { const [k, turn, lean = 0] = opts.upright(t); if (k > 0) { const now = F[3].clone().multiply(R0.spine_03.q.clone().invert()), want = Q().setFromEuler(new THREE.Euler(lean, turn, 0, 'YXZ')), fix = Q().slerp(want.multiply(now.invert()), k); F = F.map((q) => fix.clone().multiply(q)); } }
    if (opts.along) { travelled = a.p.z; const w = opts.along(a.p.z), q = Q().setFromAxisAngle(UP, w.yaw), y = a.p.y, k = V(a.p.x, 0, 0).applyQuaternion(q); a.p.set(w.x + k.x, w.y + y, w.z + k.z); F = F.map((f) => q.clone().multiply(f)); }
    if (opts.hips) a.p = opts.hips(t, a.p.clone()) || a.p; return { p: a.p, F };
  }; let travelled = 0;
  // clips recorded with fingers (credit rocketbox): 30 turns from the open hand, blended like the rest
  const fing = (s, t) => { const c = s.c; if (!c.fingers) return null; const f = cl(time(s, t), 0, c.dur) * c.fps, i = Math.min(c.n - 1, Math.floor(f)), j = Math.min(c.n - 1, i + 1), o = c.n * NB * 4, G = (k, b) => { const e = o + (k * 30 + b) * 4; return new THREE.Quaternion(c.rot[e], c.rot[e + 1], c.rot[e + 2], c.rot[e + 3]).normalize(); }; return Array.from({ length: 30 }, (_, b) => G(i, b).slerp(G(j, b), f - i)); };
  const fingersAt = (t) => { let i = 0; while (i < L.length - 1 && t >= L[i + 1].at) i++; const F = fing(L[i], t); if (!F) return null; if (i && t < L[i].at + L[i].blend) { const O = fing(L[i - 1], t), u = cl((t - L[i].at) / L[i].blend, 0, 1), k = u * u * (3 - 2 * u); if (O) return F.map((q, b) => O[b].slerp(q, k)); } return F; };
  const val = (x, t) => (typeof x === 'function' ? x(t) : x);
  const drive = (t) => {
    const { p, F } = pose(t); root.updateWorldMatrix(true, false); const rw = root.getWorldQuaternion(Q());
    bones.pelvis.parent.updateWorldMatrix(true, false); bones.pelvis.position.copy(bones.pelvis.parent.worldToLocal(root.localToWorld(p.clone())));
    BONES.forEach((n, b) => { const o = bones[n]; if (!o) return; const pw = o.parent.getWorldQuaternion(Q()); o.quaternion.copy(pw.invert().multiply(rw.clone().multiply(F[b]))); o.updateWorldMatrix(false, false); });
    root.updateWorldMatrix(true, true);
    if (opts.floorAt) for (const sd of ['l', 'r']) { const f = bones[`foot_${sd}`], A = f.getWorldPosition(V()), B = bones[`ball_${sd}`].getWorldPosition(V()), h = (P) => { const q = root.worldToLocal(P.clone()); return opts.floorAt(q.x, q.z, t); }, y0 = root.getWorldPosition(V()).y, low = Math.min(A.y - ankle0 - y0 - h(A), B.y - ball0 - y0 - h(B)); if (low < -0.001) { const k = f.getWorldQuaternion(Q()); reach(bones, sd, A.clone().add(V(0, -low, 0)), k); } }
    const fl = opts.floorAt ? null : opts.ground === undefined ? place0y : val(opts.ground, t);
    if (fl != null) for (const sd of ['l', 'r']) {   // no foot goes through the floor
      const f = bones[`foot_${sd}`], A = f.getWorldPosition(V()), B = bones[`ball_${sd}`].getWorldPosition(V()), base = root.getWorldPosition(V()).y + fl, low = Math.min(A.y - ankle0 - base, B.y - ball0 - base); if (low < -0.001) { const k = f.getWorldQuaternion(Q()); reach(bones, sd, A.clone().add(V(0, -low, 0)), k); }
    }
    for (const h of opts.hands || []) { const k = h.k ? h.k(t) : 1; if (k < 0.001) continue; const sd = h.side; reach(bones, sd, val(h.to, t), h.keep ? bones[`hand_${sd}`].getWorldQuaternion(Q()) : null, [`upperarm_${sd}`, `lowerarm_${sd}`, `hand_${sd}`], h.pole ? V(...val(h.pole, t)) : null, k); if (h.palm) man.userData.palmTo(sd, val(h.palm, t), val(h.fingers, t), k); }
    const fi = opts.grip === undefined && man.userData.fingers ? fingersAt(t) : null; if (fi) { man.userData.fingers(fi); opts.after?.(t); return; }
    const g = val(opts.grip ?? 0.28, t); man.userData.curl('l', typeof g === 'object' && 'l' in g ? g.l : g); man.userData.curl('r', typeof g === 'object' && 'r' in g ? g.r : g); opts.after?.(t);
  };
  man.userData.chestRest = R0.spine_03.q.clone().invert(); man.userData.headRest = R0.Head.q.clone().invert();
  // for the movement check: a recorded walk that is over leaves him standing in the middle of a step, and who follows walks into him
  const rep = man.userData.report; man.userData.report = (t, note) => { rep?.(t, note); let i = 0; while (i < L.length - 1 && t >= L[i + 1].at) i++; const s = L[i], u = time(s, t); if (!s.c.loop && !s.still && s.to == null && /walk(?!_stop)|run(?!_stop)/.test(s.clip) && u > s.c.dur + 0.04) note(t, man.name || 'person', `his ${s.clip} is over (${s.c.dur} s long): start him further along the path, or add a clip`, u - s.c.dur); };
  const place0y = opts.pos ? opts.pos[1] : 0; man.userData.setMotion(drive); return { segs: L, pose, hip, step, travel: (t) => { pose(t); return travelled; } };
}

/** a line to walk on: path([[x, y, z], …], { r: how round the corners are }). Heights are taken over between the points */
export function path(pts, { r = 0.7 } = {}) {
  const P = pts.map((p) => V(...p)), C = [], put = (v) => { const o = C[C.length - 1]; if (!o || o.distanceTo(v) > 1e-4) C.push(v); }; put(P[0].clone());
  const bend = (i) => i > 0 && i < P.length - 1 && P[i - 1].clone().sub(P[i]).setY(0).normalize().dot(P[i + 1].clone().sub(P[i]).setY(0).normalize()) > -0.995;
  for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], u = a.clone().sub(b), w = c.clone().sub(b), k = Math.min(r, u.length() * (bend(i - 1) ? 0.5 : 0.98), w.length() * (bend(i + 1) ? 0.5 : 0.98)), A = b.clone().addScaledVector(u.normalize(), k), B = b.clone().addScaledVector(w.normalize(), k), flat = u.clone().setY(0).normalize().dot(w.clone().setY(0).normalize()) < -0.995; if (flat) { put(b.clone()); continue; } for (let j = 0; j <= 10; j++) { const q = j / 10; put(A.clone().multiplyScalar((1 - q) ** 2).addScaledVector(b, 2 * q * (1 - q)).addScaledVector(B, q * q)); } } put(P[P.length - 1].clone());
  const D = [0], flatLen = (a, b) => Math.hypot(b.x - a.x, b.z - a.z); for (let i = 1; i < C.length; i++) D.push(D[i - 1] + flatLen(C[i - 1], C[i])); const len = D[D.length - 1]; let off = 0;
  const at = (d) => { let i = 0; while (i < C.length - 2 && d > D[i + 1]) i++; const k = (d - D[i]) / Math.max(1e-6, D[i + 1] - D[i]); const p = C[i].clone().lerp(C[i + 1], Math.min(Math.max(k, -1e3), 1e3)); if (d > len || d < 0) p.y = C[d < 0 ? 0 : C.length - 1].y; return p; };
  const f = (d) => { const e = d + off, p = at(e), a = at(e - 0.22), b = at(e + 0.22); return { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; }; return Object.assign(f, { total: len, arrive: (actor, t, d = len) => { off = d - actor.travel(t); return actor; }, get start() { return off; } });
}
