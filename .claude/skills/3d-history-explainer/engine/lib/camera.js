// Camera work: the operator, not a tripod. All pure functions of time.
//
//   const cam = cuts(world.camera, [
//     { at: 0,   shot: ots(officerA, officerB, { side: 'l' }), shake: 0.4 },
//     { at: 2.2, shot: close(officerB, { dist: 0.9, angle: 0.5 }), shake: 0.6, push: 0.12 },
//     { at: 3.1, shot: at([4, 1.2, 6], [0, 2, 0]), fov: 50 },
//   ]);
//   return (t) => cam(t);                       // sets the camera and returns the focus distance
//
// A shot is (t, u) => { eye, look, fov? }: u runs 0 … 1 over the shot. Values may be arrays, Vector3s or functions of t.
import * as THREE from 'three';
import { noise } from './life.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const v = (p, t, u) => { if (typeof p === 'function') p = p(t, u); return Array.isArray(p) ? V(...p) : p.isObject3D ? headOf(p) : p.clone(); };
export const ease = (u) => { u = cl(u, 0, 1); return u * u * (3 - 2 * u); };
/** a man's eye level point; follows him wherever a clip takes him */
export const headOf = (m, up = 0.07) => { const b = m.userData.bones?.Head; if (!b) return m.getWorldPosition(V()); m.updateWorldMatrix(true, true); return b.getWorldPosition(V()).add(V(0, up, 0)); };
const facing = (m) => { const q = m.getWorldQuaternion(new THREE.Quaternion()), c = m.userData.chestRest; if (c) m.userData.bones.spine_03.getWorldQuaternion(q).multiply(c); return V(0, 0, 1).applyQuaternion(q).setY(0).normalize(); };

/** a move from one place to another: at(eye, look, eye2, look2) */
export const at = (e0, l0, e1 = e0, l1 = l0, k = ease) => (t, u) => ({ eye: v(e0, t, u).lerp(v(e1, t, u), k(u)), look: v(l0, t, u).lerp(v(l1, t, u), k(u)) });
/** over a's shoulder at b (a man or a point). side: which of a's shoulders */
export const ots = (a, b, { side = 'r', back = 0.62, out = 0.36, up = 0.06, push = 0.1, aim = 0.62, drop = 0.11 } = {}) => (t, u) => { const A = headOf(a), B = v(b, t, u), d = B.clone().sub(A).setY(0).normalize(), r = V(-d.z, 0, d.x).multiplyScalar(side === 'r' ? 1 : -1); return { eye: A.clone().addScaledVector(d, -back + push * u).addScaledVector(r, out).add(V(0, up, 0)), look: B.clone().lerp(A.clone().addScaledVector(d, A.distanceTo(B)), 1 - aim).add(V(0, -drop, 0)) }; };
/** a face. angle from straight in front (radians, + = his left), dist in metres; push: how much closer by the end (share) */
export const close = (m, { dist = 0.9, angle = 0.45, up = 0, push = 0.08, lead = 0.05, drop = 0.05, fixed = true } = {}) => { let P = null; return (t, u) => { const h = headOf(m), f = facing(m); if (!P || !fixed) P = { h, f }; const H = h.clone().lerp(P.h, 0.55), d = P.f.clone().applyAxisAngle(V(0, 1, 0), angle), D = dist * (1 - push * ease(u)); return { eye: H.clone().addScaledVector(d, D).add(V(0, up, 0)), look: H.clone().addScaledVector(V(P.f.z, 0, -P.f.x), lead * -Math.sign(angle || 1)).add(V(0, -drop, 0)) }; }; };
/** running with a moving target: rel = where the camera is from it, smoothed so the body moves inside the frame */
export const follow = (target, rel, { up = 0, lag = 0.18, look = [0, 0, 0] } = {}) => (t) => { const g = typeof target === 'function' ? target : () => headOf(target), p = V(); for (let k = 0; k < 4; k++) p.add(v(g(t - lag * k * 0.5), t)); p.multiplyScalar(0.25); return { eye: p.clone().add(V(...rel)), look: p.clone().add(V(...look)).add(V(0, up, 0)) }; };

/** hand-held: a slow drift, a breath and the odd correction. amt 0 … 1 (0.3 calm interview, 0.7 nervous, 1 running) */
export function shake(camera, t, amt = 0.4, seed = 1) {
  if (!amt) return; const s = seed * 13.1, a = amt * amt * 0.5 + amt * 0.5, n = (f, k) => noise(t * f + s, k) * 0.7 + noise(t * f * 2.7 + s, k + 20) * 0.3;
  camera.position.add(V(0.022 * a * n(0.7, 1), 0.018 * a * n(0.8, 2), 0.012 * a * n(0.6, 3))); camera.rotateX(0.011 * a * n(0.95, 4) + 0.004 * a * n(4.5, 5) * amt); camera.rotateY(0.013 * a * n(0.8, 6) + 0.004 * a * n(4.1, 7) * amt); camera.rotateZ(0.009 * a * n(0.5, 8));
}
/** a jolt at t0 (a landing, a door, a shot) that rings out */
export function jolt(camera, t, t0, amt = 1) { const d = t - t0; if (d < 0 || d > 0.7) return; const k = Math.exp(-d * 7.5) * amt; camera.position.y -= 0.05 * k * Math.cos(d * 38); camera.rotateZ(0.02 * k * Math.sin(d * 33)); camera.rotateX(0.016 * k * Math.cos(d * 41)); }

/** the edit inside one scene. shots: [{ at, shot, fov, shake, push (lens pushes in, share), roll, enter() }] */
export function cuts(camera, shots, { fov = 32, jolts = [], end = 1e9, warm = null } = {}) {
  // warm(t): puts everybody where they are at second t. Needed when a film is rendered in pieces: a close-up is framed
  // on where the head was when the shot began, also if this piece starts in the middle of it
  const begun = new Set(); camera.userData.shots = shots;
  return (t) => {
    let i = 0; while (i < shots.length - 1 && t >= shots[i + 1].at) i++; const S = shots[i], next = shots[i + 1]?.at ?? S.to ?? end, dur = Math.min(next, S.at + 30) - S.at, u = cl((t - S.at) / dur, 0, 1); if (!begun.has(i)) { begun.add(i); if (warm && t > S.at) { warm(S.at); S.shot(S.at, 0); warm(t); } } const q = S.shot(t, u);
    camera.up.set(0, 1, 0); camera.position.copy(q.eye); camera.lookAt(q.look); const f0 = q.fov ?? S.fov ?? fov, f = f0 * (1 - (S.push || 0) * ease(u)); if (Math.abs(camera.fov - f) > 1e-3) { camera.fov = f; camera.updateProjectionMatrix(); }
    shake(camera, t, S.shake ?? 0.3, i + 1); if (S.roll) camera.rotateZ(S.roll); for (const [t0, a] of jolts) jolt(camera, t, t0, a); S.each?.(t, u); return q.focus ?? q.eye.distanceTo(q.look);
  };
}
/** something passing close to the lens: wipes across the frame between t0 and t1. obj is moved; from/to: frame x (-1 … 1) */
export function passBy(camera, obj, t, t0, t1, { dist = 0.45, from = -1.8, to = 1.8, y = 0 } = {}) { const u = (t - t0) / (t1 - t0); obj.visible = u > 0 && u < 1; if (!obj.visible) return; camera.updateMatrixWorld(); const h = Math.tan(camera.fov * Math.PI / 360) * dist; obj.position.set(lerp(from, to, u) * h * camera.aspect, y * h, -dist).applyMatrix4(camera.matrixWorld); obj.quaternion.copy(camera.quaternion); }

// ---- the grammar: moves with a reason, and a planner that knows when to cut (new videos)
/** half a circle round something */
export const arc = (centre, { r = 3, from = 0, to = 0.6, y = 1.5, look = [0, 0, 0] } = {}) => (t, u) => { const c = v(centre, t, u), a = lerp(from, to, ease(u)), l = V(...look); return { eye: V(c.x + Math.sin(a) * r, y, c.z + Math.cos(a) * r), look: c.clone().add(l) }; };
/** the focus goes from one thing to another: between u0 and u1 of the shot. Wrap any shot: rack(shot, a, b) */
export const rack = (shot, a, b, u0 = 0.4, u1 = 0.6) => (t, u) => { const q = shot(t, u), k = ease((u - u0) / (u1 - u0)); return { ...q, focus: lerp(q.eye.distanceTo(v(a, t, u)), q.eye.distanceTo(v(b, t, u)), k) }; };
/** two people (or more) in one frame, seen from side s of the line between them */
export const two = (a, b, { side = 1, dist = null, up = 0, push = 0.05, angle = 0.25 } = {}) => { let P = null; return (t, u) => { P ??= [headOf(a), headOf(b)]; const [A, B] = P, m = A.clone().add(B).multiplyScalar(0.5), d = B.clone().sub(A).setY(0), L = d.length(), n = V(-d.z, 0, d.x).normalize().multiplyScalar(side).applyAxisAngle(V(0, 1, 0), angle), D = (dist ?? Math.max(1.9, L * 1.55 + 0.9)) * (1 - push * ease(u)); return { eye: m.clone().addScaledVector(n, D).add(V(0, up, 0)), look: m.add(V(0, -0.22, 0)) }; }; };

// how big somebody is in the frame: name → what of the body is seen, metres high
export const SIZES = { extreme: 0.24, close: 0.42, medium: 0.78, cowboy: 1.15, full: 2.05, wide: 4.2 };
/** a shot of one person by size name. angle from straight in front (+ his left); place: where he stands in the frame, -1 left … 1 right (default: room in front of his eyes) */
export const of = (m, size = 'medium', { angle = 0.5, up = 0, push = 0.05, fov = 32, place = null, move = 0 } = {}) => { let P = null; const H = SIZES[size]; return (t, u) => { const h = headOf(m), f = facing(m); P ??= { h, f }; const c = h.clone().lerp(P.h, size === 'extreme' || size === 'close' ? 0.35 : 0.75), D = H / 2 / Math.tan(fov * Math.PI / 360) * (1 - push * ease(u)), d = P.f.clone().applyAxisAngle(V(0, 1, 0), angle + move * (ease(u) - 0.5)), right = V(d.z, 0, -d.x), p = place ?? cl(angle, -0.9, 0.9) * 0.38;
  const look = c.clone().add(V(0, 0.1 - H / 2 * 0.8, 0)).addScaledVector(right, -p * H * 0.8); return { eye: look.clone().addScaledVector(d, D).add(V(0, up + (H > 0.5 ? 0.12 * H : 0), 0)), look, fov, size, who: m }; }; };

/**
 * The edit from the story. beats: what happens and when; the planner chooses size, side and cutting point.
 *   const shots = plan([
 *     { at: 0,   what: 'where', shot: at([…], […]) },            // your own shot, or `wide: man`
 *     { at: 2.2, what: 'talk', who: a, to: b },                   // over b's shoulder, closer each time he speaks again
 *     { at: 5,   what: 'react', who: b, size: 0.9 },              // a face; the bigger the news the closer
 *     { at: 7.1, what: 'do', who: a, to: b, on: cup },            // hands and thing, from the side if there is a `to`; cut a moment AFTER the movement began
 *     { at: 9,   what: 'thing', on: letter } ], { side: 1, end: 11 });
 *   return cuts(world.camera, shots)
 * Rules built in: the camera stays on one side of the line between two people; a cut comes 0.16 s into a movement and 0.12 s before
 * a reaction; no shot shorter than 1.1 s (beats closer together share one); every shot has a small move that fits its mood.
 */
export function plan(beats, { side = 1, end = 10, min = 1.1, shake: sh = 0.25 } = {}) {
  const out = [], said = new Map(), pairs = []; let last = null;
  // the line runs between the two; seen from the second person it is the other way round, so the sign turns with whoever the shot is about
  const sided = (b) => { if (!b.to || !b.who) return side; let p = pairs.find((q) => q.includes(b.who) && q.includes(b.to)); if (!p) pairs.push(p = [b.who, b.to]); return p[0] === b.who ? side : -side; };
  for (const b of beats) { const what = b.what || (b.shot ? 'where' : 'talk'), a = Math.max(0, b.cut ?? (what === 'react' ? b.at - 0.12 : what === 'do' ? b.at + 0.16 : b.at)); if (out.length && a - out.at(-1).at < min && !b.must) continue; let S; const sd = sided(b);
    const third = sd * 0.55; if (b.shot) S = { shot: b.shot, fov: b.fov, shake: b.shake ?? sh * 0.6, push: b.push ?? 0.03 };
    else if (what === 'where') S = b.to ? { shot: two(b.who, b.to, { side: sd, up: 0.25, push: 0.08 }), shake: sh * 0.5 } : { shot: of(b.who, 'wide', { angle: third, push: 0.1 }), shake: sh * 0.5 };
    else if (what === 'talk') { const n = (said.get(b.who) || 0) + 1; said.set(b.who, n); S = b.to && n === 1 ? { shot: ots(b.to, b.who, { side: sideOf(b.to, b.who, -sd) }), shake: sh } : { shot: of(b.who, n > 2 ? 'close' : 'medium', { angle: angleTo(b.who, b.to, sd), push: 0.07 }), shake: sh }; }
    else if (what === 'react') { const k = b.size ?? 0.6; S = { shot: of(b.who, k > 0.85 ? 'close' : k > 0.4 ? 'medium' : 'cowboy', { angle: b.angle ?? angleTo(b.who, b.to, sd) * 0.7, push: 0.06 + 0.16 * k, up: b.up ?? (b.who.userData.hat ? -0.1 : 0) }), shake: sh + 0.25 * k }; }
    else if (what === 'do') S = b.on ? { shot: (t, u) => { const p = v(b.on, t, u), f = b.to ? across(b.who, b.to, sd) : facing(b.who).applyAxisAngle(V(0, 1, 0), side * 0.75), D = b.dist ?? 1.15; return { eye: p.clone().addScaledVector(f, D * (1 - 0.06 * u)).add(V(0, 0.36, 0)), look: p, fov: 30 }; }, shake: sh } : { shot: of(b.who, 'cowboy', { angle: third }), shake: sh };
    else if (what === 'thing') S = { shot: (t, u) => { const p = v(b.on, t, u), d = V(...(b.from || [0.35, 0.5, 0.8])).normalize(); return { eye: p.clone().addScaledVector(d, (b.dist ?? 0.7) * (1 - 0.1 * ease(u))), look: p, fov: 28 }; }, shake: sh * 0.4 };
    else throw new Error(`camera.plan: what is "${what}"? (where talk react do thing)`);
    out.push({ at: a, what, ...S, ...(b.also || {}) }); last = b; }
  out[0].at = 0; out.end = end; return out;
}
const across = (m, o, side) => { const d = headOf(m).sub(v(o)).setY(0).normalize().negate(); return V(-d.z, 0, d.x).multiplyScalar(side).addScaledVector(d, -0.25).normalize(); };
// which way a face has to be seen so that he looks across the frame at the other one, camera on `side` of the line
const angleTo = (m, o, side) => { if (!o) return side * 0.5; const A = headOf(m), B = v(o), d = B.sub(A).setY(0).normalize(), n = V(-d.z, 0, d.x).multiplyScalar(side), want = d.clone().multiplyScalar(0.82).addScaledVector(n, 0.57).normalize(), f = facing(m); return Math.atan2(f.z * want.x - f.x * want.z, f.dot(want)); };
const sideOf = (a, b, side) => { const d = headOf(b).sub(headOf(a)).setY(0).normalize(), r = V(-d.z, 0, d.x), q = headOf(b).sub(headOf(a)).setY(0); return r.dot(V(-q.z, 0, q.x).multiplyScalar(side)) > 0 ? 'r' : 'l'; };
/** what is wrong with an edit: list of sentences (render.mjs --check calls it for shots made with cuts()) */
export function lint(shots, end) { const w = []; shots.forEach((s, i) => { const e = shots[i + 1]?.at ?? end ?? s.at + 3, d = e - s.at; if (d < 0.7) w.push(`shot ${i + 1} is only ${d.toFixed(1)} s long`); if (d > 7) w.push(`shot ${i + 1} stands for ${d.toFixed(1)} s: cut, or give it a strong move`); }); return w; }
