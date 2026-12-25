// Life: what a body does while it "does nothing". Laid over any pose, walk or recorded motion.
//
//   const man = await humans.human({ clothes: 'dress_suit', live: true })
//   man.userData.live.set({
//     look:  [[0, 'ahead'], [1.2, otherMan], [3, new THREE.Vector3(5, 2, 0)]],   // eyes jump first, the head follows
//     mood:  [[0, 'calm'], [2.1, 'shocked']],                                       // names from face.js EXPRESSIONS
//     say:   [{ at: 1, dur: 1.4, text: 'Did you see that?' }],
//     effort: 0.6,                                                                   // 0 resting … 1 out of breath
//     shift: 1,                                                                      // small changes of posture every 2 to 3 s (for who stands or sits long)
//     sway: 1, weight: 1,                                                            // 0 switches either off (lying, hanging, seated)
//   })
//
// Everything is a pure function of time (and the man's seed), so any frame can be rendered on its own.
import * as THREE from 'three';
import { EXPRESSIONS, mixFace, speech } from './face.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = THREE.MathUtils.clamp;
const ease = (u) => { u = cl(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
/** smooth noise, -1 … 1 */
export const noise = (t, k = 0) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return (hash(i + k * 57.3) * (1 - u) + hash(i + 1 + k * 57.3) * u) * 2 - 1; };

export const lifeDefaults = { look: null, mood: null, say: [], effort: 0, sway: 1, weight: 1, shift: 0, blink: true, head: 1, talkHands: 0 };

export function makeLife({ root, model, bones, face, seed = 1 }) {
  let o = { ...lifeDefaults }, talk = [];
  const set = (n) => { o = { ...o, ...n }; if (n.say) talk = n.say.map((q) => ({ ...q, f: speech(q.text, q.at, q.dur, { loud: q.loud ?? 1 }) })); };
  const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _w = new THREE.Quaternion();
  /** turn a bone in world space */
  const turn = (b, axis, a) => { if (Math.abs(a) < 1e-5) return; b.getWorldQuaternion(_w); b.parent.getWorldQuaternion(_p); b.quaternion.copy(_p.invert().multiply(_q.setFromAxisAngle(axis, a).multiply(_w))); b.updateWorldMatrix(false, true); };
  const W = (b) => b.getWorldPosition(V());

  // blinks: every 2 to 6 s, now and then a double one, and always with a big shift of gaze
  const blinkAt = (t0, t) => { const d = t - t0; return d < 0 || d > 0.34 ? 0 : d < 0.075 ? ease(d / 0.075) : d < 0.11 ? 1 : 1 - ease((d - 0.11) / 0.2); };
  const blinks = (t) => { let k = 0; const step = 3.4 - 1.2 * cl(o.effort, 0, 1); const i = Math.floor(t / step); for (let j = i - 1; j <= i; j++) { const b = (j + 0.15 + 0.7 * hash(j + seed * 9.1)) * step; k = Math.max(k, blinkAt(b, t)); if (hash(j + seed * 3.7) > 0.82) k = Math.max(k, blinkAt(b + 0.36, t)); } return k; };

  const keyAt = (list, t) => { let i = 0; while (i < list.length - 1 && t >= list[i + 1][0]) i++; return i; };
  /** where a target is, as yaw and pitch from straight ahead (character frame) */
  const aim = (target, t, eye, inv) => {
    if (target == null || target === 'ahead') return [0, 0]; if (Array.isArray(target)) return target;
    let p = typeof target === 'function' ? target(t) : target; if (p.isObject3D) { const b = p.userData.bones?.Head; p = b ? W(b).add(V(0, 0.07, 0)) : p.getWorldPosition(V()); }
    const d = p.clone().sub(eye).applyQuaternion(inv); const yaw = Math.atan2(d.x, d.z); return [yaw * (1 - ease((Math.abs(yaw) - 1.75) / 1.1)), Math.atan2(d.y, Math.hypot(d.x, d.z))];   // what is behind him he lets go of, so he never flips from one shoulder to the other
  };

  /** after the pose (or clip) has been set on the bones */
  const apply = (t) => {
    root.updateWorldMatrix(true, true);
    const wq = root.userData.chestRest ? bones.spine_03.getWorldQuaternion(new THREE.Quaternion()).multiply(root.userData.chestRest) : root.getWorldQuaternion(new THREE.Quaternion()), inv = wq.clone().invert(), X = V(1, 0, 0).applyQuaternion(wq), Y = V(0, 1, 0).applyQuaternion(wq), Z = V(0, 0, 1).applyQuaternion(wq), ph = hash(seed * 1.7) * 20;
    // ---- standing: the weight goes from one leg to the other, the feet stay where they are
    if (o.weight > 0) {
      const s = noise(t * 0.17 + ph, 1), k = Math.sign(s) * ease(Math.min(1, Math.abs(s) * 2.2)) * o.weight, dx = 0.024 * k + 0.004 * noise(t * 0.6 + ph, 2) * o.weight, dz = 0.007 * noise(t * 0.31 + ph, 3) * o.weight, dy = -0.007 * Math.abs(k);
      const keepF = ['l', 'r'].map((q) => ({ q, a: W(bones[`foot_${q}`]), r: bones[`foot_${q}`].getWorldQuaternion(new THREE.Quaternion()) }));
      const pw = W(bones.pelvis).addScaledVector(X, dx).addScaledVector(Y, dy).addScaledVector(Z, dz); bones.pelvis.position.copy(bones.pelvis.parent.worldToLocal(pw)); bones.pelvis.updateWorldMatrix(false, true);
      turn(bones.pelvis, Z, 0.045 * k); turn(bones.spine_01, Z, -0.035 * k); turn(bones.spine_03, Z, -0.03 * k); turn(bones.pelvis, Y, 0.03 * noise(t * 0.12 + ph, 4) * o.weight);
      for (const f of keepF) reach(bones, f.q, f.a, f.r);
    }
    // ---- breathing: the ribs open, the shoulders lift; harder and faster with effort
    { const e = cl(o.effort, 0, 1), rate = 1.55 + 2.6 * e, c = Math.sin(t * rate + ph), br = (c > 0 ? c ** 0.8 : -((-c) ** 1.2)), A = 0.011 + 0.03 * e; turn(bones.spine_02, X, -A * br * 0.8); turn(bones.spine_03, X, -A * br * 0.6); turn(bones.neck_01, X, A * br * 1.2); for (const [q, S] of [['l', 1], ['r', -1]]) if (bones[`clavicle_${q}`]) turn(bones[`clavicle_${q}`], Z, S * A * (0.9 * br + 0.4)); }
    if (o.sway > 0) { const k = o.sway; turn(bones.spine_01, Z, 0.006 * k * noise(t * 0.5 + ph, 5)); turn(bones.spine_01, X, 0.007 * k * noise(t * 0.42 + ph, 6)); turn(bones.spine_03, Y, 0.016 * k * noise(t * 0.28 + ph, 7)); for (const [q, i] of [['l', 8], ['r', 9]]) { turn(bones[`upperarm_${q}`], X, 0.022 * k * noise(t * 0.45 + ph, i)); turn(bones[`lowerarm_${q}`], X, 0.03 * k * noise(t * 0.52 + ph, i + 5)); } }
    // ---- shift: every two to three seconds a small new posture, as people who wait or listen do; feet, seat and held things stay
    if (o.shift > 0) { const st = 2.4, u = t / st + ph, j = Math.floor(u), at = 0.15 + 0.35 * hash(j + seed * 5.3), f = ease((u - j - at) * st / 0.55), r = (i, c) => (hash(i * 3.1 + seed * 7.7 + c) - 0.5 > 0 ? 1 : -1) * (i % 2 ? 1 : 0.15) * (0.75 + 0.25 * hash(i + c * 11)), k = (c) => (r(j - 1, c) * (1 - f) + r(j, c) * f) * o.shift; turn(bones.spine_01, X, 0.028 * k(1)); turn(bones.spine_01, Z, 0.02 * k(2)); turn(bones.neck_01, Y, 0.07 * k(3)); turn(bones.Head, X, 0.035 * k(4)); }
    // ---- speech
    let ch = [], voice = 0; for (const q of talk) { const v = q.f(t); if (Object.keys(v).length) { ch.push([v, 1]); voice = Math.max(voice, Math.min(1, (t - q.at) / 0.15, (q.at + q.dur - t) / 0.2)); } } voice = Math.max(0, voice);
    if (voice > 0) { turn(bones.Head, X, voice * (0.035 * Math.sin(t * 5.1 + ph) + 0.03 * noise(t * 2.3, 12))); turn(bones.Head, Y, voice * 0.045 * noise(t * 1.4, 13)); turn(bones.Head, Z, voice * 0.03 * noise(t * 1.1, 14)); if (o.talkHands) { const h = o.talkHands * voice; turn(bones.lowerarm_r, X, -h * (0.12 + 0.2 * noise(t * 2.1, 15))); turn(bones.lowerarm_l, X, -h * (0.08 + 0.14 * noise(t * 1.8, 16))); } }
    // ---- gaze: the eyes jump in a tenth of a second, the head comes after, a far target takes the shoulders too
    let blinkGaze = 0, ex = 0, ey = 0;
    if (o.look) {
      const L = o.look, i = keyAt(L, t), eye = W(bones.Head).addScaledVector(Y, 0.08), now = aim(L[i][1], t, eye, inv), was = i > 0 ? aim(L[i - 1][1], t, eye, inv) : now, d = t - L[i][0], big = Math.hypot(now[0] - was[0], now[1] - was[1]), far = cl(big / 1.2, 0, 1);
      const kE = i > 0 ? ease(d / (0.07 + 0.07 * far)) : 1, kH = i > 0 ? ease((d - 0.09) / (0.36 + 0.34 * far)) : 1, mixA = (k) => [was[0] + (now[0] - was[0]) * k, was[1] + (now[1] - was[1]) * k], share = (a, dead) => Math.sign(a) * Math.max(0, Math.abs(a) - dead) * 0.92;
      const h = mixA(kH), g = mixA(kE), yaw = cl(share(h[0], 0.1), -1.75, 1.75), pit = cl(share(h[1], 0.07), -0.7, 0.6) * o.head;
      const body = Math.sign(yaw) * Math.max(0, Math.abs(yaw) - 0.5) * 0.55 * o.head, head = cl(yaw * o.head - body, -1.1, 1.1);
      turn(bones.spine_02, Y, body * 0.5); turn(bones.spine_03, Y, body * 0.5); turn(bones.neck_01, Y, head * 0.4); turn(bones.Head, Y, head * 0.6);
      const ax = X.clone().applyAxisAngle(Y, body + head); turn(bones.neck_01, ax, -pit * 0.4); turn(bones.Head, ax, -pit * 0.6);
      ex = cl(g[0] - body - head, -0.52, 0.52); ey = cl(g[1] - pit, -0.32, 0.3); if (i > 0 && big > 0.35) blinkGaze = blinkAt(L[i][0] - 0.02, t) * 0.85;
    }
    // tiny jumps: eyes are never quite still
    { const j = Math.floor(t * 1.7 + ph), f = ease(cl((t * 1.7 + ph - j) * 9, 0, 1)); ex += 0.035 * ((hash(j - 1 + seed) - 0.5) * (1 - f) + (hash(j + seed) - 0.5) * f); ey += 0.022 * ((hash(j + 40 + seed) - 0.5) * (1 - f) + (hash(j + 41 + seed) - 0.5) * f); }
    if (!face) return;
    if (o.mood) { const L = o.mood, i = keyAt(L, t), E = (m) => (typeof m === 'string' ? EXPRESSIONS[m] || {} : m), k = i > 0 ? ease((t - L[i][0]) / (L[i][2] ?? 0.32)) : 1; ch.push([E(L[i][1]), k * (voice ? 0.8 : 1)]); if (i > 0 && k < 1) ch.push([E(L[i - 1][1]), 1 - k]); }
    const c = mixFace(ch); if (o.effort > 0.35) c.jaw = Math.max(c.jaw || 0, 0.16 * o.effort * (1 + 0.5 * Math.sin(t * (1.55 + 2.6 * o.effort) + ph)));
    const b = o.blink ? Math.max(blinks(t), blinkGaze) : 0; c.blinkL = c.blinkR = Math.max(b, 0); c.eyeX = (c.eyeX || 0) + ex; c.eyeY = (c.eyeY || 0) + ey; face.set(c);
  };
  return { set, apply, get options() { return o; } };
}

/** two-bone reach in world space: puts the ankle (or wrist) at `target`, the knee (elbow) bending the way it already
 *  bends, and gives the foot its orientation back. limb: 'l' | 'r' for legs; pass names for arms */
export function reach(bones, side, target, keepRot = null, [A, B, C] = [`thigh_${side}`, `calf_${side}`, `foot_${side}`], pole = null, w = 1) {
  const a = bones[A], b = bones[B], c = bones[C], P = (x) => x.getWorldPosition(V()), pa = P(a), pb = P(b), pc = P(c), l1 = pa.distanceTo(pb), l2 = pb.distanceTo(pc), T = pc.clone().lerp(target, w), d = T.clone().sub(pa), L = cl(d.length(), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.9995); d.normalize();
  const old = pc.clone().sub(pa).normalize(), bend = pb.clone().sub(pa); let side2 = bend.clone().addScaledVector(old, -bend.dot(old));
  if (pole) side2 = pole.isMix ? side2.normalize().lerp(pole, pole.isMix) : pole.clone(); else if (A.startsWith('thigh')) { const f = V(0, 0, 0).subVectors(P(bones[`ball_${side}`]), pc); f.addScaledVector(old, -f.dot(old)); if (f.lengthSq() > 1e-6) side2.addScaledVector(f.normalize(), Math.max(0, 0.06 - side2.length())); }   // a nearly straight knee bends over its own toes
  side2.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(old, d)); side2.addScaledVector(d, -side2.dot(d)).normalize();
  const cos = cl((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), K = pa.clone().addScaledVector(d, l1 * cos).addScaledVector(side2, l1 * Math.sqrt(1 - cos * cos)), E = pa.clone().addScaledVector(d, L);
  const swing = (bone, from, to) => { const q = new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize()), wq = bone.getWorldQuaternion(new THREE.Quaternion()), pq = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); bone.quaternion.copy(pq.multiply(q.multiply(wq))); bone.updateWorldMatrix(false, true); };
  swing(a, pb.clone().sub(pa), K.clone().sub(pa)); const b1 = P(b); swing(b, P(c).sub(b1), E.clone().sub(b1));
  if (keepRot) { c.quaternion.copy(c.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(keepRot)); c.updateWorldMatrix(false, true); }
}
