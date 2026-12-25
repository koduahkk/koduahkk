// Touching: hands that go to a thing, close round it, carry it, put it down, give it away, open a door, take an arm. For the cast.
//
//   touch.goal(man, { side: 'r', at: 2, until: 3.5, point: [x,y,z] | Object3D | (t) => Vector3, palm: [0,-1,0], fingers: [0,0,1] })
//       the hand touches `point` from second `at` to `until`; comes in over `in` seconds and leaves over `out`. The body leans if
//       the arm is too short. frame: 'chest' means the numbers are [left, up, forward] from between his shoulders
//   touch.carry(scene, cup, [[0, 'rest'], [1.6, man, 'r'], [4, woman, 'l'], [7, { pos: [1, 0.76, 0], turn: 0 }]], { r: 0.035, grip: 'side' })
//       one thing through many hands: picked up at 1.6, handed over at 4, put down at 7. Hands, eyes and fingers are planned with it
//   touch.door(man, pivot, { at: 2, side: 'r', handle: [0.8, 1.02, 0.05], angle: 1.4 })     pivot: a group at the hinge
//   (stand near: 0.65 to 0.8 m between two people who touch, 0.45 m from a table edge; all calls come after motion.actor)
//   touch.shake(a, b, { at: 2, dur: 1.6 })   touch.grab(a, b, { at: 2, until: 4, part: 'arm' | 'shoulder' })   touch.lean(man, { … }) = a long goal
//
// Sounds (lib/sound.js) are noted by themselves. A hand that cannot get there is reported by render.mjs --check.
import * as THREE from 'three';
import { reach } from './life.js';
import { cue } from './sound.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), cl = THREE.MathUtils.clamp, S1 = V(1, 1, 1), UP = V(0, 1, 0);
const smooth = (u) => { u = cl(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
const W = (b) => b.getWorldPosition(V());
/** origin between the shoulders, axes: his left, up along the back, forward */
export function chest(m) { const { bones } = m.userData, a = W(bones.upperarm_l), b = W(bones.upperarm_r), X = a.clone().sub(b).normalize(), up = W(bones.neck_01).sub(W(bones.spine_01)).normalize(), Z = V().crossVectors(X, up).normalize(), Y = V().crossVectors(Z, X).normalize(); return { o: a.add(b).multiplyScalar(0.5), X, Y, Z, k: (m.userData.height || 1.8) / 1.8 }; }

/** where something is while nobody reaches for anything yet: the meeting points are planned on that */
function before(people, t, f) { for (const m of people) { m.userData.goalsOff = true; m.userData.update(t); } const r = f(); for (const m of people) m.userData.goalsOff = false; return r; }

function solver(m) {
  const U = m.userData; if (U.goals) return U.goals; U.goals = []; U.misses = [];
  U.stages.after.push((t) => { const { bones } = U; U.misses.length = 0; if (U.goalsOff) return; let bent = 0;
    // who is active, and how far in
    const act = []; for (const g of U.goals) { const k = smooth((t - (g.at - g.in)) / g.in) * (1 - smooth((t - g.until) / g.out)); if (k > 1e-3) act.push([g, k]); } if (!act.length) return;
    const dirW = (g, C, d) => { d = typeof d === 'function' ? d(t) : d; d = Array.isArray(d) ? V(...d) : d.clone(); if (g.frame !== 'chest' && g.dirs !== 'chest') return d.normalize(); return V().addScaledVector(C.X, d.x).addScaledVector(C.Y, d.y).addScaledVector(C.Z, d.z).normalize(); };
    const place = (g, C) => { let p = typeof g.point === 'function' ? g.point(t) : g.point; p = Array.isArray(p) ? V(...p) : p.isObject3D ? W(p) : p.clone(); if (g.frame === 'chest') p = C.o.clone().addScaledVector(C.X, p.x * C.k).addScaledVector(C.Y, p.y * C.k).addScaledVector(C.Z, p.z * C.k); return p; };
    const wrist = (g, C) => U.hands.wrist(g.side, place(g, C), { palm: dirW(g, C, g.palm).toArray(), fingers: dirW(g, C, g.fingers).toArray(), by: g.by, r: g.r, shape: g.grip });
    const len = (s) => W(bones['upperarm_' + s]).distanceTo(W(bones['lowerarm_' + s])) + W(bones['lowerarm_' + s]).distanceTo(W(bones['hand_' + s]));
    // too far for the arm: the back bends and the shoulder comes along
    for (let n = 0; n < 3; n++) for (const [g, k] of act) { const lk = typeof g.lean === 'function' ? g.lean(t) : g.lean === false ? 0 : 1; if (lk < 1e-3) continue; const C = chest(m), T = wrist(g, C), s = W(bones['upperarm_' + g.side]), L = len(g.side) * 0.97, d = T.clone().sub(s), far = d.length() - L; if (far <= 0) continue; const hip = W(bones.spine_01), arm = s.clone().sub(hip), axis = V().crossVectors(arm, d).normalize(), a = cl(far / Math.max(0.25, arm.length()), 0, 0.3) * k * lk; bent += a; for (const [b, q] of [['spine_01', 0.4], ['spine_02', 0.35], ['spine_03', 0.25]]) U.turn(bones[b], axis, a * q); U.turn(bones.neck_01, axis, -a * 0.35); }
    if (bent > 0.52) U.misses.push({ far: true, by: +bent.toFixed(2), what: act[0][0].name || 'a point' });
    for (const [g, k] of act) { const C = chest(m), s = g.side, T = wrist(g, C), P0 = W(bones['hand_' + s]), sh = W(bones['upperarm_' + s]), S = s === 'l' ? 1 : -1;
      const P = P0.clone().lerp(T, k); P.addScaledVector(C.Z, 0.07 * Math.sin(Math.PI * k) * Math.min(1, P0.distanceTo(T) / 0.3));   // round the body, not through it
      const q0 = bones['hand_' + s].getWorldQuaternion(Q()), e = g.elbow || [0.5, -0.85, -0.35], pole = V().addScaledVector(C.Y, e[1]).addScaledVector(C.X, e[0] * S).addScaledVector(C.Z, e[2]).normalize(); pole.isMix = k;
      reach(bones, s, P, q0, ['upperarm_' + s, 'lowerarm_' + s, 'hand_' + s], pole); U.palmTo(s, dirW(g, C, g.palm).toArray(), dirW(g, C, g.fingers).toArray(), k);
      const miss = W(bones['hand_' + s]).distanceTo(P); if (miss > 0.025 && k > 0.9) U.misses.push({ side: s, by: +miss.toFixed(3), what: g.name || 'a point' }); }
  });
  return U.goals;
}
export function goal(m, { side = 'r', at = 0, until = null, in: tin = 0.6, out = 0.55, point, palm = [0, -1, 0], fingers = [0, 0, 1], by = 'palm', r = 0.03, frame = null, dirs = null, shape = null, lean = true, name = null, elbow = null }) {   // elbow: where it points, [out, up, forward]
  const g = { side, elbow, at, until: until ?? at + 0.4, in: tin, out, point, palm, fingers, by, r, frame, dirs, lean, name }; solver(m).push(g);
  if (shape != null) { const H = m.userData.hands, K = (H.keys?.(side) || [[-1, 'relaxed']]).filter((x) => x[0] < at - tin); K.push([at - tin * 0.75, shape, Math.max(0.2, tin * 0.7)], [g.until + out * 0.15, 'relaxed', out * 0.8]); H.set({ [side]: K }); }
  return g;
}
const eyes = (m, at, target, until) => { const o = m.userData.live.options, L = (o.look || [[-1, 'ahead']]).slice(); let i = 0; while (i < L.length - 1 && until >= L[i + 1][0]) i++; const back = L[i][1], K = L.filter((k) => k[0] < at || k[0] > until); K.push([at, target], [until, back]); m.userData.live.set({ look: K.sort((a, b) => a[0] - b[0]) }); };
export const lean = (m, o) => goal(m, { in: 0.8, out: 0.7, shape: 'desk', name: 'a surface', ...o });

/** one object, many holders */
export function carry(scene, obj, plan, { r = 0.03, grip = 'side', kind = 'bar', shape = null, turn = 0, tilt = [0, 0, 0], shift = [0, 0, 0], look = true, sound = 'pick', carryAt = [0.12, -0.3, 0.3], follow = true } = {}) {
  obj.updateWorldMatrix(true, false); const rest = obj.matrixWorld.clone(); scene.attach(obj); const B = 0.24;
  const steps = plan.map(([t, h, side = 'r', o = {}]) => { if (h === 'rest') return { t, m: () => rest, fixed: true }; if (h.isObject3D) { const hd = new THREE.Object3D(), g = h.userData.hands.hold(side, hd, { r, kind, shape, turn, tilt, shift, from: t, ...o }); return { t, man: h, side, g, m: () => { h.userData.bones['hand_' + side].updateWorldMatrix(true, true); return hd.matrixWorld; }, o }; }
    const m = new THREE.Matrix4().compose(V(...h.pos), Q().setFromEuler(new THREE.Euler(...(h.rot || [0, h.turn || 0, 0]))), obj.getWorldScale(V())); return { t, m: () => m, fixed: true, pos: V(...h.pos) }; });
  const centre = (M) => V().setFromMatrixPosition(M);
  steps.forEach((s, i) => { const prev = steps[i - 1], next = steps[i + 1]; if (s.man) { s.g.visible = true;
      const S = s.side === 'l' ? 1 : -1, palm = grip === 'top' ? [0, -1, 0.05] : [-S * 0.8, 0, 0.6], fingers = grip === 'top' ? [0, -0.25, 1] : [-S * 0.45, 0.05, 0.9];
      if (prev?.fixed) { const p = centre(prev.m()); goal(s.man, { side: s.side, at: s.t, until: s.t + 0.12, in: 0.7, out: 0.65, point: p, palm, fingers, dirs: 'chest', by: 'grip', r, name: obj.name || 'the thing' }); if (look) eyes(s.man, s.t - 0.95, p, s.t + 0.25); cue({ at: s.t, what: sound, pos: p }); }
      if (follow !== false && !(s.o.clip)) goal(s.man, { side: s.side, at: s.t + 0.75, until: (next?.t ?? 1e6) - (next?.fixed ? 0.62 : 0.55), in: 0.62, out: 0.5, frame: 'chest', point: (([x, y, z]) => [x * S, y, z])(s.o.carryAt || carryAt), palm: [-S, 0.05, 0.1], fingers: [-S * 0.25, 0.1, 1], by: 'grip', r, name: 'carrying', lean: false });
      if (next?.fixed) { const p = centre(next.m()); goal(s.man, { side: s.side, at: next.t - 0.03, until: next.t + 0.1, in: 0.65, out: 0.6, point: p, palm, fingers, dirs: 'chest', by: 'grip', r, name: 'the place to put it' }); if (look) eyes(s.man, next.t - 0.8, p, next.t + 0.2); s.g && (s.end = next.t); cue({ at: next.t, what: 'put', pos: p }); }
      if (next?.man) { const a = s.man, b = next.man, M = before([a, b], next.t - 0.6, () => chest(a).o.add(chest(b).o).multiplyScalar(0.5).add(V(0, -0.27, 0))), meet = () => M;   // half way between the two, at the height of the ribs
        goal(a, { side: s.side, at: next.t - 0.12, until: next.t + 0.12, in: 0.6, out: 0.6, point: meet, palm: [-S * 0.9, 0.3, 0.2], fingers: [-S * 0.2, 0.1, 1], dirs: 'chest', by: 'grip', r, name: 'the hand-over' }); const S2 = next.side === 'l' ? 1 : -1; goal(b, { side: next.side, at: next.t, until: next.t + 0.15, in: 0.62, out: 0.5, point: (t) => meet(t).clone().add(V(0, -0.045, 0)), palm: [-S2 * 0.9, 0.3, 0.2], fingers: [-S2 * 0.2, 0.1, 1], dirs: 'chest', by: 'grip', r, name: 'the hand-over' }); if (look) { eyes(a, next.t - 0.7, obj, next.t + 0.1); eyes(b, next.t - 0.85, obj, next.t + 0.35); } cue({ at: next.t, what: 'cloth', pos: () => meet(next.t) }); } } });
  // a hand lets go where the next holder takes over
  steps.forEach((s, i) => { if (s.man && steps[i + 1]) s.man.userData.hands.until?.(s.side, steps[i + 1].t + 0.05); });
  const p = V(), q = Q(), sc = V(), p2 = V(), q2 = Q(), M = new THREE.Matrix4(), size = obj.getWorldScale(V());
  obj.matrixAutoUpdate = false; const old = obj.userData.update; obj.userData.held = steps; obj.userData.update = (t) => { old?.(t); let i = 0; while (i < steps.length - 1 && t >= steps[i + 1].t - (steps[i + 1].fixed ? B : B * 0.35)) i++; const s = steps[i]; s.m().decompose(p, q, sc); const t0 = s.t - (s.fixed ? B : B * 0.35); if (i && t < t0 + B) { steps[i - 1].m().decompose(p2, q2, sc); const k = smooth((t - t0) / B); p.lerpVectors(p2, p.clone(), k); q.copy(q2.slerp(q, k)); } M.compose(p, q, size); obj.matrix.copy(obj.parent.matrixWorld).invert().multiply(M); obj.matrixWorldNeedsUpdate = true; obj.updateMatrixWorld(true); };
  scene.add(obj); return obj;
}

/** he opens a door: hand to the handle, handle down, door swings, hand lets go. handle: in the pivot's own frame */
export function door(m, pivot, { at, side = 'r', handle, angle = 1.35, dur = 1.1, lever = null, look = true, palm = [0, -0.8, 0.6], sound = 'door' }) {
  const a0 = pivot.rotation.y, open = (t) => smooth((t - at - 0.28) / dur), set = (t) => { pivot.rotation.y = a0 + angle * open(t); if (lever) lever.rotation.z = -0.6 * smooth((t - at - 0.05) / 0.16) * (1 - smooth((t - at - 0.7) / 0.3)); pivot.updateWorldMatrix(true, true); };
  const h = V(...handle), old = pivot.userData.update; pivot.userData.update = (t) => { old?.(t); set(t); };
  goal(m, { side, at, until: at + 0.28 + dur * 0.3, in: 0.6, out: 0.6, point: (t) => { set(t); return pivot.localToWorld(h.clone()); }, palm, fingers: [0, 0.1, 1], dirs: 'chest', by: 'grip', r: 0.012, shape: { index: 0.75, middle: 0.8, ring: 0.85, pinky: 0.85, thumb: 0.5 }, name: 'the door handle' });
  pivot.updateWorldMatrix(true, false); const p = pivot.localToWorld(h.clone()); if (look) eyes(m, at - 0.8, p, at + 0.3); cue({ at, what: 'handle', pos: p }); cue({ at: at + 0.25, what: sound, pos: p }); return { open: at + 0.28, done: at + 0.28 + dur };
}
/** two people shake hands */
export function shake(a, b, { at, dur = 1.5, n = 2.5, up = -0.3 } = {}) {
  const M = before([a, b], at - 0.6, () => chest(a).o.add(chest(b).o).multiplyScalar(0.5).add(V(0, up, 0))), mid = () => M;
  for (const [m, d] of [[a, 1], [b, -1]]) { goal(m, { side: 'r', at, until: at + dur, in: 0.65, out: 0.6, point: (t) => { const u = cl((t - at) / dur, 0, 1), c = mid(t).clone(); c.y += 0.032 * Math.sin(u * n * 2 * Math.PI) * Math.sin(Math.PI * u); return c.addScaledVector(chest(m).X, -0.012); }, palm: [1, 0.05, 0.05], fingers: [0.12, 0.02, 1], dirs: 'chest', by: 'palm', shape: { index: 0.32, middle: 0.36, ring: 0.4, pinky: 0.42, thumb: 0.12 }, name: 'the handshake' }); const o = d > 0 ? b : a; eyes(m, at - 0.7, o, at + dur + 0.6); }
  cue({ at, what: 'cloth', pos: () => mid(at) });
}
/** a takes b by the arm or puts a hand on the shoulder; b feels it */
export function grab(a, b, { at, until, side = 'r', part = 'arm', hard = 0.5 } = {}) {
  // which of b's sides is nearer to that hand
  const pick = () => { const h = W(a.userData.bones['upperarm_' + side]); return W(b.userData.bones.upperarm_l).distanceTo(h) < W(b.userData.bones.upperarm_r).distanceTo(h) ? 'l' : 'r'; }; const s = before([a, b], at - 0.5, pick);
  const spot = () => { const B = b.userData.bones, C = chest(b), S = s === 'l' ? 1 : -1; return part === 'shoulder' ? W(B['upperarm_' + s]).addScaledVector(C.Y, 0.075).addScaledVector(C.X, -0.035 * S) : W(B['upperarm_' + s]).lerp(W(B['lowerarm_' + s]), 0.6).addScaledVector(C.X, 0.052 * S); };
  goal(a, { side, at, until, in: 0.38, out: 0.5, point: spot, palm: () => (part === 'shoulder' ? V(0, -1, 0) : spot().sub(W(b.userData.bones.spine_02)).setY(0).normalize().negate()), fingers: () => { const d = spot().sub(W(a.userData.bones['upperarm_' + side])).setY(0).normalize(); return part === 'shoulder' ? d.setY(-0.15) : d.setY(0.15); }, by: 'palm', shape: { index: 0.4, middle: 0.42, ring: 0.45, pinky: 0.48, thumb: 0.2 }, name: 'the other one' });
  eyes(a, at - 0.5, b, until + 0.3); b.userData.stages.before.push((t) => { const d = t - at; if (d < 0 || d > 1.2) return; const k = Math.exp(-d * 4) * Math.sin(Math.min(d * 14, Math.PI)) * hard; const C = chest(b); b.userData.turn(b.userData.bones.spine_02, C.Y, 0.16 * k * (s === 'l' ? 1 : -1)); b.userData.turn(b.userData.bones.spine_03, C.Z, 0.08 * k); }); cue({ at, what: 'cloth', pos: spot });
}
/** a receiver at the ear: the hand (and what it holds) keeps its place at the head while the body does something else.
 *  ref: a second at which it sits well. lower: { at, to: [left, up, forward], dur } takes it down again */
export function atEar(m, { side = 'r', from = -1e6, until = 1e6, ref = from, blend = 0.5 } = {}) {
  const U = m.userData, { bones } = U, h = bones['hand_' + side], H = bones.Head; U.update(ref); m.updateMatrixWorld(true); const rel = H.matrixWorld.clone().invert().multiply(h.matrixWorld), M = new THREE.Matrix4(), p = V(), q = Q(), s = V();
  U.stages.after.unshift((t) => { const k = smooth((t - from + blend) / blend) * (1 - smooth((t - until) / blend)); if (k < 1e-3) return; H.updateWorldMatrix(true, false); M.multiplyMatrices(H.matrixWorld, rel).decompose(p, q, s); const C = chest(m), S = side === 'l' ? 1 : -1, pole = V().addScaledVector(C.Y, -1).addScaledVector(C.X, 0.45 * S).addScaledVector(C.Z, 0.25).normalize(); pole.isMix = k; reach(bones, side, W(h).lerp(p, k), h.getWorldQuaternion(Q()).slerp(q, k), ['upperarm_' + side, 'lowerarm_' + side, 'hand_' + side], pole); });
}
