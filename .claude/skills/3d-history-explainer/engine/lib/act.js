// Acting: people who notice things, are hit by them, and answer with the whole body. For the cast (lib/cast.js), on top of any clip.
//
//   act.react(man, { at: 4.6, to: carLights, feel: 'afraid', size: 0.8, step: 0.3 })
//      eyes go there, he stops for a moment (nothing moves), jolts, and only then feels it. size 0.2 a small thing … 1 a shot.
//      step: how far he steps back (m; away from `to`). hands: 'chest' | 'up' | 'guard' | null
//   act.gesture(man, 'doubt', 3, 2.5)      the hands that go with a feeling: surprised disgusted doubt determined relief think plead stop
//   act.nod(man, 2, { n: 2 })  act.no(man, 2)  act.breath(man, 3)  act.glance(man, 2, door, 0.7)  act.look(man, 2, door)
//   act.listen(man, 0, 8)                 small nods, shifts and glances, so that somebody who only listens is alive
//
// Everything is a function of time; call them after motion.actor() and live.set().
import * as THREE from 'three';
import { reach, noise } from './life.js';
import { goal } from './touch.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), cl = THREE.MathUtils.clamp, UP = V(0, 1, 0);
export const smooth = (u) => { u = cl(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
/** 0 → 1 between a and b, 1 → 0 between c and d */
export const hump = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
/** a quick blow that swings back once: 0 at the start, peak 1 at `rise`, a small swing the other way */
export const jolt = (d, rise = 0.11, decay = 4.2) => (d <= 0 ? 0 : d < rise ? smooth(d / rise) : Math.exp(-(d - rise) * decay) * Math.cos((d - rise) * 4.4));

const at0 = (L, t) => { let i = 0; while (i < L.length - 1 && t >= L[i + 1][0]) i++; return L[i]; };
/** put a key into a list of [second, value, …] and drop what was planned between t and until */
export const insert = (L, key, until = null) => { L = (L || []).map((k) => k); if (!L.length) L.push([-1, null]); const back = until != null ? at0(L, until) : null, keep = L.filter((k) => k[0] < key[0] - 1e-6 || (until != null && k[0] > until + 1e-6)); if (back) keep.push([until, ...back.slice(1)]); keep.push(key); return keep.sort((a, b) => a[0] - b[0]); };
export const look = (m, at, target, until = null) => { const o = m.userData.live.options; m.userData.live.set({ look: insert(o.look || [[-1, 'ahead']], [at, target], until) }); };
export const glance = (m, at, target, dur = 0.7) => look(m, at, target, at + dur);
export const mood = (m, at, name, blend = 0.35, until = null) => m.userData.live.set({ mood: insert(m.userData.live.mood, [at, name, blend], until) });

const ax = (m) => { const { bones, chestRest0, chestRest } = m.userData, q = bones.spine_03.getWorldQuaternion(Q()).multiply(chestRest0 || chestRest || Q()); const f = V(0, 0, 1).applyQuaternion(q).setY(0).normalize(); return { X: V(f.z, 0, -f.x), Y: UP.clone(), Z: f }; };
const turnAll = (m, list) => { for (const [b, axis, a] of list) m.userData.turn(m.userData.bones[b], axis, a); };

/** the hips go somewhere, the feet stay or step: list of { side, from, to (seconds), by: Vector3 } */
export function shift(m, t, hips, feet) {
  const { bones } = m.userData, W = (b) => b.getWorldPosition(V()), keep = ['l', 'r'].map((s) => ({ s, p: W(bones['foot_' + s]), q: bones['foot_' + s].getWorldQuaternion(Q()) }));
  const p = W(bones.pelvis).add(hips); bones.pelvis.position.copy(bones.pelvis.parent.worldToLocal(p)); bones.pelvis.updateWorldMatrix(false, true);
  for (const k of keep) { for (const f of feet) if (f.side === k.s) { const u = cl((t - f.from) / (f.to - f.from), 0, 1), e = smooth(u); k.p.addScaledVector(f.by, e); k.p.y += 0.055 * Math.sin(Math.PI * e) * Math.min(1, f.by.length() / 0.2); } reach(bones, k.s, k.p, k.q); }
}

/** the four beats of a reaction: notice, freeze, jolt, answer */
export function react(m, { at, to = null, feel = 'afraid', size = 0.7, step = null, hands = undefined, hold = null, then = null } = {}) {
  const U = m.userData, tSee = at + 0.12, tHit = at + 0.24 - 0.08 * size, frz = hold ?? 0.25 + 0.45 * size, back = step ?? (size > 0.55 ? 0.22 * size : 0);
  if (to != null) look(m, tSee, to); const strong = /afraid|terrified|shocked|pain/.test(feel);
  // first the face is only startled, the feeling itself comes half a second later
  mood(m, tHit, { face: { browIn: 0.5, browOut: 0.9, wide: 0.55 + 0.45 * size, jaw: 0.12 + 0.35 * size, stretch: strong ? 0.25 : 0 }, body: { up: 0.35 * size, lean: -0.35 * size, breath: 0.2 } }, 0.12); mood(m, tHit + 0.35 + 0.3 * size, feel, 0.5); if (then) mood(m, then[0], then[1], 0.9);
  // the recorded movement stops dead and catches up again unnoticed
  const lag = frz * 0.9; U.stages.time.push((t) => (t < tHit ? 0 : t < tHit + frz ? (t - tHit) * 0.92 : lag * (1.02 - smooth((t - tHit - frz) / (lag * 7)) * 1.02)));
  let dir = null; const feet = [];
  if (back > 0.01) { const s0 = tHit + frz * 0.45; feet.push({ side: 'r', from: s0, to: s0 + 0.34 }, { side: 'l', from: s0 + 0.42, to: s0 + 0.8 }); }
  U.stages.before.push((t) => { const d = t - tHit; if (d <= 0) return; const { X, Y, Z } = ax(m), j = jolt(d) * size;
    if (!dir) { dir = Z.clone().negate(); if (to?.isVector3 || to?.isObject3D) { const p = to.isVector3 ? to : to.getWorldPosition(V()), q = U.bones.pelvis.getWorldPosition(V()).sub(p).setY(0).normalize(); if (q.dot(dir) > -0.2) dir.lerp(q, 0.5).normalize(); } for (const f of feet) f.by = dir.clone().multiplyScalar(back * (f.side === 'r' ? 1.12 : 1)); }
    const s0 = feet[0]?.from, w = back ? smooth((t - s0 + 0.08) / 0.75) : 0;
    shift(m, t, dir.clone().multiplyScalar(back * w + 0.022 * j).add(V(0, -0.05 * j - 0.012 * size * smooth(d / 0.5), 0)), feet);
    turnAll(m, [['spine_01', X, 0.05 * j], ['spine_02', X, -0.1 * j], ['spine_03', X, -0.09 * j], ['neck_01', X, 0.05 * j], ['Head', X, -0.07 * j], ['clavicle_l', Z, 0.2 * j], ['clavicle_r', Z, -0.2 * j], ['spine_03', Y, 0.05 * j]]); });
  const h = hands === undefined ? (size > 0.75 ? 'chest' : null) : hands; if (h) gesture(m, { chest: 'startled', up: 'surprised', guard: 'stop' }[h] || h, tHit + 0.03, 1.1 + size, { quick: true, side: h === 'chest' ? 'l' : undefined });
  return { see: tSee, hit: tHit, answer: tHit + frz };
}

// hands in the chest's own frame, metres on a 1.8 m person: [to his left, up, forward] from the middle of the shoulders
const L = (x) => [Math.abs(x[0]), x[1], x[2]], G = {
  surprised: { both: true, at: [0.24, -0.16, 0.3], palm: [0, 0.1, 1], fingers: [-0.1, 1, 0.15], shape: 'wide', spine: -0.05 },
  startled: { at: [-0.02, -0.15, 0.17], palm: [0, 0, -1], fingers: [-1, 0.35, 0], shape: 'relaxed', body: true },
  disgusted: { at: [0.2, -0.1, 0.42], palm: [0.1, 0.05, 1], fingers: [-0.25, 1, 0.1], shape: 'flat', away: 0.45, spine: -0.09 },
  doubt: { at: [0.015, 0.075, 0.165], palm: [0, 0.2, -1], fingers: [-0.55, 0.9, 0], shape: { index: 0.3, middle: 0.55, ring: 0.7, pinky: 0.8, thumb: 0.15 }, tilt: 0.12, other: { at: [-0.12, -0.33, 0.17], palm: [0, 0.3, -1], fingers: [-1, 0.15, 0.1], shape: 'relaxed' } },
  think: { at: [0.015, 0.075, 0.165], palm: [0, 0.2, -1], fingers: [-0.55, 0.9, 0], shape: { index: 0.2, middle: 0.6, ring: 0.75, pinky: 0.8, thumb: 0.15 }, tilt: 0.05 },
  determined: { at: [0.17, -0.22, 0.29], palm: [-1, 0.1, -0.2], fingers: [-0.2, 0.5, 1], shape: 'fist', beats: 0.05, spine: 0.05, nod: 1 },
  relief: { at: [0.03, -0.19, 0.165], palm: [0, 0, -1], fingers: [-1, 0.3, 0], shape: 'flat', spine: -0.03, breath: 1, body: true },
  plead: { both: true, at: [0.2, -0.32, 0.36], palm: [-0.25, 1, 0.1], fingers: [-0.1, 0.1, 1], shape: 'talk', beats: 0.03, spine: 0.07 },
  stop: { both: true, at: [0.19, -0.1, 0.44], palm: [0, 0, 1], fingers: [-0.1, 1, 0.1], shape: 'flat', spine: -0.05 },
};
export const GESTURES = Object.keys(G);
export function gesture(m, name, at, dur = 2, { side = 'r', quick = false } = {}) {
  const g = G[name]; if (!g) throw new Error(`act: no gesture "${name}" (${GESTURES.join(' ')})`); const tin = quick ? 0.26 : 0.55, tout = 0.7, end = at + Math.max(dur, tin + tout + 0.1);
  const one = (sd, h, lag) => { const S = sd === 'l' ? 1 : -1, f = (a) => [a[0] * S, a[1], a[2]]; goal(m, { side: sd, at: at + tin + lag, in: tin, until: end - tout + lag, out: tout, frame: 'chest', point: (t) => { const k = g.beats ? g.beats * Math.max(0, Math.sin((t - at) * 7.4)) ** 2 : 0, n = 0.006; return [h.at[0] * S + n * noise(t * 0.9, 31), h.at[1] - k + n * noise(t * 0.8, 32), h.at[2] + k * 0.6]; }, palm: f(h.palm), fingers: f(h.fingers), shape: h.shape, by: 'palm', lean: false }); };
  one(side, g, 0); if (g.both) one(side === 'l' ? 'r' : 'l', g, 0.06); if (g.other) one(side === 'l' ? 'r' : 'l', g.other, 0.1);
  if (g.nod) nod(m, at + tin + 0.15, { n: g.nod, deep: 0.16 }); if (g.breath) breath(m, at - 0.1);
  if (g.away || g.tilt || g.spine) m.userData.stages.before.push((t) => { const k = hump(t, at, at + tin, end - tout, end); if (k < 1e-3) return; const { X, Y, Z } = ax(m), S = side === 'l' ? 1 : -1; turnAll(m, [['spine_02', X, (g.spine || 0) * k], ['spine_03', X, (g.spine || 0) * k], ['neck_01', Y, (g.away || 0) * k * -S * 0.4], ['Head', Y, (g.away || 0) * k * -S * 0.6], ['Head', Z, (g.tilt || 0) * k * S]]); });
}
export const nod = (m, at, { n = 2, deep = 0.13, speed = 1 } = {}) => m.userData.stages.before.push((t) => { const d = (t - at) * speed, T = 0.42; if (d < 0 || d > n * T) return; const i = Math.floor(d / T), k = Math.sin(Math.PI * (d / T - i)) ** 2 * deep * (1 - 0.3 * i); const { X } = ax(m); turnAll(m, [['neck_01', X, k * 0.45], ['Head', X, k * 0.55]]); });
export const no = (m, at, { n = 2, wide = 0.2 } = {}) => m.userData.stages.before.push((t) => { const d = t - at, T = 0.55; if (d < 0 || d > n * T) return; const k = Math.sin((d / T) * 2 * Math.PI) * wide * Math.sin(Math.PI * d / (n * T)); const { Y } = ax(m); turnAll(m, [['neck_01', Y, k * 0.4], ['Head', Y, k * 0.6]]); });
/** one deep breath: chest and shoulders rise, then everything lets go */
export const breath = (m, at, deep = 1) => m.userData.stages.before.push((t) => { const d = t - at; if (d < 0 || d > 3) return; const k = deep * (smooth(d / 0.9) * (1 - smooth((d - 1.05) / 0.9)) - 0.55 * smooth((d - 1.1) / 0.9) * (1 - smooth((d - 2.2) / 0.8))); const { X, Z } = ax(m); turnAll(m, [['spine_02', X, -0.045 * k], ['spine_03', X, -0.05 * k], ['neck_01', X, 0.06 * k], ['Head', X, -0.05 * k], ['clavicle_l', Z, 0.11 * k], ['clavicle_r', Z, -0.11 * k]]); });
/** somebody who only stands and listens */
export function listen(m, from, to, { who = null, seed = 1, nods = 1 } = {}) {
  const h = (n) => { const s = Math.sin((n + seed * 7.7) * 91.7) * 4375.5; return s - Math.floor(s); }; if (who) look(m, from, who);
  for (let t = from + 0.8 + h(1), i = 2; t < to - 0.8; t += 1.7 + 1.9 * h(i++)) { const r = h(i + 40); if (r < 0.5 * nods) nod(m, t, { n: r < 0.2 ? 2 : 1, deep: 0.06 + 0.07 * h(i + 60) }); else if (r < 0.72) glance(m, t, [(h(i + 70) - 0.5) * 0.9, -0.25 * h(i + 80)], 0.5 + 0.4 * h(i + 90)); else breath(m, t, 0.45); }
  m.userData.stages.before.push((t) => { const k = hump(t, from, from + 0.8, to - 0.8, to); if (k > 0.001) { const { Z, Y } = ax(m), a = noise(t * 0.33 + seed, 41), b = noise(t * 0.27 + seed, 42); turnAll(m, [['Head', Z, 0.05 * a * k], ['spine_03', Y, 0.045 * b * k], ['spine_02', Z, 0.02 * a * k]]); } });
}
