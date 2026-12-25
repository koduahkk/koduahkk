// People doing things together. For the cast (lib/cast.js, lib/dress.js), on top of motion.js, touch.js, act.js and hold.js.
//
// Two rules: the recording (or the path) decides how each one moves, and then every touching hand is locked to the real surface it
// touches: the sleeve, the shoulder, the other hand, the thing they carry. Nobody grabs air and nobody goes through anybody.
//
//   const p = await together.pair('help_up', chief, officer, { pos: [0, 0, 0], turn: Math.PI / 2, at: 0.5 })     // two people recorded together
//         p.seat('b')  → { pos, turn, y } where a stool must stand       p.end    film second at which the clip is over
//   await together.walk([a, b, c], path, { at: 1, until: 7, spots: [[0, 0], [0.7, 0], [-0.7, 0]] })     // side (his left +), metres behind
//   await together.bearers(scene, box, men, path, { lift: 1, go: 2.8, until: 8, kg: 160 })              // lift, carry, set down: 2 to 6 people
//   await together.push(scene, crate, [a, b], { pos, turn, at: 0.5 })      await together.support(helper, hurt, path, { at, until })
//   await together.escort(prisoner, [guard1, guard2], path, { at, until })  await together.talk(people, [[0.5, 'a', 3], …], { … })
//   together.stick(a, 'r', b, { part: 'uparm_l', at: 2, until: 5 })  together.clasp(a, 'r', b, 'r', …)  together.hug / toast / salute / point / hands
//   together.circle(n, { r })  row(n, { gap })  around(table, n)  facing(gap)      places to stand: [{ pos, turn }]
//
// Always call the motion functions first, then what the hands do. render.mjs --check tells which hand does not arrive and who stands in whom.
import * as THREE from 'three';
import * as motion from './motion.js';
import * as act from './act.js';
import { squat, weigh } from './hold.js';
import { goal, chest } from './touch.js';
import { reach } from './life.js';
import { cue, bed } from './sound.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), M4 = () => new THREE.Matrix4(), cl = THREE.MathUtils.clamp, UP = V(0, 1, 0);
const smooth = (u) => { u = cl(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); }, W = (b) => b.getWorldPosition(V()), other = (s) => (s === 'l' ? 'r' : 'l'), sg = (s) => (s === 'l' ? 1 : -1);
const fwd = (yaw) => V(Math.sin(yaw), 0, Math.cos(yaw)), lft = (yaw) => V(Math.cos(yaw), 0, -Math.sin(yaw)), sex = (m) => (m.userData.sex === 'f' ? 'f' : 'm');

// ------------------------------------------------------------------ they are moved together
/** whoever is updated, all of them are: a hand on a sleeve needs to know where the sleeve is now */
export const close = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) (x.userData.closeTo ??= new Set()).add(y); };   // they lie in each other's arms: --check does not call that "goes through"
export function sync(people) {
  const old = people.map((m) => m.userData.group).filter(Boolean), G = old[0] || { list: [], busy: false }; for (const g of old) if (g !== G) for (const m of g.list) { if (!G.list.includes(m)) G.list.push(m); m.userData.group = G; }
  for (const m of people) { const U = m.userData; if (!G.list.includes(m)) G.list.push(m); if (U.group) { U.group = G; continue; } U.group = G; const one = (U.updateAlone = U.update);
    U.update = (t) => { const g = U.group; if (g.busy) return one(t); g.busy = true; try { for (let i = 0; i < 2; i++) for (const q of g.list) q.userData.updateAlone(t); } finally { g.busy = false; } }; }
  return G;
}
/** how they are at second t while nobody reaches for anything */
export function plan(people, t, f) { const was = people.map((m) => m.userData.goalsOff); for (const m of people) m.userData.goalsOff = true; for (const m of people) (m.userData.updateAlone || m.userData.update)(t); const r = f(); people.forEach((m, i) => (m.userData.goalsOff = was[i])); return r; }
/** a moving point, measured before anybody reaches */
function track(people, from, to, f) { const n = Math.max(2, Math.ceil((to - from) * 20) + 1), P = []; for (let i = 0; i < n; i++) { const t = from + (to - from) * i / (n - 1); P.push(plan(people, t, () => f(t))); } return (t) => { const x = cl((t - from) / (to - from), 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(x)); return P[i].clone().lerp(P[i + 1], x - i); }; }

/** from second t0 to t1 he gets from one stance into the other with real steps (into a walk, out of a walk): one foot after the other, nothing slides */
export function steps(m, t0, t1) {
  const U = m.userData, B = U.bones, of = (t) => plan([m], t, () => ['l', 'r'].map((s) => ({ p: W(B['foot_' + s]), q: B['foot_' + s].getWorldQuaternion(Q()) }))); let K = null;
  const fn = (t) => { if (t <= t0 || t >= t1 || U.stepping) return; if (!K) return; const now = ['l', 'r'].map((s) => [W(B['foot_' + s]), B['foot_' + s].getWorldQuaternion(Q())]);
    ['l', 'r'].forEach((s, i) => { const [a, b, f] = K[i], u0 = f ? 0.0 : 0.46, u = cl(((t - t0) / (t1 - t0) - u0) / 0.54, 0, 1), e = smooth(u), d = a.p.distanceTo(b.p), p = a.p.clone().lerp(b.p, e); p.y += Math.min(0.07, d * 0.22) * Math.sin(Math.PI * e); reach(B, s, p, a.q.clone().slerp(b.q, e)); }); };
  U.stages.before.unshift(fn); U.stepping = true; const X = of(t0), Y = of(t1); U.stepping = false; const w = X.map((x, i) => x.p.y - Y[i].p.y), first = w[0] > w[1] ? 0 : 1; K = X.map((x, i) => [x, Y[i], i === first]);
}
// ------------------------------------------------------------------ one hand on another person
const PART = {}; for (const s of ['l', 'r']) { PART['uparm_' + s] = ['upperarm_' + s, 'lowerarm_' + s, 0.05]; PART['forearm_' + s] = ['lowerarm_' + s, 'hand_' + s, 0.042]; PART['wrist_' + s] = PART['forearm_' + s]; PART['elbow_' + s] = PART['uparm_' + s]; PART['shoulder_' + s] = ['clavicle_' + s, 'upperarm_' + s, 0.07]; }
const seg = (p, a, b) => { const d = b.clone().sub(a); return cl(p.clone().sub(a).dot(d) / Math.max(1e-9, d.lengthSq()), 0, 1); };
/** where a line from outside meets his clothes (falls back on r metres from the bone) */
function skin(b, from, dir, r, most) { const ray = new THREE.Raycaster(from.clone().addScaledVector(dir, 0.45), dir.clone().negate(), 0, 0.45); let best = null; b.updateMatrixWorld(true);
  b.traverse((o) => { if (!o.isSkinnedMesh || !o.visible || o.name === 'hair') return; o.boundingSphere = o.boundingBox = null; for (const h of ray.intersectObject(o, false)) { const d = 0.45 - h.distance; if (d < most && d > r * 0.5 && (best == null || d > best)) best = d; } o.boundingSphere = o.boundingBox = null; }); return from.clone().addScaledVector(dir, best ?? r); }
/** a's hand stays on b. part: uparm_l forearm_r elbow_l wrist_l shoulder_r, 'back', 'chest', or null (what is nearest in the recording)
 *  dir: from which side the hand comes, in b's chest frame [left, up, forward]; without it the recording decides. spot: [left, up] on the trunk */
export function stick(a, side, b, { part = null, at, until, in: tin = 0.5, out = 0.5, ref = null, dir = null, spot = null, f = null, fingers = null, shape = null, hard = 0, look = false, slide = null, sound = 'cloth', lean = true, elbow = null } = {}) {
  sync([a, b]); const B = b.userData.bones, A = a.userData.bones, rt = ref ?? at + Math.min(0.2, (until - at) / 2);
  const S = plan([a, b], rt, () => { const wr = W(A['hand_' + side]), kn = W(A['middle_01_' + side]), p = wr.clone().lerp(kn, 0.8), C = chest(b); let bone, axis, r, most, along = null;
    if (!part && !spot) { let best = 9; for (const [n, [x, y]] of Object.entries(PART)) { if (/wrist|elbow/.test(n)) continue; const u = seg(p, W(B[x]), W(B[y])), d = W(B[x]).lerp(W(B[y]), u).distanceTo(p); if (d < best) { best = d; part = n; } } }
    if (spot || part === 'back' || part === 'chest') { bone = B.spine_03; const c = p.clone().sub(C.o), [x, y] = spot || [cl(c.dot(C.X) / C.k, -0.11, 0.11), cl(c.dot(C.Y) / C.k, -0.3, -0.04)]; axis = C.o.clone().addScaledVector(C.X, x * C.k).addScaledVector(C.Y, y * C.k); r = 0.11; most = 0.24; dir ??= [0, 0, part === 'chest' ? 1 : -1]; }
    else { const [x, y, q] = PART[part]; bone = B[x]; r = q * C.k; most = 0.12; const u = f ?? (/shoulder/.test(part) ? 0.82 : /elbow/.test(part) ? 0.86 : /wrist/.test(part) ? 0.88 : cl(seg(p, W(B[x]), W(B[y])), 0.3, 0.85)); axis = W(B[x]).lerp(W(B[y]), u); along = W(B[y]).sub(W(B[x])).normalize(); if (/shoulder/.test(part)) { dir ??= [0, 1, 0.1]; along = null; } }
    let n = dir ? V().addScaledVector(C.X, dir[0]).addScaledVector(C.Y, dir[1]).addScaledVector(C.Z, dir[2]) : p.clone().sub(axis); if (along) n.addScaledVector(along, -n.dot(along)); if (n.length() < 0.02) n = W(A['upperarm_' + side]).sub(axis); n.normalize();
    let g = fingers ? V().addScaledVector(C.X, fingers[0]).addScaledVector(C.Y, fingers[1]).addScaledVector(C.Z, fingers[2]) : kn.sub(wr).normalize().lerp(axis.clone().sub(W(A['upperarm_' + side])).normalize(), 0.5); if (along) g.addScaledVector(along, -0.75 * g.dot(along)); g.addScaledVector(n, -g.dot(n)); if (g.length() < 0.05) g = V().crossVectors(n, along || C.Y); g.normalize();
    const P = skin(b, axis, n, r, most), q = bone.getWorldQuaternion(Q()).invert(); return { bone, p: bone.worldToLocal(P.clone()), n: n.applyQuaternion(q), g: g.applyQuaternion(q), limb: !!along }; });
  const now = (v) => v.clone().applyQuaternion(S.bone.getWorldQuaternion(Q())).normalize(), pt = (t) => { const p = S.bone.localToWorld(S.p.clone()); return slide ? p.add(slide(t)) : p; };
  goal(a, { side, at, until, in: tin, out, point: pt, palm: () => now(S.n).negate(), fingers: () => now(S.g), by: 'palm', shape: shape ?? (S.limb ? { index: 0.42, middle: 0.46, ring: 0.5, pinky: 0.52, thumb: 0.3 } : { index: 0.16, middle: 0.18, ring: 0.22, pinky: 0.26, thumb: 0.12 }), lean, elbow, name: part ? `the ${part.replace('_l', ', left').replace('_r', ', right')} of ${b.name || 'the other one'}` : 'the other one' });
  if (hard) b.userData.stages.before.push((t) => { const d = t - at; if (d < 0 || d > 1.2) return; const k = Math.exp(-d * 4) * Math.sin(Math.min(d * 14, Math.PI)) * hard, C = chest(b), n = now(S.n); b.userData.turn(B.spine_02, V().crossVectors(C.Y, n).normalize(), -0.14 * k); b.userData.turn(B.spine_03, C.Y, 0.08 * k * Math.sign(n.dot(C.X) || 1)); });
  if (look) act.look(a, at - 0.5, b, until + 0.3); if (sound && at > 0) cue({ at, what: sound, pos: () => pt(at) }); return { part, point: pt };
}
/** two hands meet and hold: 'shake' (palm in palm), 'wrist' (they take each other by the wrist to pull), 'side' (hand in hand, side by side) */
export function clasp(a, sa, b, sb, { at, until, in: tin = 0.45, out = 0.5, how = 'shake', point = null, look = false, sound = 'cloth' } = {}) {
  sync([a, b]); const mid = point || track([a, b], at - tin, until + out, () => { const p = W(a.userData.bones['hand_' + sa]).add(W(b.userData.bones['hand_' + sb])); p.add(W(a.userData.bones['middle_01_' + sa])).add(W(b.userData.bones['middle_01_' + sb])); return p.multiplyScalar(0.25); });
  for (const [m, s, o, i] of [[a, sa, b, 0], [b, sb, a, 1]]) { const S = sg(s), d = (t) => { const v = W(o.userData.bones['upperarm_' + (i ? sa : sb)]).sub(W(m.userData.bones['upperarm_' + s])); return v.setY(v.y * 0.4).normalize(); }, near = how === 'shake' ? -0.012 : 0.055;
    // shake: thumbs up, palms to the inner side. wrist: one palm down on the other's wrist, one up. side: palms towards each other
    goal(m, { side: s, at, until, in: tin, out, point: (t) => mid(t).addScaledVector(d(t), near), palm: () => (how === 'shake' ? V().crossVectors(d(), UP).multiplyScalar(S) : how === 'side' ? W(o.userData.bones['hand_' + (i ? sa : sb)]).sub(W(m.userData.bones['hand_' + s])) : V(0, i ? 1 : -1, 0).addScaledVector(V().crossVectors(d(), UP), 0.35 * S)), fingers: d, by: how === 'shake' ? 'palm' : 'grip', r: how === 'shake' ? 0.03 : 0.018, shape: how === 'shake' ? { index: 0.32, middle: 0.36, ring: 0.4, pinky: 0.42, thumb: 0.12 } : { index: 0.55, middle: 0.6, ring: 0.62, pinky: 0.65, thumb: 0.35 }, name: `the hand of ${o.name || 'the other one'}` }); if (look) act.look(m, at - 0.6, o, until + 0.5); }
  if (sound && at > 0) cue({ at, what: sound, pos: () => mid(at) }); return mid;
}

// ------------------------------------------------------------------ two people recorded together
/** clip seconds: what touches what. a, b: the two of the recording */
export const PAIRS = {
  shake: { meet: 1.1, what: 'they walk up and shake hands', c: [['clasp', 'r', 'r', 0.75, 1.75, 'shake']] },
  tug: { meet: 0.6, near: 0.16, eyes: 'b', what: 'a pulls b along by the hand, b resists', c: [['clasp', 'r', 'r', 0.55, 3.35, 'wrist']] },
  drag_off: { meet: 1.4, near: 0.14, eyes: 'b', what: 'a takes b by the elbow and pulls him away', c: [['a', 'r', 'b', 'elbow_l', 1.2, 3.6, 0.5]] },
  lead: { meet: 0.5, eyes: 'b', what: 'a goes ahead through a crowd and holds b by the arm', c: [['a', 'r', 'b', 'uparm_l', 0, 2.4]] },
  arm_in_arm: { meet: 0.2, eyes: '', what: 'they walk arm in arm (one stride)', c: [['b', 'l', 'a', 'forearm_r', 0, 1.9]] },
  march: { meet: 0.2, eyes: '', what: 'they march in step (one stride)', c: [] },
  help_up: { meet: 3.6, sit: 1, near: 0.2, sits: 'b', what: 'b sits, a gives a hand and pulls b up', c: [['clasp', 'l', 'r', 3.85, 4.6, 'wrist']] },
  kneel_comfort: { meet: 2.5, near: 0.16, up: { b: 0.42, a: 0.12 }, sits: 'a', what: 'a sits bent over, b kneels down and lays a hand on the arm', c: [['b', 'r', 'a', 'uparm_l', 0.75, 5.0]] },
  shoulder: { meet: 2.6, what: 'b walks up to a and lays a hand on the shoulder', c: [['b', 'r', 'a', 'shoulder_l', 1.7, 3.9]] },
  shoulders: { meet: 2, near: 0.14, what: 'a takes b by both shoulders', c: [['a', 'l', 'b', 'uparm_r', 0.75, 3.9, 0.3], ['a', 'r', 'b', 'uparm_l', 0.85, 3.9]] },
  shelter: { meet: 2.6, what: 'a pulls b close and stands in front of b', c: [['a', 'l', 'b', 'uparm_l', 2.4, 3.5]] },
  stumble: { meet: 0.6, what: 'a stumbles into b, who keeps standing', c: [['a', 'r', 'b', 'uparm_l', 0.05, 1.15, 0.8]] },
  give: { meet: 2.6, what: 'a hands b something', c: [] },
  join_seat: { meet: 5, near: -0.08, sits: 'ab', what: 'a sits on a bench, b sits down beside a, they talk, b pats the arm and gets up', c: [['b', 'r', 'a', 'uparm_l', 7.4, 8.7]] },
  quarrel: { meet: 5, what: 'a long quarrel, both walk about', c: [] }, quarrel2: { meet: 3, what: 'a quarrel, face to face', c: [] },
  talk: { meet: 5, what: 'they stand and talk with their hands', c: [] }, lean_table: { meet: 1.5, what: 'both over a high table, a bangs on it and points', c: [] } };
/** pos: the middle between the two at the moment they meet. turn: which way a looks to see b (as for a person's turn)
 *  from, to: clip seconds. then: more segments for { a: [...], b: [...] } after the clip. touch: false leaves the hands as recorded */
export async function pair(name, a, b, { pos = [0, 0, 0], turn = Math.PI / 2, at = 0, from = 0, to = null, speed = 1, touch = true, look = true, then = {}, wait = true, opts = {} } = {}) {
  const P = PAIRS[name]; if (!P) throw new Error(`together: no pair "${name}" (${Object.keys(PAIRS).join(' ')})`); const L = await motion.library(), men = { a, b }, X = {}, end = Math.min(to ?? 1e6, L[`pair_${name}_a`].dur);
  // both in the room they were recorded in; one step length for both, so that they stay together
  const hips = [a, b].map((m) => { const R = m.userData.restWorld(); return R.pelvis.p.y - Math.min(R.ball_l.p.y, R.ball_r.p.y); }), h = (hips[0] + hips[1]) / 2, room = async (r, s) => { const c = L[`pair_${name}_${r}`].pair, w = await motion.whereIs(`pair_${name}_${r}`, s); return { p: V(w.p.x, 0, w.p.z).applyAxisAngle(UP, c[2]).multiplyScalar(h).add(V(c[0], 0, c[1]).multiplyScalar(h / c[3])), yaw: c[2] + w.yaw }; };
  const ma = await room('a', P.meet), mb = await room('b', P.meet), c = ma.p.clone().add(mb.p).multiplyScalar(0.5), d = mb.p.clone().sub(ma.p), nr = d.clone().normalize().multiplyScalar((P.near || 0) / 2), T = turn - Math.atan2(d.x, d.z), out = (p) => p.clone().sub(c).applyAxisAngle(UP, T).add(V(...pos)), film = (s) => at + (s - from) / speed;
  for (const r of ['a', 'b']) { const q = await room(r, from), p = out(q.p.clone().add(nr.clone().multiplyScalar(r === 'a' ? 1 : -1))).toArray(), m = men[r], s = sex(m), clip = `pair_${name}_${r}`, sits = (P.sits || '').includes(r), S = [{ clip, at, from, to: end, speed }];   // after the clip he stands and breathes, seated ones keep still
    if (at > 0 && wait && !sits) S.unshift({ clip: `${s}_idle`, at: -3, from: r === 'a' ? 0 : 3, still: true, pos: p, turn: q.yaw + T }); const e = film(end); if (then[r]) S.push(...then[r]); else if (!sits || r === 'b') S.push({ clip: `${s}_${r === 'a' ? 'listen' : 'idle'}`, at: e - 0.15, from: r === 'a' ? 1 : 5, blend: 0.6, still: true });
    X[r] = await motion.actor(m, S, { ...opts[r], stride: h, pos: p, turn: S.length && S[0].clip === clip ? q.yaw + T - 0 - (from ? (await motion.whereIs(clip, from)).yaw : 0) : q.yaw + T }); }
  sync([a, b]); if (at > 0 && wait) for (const r of ['a', 'b']) if (!(P.sits || '').includes(r)) steps(men[r], at, at + 0.55);
  for (const r of ['a', 'b']) if (!then[r] && (!(P.sits || '').includes(r) || r === 'b')) steps(men[r], film(end) - 0.15, film(end) + 0.65);
  if (touch) for (const k of P.c) { if (k[0] === 'clasp') { const [, sa, sb, x, y, how] = k; if (y > from && x < end) clasp(a, sa, b, sb, { at: film(Math.max(x, from)), until: film(Math.min(y, end)), how }); } else { const [w, s, o, part, x, y, hard] = k; if (y > from && x < end) stick(men[w], s, men[o], { part, at: film(Math.max(x, from)), until: film(Math.min(y, end)), hard: hard || 0 }); } }
  for (const [r, k] of Object.entries(P.up || {})) men[r].userData.stages.before.push(() => { const U = men[r].userData, X = chest(men[r]).X; U.turn(U.bones.spine_01, X, -0.4 * k); U.turn(U.bones.spine_02, X, -0.35 * k); U.turn(U.bones.spine_03, X, -0.25 * k); });   // a straighter back than the recorded one
  const eyes = P.eyes ?? 'ab'; for (const [r, m, o] of [['a', a, b], ['b', b, a]]) m.userData.live.set({ weight: 0.35, sway: 0.5, ...(look ? { look: [[-1, eyes.includes(r) ? o : 'ahead']] } : {}) });   // who pulls somebody along looks where he goes
  return { actors: X, end: film(end), film, meet: film(P.meet), seat: (r, s = P.sit ?? P.meet) => plan([men[r]], film(s), () => { const B = men[r].userData.bones, p = W(B.pelvis), C = chest(men[r]), z = W(B.calf_l).add(W(B.calf_r)).multiplyScalar(0.5).sub(p).setY(0).normalize(); const y = p.y - 0.095 * C.k; return { pos: p.setY(0).addScaledVector(z, -0.1), turn: Math.atan2(z.x, z.z), y }; }) };
}

// ------------------------------------------------------------------ places to stand
export const circle = (n, { r = 0.95, pos = [0, 0, 0], from = 0, arc = Math.PI * 2 } = {}) => Array.from({ length: n }, (_, i) => { const w = from + arc * (arc >= 6.28 ? i / n : n > 1 ? i / (n - 1) : 0.5); return { pos: [pos[0] + r * Math.sin(w), pos[1], pos[2] + r * Math.cos(w)], turn: w + Math.PI }; });
export const row = (n, { gap = 0.75, pos = [0, 0, 0], turn = 0 } = {}) => Array.from({ length: n }, (_, i) => { const p = V(...pos).addScaledVector(lft(turn), (i - (n - 1) / 2) * gap); return { pos: p.toArray(), turn }; });
/** side: each stands that much to his own left (0.1 for a hug: heads pass each other) */
export const facing = (gap = 0.9, { pos = [0, 0, 0], turn = Math.PI / 2, side = 0 } = {}) => [-1, 1].map((s) => ({ pos: V(...pos).addScaledVector(fwd(turn), s * gap / 2).addScaledVector(lft(turn), -s * side).toArray(), turn: turn + (s > 0 ? Math.PI : 0) }));
/** round a table (w along x, d along z, centre pos): long sides first, `off` metres from the edge */
export function around(n, { w = 2, d = 1, pos = [0, 0, 0], off = 0.28, sides = ['back', 'front', 'left', 'right'] } = {}) { const S = { back: [0, -d / 2 - off, 0, w], front: [0, d / 2 + off, Math.PI, w], left: [-w / 2 - off, 0, Math.PI / 2, d], right: [w / 2 + off, 0, -Math.PI / 2, d] }, N = sides.map(() => 0); for (let i = 0; i < n; i++) { let b = 0; sides.forEach((s, j) => { if (S[s][3] / (N[j] + 1) > S[sides[b]][3] / (N[b] + 1) + 1e-6) b = j; }); N[b]++; }
  return sides.flatMap((s, j) => Array.from({ length: N[j] }, (_, i) => { const u = ((i + 0.5) / N[j] - 0.5) * S[s][3] * 0.86, x = /back|front/.test(s); return { pos: [pos[0] + S[s][0] + (x ? u : 0), pos[1], pos[2] + S[s][1] + (x ? 0 : u)], turn: S[s][2] }; })); }
/** the same line, `side` metres to the left of it and `back` metres behind */
export const beside = (P, side = 0, back = 0) => Object.assign((d) => { const q = P(d - back); return { x: q.x + Math.cos(q.yaw) * side, y: q.y, z: q.z - Math.sin(q.yaw) * side, yaw: q.yaw }; }, { total: P.total });

// ------------------------------------------------------------------ walking together
/** spots: [side, back, seconds he is out of step]. All keep the pace of the first one. clips: one name, or one for each */
export async function walk(people, P, { at = 0, until = null, spots = null, clip = null, idle = null, hold = null, stride = null, speed = 1, more = {} } = {}) {
  const n = people.length; spots ??= people.map((_, i) => [(i - (n - 1) / 2) * 0.68, (i % 2) * 0.12, i * 0.07]); const h = stride ?? people.reduce((q, m) => { const R = m.userData.restWorld(); return q + (R.pelvis.p.y - Math.min(R.ball_l.p.y, R.ball_r.p.y)) / n; }, 0), A = [];
  for (let i = 0; i < n; i++) { const m = people[i], s = sex(m), c = (Array.isArray(clip) ? clip[i] : clip) || `${s}_walk`, [sd = 0, bk = 0, lag = 0] = spots[i] || [], id = (Array.isArray(idle) ? idle[i] : idle) || `${s}_idle`, S = [];
    const f0 = at > -0.5 ? 0 : lag + 0.3, straight = { pos: [0, 0, 0], turn: (await motion.whereIs(c, f0)).yaw };   // the hips swing while he walks: the line must not swing with them
    if (at > -0.5) S.push({ clip: id, at: at - 6, from: i * 1.7, still: true }); S.push({ clip: c, at: at + (at > -0.5 ? lag : 0), from: f0, blend: 0.45, speed, ...straight }); if (until != null) S.push({ clip: id, at: until + lag, from: 1 + i * 1.3, blend: 0.55, still: true, turn: 0 });
    A.push(await motion.actor(m, S, { ...more, along: beside(P, sd, bk), stride: h })); if (at > -0.5) steps(m, at + lag, at + lag + 0.8); if (until != null) steps(m, until + lag, until + lag + 0.85); }
  return Object.assign(A, { travel: (t) => A[0].travel(t), stride: h, spots });
}
/** he keeps up with somebody else's travel, whatever his own clip does: a list for `warp` */
async function keepUp(clip, from, to, travel, stride) { const N = 400, c = (await motion.library())[clip], Z = []; for (let i = 0; i <= N; i++) Z.push((await motion.whereIs(clip, c.dur * i / N)).p.z * stride); const L = [], d0 = travel(from); let i = 0; for (let t = from; t <= to + 1e-6; t += 0.1) { const d = travel(t) - d0; while (i < N && Z[i + 1] < d) i++; L.push([t - from, c.dur * (i + cl((d - Z[i]) / Math.max(1e-6, Z[Math.min(N, i + 1)] - Z[i]), 0, 1)) / N]); } return L; }
/** guards left and right (and behind) with a hand on the arm. cuffed: 'front' | 'back' | null */
export async function escort(prisoner, guards, P, { at = 0, until = null, cuffed = 'front', clip = 'm_walk_slow', gap = 0.52, back = 0.16, mood = true } = {}) {
  const all = [prisoner, ...guards], A = await walk(all, P, { at, until, clip, spots: [[0, 0, 0], ...guards.map((_, i) => (i < 2 ? [i ? -gap : gap, back, 0.05 + i * 0.05] : [0, 0.95, 0.2]))] }); sync(all);
  guards.slice(0, 2).forEach((g, i) => { const s = i ? 'l' : 'r', p = i ? 'r' : 'l'; stick(g, s, prisoner, { part: 'uparm_' + p, f: 0.62, dir: [i ? -0.7 : 0.7, 0, -0.7], at: -1e3, until: 1e6, ref: at + 1, sound: null, lean: false }); });
  if (cuffed) for (const s of ['l', 'r']) { const S = sg(s), F = cuffed === 'front'; goal(prisoner, { side: s, at: -1e3, until: 1e6, in: 0.1, frame: 'chest', point: F ? [0.045 * S, -0.5, 0.19] : [0.05 * S, -0.5, -0.17], palm: F ? [-S, 0, -0.2] : [0, 0.1, -1], fingers: F ? [-0.15 * S, -0.75, 0.55] : [-0.5 * S, -0.8, 0], shape: 'relaxed', lean: false, name: 'the other wrist' }); }
  if (mood) act.mood(prisoner, -1, 'sad'); return A;
}
/** the hurt one's arm lies over the helper's shoulders, the helper holds that wrist and has an arm round the back. side: on which side of the hurt one the helper is */
export async function support(helper, hurt, P, { at = 0, until = null, side = 'l', gap = 0.44, clip = null } = {}) {
  const S = sg(side), x = sex(hurt), A = await walk([hurt], P, { at, until, clip: clip || (x === 'm' ? 'm_walk_hurt' : 'f_walk_slow'), spots: [[0, 0, 0]] }), c = `${sex(helper)}_walk_slow`, end = until ?? at + 10, i = `${sex(helper)}_idle`, w = await keepUp(c, at, end + 0.4, A.travel, A.stride);
  A.push(await motion.actor(helper, [{ clip: i, at: at - 6, still: true }, { clip: c, at, blend: 0.45, warp: w, pos: [0, 0, 0], turn: (await motion.whereIs(c, 0)).yaw }, ...(until != null ? [{ clip: i, at: until, from: 2, blend: 0.55, still: true, turn: 0 }] : [])], { along: beside(P, S * gap, 0.03), stride: A.stride })); if (at > -0.5) steps(helper, at, at + 0.8); if (until != null) steps(helper, until, until + 0.85); sync([hurt, helper]); close(hurt, helper);
  const o = other(side), B = helper.userData.bones;   // helper on the left: his right arm goes round the back, his left hand holds the wrist
  goal(hurt, { side, at: -1e3, until: 1e6, in: 0.1, point: () => { const C = chest(helper); return C.o.clone().addScaledVector(C.X, S * 0.15 * C.k).addScaledVector(C.Y, 0.03 * C.k).addScaledVector(C.Z, 0.14 * C.k); }, palm: () => chest(helper).Z.negate(), fingers: () => { const C = chest(helper); return V().addScaledVector(C.X, S * 0.45).addScaledVector(C.Y, -0.9); }, by: 'palm', shape: 'relaxed', lean: false, elbow: [0.1, 0.45, -1], name: 'the shoulder of the helper' });
  goal(helper, { side, at: -1e3, until: 1e6, in: 0.1, point: () => W(hurt.userData.bones['hand_' + side]).lerp(W(hurt.userData.bones['lowerarm_' + side]), 0.22), palm: () => chest(helper).Z.clone().negate().addScaledVector(UP, 0.2), fingers: () => V().addScaledVector(chest(helper).X, -S).addScaledVector(UP, 0.5), by: 'grip', r: 0.025, shape: { index: 0.6, middle: 0.62, ring: 0.65, pinky: 0.68, thumb: 0.4 }, lean: false, name: 'the wrist over the shoulder' });
  stick(helper, o, hurt, { spot: [-S * 0.1, -0.3], dir: [-S * 0.35, 0, -1], fingers: [-S, 0.05, 0], at: -1e3, until: 1e6, ref: at + 1, sound: null, lean: false });
  hurt.userData.stages.before.push(() => { const C = chest(hurt), U = hurt.userData; U.turn(U.bones.spine_01, C.Z, -S * 0.07); U.turn(U.bones.spine_02, C.X, 0.12); U.turn(U.bones.Head, C.X, 0.1); }); helper.userData.stages.before.push(() => { const C = chest(helper), U = helper.userData; U.turn(U.bones.spine_01, C.Z, S * 0.05); U.turn(B.spine_02, C.X, 0.08); }); return A;
}

// ------------------------------------------------------------------ one thing, many hands
/** the thing goes where place(t) says (a Matrix4 in the world); every hand on it follows */
export function thing(scene, obj, place) { const u = obj.userData; obj.matrixAutoUpdate = false; scene.add(obj); u.place = place; u.held = u.held || true; const old = u.update; u.update = (t) => { old?.(t); obj.matrix.copy(obj.parent.matrixWorld).invert().multiply(place(t)); obj.matrixWorldNeedsUpdate = true; obj.updateMatrixWorld(true); }; return obj; }
/** a hand on a thing made with thing(): p, palm, fingers in the thing's own frame */
export function hold(m, side, obj, { p, palm, fingers, from = -1e3, until = 1e6, in: tin = 0.6, out = 0.5, by = 'grip', r = 0.016, shape = null, lean = true, sound = null }) { const u = obj.userData, D = (a) => (t) => V(...a).transformDirection(u.place(t)); goal(m, { side, at: from, until, in: tin, out, point: (t) => V(...p).applyMatrix4(u.place(t)), palm: D(palm), fingers: D(fingers), by, r, lean, shape: shape ?? { index: 0.86, middle: 0.88, ring: 0.9, pinky: 0.92, thumb: 0.55 }, name: obj.name || 'the thing' }); (m.userData.holding ??= []).push(obj); obj.userData.near ??= () => false; if (sound && from > 0) cue({ at: from, what: sound, pos: obj }); }
const boxOf = (obj) => { const g = obj.clone(true); g.position.set(0, 0, 0); g.quaternion.identity(); g.matrixAutoUpdate = true; g.updateMatrixWorld(true); return new THREE.Box3().setFromObject(g); };
/** two to six people lift it, carry it along the path and set it down. The thing's length is its z. They walk at its sides, or (two people, ends: true) one in
 *  front and one behind with both hands. handles: height of the handles above its underside (m), or the full list [[x, y, z], …] in its own frame, one for each */
export async function bearers(scene, obj, men, P, { lift = 1, go = null, until = 6, kg = 120, handles = null, clip = 'm_walk_slow', ends = false, high = null, moods = true, start = 0, floor = 0, up = null } = {}) {
  const B = boxOf(obj), L = B.max.z - B.min.z, w = Math.max(B.max.x, -B.min.x), n = men.length, dur = 0.85 + Math.min(0.5, kg / n / 90); go ??= lift + dur + 0.5; const down = until + 0.75;
  const hy = Array.isArray(handles) ? null : B.min.y + (handles ?? (B.max.y - B.min.y) * 0.55), rows = Math.ceil(n / 2), H = Array.isArray(handles) ? handles : ends ? men.map((_, i) => [w * 0.8, hy, (i ? -1 : 1) * L / 2]) : men.map((_, i) => [(i % 2 ? -1 : 1) * (w + 0.045), hy, rows === 1 ? 0 : (0.5 - Math.floor(i / 2) / (rows - 1)) * L * 0.66]);
  const spots = ends ? men.map((_, i) => [0, (i ? 1 : -1) * (L / 2 - 0.02), 0]) : H.map(([x, , z], i) => [Math.sign(x) * (Math.abs(x) + 0.235), -z, i * 0.03]); const A = await walk(men, P, { at: go, until, clip, spots }); sync(men);
  // how high the handles are when they stand up straight with it
  const hang = men.map((m) => plan([m], lift - 1, () => { const b = m.userData.bones, k = (m.userData.height || 1.8) / 1.8; return (W(b.upperarm_l).y + W(b.upperarm_r).y) / 2 - 0.985 * (W(b.upperarm_l).distanceTo(W(b.lowerarm_l)) + W(b.lowerarm_l).distanceTo(W(b.hand_l))) - 0.01 * k; })), y1 = high ?? (Math.min(...hang) + hang.reduce((q, h) => q + h, 0) / n) / 2 - Math.max(...H.map((q) => q[1])) - 0.012 * Math.min(1, kg / n / 40), y0 = -B.min.y + floor;
  const up1 = (t) => smooth((t - lift) / dur) * (1 - smooth((t - down) / dur)), hips = (t) => A.reduce((q, a) => q + a.pose(t).p.y, 0) / n, h0 = hips(lift - 1), place = (t) => { const d = A.travel(t) + start, q = P(d), k = up1(t), g = smooth((t - go) / 0.4) * (1 - smooth((t - until - 0.3) / 0.4)); return M4().makeRotationFromEuler(new THREE.Euler(0, q.yaw, 0.012 * g * Math.sin(t * 5.6), 'YXZ')).setPosition(q.x, q.y + y0 + (y1 - y0) * k + (hips(t) - h0) * 0.6 * k, q.z); };
  thing(scene, obj, place); const low = y1 - y0;
  men.forEach((m, i) => { const [x, y, z] = H[i], from = lift - 0.05, to = down + dur + 0.1, deep = cl(low * 1.05, 0, 0.52); if (deep > 0.05) squat(m, [[lift - 0.95 + i * 0.05, deep, 0.85], [lift, 0, dur], [down, deep, dur], [to + 0.1 + i * 0.05, 0, 0.9]]);
    const o = { from, until: to, in: 0.55, lean: true }; if (ends) for (const s of ['l', 'r']) hold(m, s, obj, { ...o, p: [sg(s) * x, y, z + (i ? 0.0 : 0.0)], palm: [-sg(s), 0, 0], fingers: [0, -1, 0.05] }); else { const S = Math.sign(x), s = S > 0 ? 'r' : 'l'; hold(m, s, obj, { ...o, p: [x, y, z], palm: [S, 0.05, 0], fingers: [0, -1, 0.05] }); }
    weigh(m, kg / n * 1.0, up1, { hang: () => !ends, side: ends ? 'r' : x > 0 ? 'r' : 'l', slow: false, L: [] }); if (moods) act.mood(m, lift - 0.4, 'determined', 0.4); act.look(m, lift - 1.1, obj, lift + dur); if (down) act.look(m, until + 0.4, obj, to + 0.4); });
  cue({ at: lift + 0.05, what: 'effort', pos: men[0], gain: -6 }); cue({ at: lift + 0.1, what: 'pick', pos: obj }); cue({ at: down + dur, what: up || 'setdown', pos: obj }); return Object.assign(A, { place, lift, up: lift + dur, go, stop: until, down: down + dur });
}
/** all push the same heavy thing. pos, turn: where its back edge is and which way it goes. gaps: metres between them. drag: they pull it, going backwards */
export async function push(scene, obj, men, { pos = [0, 0, 0], turn = 0, at = 0, dur = 9, gap = 0.62, high = null, floor = 0, look = true } = {}) {
  const B = boxOf(obj), L = await motion.library(), n = men.length, z0 = B.min.z, F = fwd(turn), S = lft(turn), at0 = V(...pos), hy = Math.min(high ?? 0.86, B.max.y - B.min.y - 0.06), A = [];
  const front = (t) => plan(men, t, () => Math.max(...men.map((m) => Math.max(W(m.userData.bones.Head).sub(at0).dot(F) + 0.13, ...['l', 'r'].map((s) => W(m.userData.bones['hand_' + s]).sub(at0).dot(F) + 0.06))))), start = at + 1.35;
  men.forEach((m) => m.userData.stages.before.push((t) => { const k = smooth((t - at - 0.6) / 0.9), U = m.userData, X = chest(m).X; U.turn(U.bones.spine_01, X, -0.16 * k); U.turn(U.bones.spine_02, X, -0.12 * k); U.turn(U.bones.neck_01, X, -0.12 * k); }));
  const place1 = async (back) => { A.length = 0; for (let i = 0; i < n; i++) { const p = at0.clone().addScaledVector(S, (i - (n - 1) / 2) * gap).addScaledVector(F, -back); A.push(await motion.actor(men[i], [{ clip: `${sex(men[i])}_idle`, at: -4, from: i, still: true }, { clip: 'push_heavy', at: at + i * 0.09, from: 0.2, to: L.push_heavy.dur - 0.9, blend: 0.5 }], { pos: p.toArray(), turn: turn - 0.13, stride: 0.93 })); } }; await place1(0.8); await place1(0.8 + Math.max(front(start), front(start - 0.25)) + 0.01); sync(men); men.forEach((m, i) => steps(m, at + i * 0.09, at + i * 0.09 + 0.7));
  // it moves when their hands do, and never back
  const N = Math.ceil(dur * 15), zs = Array.from({ length: N + 1 }, (_, k) => front(k / 15)); let far = 0; const i0 = Math.min(N, Math.ceil(start * 15)), base = zs[i0]; const D = zs.map((z, k) => (far = Math.max(far, k <= i0 ? 0 : z - base))); const trav = (t) => { const x = cl(t * 15, 0, N - 1e-3), i = Math.floor(x); return D[i] + (D[Math.min(N, i + 1)] - D[i]) * (x - i); };
  const place = (t) => { const p = at0.clone().addScaledVector(F, trav(t) - z0); return M4().makeRotationY(turn).setPosition(p.x, p.y - B.min.y + floor, p.z); }; thing(scene, obj, place);
  men.forEach((m, i) => { const x = (i - (n - 1) / 2) * gap; for (const s of ['l', 'r']) hold(m, s, obj, { p: [x + sg(s) * 0.17, B.min.y + hy, z0], palm: [0, 0, 1], fingers: [sg(s) * -0.12, 1, 0.1], by: 'palm', shape: { index: 0.03, middle: 0.03, ring: 0.05, pinky: 0.08, thumb: 0.05 }, from: at + 1.05 + i * 0.09, in: 0.5 }); act.mood(m, at + 0.8, 'determined', 0.5); m.userData.live.set({ effort: 0.8 }); if (look) act.look(m, at + 0.2, obj); });
  bed('scrape', { gain: -9, from: Math.max(0, start), to: dur }); for (let k = 0; k < men.length * 2; k++) { const t = start + 0.2 + k * 1.15; if (t > 0 && t < dur) cue({ at: t, what: 'effort', pos: men[k % n], gain: -7 }); } return Object.assign(A, { place, moves: start, travel: trav });
}
/** a chain: things go from hand to hand along a row of people who all look the same way (row(n, { gap: 0.8 })). every: seconds between two things */
export function chain(scene, things, people, { at = 0.5, every = 1.5, high = -0.32, front = 0.36 } = {}) {
  sync(people); const n = people.length, C = people.map((m) => plan([m], 0, () => chest(m))), mid = (i) => C[i].o.clone().addScaledVector(UP, high).addScaledVector(C[i].Z.clone().setY(0).normalize(), front), gap = V(), Pt = [];   // meeting points between neighbours, one before the first, one after the last
  const st = (i) => (i <= 0 ? mid(0).addScaledVector(C[0].X, (n > 1 ? Math.sign(mid(1).sub(mid(0)).dot(C[0].X)) : 1) * -0.34).addScaledVector(UP, -0.05) : i >= n ? mid(n - 1).add(mid(n - 1).sub(st(n - 1)).setY(-0.05).multiplyScalar(0.85)) : mid(i - 1).add(mid(i)).multiplyScalar(0.5)); for (let i = 0; i <= n; i++) Pt.push(st(i));
  // thing j is at meeting point i at second T(j, i); every person takes one while the next has just been given away
  const hold1 = every * 0.5, T = (j, i) => at + j * every + i * hold1; things.forEach((o, j) => { const B = boxOf(o), w = (B.max.x - B.min.x) / 2, yaw = Math.atan2(C[0].Z.x, C[0].Z.z), place = (t) => { const x = (t - T(j, 0)) / hold1, i = cl(Math.floor(x), 0, n - 1), u = smooth(cl((x - i) * 1.12 - 0.06, 0, 1)), p = Pt[i].clone().lerp(Pt[i + 1], u); p.addScaledVector(C[i].Z.clone().setY(0).normalize(), -0.07 * Math.sin(Math.PI * u)); p.y += 0.05 * Math.sin(Math.PI * u); return M4().makeRotationY(yaw).setPosition(p); }; thing(scene, o, place);
    people.forEach((m, i) => { for (const s of ['l', 'r']) hold(m, s, o, { p: [sg(s) * (w + 0.002), 0, 0.02 - 0.04 * (i % 2)], palm: [-sg(s), 0.05, 0], fingers: [0, -0.35, 0.94], by: 'palm', shape: { index: 0.16, middle: 0.18, ring: 0.2, pinky: 0.24, thumb: 0.15 }, from: T(j, i) - 0.02, until: T(j, i + 1) + 0.04, in: every * 0.22, out: every * 0.22 }); cue({ at: T(j, i), what: 'cloth', pos: () => Pt[i] }); }); });
  // backs turn with it
  people.forEach((m, i) => { const U = m.userData, dir = Math.sign(Pt[i + 1].clone().sub(Pt[i]).dot(C[i].X)) || 1; U.stages.before.push((t) => { let y = 0; things.forEach((_, j) => { const x = (t - T(j, i)) / hold1; if (x > -1 && x < 2) y += dir * (x < 0 ? -smooth(x + 1) : x < 1 ? 2 * smooth(x) - 1 : 1 - smooth(x - 1)); }); y = cl(y, -1, 1) * 0.42; const Y = chest(m).Y; U.turn(U.bones.spine_01, Y, y * 0.35); U.turn(U.bones.spine_02, Y, y * 0.35); U.turn(U.bones.spine_03, Y, y * 0.3); }); U.live.set({ look: [[-1, things[0]], ...things.slice(1).map((o, j) => [T(j + 1, i) - 0.3, o])] }); });
  return { end: T(things.length - 1, n), point: Pt };
}
/** a throws it, b catches it */
export function toss(scene, obj, a, b, { at = 1.5, sideA = 'r', sideB = 'r', dur = null, r = 0.02, high = 0.25 } = {}) {
  sync([a, b]); const [A, B] = plan([a, b], at, () => [chest(a), chest(b)]), up = (C, s, x, y, z) => C.o.clone().addScaledVector(C.X, sg(s) * x * C.k).addScaledVector(UP, y * C.k).addScaledVector(C.Z.clone().setY(0).normalize(), z * C.k), rest = up(A, sideA, 0.16, -0.36, 0.27), low = up(A, sideA, 0.2, -0.52, 0.1), p0 = up(A, sideA, 0.13, -0.17, 0.45), p1 = up(B, sideB, 0.08, -0.16, 0.4), D = dur ?? 0.32 + p0.distanceTo(p1) * 0.13, keep = up(B, sideB, 0.15, -0.34, 0.27), hv = high + 0.1;
  const pos = (t) => { const s = t - at; if (s < -0.55) return rest.clone(); if (s < -0.24) return rest.clone().lerp(low, smooth((s + 0.55) / 0.31)); if (s < 0) { const u = (s + 0.24) / 0.24; return low.clone().lerp(p0, u * u); } if (s < D) { const u = s / D, p = p0.clone().lerp(p1, u); p.y += hv * 4 * u * (1 - u); return p; } return p1.clone().lerp(keep, smooth((s - D) / 0.4)); };
  thing(scene, obj, (t) => { const s = cl((t - at) / D, 0, 1); return M4().makeRotationX(s * 6).setPosition(pos(t)); });
  goal(a, { side: sideA, at: -1e3, until: at + 0.03, in: 0.1, out: 0.55, point: (t) => pos(Math.min(t, at - 1e-4)), palm: (t) => (t < at - 0.2 ? [-0.1 * sg(sideA), 1, 0.1] : [0, 0.7, 0.8]), fingers: [0, 0.15, 1], dirs: 'chest', by: 'grip', r, lean: false, shape: 'relaxed', name: 'the throw' }); a.userData.hands.set({ [sideA]: [[-1, a.userData.hands.close(sideA, r)], [at - 0.03, 'wide', 0.07], [at + 0.5, 'relaxed', 0.4]] });
  goal(b, { side: sideB, at: at + D - 0.03, until: 1e6, in: 0.42, point: (t) => (t < at + D ? p1.clone() : pos(t)), palm: (t) => (t < at + D + 0.1 ? [0, 0.55, 0.8] : [-0.1 * sg(sideB), 1, 0.15]), fingers: [0, 0.75, 0.6], dirs: 'chest', by: 'grip', r, lean: false, name: 'the catch' }); b.userData.hands.set({ [sideB]: [[-1, 'relaxed'], [at + D - 0.4, 'wide', 0.25], [at + D - 0.03, b.userData.hands.close(sideB, r), 0.08]] });
  act.look(a, at - 1, b); act.look(b, at - 0.8, obj); cue({ at: at + D, what: 'catch', pos: obj }); return { caught: at + D };
}

// ------------------------------------------------------------------ small things between people
/** they stand facing(0.8, { side: 0.13 }) and step in (step: metres each, 0.3), and back again. a's arms go over the shoulders, b's under */
export function hug(a, b, { at = 1, until = 3.5, pat = true, step = 0.3 } = {}) {
  sync([a, b]); close(a, b); const side = (m, s) => { const S = sg(s), over = m === a, o = m === a ? b : a; stick(m, s, o, { spot: [-S * (over ? 0.08 : 0.12), over ? -0.1 : -0.27], dir: [0, 0, -1], fingers: [S * (over ? -0.75 : -1), over ? -0.55 : 0.2, 0], at: at + (s === 'l' ? 0.12 : 0) + (over ? 0 : 0.18), until: until + (over ? 0 : 0.15), in: 0.55, out: 0.8, ref: at, lean: false, elbow: over ? [1, -0.15, 0.1] : [1, -0.6, 0.1], sound: s === 'l' ? 'cloth' : null, slide: pat && over && s === 'r' ? (t) => { const u = (t - at - 0.9) * 2.6; return chest(o).Z.clone().multiplyScalar(u > 0 && u < 3 ? -0.05 * Math.sin(Math.PI * (u % 1)) ** 2 : 0); } : null }); };
  for (const m of [a, b]) { if (step) { const by = V(), f = (side, from, k) => ({ side, from, to: from + 0.42, k }), F = [f('r', at - 0.75, 1), f('l', at - 0.35, 1), f('l', until + 0.45, -1), f('r', until + 0.8, -1)]
      m.userData.stages.before.push((t) => { by.copy(chest(m).Z.clone().setY(0).normalize().multiplyScalar(step)); const L = F.map((q) => ({ ...q, by: by.clone().multiplyScalar(q.k) })), k = smooth((t - at + 0.8) / 0.85) * (1 - smooth((t - until - 0.4) / 0.85)); act.shift(m, t, by.clone().multiplyScalar(k), L); }); }
    side(m, 'l'); side(m, 'r'); const U = m.userData, S = 1; U.stages.before.push((t) => { const k = smooth((t - at + 0.5) / 0.9) * (1 - smooth((t - until) / 0.9)); if (k < 1e-3) return; const C = chest(m); U.turn(U.bones.spine_01, C.X, 0.1 * k); U.turn(U.bones.spine_02, C.X, 0.06 * k); U.turn(U.bones.neck_01, C.X, 0.1 * k); U.turn(U.bones.neck_01, C.Z, -0.1 * k); U.turn(U.bones.Head, C.Y, 0.3 * k); }); act.look(m, at - 0.35, () => { const C = chest(m); return W(m.userData.bones.Head).addScaledVector(C.Z, 3).addScaledVector(C.X, 0.9).add(V(0, -0.5, 0)); }, until + 0.6); }
}
/** hand to the brow. style 'british' (palm forward), 'us' (palm down). The junior goes first; a second person answers */
export function salute(m, { at = 1, dur = 1.2, style = 'us', to = null, back = null } = {}) {
  const H = m.userData.bones.Head, br = style === 'british', ax = () => { const q = H.getWorldQuaternion(Q()).multiply(m.userData.headRest || Q()); return { X: V(1, 0, 0).applyQuaternion(q), Y: V(0, 1, 0).applyQuaternion(q), Z: V(0, 0, 1).applyQuaternion(q) }; }, k = (m.userData.height || 1.8) / 1.8;
  goal(m, { side: 'r', at, until: at + dur, in: 0.42, out: 0.4, by: 'index', point: () => { const A = ax(); return W(H).addScaledVector(A.X, -0.085 * k).addScaledVector(A.Y, 0.118 * k).addScaledVector(A.Z, 0.06 * k); }, palm: () => { const A = ax(); return br ? A.Z.clone().addScaledVector(A.X, 0.15) : A.Y.clone().negate().addScaledVector(A.Z, -0.35).addScaledVector(A.X, 0.2); }, fingers: () => { const A = ax(); return A.X.clone().addScaledVector(A.Y, br ? 0.45 : 0.5).addScaledVector(A.Z, br ? 0.05 : 0.3); }, shape: { index: 0.02, middle: 0.02, ring: 0.03, pinky: 0.04, thumb: 0.35 }, lean: false, name: 'the brow' });
  if (to) act.look(m, at - 0.4, to, at + dur + 0.8); cue({ at: at - 0.1, what: 'cloth', pos: H }); if (back) salute(back, { at: at + 0.55, dur: dur - 0.5, style, to: m });
}
/** glasses (hold.prop('glass') held with hold.rig) meet in the middle: gives the keys. people: [[man, side]] */
export function toastAt(people, { at, r = 0.055, high = -0.12 } = {}) { const c = plan(people.map((p) => p[0]), at - 0.8, () => people.reduce((q, [m]) => q.addScaledVector(chest(m).o, 1 / people.length), V())).add(V(0, high, 0)); cue({ at: at + 0.02, what: 'clink', pos: c }); return people.map(([m, s = 'r']) => { const d = plan([m], at - 0.8, () => chest(m).o.clone().sub(c).setY(0).normalize()); return c.clone().addScaledVector(d, r); }); }
/** a finger on a place (a map, a plan), and the others look there */
export function point(m, { at, until, to, side = 'r', others = [], lift = 0.012, touch = true } = {}) {
  const P = () => (to.isObject3D ? W(to) : to.isVector3 ? to.clone() : V(...to)); goal(m, { side, at, until, in: 0.75, out: 0.7, by: 'index', point: () => P().add(V(0, touch ? lift : 0, 0)), palm: [0, -0.85, -0.35], fingers: () => { const d = P().sub(W(m.userData.bones['upperarm_' + side])).normalize(); return touch ? d.setY(Math.max(d.y, -0.75) - 0.15) : d; }, dirs: null, shape: 'point', name: 'the place he points at' });
  act.look(m, at - 0.7, P(), until + 0.2); others.forEach((o, i) => act.look(o, at - 0.25 + 0.17 * i, P(), until + 0.5 + 0.2 * i)); if (touch) cue({ at, what: 'tap', pos: P() });
}
/** hands on the edge of a table: at: [x, y, z] of the edge in front of him */
export function onTable(m, edge, { at = -1e3, until = 1e6, wide = 0.26, sides = 'lr' } = {}) { const E = V(...edge); for (const s of sides) goal(m, { side: s, at, until, in: 0.7, out: 0.7, point: () => E.clone().addScaledVector(chest(m).X.clone().setY(0).normalize(), sg(s) * wide), palm: [0, -1, 0], fingers: () => chest(m).Z.clone().setY(0).normalize().addScaledVector(chest(m).X, -0.25 * sg(s)), by: 'palm', shape: 'desk', name: 'the table' }); }
/** turns: [[from, who, seconds, { to, clip, mood, text }]]. The one who talks gets a talking movement, the others listen, look at him a
 *  moment later, nod, and look at whoever is spoken to. people: { name: man } ; at: { name: { pos, turn } } from circle(), row(), around() */
export async function talk(people, turns, { at, listen = null, seed = 3, seated = false } = {}) {
  const N = Object.keys(people), end = Math.max(...turns.map((q) => q[0] + q[2])) + 3; let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, KIND = { m: ['m_talk', 'm_talk2', 'm_talk_sure'], f: ['f_talk', 'f_talk_sure', 'f_talk'] }, X = {};
  for (const [i, n] of N.entries()) { const m = people[n], x = sex(m), own = turns.filter((q) => q[1] === n), calm = seated ? `${x}_sit_table` : listen?.[n] || (i % 2 ? `${x}_listen` : `${x}_idle`), S = [{ clip: calm, at: -4, from: R() * 3, still: true }]; own.forEach((q, j) => { const o = q[3] || {}; S.push({ clip: o.clip || (seated ? calm : KIND[x][(i + j) % 3]), at: q[0] - 0.15, from: o.from ?? 0.6 + R() * 2, blend: 0.5, still: true }, { clip: calm, at: q[0] + q[2] - 0.1, from: R() * 4, blend: 0.6, still: true }); }); X[n] = await motion.actor(m, S.sort((a, b) => a.at - b.at), { pos: at[n].pos, turn: at[n].turn }); m.userData.live.set({ weight: 0.4, sway: 0.4 }); }
  for (const [i, n] of N.entries()) { const m = people[n], L = []; turns.forEach(([t0, who, d, o = {}], j) => { const before = turns[j - 1]; if (who === n) { const to = o.to ? [people[o.to]] : N.filter((q) => q !== n).map((q) => people[q]); let t = t0 - 0.1, k = Math.floor(R() * to.length); while (t < t0 + d) { L.push([t, to[k++ % to.length]]); t += 1.1 + R() * 0.9; } } else { L.push([t0 + 0.25 + 0.3 * R(), people[who]]); const f = t0 + d * (0.5 + 0.4 * R()); if (d > 1.6 && R() < 0.65) act.nod(m, f, { n: 1 + Math.round(R()) }); if (o.to && o.to !== n && d > 2.5) L.push([t0 + d * 0.45 + R() * 0.3, people[o.to]], [t0 + d * 0.45 + 1.1 + R() * 0.3, people[who]]); } });
    const first = turns[0][1] === n ? people[N.find((q) => q !== n)] : people[turns[0][1]]; m.userData.live.set({ look: [[-1, first], ...L.sort((a, b) => a[0] - b[0])], say: turns.filter((q) => q[1] === n && q[3]?.text !== null).map((q) => ({ at: q[0], dur: q[2], text: q[3]?.text || 'We should have a look at this again before anything else happens there.' })) }); for (const q of turns) if (q[1] === n && q[3]?.mood) act.mood(m, q[0] - 0.1, q[3].mood); }
  return X;
}
/** a steel tube with rope handles for four: await bearers(scene, c, men, path, { handles: c.userData.handles }) */
export function canister({ long = 1.98, r = 0.29, color = 0x9aa3a4, label = 'HANDLE WITH CARE\nOPTICAL INSTRUMENTS' } = {}) {
  const g = new THREE.Group(), m = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o }), put = (geo, mat) => { const q = new THREE.Mesh(geo, mat); q.castShadow = q.receiveShadow = true; q.userData.soft = true; g.add(q); return q; }, H = [];
  const cv = document.createElement('canvas'); cv.width = cv.height = 2048; const x = cv.getContext('2d'); x.fillStyle = '#' + new THREE.Color(color).getHexString(); x.fillRect(0, 0, 2048, 2048); x.fillStyle = '#23262a'; x.textAlign = 'center'; x.font = 'bold 92px "Special Elite", monospace';   // the lettering runs along both sides
  for (const [u, a] of [[0.25, 1], [0.75, -1]]) { x.save(); x.translate(2048 * u, 1024); x.rotate(a * Math.PI / 2); label.split('\n').forEach((l, i) => x.fillText(l, 0, -20 + i * 105)); x.restore(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  put(new THREE.CylinderGeometry(r, r, long, 48).rotateX(Math.PI / 2), [m(0xffffff, { map: t }), m(color), m(color)]); for (const z of [-0.5, -0.37, 0.37, 0.5]) put(new THREE.TorusGeometry(r + 0.004, 0.012, 10, 48), m(0x7d8687)).position.z = z * (long - 0.05);
  for (const z of [0.36, -0.36]) for (const s of [1, -1]) { const y = 0.02, X = r + 0.075, c = new THREE.CatmullRomCurve3([V(s * (r - 0.012), y + 0.1, z * long - 0.1), V(s * (X - 0.012), y + 0.012, z * long - 0.062), V(s * X, y, z * long), V(s * (X - 0.012), y + 0.012, z * long + 0.062), V(s * (r - 0.012), y + 0.1, z * long + 0.1)]); put(new THREE.TubeGeometry(c, 28, 0.013, 10), m(0xb79c6a));  H.push([s * X, y, z * long]); }
  g.name = 'the canister'; g.userData.handles = [H[1], H[0], H[3], H[2]].map((h, i) => h); return g;
}
