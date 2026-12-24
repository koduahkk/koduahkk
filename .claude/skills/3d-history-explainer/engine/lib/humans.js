// Realistic rigged humans: MakeHuman bodies (CC0) on the Quaternius UAL skeleton (CC0),
// exported by Dramatis (github.com/tonioloewald/dramatis3d). Skin tones use the Monk Skin
// Tone Scale (CC BY 4.0, Dr. Ellis Monk and Google) — see engine/assets/humans/CREDITS.md.
//
//   const p = await humans.human({ body: 'man', outfit: 'operator', pose: 'aim', walk: true })
//   scene.add(p)            // p.userData.update(t) animates it (called automatically each frame)
//
// Poses are set by pointing bones along directions in the character's own frame
// (+z forward, +x the character's left, +y up), so they don't depend on the rig's bone axes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { wear, PRESETS as CLOTHES } from './wardrobe.js';
import { wearPerson, personDef, library as peopleLibrary } from './people.js';
import { fitHead, randomLook } from './heads.js';
import { fitArms } from './arms.js';
import { makeLife } from './life.js';
import { makeHands } from './grasp.js';
import { faceShape, shapeBody } from './shape.js';
import { wearGarment, garmentDef, cover } from './garments.js';
export { randomLook };
export { peopleLibrary };
export { CLOTHES };

const BASE = '/engine/assets/humans/';
export const BODIES = {
  // every man is one plain mannequin body (scanned base body, CC BY — see engine/assets/people/packs.json) rigged on the
  // MakeHuman man's skeleton, told apart only by clothes, hair, hats and facial hair (wardrobe presets)
  man: { file: 'clothed-casual', height: 1.78, gear: 1, base: 'mannequin_m' },
  mh_man: { file: 'clothed-casual', height: 1.77, gear: 1 },  // the old MakeHuman man (own baked clothes and face); rig donor
  woman: { file: 'long-hair', height: 1.66, gear: 0.93 },        // woman, long hair, darker skin (sports top: casual/dark only)
  heavy: { file: 'extreme-heavy', height: 1.80, gear: 1.08, skin: 0xd8b49a },    // older, heavy-set man
  woman2: { file: 'with-clips', height: 1.64, gear: 0.93 },      // woman, ponytail, fully covered clothes
  male: null,   // alias of man (set below)
};
BODIES.male = BODIES.man;
const cache = {};
const loader = new GLTFLoader();
const load = (f) => (cache[f] ??= loader.loadAsync(BASE + f + '.glb'));

// ---------- outfits ----------
const fabric = (color, rough = 0.95) => new THREE.MeshStandardMaterial({ color, roughness: rough });
export const OUTFITS = {
  casual: null,                                        // keep the model's own clothes
  operator: { garment: 0x5a5f4c, shoes: 0x1d1c1a },    // olive/ranger-green fatigues
  uniform: { garment: 0x4f5a3e, shoes: 0x1d1c1a },     // army uniform, no kit
  suit: { garment: 0x2a2d34, shoes: 0x111111 },       // dark suit (shirt + tie added)
  civilian: { garment: 0xbdb6a4, shoes: 0x3a2e24 },   // light kameez-like tunic over trousers, cap
  dark: { garment: 0x2b2a28, shoes: 0x1a1a1a },       // plain dark clothes
  coat: { garment: 0x2c2b2e, shoes: 0x1a1816 },       // 1930s-40s: dark clothes + knee-length overcoat (coatColor)
};

function dress(obj, outfit) {
  const o = OUTFITS[outfit];
  if (!o) return;
  obj.traverse((m) => {
    if (!m.isMesh) return;
    const n = m.name || m.material?.name || '';
    if (/garment_shoes/.test(n)) m.material = fabric(o.shoes, 0.6);
    else if (/garment_/.test(n)) m.material = fabric(o.garment);
  });
}

// ---------- bone helpers ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = new THREE.Quaternion(), _p = new THREE.Quaternion();

/** rotate `bone` so the direction bone→child points along `dir` (character frame), blended by w */
function point(root, bone, child, dir, w = 1) {
  if (!bone || !child || w <= 0) return;
  bone.updateWorldMatrix(true, true);
  bone.getWorldPosition(_a); child.getWorldPosition(_b);
  const cur = _b.sub(_a).normalize();
  root.getWorldQuaternion(_w);
  const target = dir.clone().normalize().applyQuaternion(_w);
  _q.setFromUnitVectors(cur, target);
  if (w < 1) _q.slerp(new THREE.Quaternion(), 1 - w);
  bone.getWorldQuaternion(_w);
  const nw = _q.multiply(_w);
  bone.parent.getWorldQuaternion(_p);
  bone.quaternion.copy(_p.invert().multiply(nw));
  bone.updateWorldMatrix(false, true);
}

// limb chains: [bone, child-used-for-direction]
const CHAIN = {
  spine: ['spine_01', 'neck_01'], neck: ['neck_01', 'Head'],
  upperarm_l: ['upperarm_l', 'lowerarm_l'], lowerarm_l: ['lowerarm_l', 'hand_l'], hand_l: ['hand_l', 'middle_01_l'],
  upperarm_r: ['upperarm_r', 'lowerarm_r'], lowerarm_r: ['lowerarm_r', 'hand_r'], hand_r: ['hand_r', 'middle_01_r'],
  thigh_l: ['thigh_l', 'calf_l'], calf_l: ['calf_l', 'foot_l'], foot_l: ['foot_l', 'ball_l'],
  thigh_r: ['thigh_r', 'calf_r'], calf_r: ['calf_r', 'foot_r'], foot_r: ['foot_r', 'ball_r'],
};
const ORDER = Object.keys(CHAIN);

/** Pose library: direction per chain in the character frame. Mirror l→r by negating x. */
const arms = (ul, ll, hl, ur = [-ul[0], ul[1], ul[2]], lr = [-ll[0], ll[1], ll[2]], hr = [-hl[0], hl[1], hl[2]]) =>
  ({ upperarm_l: ul, lowerarm_l: ll, hand_l: hl, upperarm_r: ur, lowerarm_r: lr, hand_r: hr });
const legsStand = { thigh_l: [0.03, -1, 0.0], calf_l: [0.0, -1, -0.03], foot_l: [0.05, -0.5, 1], thigh_r: [-0.03, -1, 0.0], calf_r: [0.0, -1, -0.03], foot_r: [-0.05, -0.5, 1] };
/** poses a real garment is fitted in on its own (the arms far from hanging down) */
const GARMENT_POSES = ['aim', 'lowready', 'point', 'crossed', 'think', 'push', 'handsup'];
export const POSES = {
  stand: { spine: [0, 1, 0.02], neck: [0, 1, 0.08], ...arms([0.13, -1, 0.02], [0.04, -1, 0.14], [0.0, -1, 0.12]), palm_l: [-1, 0, -0.15], palm_r: [1, 0, -0.15], ...legsStand },
  // rifle at the shoulder, right-handed
  aim: { spine: [0, 1, 0.1], neck: [0, 1, 0.42], ...arms([-0.3, 0.03, 0.9], [-0.42, 0.25, 0.9], [-0.3, 0, 1], [-0.62, -0.08, 0.45], [0.8, 0.42, 0.5], [0.3, 0.1, 1]), ...legsStand, rifle: { lead: 0.85 }, grip: 0.8 },
  // (grip: finger curl 0 open … 1 fist; default 0.3 relaxed. A number, per finger {index, middle, ring, pinky, thumb},
  //  or per hand {l, r} of either)
  // rifle held low, muzzle down (patrol / low ready)
  lowready: { spine: [0, 1, 0.08], neck: [0, 1, 0.15], ...arms([-0.15, -0.75, 0.65], [-0.55, -0.45, 0.7], [-0.3, -0.5, 1], [-0.2, -0.95, 0.25], [0.45, 0.05, 0.9], [0.1, -0.3, 1]), ...legsStand, rifle: { lead: 0.85 }, grip: 0.8 },
  // seated on a chair, hands forward on a desk
  sit: { grip: 0.25, spine: [0, 1, 0.05], neck: [0, 1, 0.12], ...arms([0.2, -0.85, 0.45], [-0.15, -0.05, 1], [-0.05, -0.1, 1]),
    thigh_l: [0.08, -0.02, 1], calf_l: [0, -1, 0.02], foot_l: [0.05, -0.3, 1], thigh_r: [-0.08, -0.02, 1], calf_r: [0, -1, 0.02], foot_r: [-0.05, -0.3, 1] },
  // pointing at something ahead and below (a map, a table)
  point: { grip: { r: { index: 0, middle: 1, ring: 1, pinky: 1, thumb: 0.9 }, l: 0.3 }, open: true, spine: [0, 1, 0.1], neck: [0, 1, 0.3], ...arms([0.13, -1, 0.02], [0.04, -1, 0.14], [0, -1, 0.12], [-0.2, -0.3, 1], [-0.05, -0.25, 1], [0, -0.3, 1]), ...legsStand },
  // arms crossed, standing and listening
  fist: { grip: 1 },
  crossed: { grip: 0.35, spine: [0, 1, 0.0], neck: [0, 1, 0.05], ...arms([0.12, -0.85, 0.5], [-0.92, 0.08, 0.35], [-0.95, 0.05, 0.1], [-0.12, -0.8, 0.58], [0.9, 0.32, 0.3], [0.95, 0.25, -0.05]), palm_l: [0, 0, -1], palm_r: [0, 0, -1], ...legsStand },
  // hand to chin, thinking (right hand)
  think: { grip: { r: 0.75, l: 0.3 }, spine: [0, 1, 0.06], neck: [0, 1, 0.1], ...arms([0.13, -1, 0.02], [0.04, -1, 0.14], [0, -1, 0.12], [-0.15, -0.9, 0.4], [0.25, 0.95, 0.35], [0.1, 1, 0.2]), ...legsStand },
  // hands up / surrender
  // both hands forward at waist height: pushing a pram, cart or barrow (use as `upper` while walking)
  push: { spine: [0, 1, 0.12], neck: [0, 1, 0.12], ...arms([0.12, -0.8, 0.55], [0.02, -0.3, 1], [0, -0.35, 1]), ...legsStand, grip: 0.7 },
  handsup: { grip: 0.08, spine: [0, 1, -0.02], neck: [0, 1, 0.05], ...arms([0.75, 0.6, 0.1], [0.05, 1, 0.05], [0, 1, 0]), ...legsStand },
};
/** blend two poses (names or objects): k = 0 gives a, 1 gives b. Use with setPose for smooth gestures:
 *  p.userData.setPose(mixPose('sit', myReach, smoothstep(t, 1, 1.8))) */
export function mixPose(a, b, k) {
  a = typeof a === 'string' ? POSES[a] : a; b = typeof b === 'string' ? POSES[b] : b;
  const out = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[key], y = b[key];
    if (key.startsWith('palm_') && !(x && y)) { const q = x || y; out[key] = [q[0], q[1], q[2], (q[3] ?? 1) * (x ? 1 - k : k)]; continue; }
    if (key.startsWith('palm_')) { out[key] = [0, 1, 2, 3].map((i) => (x[i] ?? 1) + ((y[i] ?? 1) - (x[i] ?? 1)) * k); continue; }
    if (Array.isArray(x) && Array.isArray(y)) out[key] = x.map((v, i) => v + (y[i] - v) * k);
    else if (typeof x === 'number' && typeof y === 'number') out[key] = x + (y - x) * k;
    else out[key] = k < 0.5 ? (x ?? y) : (y ?? x);
  }
  return out;
}
/** Walking, written from gait data instead of a stock clip. Phase p in 0..1, left heel strike at 0, right at 0.5.
 *  Each foot is planted for 60% of the cycle: it lands heel first with the toes up, rolls flat, then the heel lifts
 *  and it pushes off from the ball; it stays fixed to the ground the whole time (two-bone IK on each leg), so feet
 *  never slide. The swing foot lifts on an arc to the next heel strike. The pelvis is lowest with both feet down and
 *  highest over the planted leg. Stride length follows the leg length; ground speed is WALK.speed x speed. Arms
 *  swing from the shoulder opposite the legs, elbows slightly bent; trunk upright, a touch forward. */
export const WALK = { speed: 1.15, stance: 0.6, lift: 0.075, reach: 0.99 };   // reach: planted leg length / full leg (~15° knee)
const ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u)));
function walkArm(p, sx) {
  const sw = -0.3 * Math.cos(2 * Math.PI * (p - 0.04));            // forward while the other leg is forward
  const el = sw + 0.2 + 0.25 * Math.max(0, sw / 0.3);               // elbow bends more on the forward swing
  return [[sx * 0.12, -Math.cos(sw), Math.sin(sw)], [sx * 0.04, -Math.cos(el), Math.sin(el)], [0, -Math.cos(el + 0.05), Math.sin(el + 0.05)]];
}
/** upper body of the walk at phase p (pose object for applyPose) */
export function walkPose(p) {
  const al = walkArm(p, 1), ar = walkArm((p + 0.5) % 1, -1);
  return { spine: [0, 1, 0.04], neck: [0, 1, 0.04], ...arms(al[0], al[1], al[2], ar[0], ar[1], ar[2]), palm_l: [-1, 0, -0.15], palm_r: [1, 0, -0.15] };
}
/** measure a body in its standing pose and plan its gait: stride from the leg's reach, cycle time from the speed */
function planGait(G) {
  const { l1, l2, H0, a0, b0, fl, beta0 } = G, r = 0.985 * (l1 + l2), st = WALK.stance;
  const hip = (p) => H0 - (p % 0.5 < 0.1 ? 0.04 : 0.015);            // planning only: low in double support
  const betaE = beta0 + 0.55;                                          // foot pitch at toe-off
  const front = Math.sqrt(Math.max(0, r * r - (hip(0) - a0) ** 2));
  const yb = b0 + fl * Math.sin(betaE);
  const back = Math.sqrt(Math.max(0, r * r - (hip(st) - yb) ** 2)) + fl * (Math.cos(beta0) - Math.cos(betaE));
  // the foot lands `front` ahead of the hip and leaves `back` behind it (further: the heel is up by then)
  const F = Math.min(front, 0.36), B = Math.min(back, 0.44), S = F + B;
  return { ...G, hip, betaE, F, S, T: S / (WALK.speed * st) };
}
/** ankle target (relative to the hip joint: z forward, y up from the ground) and foot pitch for one leg at phase q */
function footAt(G, q) {
  const { S, F, a0, b0, fl, beta0, betaE } = G, st = WALK.stance;
  const stanceAt = (u) => {
    const zf = F - S * u;                                                // flat-foot ankle position, moving back
    let beta = beta0;
    if (u < 0.15) beta = beta0 - 0.28 * (1 - u / 0.15);                  // heel strike, toes coming down
    if (u > 0.68) beta = beta0 + (betaE - beta0) * ((u - 0.68) / 0.32) ** 1.4;   // heel rise, push-off
    if (beta <= beta0) return { z: zf, y: a0, beta };                    // rocking on the heel
    const ball = zf + fl * Math.cos(beta0);                              // rocking on the ball
    return { z: ball - fl * Math.cos(beta), y: b0 + fl * Math.sin(beta), beta };
  };
  if (q < st) return stanceAt(q / st);
  const v = (q - st) / (1 - st), A = stanceAt(1), B = stanceAt(0);
  const z = A.z + (B.z - A.z) * (0.15 * v + 0.85 * ease(v));
  const y = A.y + (B.y - A.y) * ease(v) + WALK.lift * Math.sin(Math.PI * Math.pow(v, 0.75));
  const beta = A.beta + (B.beta - A.beta) * ease(Math.min(1, v * 1.4));
  return { z, y, beta };
}

const UPPER = ['spine', 'neck', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r'];

/** neck: [side, up, forward]. up and forward bend the neck; side TURNS the head (a twist about the neck's own axis, to
 *  the character's left when positive): 0.25 a glance (~19°), 0.5 ~36°, 0.75 ~50°, never past 60°. Before this, side
 *  leaned the neck over and the ear fell to the shoulder. A third of the turn is in the neck, the rest in the head. */
const TURN = { gain: 1.35, max: 1.05, neck: 0.33, lean: 0.08 };
function turnHead(root, bones, [x, y, z], w = 1) {
  point(root, bones.neck_01, bones.Head, V(x * TURN.lean, y, z), w);
  const yaw = Math.max(-TURN.max, Math.min(TURN.max, TURN.gain * Math.atan2(x, Math.hypot(y, z)))) * w;
  if (!bones.Head || Math.abs(yaw) < 1e-4) return;
  const axis = bones.Head.getWorldPosition(V(0, 0, 0)).sub(bones.neck_01.getWorldPosition(V(0, 0, 0))).normalize();
  for (const [b, k] of [[bones.neck_01, TURN.neck], [bones.Head, 1 - TURN.neck]]) {
    b.getWorldQuaternion(_w); b.parent.getWorldQuaternion(_p);
    b.quaternion.copy(_p.invert().multiply(_q.setFromAxisAngle(axis, yaw * k).multiply(_w))); b.updateWorldMatrix(false, true);
  }
}

function applyPose(root, bones, pose, { upperOnly = false, w = 1 } = {}) {
  for (const k of ORDER) {
    if (!pose[k] || (upperOnly && !UPPER.includes(k))) continue;
    if (k === 'neck') { turnHead(root, bones, pose.neck, w); continue; }
    const [b, c] = CHAIN[k];
    if (k === 'hand_l' || k === 'hand_r') { wrist(root, bones, k.slice(-1), pose, w); continue; }
    point(root, bones[b], bones[c], V(...pose[k]), w);
  }
}
/** The hand follows its forearm and bends at most WRIST from it. Poses are often written as { ...stand, lowerarm_r: … },
 *  which left the hand hanging straight down from a raised arm. palm_l / palm_r: [x, y, z, weight = 1], the way the palm
 *  faces (character frame); 40% of that turn is made in the forearm, as in a real arm. */
const WRIST = 0.42;
function wrist(root, bones, side, pose, w) {
  const h = bones[`hand_${side}`], m = bones[`middle_01_${side}`], f = bones[`lowerarm_${side}`]; if (!h || !m || !f) return;
  root.updateWorldMatrix(true, true);
  const inv = root.getWorldQuaternion(new THREE.Quaternion()).invert(), H = h.getWorldPosition(V(0, 0, 0)), fore = H.clone().sub(f.getWorldPosition(V(0, 0, 0))).normalize().applyQuaternion(inv);
  const d = V(...pose[`hand_${side}`]).normalize(), a = fore.angleTo(d);
  // far off the forearm is a direction left over from another pose, not a bent wrist: nearly straight then
  const bend = a <= WRIST ? a : WRIST + (0.12 - WRIST) * Math.min(1, (a - WRIST) / 0.8);
  if (a > WRIST) { const q = new THREE.Quaternion().setFromUnitVectors(fore, d); d.copy(fore).applyQuaternion(new THREE.Quaternion().slerp(q, bend / a)); }
  point(root, h, m, d, w);
  const pf = pose[`palm_${side}`]; if (!pf) return;
  const P = (n) => bones[`${n}_${side}`].getWorldPosition(V(0, 0, 0)), al = P('middle_01').sub(P('hand')).normalize();
  const n = V(0, 0, 0).crossVectors(P('index_01').sub(P('pinky_01')).normalize(), al).multiplyScalar(side === 'r' ? 1 : -1).normalize();
  const g = V(pf[0], pf[1], pf[2]).applyQuaternion(inv.clone().invert()); g.addScaledVector(al, -g.dot(al)); if (g.lengthSq() < 0.02) return; g.normalize();
  const turn = Math.atan2(V(0, 0, 0).crossVectors(n, g).dot(al), n.dot(g)) * (pf[3] ?? 1) * w;
  const spin = (b, axis, k) => { const wq = b.getWorldQuaternion(new THREE.Quaternion()), pq = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); b.quaternion.copy(pq.multiply(new THREE.Quaternion().setFromAxisAngle(axis, k).multiply(wq))); b.updateWorldMatrix(false, true); };
  spin(f, fore.clone().applyQuaternion(inv.clone().invert()), turn * 0.4); spin(h, P('middle_01').sub(P('hand')).normalize(), turn * 0.6);
}

// ---------- hands ----------
const FINGERS = ['index', 'middle', 'ring', 'pinky'];
/** curl the four fingers (0 open … 1 fist) and tuck the thumb; works in world space, rig-agnostic */
const gripOf = (g, side) => (g && typeof g === 'object' && (g.l !== undefined || g.r !== undefined) ? (g[side] ?? 0.3) : g);
function curl(root, bones, side, amt, straight = []) {
  if (root.userData.arms) return curlScan(root, bones, side, amt, straight);
  if (amt && typeof amt === 'object') {            // per finger on the mannequin hand: its fingers curl as one
    straight = FINGERS.filter((f) => (amt[f] ?? amt.fingers ?? 0.3) <= 0.05);
    amt = Math.max(...FINGERS.map((f) => amt[f] ?? amt.fingers ?? 0.3));
  }
  if (amt <= 0) return;
  const P = (n) => bones[`${n}_${side}`].getWorldPosition(new THREE.Vector3());
  root.updateWorldMatrix(true, true);
  const wrist = bones[`hand_${side}`].getWorldPosition(new THREE.Vector3());
  const along = P('middle_01').sub(wrist).normalize();
  const across = P('index_01').sub(P('pinky_01')).normalize();
  let palm = new THREE.Vector3().crossVectors(across, along).normalize();
  // the palm is the side the thumb sits on
  if (P('thumb_02').sub(wrist).dot(palm) < 0) palm.negate();
  const inv = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  for (const f of FINGERS) {
    for (let j = 1; j <= 3; j++) {
      const a = (straight.includes(f) ? 0.05 : amt) * (0.55 + j * 0.3); // later joints bend more
      const d = along.clone().multiplyScalar(Math.cos(a * 1.2)).add(palm.clone().multiplyScalar(Math.sin(a * 1.2)));
      point(root, bones[`${f}_0${j}_${side}`], bones[`${f}_0${j + 1}_${side}`] || bones[`${f}_04_leaf_${side}`], d.applyQuaternion(inv));
      // next segment bends relative to the new direction
    }
  }
  const tdir = along.clone().multiplyScalar(0.6).add(palm.clone().multiplyScalar(0.5)).add(across.clone().multiplyScalar(-0.2 * amt));
  point(root, bones[`thumb_02_${side}`], bones[`thumb_03_${side}`], tdir.applyQuaternion(inv));
}

/** the scanned hands (lib/hands.js), whose finger bones sit in the scan's own knuckles: each finger flexes joint by
 *  joint about its own knuckle axis (a fist is about 75° at the knuckle, 95° more at the middle joint, 60° more at
 *  the last), the fingers draw together as they close, a relaxed hand cascades (index straightest, pinky most
 *  curled), and the thumb reaches for the middle joints of the first curled fingers (CCD over its three bones, the
 *  root moving least), so a fist wraps the thumb over the fingers and a point tucks it over the middle finger.
 *  amt: 0 open … 1 fist (a number, or per finger {index, middle, ring, pinky, thumb}); straight: fingers kept out */
const CASCADE = { index: 0.85, middle: 1, ring: 1.12, pinky: 1.25 };
function curlScan(root, bones, side, amt, straight = []) {
  const per = typeof amt === 'object' ? amt : null, gOf = (f) => (straight.includes(f) ? 0 : per ? (per[f] ?? per.fingers ?? 0.25) : amt);
  const B = (n) => bones[`${n}_${side}`], P = (n) => B(n).getWorldPosition(new THREE.Vector3());
  root.updateWorldMatrix(true, true);
  const wrist = P('hand'), along = P('middle_01').sub(wrist).normalize();
  const across = P('index_01').sub(P('pinky_01')).normalize();
  // the palm's side from the hand's handedness (the scanned thumb splays a little behind the palm, so "the side the
  // thumb is on" can pick the back of the hand and the fingers would bend backwards)
  const palm = new THREE.Vector3().crossVectors(across, along).normalize().multiplyScalar(side === 'r' ? 1 : -1);
  const inv = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const segDir = (f, j) => P(j < 3 ? `${f}_0${j + 1}` : `${f}_04_leaf`).sub(P(`${f}_0${j}`)).normalize();
  const midDir = segDir('middle', 1);
  const flat = (v) => v.clone().addScaledVector(palm, -v.dot(palm)).normalize();
  for (const f of FINGERS) {
    const g = gOf(f); if (g <= 0) continue;
    const d = [1, 2, 3].map((j) => segDir(f, j));
    // draw in toward the middle finger as the hand closes (about the palm's normal)
    if (f !== 'middle') {
      const a0 = flat(d[0]), m0 = flat(midDir), ang = Math.atan2(new THREE.Vector3().crossVectors(a0, m0).dot(palm), a0.dot(m0));
      const qa = new THREE.Quaternion().setFromAxisAngle(palm, ang * Math.min(1, g) * 0.6);
      d.forEach((x) => x.applyQuaternion(qa));
    }
    const k = new THREE.Vector3().crossVectors(d[0], palm).normalize();   // turning +θ about k bends toward the palm
    const sc = THREE.MathUtils.lerp(CASCADE[f], 1, Math.min(1, g)), th = [1.3, 1.65, 1.05].map((x) => x * g * sc);
    let cum = 0;
    for (let j = 1; j <= 3; j++) {
      cum += th[j - 1];
      const t = d[j - 1].clone().applyAxisAngle(k, cum);
      point(root, B(`${f}_0${j}`), B(j < 3 ? `${f}_0${j + 1}` : `${f}_04_leaf`), t.applyQuaternion(inv));
    }
  }
  // the thumb: toward the middle joints of the first two curled fingers, just in front of them
  const gt = per ? (per.thumb ?? Math.max(...FINGERS.map(gOf))) : Math.max(...FINGERS.map(gOf));
  if (gt <= 0) return;
  root.updateWorldMatrix(true, true);
  const curled = FINGERS.filter((f) => gOf(f) > 0.3).slice(0, 2);
  const tipRest = P('thumb_04_leaf');
  let goal = tipRest.clone();
  if (curled.length) {
    const c = curled.map((f) => P(`${f}_02`).add(P(`${f}_03`)).multiplyScalar(0.5)).reduce((a2, b2) => a2.add(b2), new THREE.Vector3()).multiplyScalar(1 / curled.length);
    c.addScaledVector(palm, 0.014);                     // resting on the fingers, not in them
    goal = tipRest.clone().lerp(c, Math.min(1, gt) ** 1.2);
  } else goal = tipRest.clone().addScaledVector(palm, 0.03 * gt).addScaledVector(across, 0.02 * gt);
  const damp = { thumb_01: 0.3, thumb_02: 0.7, thumb_03: 0.9 }, qw = new THREE.Quaternion(), qp = new THREE.Quaternion();
  for (let it = 0; it < 4; it++) for (const n of ['thumb_03', 'thumb_02', 'thumb_01']) {
    const b = B(n); b.updateWorldMatrix(true, true);
    const pj = P(n), tip = P('thumb_04_leaf');
    const q = new THREE.Quaternion().setFromUnitVectors(tip.sub(pj).normalize(), goal.clone().sub(pj).normalize());
    q.slerp(new THREE.Quaternion(), 1 - damp[n]);
    b.getWorldQuaternion(qw); b.parent.getWorldQuaternion(qp);
    b.quaternion.copy(qp.invert().multiply(q.multiply(qw))); b.updateWorldMatrix(false, true);
  }
}

// ---------- gear (attached once, in rest pose, so it follows the bones) ----------
function attach(root, bone, mesh, worldPos, worldQuat = null) {
  root.updateWorldMatrix(true, true);
  const m = new THREE.Matrix4().compose(worldPos, worldQuat ?? root.getWorldQuaternion(new THREE.Quaternion()), new THREE.Vector3(1, 1, 1));
  m.premultiply(bone.matrixWorld.clone().invert());
  m.decompose(mesh.position, mesh.quaternion, mesh.scale);
  bone.add(mesh);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const rbox = (w, h, d, m, r = 0.02) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), m);

function headInfo(root) {
  let eyes = null;
  root.traverse((m) => { if (m.isMesh && /eyes/.test(m.name)) eyes = m; });
  const c = new THREE.Box3().setFromObject(eyes).getCenter(new THREE.Vector3());
  return { eyes: c, centre: c.clone().add(V(0, 0.03, -0.075)) };
}

function addOperatorKit(root, bones, s) {
  const kit = fabric(0x3f4337, 0.85), dark = fabric(0x15161a, 0.6);
  const { centre } = headInfo(root);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.128 * s, 24, 14, 0, Math.PI * 2, 0, Math.PI / 1.75), kit);
  helmet.scale.set(1, 0.92, 1.08);
  attach(root, bones.Head, helmet, centre.clone().add(V(0, 0.01 * s, -0.01)));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.125 * s, 0.008, 6, 32), kit); rim.rotation.x = Math.PI / 2; rim.scale.set(1, 1.08, 1);
  attach(root, bones.Head, rim, centre.clone().add(V(0, 0.005 * s, -0.01)), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)));
  const nvg = new THREE.Group();
  for (const x of [-0.032, 0.032]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.09, 10), dark); t.rotation.x = Math.PI / 2; t.position.set(x * s, 0, 0.03); nvg.add(t); }
  nvg.add(box(0.1 * s, 0.035, 0.05, dark));
  nvg.traverse((m) => { m.castShadow = true; });
  attach(root, bones.Head, nvg, centre.clone().add(V(0, 0.075 * s, 0.125 * s)));
  // plate carrier + pouches + backpack on the chest bone
  const chest = bones.spine_03.getWorldPosition(new THREE.Vector3());
  const vest = new THREE.Group();
  vest.add(rbox(0.33 * s, 0.32 * s, 0.06 * s, kit).translateZ(0.115 * s));            // front plate
  vest.add(rbox(0.33 * s, 0.32 * s, 0.06 * s, kit).translateZ(-0.115 * s));           // back plate
  for (const x of [-0.1, 0, 0.1]) vest.add(rbox(0.085 * s, 0.1 * s, 0.05 * s, kit, 0.012).translateX(x * s).translateY(-0.09 * s).translateZ(0.165 * s)); // mag pouches
  vest.add(rbox(0.24 * s, 0.26 * s, 0.09 * s, fabric(0x34382e, 0.9), 0.03).translateZ(-0.19 * s).translateY(0.01)); // assault pack
  vest.add(new THREE.Mesh(new THREE.CylinderGeometry(0.025 * s, 0.025 * s, 0.16 * s, 8), dark).translateX(0.13 * s).translateY(0.12 * s).translateZ(0.13 * s)); // radio antenna base
  vest.traverse((m) => { m.castShadow = m.receiveShadow = true; });
  attach(root, bones.spine_03, vest, chest.clone().add(V(0, -0.04 * s, 0.0)));
  return makeRifle(root, 'carbine');
}

/** rifle positioned every frame between the hands. kind: carbine (modern, black) | bolt (wooden stock + scope, WWII era) */
function makeRifle(root, kind = 'carbine') {
  const dark = fabric(0x15161a, 0.6), wood = fabric(0x5a3a22, 0.7), steel = fabric(0x2a2c30, 0.45);
  const rifle = new THREE.Group();
  if (kind === 'bolt') {
    const body = new THREE.Group(); body.position.y = -0.11; rifle.add(body); // bore line sits lower than the carbine's
    body.add(box(0.04, 0.05, 0.62, wood).translateZ(0.2),                                    // fore-stock
      box(0.042, 0.11, 0.26, wood).translateY(-0.035).translateZ(-0.2),                         // butt
      box(0.035, 0.07, 0.08, wood).translateY(-0.06).translateZ(0.0),                           // wrist/grip
      new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.42, 8), steel).rotateX(Math.PI / 2).translateY(0.62), // barrel
      new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 10), steel).rotateX(Math.PI / 2).translateY(0.14).translateZ(-0.07), // scope tube
      new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.06, 10), steel).rotateX(Math.PI / 2).translateY(0.3).translateZ(-0.07),
      new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 0.05, 10), steel).rotateX(Math.PI / 2).translateY(0.0).translateZ(-0.07),
      box(0.014, 0.05, 0.02, steel).translateY(0.04).translateZ(0.06), box(0.014, 0.05, 0.02, steel).translateY(0.04).translateZ(0.22), // scope mounts
      box(0.012, 0.012, 0.05, steel).translateX(0.035).translateY(0.03).translateZ(0.05));      // bolt handle
  } else {
    rifle.add(box(0.045, 0.065, 0.5, dark).translateZ(0.17), box(0.035, 0.11, 0.045, dark).translateY(-0.075).translateZ(0.04),
      box(0.04, 0.045, 0.13, dark).translateY(0.055).translateZ(0.1), box(0.045, 0.1, 0.17, dark).translateY(-0.015).translateZ(-0.15),
      box(0.03, 0.1, 0.05, dark).translateY(-0.07).translateZ(0.2), // magazine
      new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.2, 8), dark).rotateX(Math.PI / 2).translateY(0.5));
  }
  rifle.traverse((m) => { m.castShadow = true; });
  root.add(rifle);
  return rifle;
}

/** period details: knee-length overcoat, and hats (flatcap | cloche | fedora | beret) */
function addCoat(root, bones, s, color) {
  const prof = [[0.13, 0.32], [0.17, 0.2], [0.16, 0.0], [0.17, -0.2], [0.19, -0.4], [0.215, -0.56]].map(([r, y]) => new THREE.Vector2(r * s, y * s));
  const coat = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), fabric(color, 0.95)); coat.material.side = THREE.DoubleSide; coat.scale.set(1.0, 1, 0.72);
  const waist = bones.spine_02.getWorldPosition(new THREE.Vector3());
  attach(root, bones.pelvis, coat, waist.clone().add(V(0, -0.02 * s, 0.0)));
}
/** the top of the head (hair included) above the eyes, in world space: hats are fitted to it so they sit on the
 *  hair instead of floating over it or sinking into it */
function headFit(root) {
  const { eyes } = headInfo(root);
  let hair = null; root.traverse((m) => { if (m.isMesh && /^hair/.test(m.name)) hair = m; });
  const b = new THREE.Box3(), v = new THREE.Vector3();
  const add = (mesh) => {
    if (!mesh) return;
    mesh.updateWorldMatrix(true, false);
    const n = mesh.geometry.attributes.position.count;
    for (let i = 0; i < n; i++) {
      if (mesh.isSkinnedMesh) mesh.getVertexPosition(i, v); else v.fromBufferAttribute(mesh.geometry.attributes.position, i);
      v.applyMatrix4(mesh.matrixWorld);
      if (v.y > eyes.y + 0.01 && Math.abs(v.x - eyes.x) < 0.14 && Math.abs(v.z - eyes.z) < 0.2) b.expandByPoint(v);
    }
  };
  add(hair);
  if (b.isEmpty()) { let body = null; root.traverse((m) => { if (m.isSkinnedMesh && m.name === 'body') body = m; }); add(body); }
  const c = b.getCenter(new THREE.Vector3());
  // up-dos and buns stick up: hats sit on the skull line, not on top of a bun
  return { eyes, cx: c.x, cz: c.z, rx: Math.min(0.105, (b.max.x - b.min.x) / 2), rz: Math.min(0.125, (b.max.z - b.min.z) / 2), top: Math.min(b.max.y, eyes.y + 0.13), front: b.max.z };
}

function addHat(root, bones, s, kind, color) {
  const F = headFit(root);
  const m = fabric(color, 0.9), g = new THREE.Group(); m.side = THREE.DoubleSide;
  const rx = F.rx * 1.06, rz = F.rz * 1.04;
  // dome from `base` (world y) up past the top of the hair
  const dome = (base, extra, open = Math.PI / 2) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, open), m);
    d.scale.set(rx, F.top - base + extra, rz); d.position.y = base; g.add(d); return d;
  };
  const brow = F.eyes.y + 0.045;
  if (kind === 'flatcap') {
    { const d = dome(brow, 0.02); d.scale.x *= 1.06; d.scale.z *= 1.05; }
    const peak = new THREE.Mesh(new THREE.CylinderGeometry(rx * 0.95, rx * 0.95, 0.012, 20, 1, false, -Math.PI / 2, Math.PI), m);
    peak.scale.set(1, 1, 0.62); peak.position.set(0, brow + 0.006, rz * 0.62); peak.rotation.x = 0.12; g.add(peak);
  } else if (kind === 'cloche') {
    dome(F.eyes.y + 0.015, 0.02);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(rx + 0.03, rx + 0.035, 0.008, 28), m); brim.scale.z = rz / rx; brim.position.y = F.eyes.y + 0.015; g.add(brim);
  } else if (kind === 'fedora') {
    const base = brow + 0.01, h = Math.max(0.1, F.top - base + 0.04);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(rx * 0.92, rx * 1.0, h, 24), m); crown.scale.z = rz / rx; crown.position.y = base + h / 2; g.add(crown);
    const dent = new THREE.Mesh(new THREE.CylinderGeometry(rx * 0.6, rx * 0.92, 0.015, 24), m); dent.scale.z = rz / rx * 0.8; dent.position.y = base + h; g.add(dent);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(rx * 1.005, rx * 1.01, 0.022, 24), fabric(0x1a1817, 0.7)); band.scale.z = rz / rx; band.position.y = base + 0.016; g.add(band);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(rx + 0.065, rx + 0.065, 0.008, 32), m); brim.scale.z = (rz + 0.065) / (rx + 0.065); brim.position.y = base; g.add(brim);
  } else if (kind === 'bowler') {
    const base = brow + 0.012;
    dome(base, 0.045);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.1, 6, 32), m); brim.rotation.x = Math.PI / 2; brim.scale.set(rx + 0.03, rz + 0.035, 0.12); brim.position.y = base; g.add(brim);
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(rx + 0.03, rx + 0.03, 0.006, 28), m); fill.scale.z = (rz + 0.035) / (rx + 0.03); fill.position.y = base; g.add(fill);
  } else {    // beret / skull cap
    dome(brow + 0.015, 0.012).scale.x *= kind === 'beret' ? 1.1 : 1.0;
  }
  g.traverse((o) => { o.castShadow = true; });
  attach(root, bones.Head, g, V(F.cx, 0, F.cz));
}

/** facial hair: 'moustache' | 'handlebar' | 'beard' (short full beard), coloured like the hair unless given */
function addFacialHair(root, bones, s, kind, color) {
  const { eyes } = headInfo(root);
  const m = fabric(color, 0.95), g = new THREE.Group();
  if (kind === 'beard') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.075 * s, 18, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), m);
    b.scale.set(1.05, 1.0, 0.9); b.position.set(0, -0.045 * s, -0.04 * s); g.add(b);
    if (root.userData.face) { b.position.y -= 0.02 * s; b.position.z += 0.006 * s; b.scale.y *= 1.12; }   // the mannequin's longer chin
  }
  const w = kind === 'handlebar' ? 0.03 : 0.024;
  for (const sx of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075 * s, w * s, 4, 8), m);
    t.rotation.z = sx * (Math.PI / 2 - (kind === 'handlebar' ? -0.25 : 0.35)); t.position.set(sx * 0.017 * s, -0.058 * s, 0.03 * s); g.add(t);
  }
  g.traverse((o) => { o.castShadow = true; });
  attach(root, bones.Head, g, eyes.clone().add(root.userData.face || V(0, 0, 0)));
}

function addSuitDetails(root, bones, s, seed) {
  const chest = bones.spine_03.getWorldPosition(new THREE.Vector3());
  const g = new THREE.Group();
  const shirt = new THREE.Mesh(new THREE.CircleGeometry(0.06 * s, 3), fabric(0xe6e6ea, 0.7)); shirt.rotation.z = -Math.PI / 2; shirt.scale.set(1.6, 1, 1);
  shirt.position.set(0, 0.11 * s, 0); g.add(shirt);
  const tie = box(0.035 * s, 0.24 * s, 0.006, fabric([0x7a1a22, 0x1e2a50, 0x2d2d2d, 0x4a3a20][seed % 4], 0.5)); tie.position.set(0, 0.0, 0.004); g.add(tie);
  attach(root, bones.spine_03, g, chest.clone().add(V(0, 0.02 * s, 0.125 * s)));
}

function addCivilianDetails(root, bones, s) {
  const { centre } = headInfo(root);
  // knee-length tunic over the trousers: a flared lathe hung from the lower spine
  addHat(root, bones, s, 'skullcap', 0xf0eee8);
}

// ---------- the builder ----------
/**
 * human({ body, outfit, pose, walk, speed, seed, aimWhileWalking, skinTint })
 *   body    man (= male: the plain mannequin, dressed by the wardrobe) | woman | heavy | woman2 | mh_man (old baked man)
 *   outfit  operator | uniform | suit | civilian | dark | casual
 *   pose    stand | aim | lowready | sit | point | crossed | think | handsup   (any key of POSES)
 *   walk    true → walks in place (code-driven gait); move the group at group.userData.groundSpeed m/s (1.15 × speed)
 *   upper   pose for the upper body while walking (default: 'lowready' for operators; 'push' for a pram/cart)
 *   rifle   'carbine' | 'bolt' (scoped, wooden stock) for non-operators; hat 'flatcap'|'cloche'|'fedora'|'beret'
 *   outfit 'coat' adds a knee-length overcoat (coatColor)
 *   clothes  wardrobe preset (worker smock labourer gentleman suit coat tunic uniform blouse_skirt dress) or a list of
 *            [garment, opts] — real skinned clothes that bend with the body (lib/wardrobe.js). The outfits suit, coat,
 *            civilian and uniform use them automatically. colours: { shirt, jacket, trousers, skirt, ... } overrides
 *   facial   'moustache' | 'handlebar' | 'beard';  hairColor tints hair, brows and facial hair
 *   man faces (body 'man'): a textured head (lib/heads.js). hair: none buzz cropped short side slick quiff curly long
 *            receding balding; beard: none stubble moustache handlebar goatee chinstrap short full long muttonchops;
 *            beardColor; skinTint multiplies the skin. heads.randomLook(seed) gives a varied, plausible combination.
 *            face: 'blank' keeps the old featureless mannequin head
 * Returns a THREE.Group facing +z, feet at y=0, ~1.75 m tall (man).
 * group.userData: { update(t), bones, setPose(name), rifle, cycle (walk-cycle length in s), groundSpeed (m/s) }
 */
export async function human({ body = 'man', outfit = 'casual', pose = 'stand', walk = false, speed = 1, seed = 1, upper, skinTint,
  rifle: rifleKind, hat, hatColor = 0x3a3632, coatColor = 0x2e2c2c, clothes, colours = {}, shoes, facial, hairColor, person, height, debugMatch, hair, beard, beardColor, face, arms, live = false, sex, who, age, weight = 0, build } = {}) {
  const shaped = live && (sex || who || age != null || weight || build), fem = sex === 'f'; if (shaped && !height) height = fem ? 1.65 : undefined;
  let def = BODIES[body] || BODIES.man;
  const pdef = person ? await personDef(person) : null;
  if (pdef) { def = { ...BODIES[pdef.sex === 'f' ? 'woman2' : 'mh_man'], height: height ?? pdef.height }; outfit = 'casual'; clothes = null; facial = null; }
  else if (height) def = { ...def, height };
  const gltf = await load(def.file);
  const root = new THREE.Group();
  const model = SkeletonUtils.clone(gltf.scene);
  root.add(model);
  model.traverse((m) => {
    if (m.isMesh) {
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
      m.material = m.material.clone();
      if (/body/.test(m.name) && (skinTint ?? def.skin)) m.material.color.multiply(new THREE.Color(skinTint ?? def.skin));
    }
  });
  const WARD = { suit: 'suit', coat: 'coat', civilian: 'tunic', uniform: 'uniform' };
  const dressing = pdef ? null : clothes ?? WARD[outfit] ?? (def.base ? (outfit === 'dark' ? [['shirt', { color: 0x2b2a28 }], ['trousers', { color: 0x1f1e1d }]] : 'casual') : undefined);
  if (!dressing) dress(model, outfit);
  if (hairColor != null) model.traverse((m) => { if (m.isMesh && /hair|brows/.test(m.name)) m.material.color.set(hairColor); });
  const bones = {};
  model.traverse((b) => { if (b.isBone) bones[b.name] = b; });
  // normalise height (models range 1.6–2.3 m), gear is sized per body
  const h0 = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).y;
  model.scale.setScalar(def.height / h0);
  model.updateWorldMatrix(true, true);
  const s = def.gear;
  if (def.base) {   // base body: becomes the 'body' mesh, then is dressed by the wardrobe like any MakeHuman body
    const q0 = Object.fromEntries(Object.entries(bones).map(([k, b]) => [k, b.quaternion.clone()]));
    const res = await wearPerson(model, bones, def.base, point, debugMatch, { asBody: true });
    if (res.debug) { root.userData = { update: () => {}, bones, setPose: () => {} }; return root; }
    for (const [k, q] of Object.entries(q0)) bones[k].quaternion.copy(q);
    model.updateWorldMatrix(true, true);
    const shape = shaped ? faceShape({ who, sex, age, weight, seed }) : null; if (shaped) model.userData.build = shapeBody(root, model, bones, res.body, { sex, weight, build });
    // the face: the textured head (lib/heads.js) replaces the blank one, with hair, brows and facial hair grown on it
    if (face !== 'blank') {
      const FAC = { beard: 'full', moustache: 'moustache', handlebar: 'handlebar' };
      const look = { hair: hair || (hat ? 'cropped' : fem ? 'bob' : 'short'), beard: beard ?? FAC[facial] ?? facial ?? 'none', hairColor: hairColor ?? 0x2e2620, skinTint: skinTint ?? 0xffffff, seed, hat: !!hat, beardColor, live: !!live, shape };
      model.userData.head = await fitHead(model, bones, res.body, headInfo(model).eyes, look);
      model.userData.newFace = true; model.userData.bodyMesh = res.body;
    } else {
      if (skinTint != null) res.body.material.color.set(skinTint);
      // facial hair is placed for the MakeHuman face: move it under this body's nose. The face is low-poly, so its
      // profile is read with rays down the middle of the face (nose = the front-most point below the eyes)
      const { eyes } = headInfo(model), ray = new THREE.Raycaster(), prof = [];
      res.body.geometry.computeBoundingSphere(); res.body.geometry.boundingSphere.radius = 10;
      for (let dy = 0.01; dy > -0.12; dy -= 0.004) {
        ray.set(V(eyes.x, eyes.y + dy, eyes.z + 1), V(0, 0, -1));
        const hit = ray.intersectObject(res.body, false)[0];
        if (hit) prof.push([dy, hit.point.z]);
      }
      // the chin is where the profile falls away toward the neck; the upper lip sits ~2 cm above it (this face has no mouth)
      let chin = null;
      for (let k = 1; k < prof.length; k++) if (prof[k][0] < -0.04 && prof[k][1] - prof[k - 1][1] < -0.006) { chin = prof[k - 1]; break; }
      if (chin) {
        const lipY = chin[0] + 0.02, at = prof.reduce((a, p) => (Math.abs(p[0] - lipY) < Math.abs(a[0] - lipY) ? p : a));
        model.userData.face = V(0, lipY + 0.058 * s, at[1] - (eyes.z + 0.03 * s) + 0.004);
      }
    }
  }
  if (pdef) {   // a ready-dressed person from the people library, auto-rigged onto these bones
    const q0 = Object.fromEntries(Object.entries(bones).map(([k, b]) => [k, b.quaternion.clone()]));
    const res = await wearPerson(model, bones, person, point, debugMatch);
    if (res.debug) { root.userData = { update: () => {}, bones, setPose: () => {} }; return root; }
    for (const [k, q] of Object.entries(q0)) bones[k].quaternion.copy(q);
    model.updateWorldMatrix(true, true);
  }
  model.traverse((m) => { if (m.isMesh && /body/.test(m.name)) m.material.roughness = Math.max(m.material.roughness ?? 0.7, 0.72); });
  let rifle = null;
  if (outfit === 'operator') rifle = addOperatorKit(model, bones, s);
  // base bodies are bare: add shoes and (unless hair: 'none' or a hat covers it all) short hair
  let dressList = dressing && def.base ? [...(typeof dressing === 'string' ? CLOTHES[dressing] : dressing), ['shoes', { color: shoes ?? 0x2a2420 }],
    ...(hair === 'none' || model.userData.newFace ? [] : [['hair', { color: hairColor ?? 0x2e2620, style: hair || (hat ? 'cropped' : 'short') }]])] : dressing;
  // real garments (lib/garments.js: textured clothing models) replace the shells they cover (their index `covers`)
  const real = Array.isArray(dressList) ? dressList.filter(([g]) => g === 'garment') : [];
  const realDefs = await Promise.all(real.map(([, o]) => garmentDef(o.id)));
  if (real.length) {
    const covered = new Set(realDefs.flatMap((d) => d.covers || []));
    dressList = dressList.filter(([g]) => g !== 'garment' && !covered.has(g));
  }
  if (dressList) for (const m of wear(model, dressList, { colours: outfit === 'coat' && !clothes ? { jacket: coatColor, skirt: coatColor, ...colours } : colours, shoes })) m.userData.shell = true;
  let bodyMesh = model.userData.bodyMesh; if (!bodyMesh) model.traverse((m) => { if (m.isSkinnedMesh && m.name === 'body') bodyMesh = m; });
  const realMeshes = [];
  // a pose that lifts or folds the arms (aim, point, crossed…) gets its own fit, bent into it (garments.js), unless he walks
  const poseFit = !walk && typeof pose === 'string' && GARMENT_POSES.includes(pose) ? { pose: POSES[pose], poseName: pose, posed: () => applyPose(model, bones, POSES[pose]) } : {};
  for (const [, o] of real) realMeshes.push(await wearGarment(model, bones, bodyMesh, o.id, { color: o.color ?? colours[o.id], point, ...poseFit }));
  // the new face's neck: a neckline in the colour of the collar (or shirt, or jacket, or the real garment's collar)
  // covers the join to the body
  if (model.userData.newFace && dressList) {
    const cols = outfit === 'coat' && !clothes ? { jacket: coatColor, skirt: coatColor, ...colours } : colours;
    const pick = (n) => { const e = dressList.find(([g]) => g === n); return e && (cols[n] ?? e[1]?.color ?? { shirt: 0xd9d4c8, collar: 0xe2ded4, jacket: 0x2d2b2c }[n]); };
    const c = dressList.some(([g]) => /^t_/.test(g)) ? null : pick('collar') ?? pick('shirt') ?? pick('jacket');
    if (c != null && !realMeshes.length) model.userData.head.neckband(c, pick('collar') != null ? 'collar' : 'crew');
  }
  // the scanned arms (lib/arms.js) replace the mannequin's arms and hands; after wear(), whose sleeves are built
  // from the mannequin arm, so they still fit over the new one
  if (model.userData.newFace && arms !== 'mannequin') model.userData.arms = await fitArms(model, bones, model.userData.bodyMesh, { skinTint: skinTint ?? 0xffffff });
  // the body's skin in the arms' tone (the face's), so skin at an open neckline or below shorts matches them
  if (model.userData.arms) {
    const a = model.userData.arms.l.arm, ca = a.geometry.attributes.color;
    if (ca) { const c = [0, 0, 0]; let n = 0; for (let i = 0; i < ca.count; i += 7) { c[0] += ca.getX(i); c[1] += ca.getY(i); c[2] += ca.getZ(i); n++; }
      const tone = new THREE.Color(c[0] / n, c[1] / n, c[2] / n).multiply(a.material.color);
      model.userData.bodyMesh.material.color.copy(tone); model.userData.skinTone = tone.getHex(); model.traverse((q) => { if (q.name === 'body_v') q.material.color.copy(tone); }); }
  }
  // real garments: their own collars cover the neck; the join of head and body gets a band in the skin's tone
  if (realMeshes.length) {
    if (model.userData.newFace) model.userData.head.neckband(model.userData.skinTone ?? 0xc89a80, 'crew');
    cover(model);   // skin (and inner layers) the garments hide is dropped, so nothing pokes through when he bends
  }
  if (outfit === 'suit' && !dressing) addSuitDetails(model, bones, s, seed);
  if (outfit === 'civilian') addCivilianDetails(model, bones, s);
  if (facial && !model.userData.newFace) addFacialHair(model, bones, s, facial, hairColor ?? 0x3a2a1e);
  if (hat) addHat(model, bones, s, hat, hatColor);
  if (rifleKind && !rifle) rifle = makeRifle(model, rifleKind);

  if (model.userData.build) for (const q of ['l', 'r']) bones[`hand_${q}`].scale.setScalar(model.userData.build.hand);
  // remember the rest pose so every frame starts clean
  const rest = Object.fromEntries(Object.entries(bones).map(([k, b]) => [k, b.quaternion.clone()]));
  const restPelvis = bones.pelvis.position.clone();
  // walking: the code-driven gait above, measured on this body in its standing pose (group-local metres)
  const mixer = walk || null;
  const loc = (n) => root.worldToLocal(bones[n].getWorldPosition(V(0, 0, 0)));
  let gait = null;
  if (walk) {
    applyPose(model, bones, POSES.stand); root.updateWorldMatrix(true, true);
    const hipL = loc('thigh_l'), kneeL = loc('calf_l'), ank = loc('foot_l'), ball = loc('ball_l');
    gait = planGait({ l1: hipL.distanceTo(kneeL), l2: kneeL.distanceTo(ank), H0: (hipL.y + loc('thigh_r').y) / 2,
      a0: ank.y, b0: ball.y, fl: ank.distanceTo(ball), beta0: Math.asin((ank.y - ball.y) / ank.distanceTo(ball)) });
    for (const [k, q] of Object.entries(rest)) bones[k].quaternion.copy(q);
  }
  const groundSpeed = WALK.speed * speed;
  // pelvis height: as high as the planted foot (and a foot about to land) allows with a soft knee, so the hips dip
  // where the legs spread and the knee stays nearly straight over the foot
  const hipHeight = (p) => {
    const L = (gait.l1 + gait.l2) * WALK.reach; let h = gait.H0;
    for (const q of [p, (p + 0.5) % 1]) {
      if (q >= WALK.stance && q < 0.9) continue;
      const f = footAt(gait, q); h = Math.min(h, f.y + Math.sqrt(Math.max(0, L * L - f.z * f.z)));
    }
    return h;
  };
  // two-bone IK in the sagittal plane: thigh and calf directions that put the ankle on its target, knee forward
  const legIK = (side, q) => {
    root.updateWorldMatrix(true, true);
    const H = loc(`thigh_${side}`), f = footAt(gait, q);
    const A = V(H.x * 1.04, f.y, H.z + f.z);
    let d = A.clone().sub(H); const dist = Math.min(d.length(), (gait.l1 + gait.l2) * 0.999); d.normalize();
    const cosA = Math.min(1, Math.max(-1, (gait.l1 ** 2 + dist ** 2 - gait.l2 ** 2) / (2 * gait.l1 * dist))), al = Math.acos(cosA);
    const thigh = V(d.x, d.y * Math.cos(al) + d.z * Math.sin(al), -d.y * Math.sin(al) + d.z * Math.cos(al)).normalize();
    const K = H.clone().add(thigh.clone().multiplyScalar(gait.l1)), calf = A.clone().sub(K).normalize();
    const sx = side === 'l' ? 1 : -1;
    point(model, bones[`thigh_${side}`], bones[`calf_${side}`], thigh);
    point(model, bones[`calf_${side}`], bones[`foot_${side}`], calf);
    point(model, bones[`foot_${side}`], bones[`ball_${side}`], V(sx * 0.05, -Math.sin(f.beta), Math.cos(f.beta)));
  };
  let current = POSES[pose] || POSES.stand;
  const upperPose = POSES[upper ?? (outfit === 'operator' ? 'lowready' : '')] || null;
  const phase = (seed * 0.37) % 1;

  const life = live ? makeLife({ root, model, bones, face: model.userData.head?.face ?? null, seed }) : null; if (life && walk) life.set({ weight: 0, sway: 0.4 }); if (life && pose === 'sit') life.set({ weight: 0 });
  const hands = live && model.userData.arms ? makeHands({ bones, seed, curl: (side, g) => curl(model, bones, side, g), restFingers: Object.fromEntries(Object.entries(rest).filter(([k]) => /^(thumb|index|middle|ring|pinky)_/.test(k))) }) : null, hv = (side, g) => (hands ? hands.value(side, lastT, g) : g);
  let motion = null;   // lib/motion.js: a recorded movement takes the place of pose and walk

  // idempotent per frame: a scene may call update(t) itself (to read bone positions for props) before the engine's
  // automatic call with the same t; re-running the mixer at an unchanged time would leave the rest (T) pose.
  let lastT = NaN, lastPose = null;
  const update = (t) => {
    if (t === lastT && current === lastPose) return;
    lastT = t; lastPose = current;
    for (const [k, q] of Object.entries(rest)) bones[k].quaternion.copy(q);
    bones.pelvis.position.copy(restPelvis);
    if (motion) { motion(t); }
    else if (mixer) {
      const p = (((t * speed) / gait.T + phase) % 1 + 1) % 1;
      // pelvis height first (lowest in double support), then the legs reach for their feet
      root.updateWorldMatrix(true, true);
      const hy = (loc('thigh_l').y + loc('thigh_r').y) / 2, pw = bones.pelvis.getWorldPosition(V(0, 0, 0));
      const pl = root.worldToLocal(pw.clone()); pl.y += hipHeight(p) - hy; bones.pelvis.position.copy(bones.pelvis.parent.worldToLocal(root.localToWorld(pl)));
      applyPose(model, bones, walkPose(p));
      legIK('l', p); legIK('r', (p + 0.5) % 1);
      if (upperPose) applyPose(model, bones, upperPose, { upperOnly: true });
      const g = upperPose?.grip ?? 0.3; curl(model, bones, 'l', hv('l', gripOf(g, 'l'))); curl(model, bones, 'r', hv('r', gripOf(g, 'r')));
      model.userData.arms?.setOpen(upperPose?.open ?? true);
    } else {
      // the scanned arms end in the scanned, rigged hands, shaped by the pose's grip; open: false shows the sculpted
      // fists instead (or 'l' | 'r' | ['l','r']: open hands on those sides only)
      model.userData.arms?.setOpen(current.open ?? true);
      applyPose(model, bones, current);
      const g = current.grip ?? 0.3;
      curl(model, bones, 'l', hv('l', gripOf(g, 'l'))); curl(model, bones, 'r', hv('r', gripOf(g, 'r')));
      // breathing + tiny weight shift so held poses never freeze
      if (!life) { const br = Math.sin(t * 1.6 + phase * 6) * 0.012; bones.spine_02.rotateX(br); bones.neck_01.rotateX(-br * 0.5); }
    }
    if (life) life.apply(t);
    if (rifle) { // pistol grip in the right palm, barrel laid along the line to the left palm
      model.updateWorldMatrix(true, true);
      const palm = (side) => {
        const w = bones[`hand_${side}`].getWorldPosition(new THREE.Vector3());
        return w.lerp(bones[`middle_01_${side}`].getWorldPosition(new THREE.Vector3()), 0.85);
      };
      const pr = palm('r'), pl = palm('l');
      const wq = root.getWorldQuaternion(new THREE.Quaternion());
      const fwd = V(0, 0, 1).applyQuaternion(wq);
      const lead = ((mixer ? upperPose : current)?.rifle?.lead) ?? 0.85;
      const dir = pl.clone().add(V(0, 0.04, 0)).sub(pr).normalize().lerp(fwd, 1 - lead).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir);
      const gripOff = V(0, -0.08, 0.04).applyQuaternion(q);   // grip sits below and behind the bore
      const pos = pr.sub(gripOff);
      const par = rifle.parent;
      par.worldToLocal(pos);
      rifle.position.copy(pos);
      rifle.quaternion.copy(par.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
      rifle.scale.setScalar(1 / par.getWorldScale(new THREE.Vector3()).x);
    }
  };
  if (pose === 'sit') model.position.y = -0.46 * def.height / 1.77;
  update(0);
  root.userData = { update, bones, rifle, face: model.userData.head?.face ?? null, live: life, restWorld: () => {   // every bone in the bind pose, in the group's frame (used by lib/motion.js)
      const keep = Object.entries(bones).map(([k, b]) => [b, b.quaternion.clone()]), pp = bones.pelvis.position.clone(); for (const [k, q] of Object.entries(rest)) bones[k].quaternion.copy(q); bones.pelvis.position.copy(restPelvis); root.updateWorldMatrix(true, true);
      const iq = root.getWorldQuaternion(new THREE.Quaternion()).invert(), o = {}; for (const [k, b] of Object.entries(bones)) o[k] = { q: iq.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion())), p: root.worldToLocal(b.getWorldPosition(V(0, 0, 0))) };
      for (const [b, q] of keep) b.quaternion.copy(q); bones.pelvis.position.copy(pp); root.updateWorldMatrix(true, true); return o; },
    /** turn a hand: the palm faces `palm`, the fingers point along `fingers` (world directions) */
    palmTo: (side, palm, fingers, k = 1) => {
      const P = (n) => bones[`${n}_${side}`].getWorldPosition(V(0, 0, 0)), h = bones[`hand_${side}`], al = P('middle_01').sub(P('hand')).normalize(), n = V(0, 0, 0).crossVectors(P('index_01').sub(P('pinky_01')).normalize(), al).multiplyScalar(side === 'r' ? 1 : -1).normalize();
      const f1 = V(...(fingers || al.toArray())).normalize(), n1 = V(...palm); n1.addScaledVector(f1, -n1.dot(f1)).normalize(); const M = (a, b) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, V(0, 0, 0).crossVectors(a, b))); n.addScaledVector(al, -n.dot(al)).normalize();
      const q = new THREE.Quaternion().slerp(M(f1, n1).multiply(M(al, n).invert()), k); h.quaternion.copy(h.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q.multiply(h.getWorldQuaternion(new THREE.Quaternion())))); h.updateWorldMatrix(false, true); },
    setMotion: (f) => { motion = f; lastT = NaN; }, hands, curl: (side, g) => curl(model, bones, side, hv(side, g)), setPose: (p) => { current = (typeof p === 'object' ? p : POSES[p]) || current; },
    cycle: walk ? gait.T / speed : 0, groundSpeed: walk ? groundSpeed : 0 };  // walk-cycle length (s); speed to move the group (m/s)
  return root;
}

/** Preload bodies so later human() calls are instant. */
export async function preload(...bodies) { await Promise.all(bodies.map((b) => load(BODIES[b].file))); }
