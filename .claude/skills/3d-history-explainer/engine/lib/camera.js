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
  const begun = new Set();
  return (t) => {
    let i = 0; while (i < shots.length - 1 && t >= shots[i + 1].at) i++; const S = shots[i], next = shots[i + 1]?.at ?? S.to ?? end, dur = Math.min(next, S.at + 30) - S.at, u = cl((t - S.at) / dur, 0, 1); if (!begun.has(i)) { begun.add(i); if (warm && t > S.at) { warm(S.at); S.shot(S.at, 0); warm(t); } } const q = S.shot(t, u);
    camera.up.set(0, 1, 0); camera.position.copy(q.eye); camera.lookAt(q.look); const f0 = q.fov ?? S.fov ?? fov, f = f0 * (1 - (S.push || 0) * ease(u)); if (Math.abs(camera.fov - f) > 1e-3) { camera.fov = f; camera.updateProjectionMatrix(); }
    shake(camera, t, S.shake ?? 0.3, i + 1); if (S.roll) camera.rotateZ(S.roll); for (const [t0, a] of jolts) jolt(camera, t, t0, a); S.each?.(t, u); return q.eye.distanceTo(q.look);
  };
}
/** something passing close to the lens: wipes across the frame between t0 and t1. obj is moved; from/to: frame x (-1 … 1) */
export function passBy(camera, obj, t, t0, t1, { dist = 0.45, from = -1.8, to = 1.8, y = 0 } = {}) { const u = (t - t0) / (t1 - t0); obj.visible = u > 0 && u < 1; if (!obj.visible) return; camera.updateMatrixWorld(); const h = Math.tan(camera.fov * Math.PI / 360) * dist; obj.position.set(lerp(from, to, u) * h * camera.aspect, y * h, -dist).applyMatrix4(camera.matrixWorld); obj.quaternion.copy(camera.quaternion); }
