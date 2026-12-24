// The cast: real-looking people with rigged faces and fingers (Microsoft Rocketbox, MIT). New videos use these.
//
//   const him = await cast.person({ who: 'dan', wear: 'police' }), her = await cast.person({ who: 'rose', wear: 'suit' });
//   scene.add(him); await motion.actor(him, [{ clip: 'm_walk', at: 0, to: 3 }, { clip: 'm_talk', at: 3 }], { turn: 0 });
//   him.userData.live.set({ look, mood, say, effort })  ·  him.userData.hands.set / hold / wrist  ·  him.userData.update(t)
//
// who: 'dan', 'rose' (our two leads) or any head in HEADS; wear: see WEAR. Any man's head fits any man's clothes, and any
// woman's any woman's: the skeletons are the same; hands take the colour of the face. without: ['hat', 'pistol'] leaves parts
// off; height in metres; tint: colour multiplied into the clothes. Same userData as humans.human({ live: true }), so
// motion.js, life.js, grasp.js and camera.js work on both.
import * as THREE from 'three';
import { makeLife } from './life.js'; import { makeHands, SHAPES } from './grasp.js';
const BASE = '/engine/assets/cast/', V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), cl = THREE.MathUtils.clamp;
export const LEADS = { dan: 'm_shirt', rose: 'f_cardigan' };
export const WEAR = { m: ['shirt', 'suit', 'casual', 'police', 'vest', 'soldier', 'doctor', 'blue', 'worker'], f: ['cardigan', 'suit', 'soldier', 'doctor', 'police', 'pilot', 'casual'] };
export const HEADS = [...WEAR.m.map((w) => 'm_' + w), ...WEAR.f.map((w) => 'f_' + w)];
const HAIR = /^(opacity|glasses)$/;
const NAME = { Pelvis: 'pelvis', Spine: 'spine_01', Spine1: 'spine_02', Spine2: 'spine_03', Neck: 'neck_01', Head: 'Head', Clavicle: 'clavicle', UpperArm: 'upperarm', Forearm: 'lowerarm', Hand: 'hand', Thigh: 'thigh', Calf: 'calf', Foot: 'foot', Toe0: 'ball' };
const FING = ['thumb', 'index', 'middle', 'ring', 'pinky'];
export const FINGERS = ['l', 'r'].flatMap((s) => FING.flatMap((f) => [1, 2, 3].map((j) => `${f}_0${j}_${s}`)));
const alias = (n) => { const m = n.replace('Bip01_', '').match(/^(?:([LR])_)?(\w+)$/); if (!m) return n; const [, s, k] = m, q = s ? '_' + s.toLowerCase() : '', f = k.match(/^Finger(\d)(\d?)$/); return f ? `${FING[+f[1]]}_0${(+f[2] || 0) + 1}${q}` : NAME[k] ? NAME[k] + q : n; };
const memo = {}, once = (k, f) => (memo[k] ??= f()), json = (n) => once(n, () => fetch(BASE + n).then((r) => { if (!r.ok) throw new Error('cast: no ' + n); return r.json(); }));
const image = (n) => once('img:' + n, async () => { const i = new Image(); i.src = BASE + n; await i.decode(); return i; });
const tex = (src) => { const t = new THREE.Texture(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };

async function geometry(id) {
  return once('geo:' + id, async () => { const J = await json(id + '.json'), buf = await fetch(`${BASE}${id}.bin`).then((r) => r.arrayBuffer());
    return { J, parts: J.parts.map((p) => { const g = new THREE.BufferGeometry(), n = p.n, pos = new Float32Array(new Int16Array(buf, p.pos, n * 3)).map((x) => x / 150);
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const no = new Int8Array(buf, p.nor, n * 4), nn = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) nn[i * 3 + e] = no[i * 4 + e] / 127; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, p.uv, n * 2), 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, p.si, n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, p.sw, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, p.idx, p.tris * 3), 1));
      const dict = {}; if (p.morphs.length) { g.morphTargetsRelative = true; g.morphAttributes.position = p.morphs.map((m, k) => { const I = new Uint16Array(buf, m.i, m.n), D = new Int16Array(buf, m.d, m.n * 3), a = new Float32Array(n * 3); I.forEach((v, j) => { for (let e = 0; e < 3; e++) a[v * 3 + e] = D[j * 3 + e] / 2000; }); dict[m.k] = k; return new THREE.BufferAttribute(a, 3); }); }
      return { ...p, geo: g, dict }; }) }; });
}
/** the clothes' picture, with the hands in the colour of this head's own hands */
async function bodyTexture(p, skin) {
  if (!p.mask || !skin || p.skin.every((x, i) => Math.abs(x - skin[i]) < 0.01)) return once('tex:' + p.tex, async () => tex(await image(p.tex)));
  return once('tex:' + p.tex + skin, async () => { const im = await image(p.tex), mk = await image(p.mask), W = im.width, H = im.height, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(mk, 0, 0, W, H); const M = g.getImageData(0, 0, W, H).data; g.drawImage(im, 0, 0); const D = g.getImageData(0, 0, W, H), d = D.data, r = skin.map((x, i) => x / p.skin[i]);
    for (let i = 0; i < d.length; i += 4) { const k = M[i] / 255; if (k > 0.01) for (let e = 0; e < 3; e++) d[i + e] *= 1 + (r[e] - 1) * k; } g.putImageData(D, 0, 0); const t = tex(c); t.userData.keep = true; return t; });
}

// channels of lib/face.js → the face's own shapes. [shape, how much, for which sign]
const L2 = (n) => [n + 'Left', n + 'Right'], two = (n, k, s) => L2(n).map((q) => [q, k, s]);
const CH = {
  blinkL: [['EyeBlinkLeft', 1]], blinkR: [['EyeBlinkRight', 1]], wide: [...two('EyeWide', 1), ...two('EyeBlink', 0.35, -1)], squint: [...two('EyeSquint', 0.9), ...two('CheekSquint', 0.8)],
  jaw: [['JawOpen', 1.15], ...two('MouthLowerDown', 0.25)], smile: [...two('MouthSmile', 1.05), ...two('CheekSquint', 0.5), ...two('MouthFrown', 1.1, -1), ['MouthShrugLower', 0.35, -1]], stretch: [...two('MouthStretch', 0.8), ...two('MouthDimple', 0.3), ['MouthPucker', 0.35, -1]],
  pucker: [['MouthPucker', 0.75], ['MouthFunnel', 0.35]], press: [...two('MouthPress', 0.8), ['MouthClose', 0.12], ['MouthRollLower', 0.25]], upper: [...two('MouthUpperUp', 0.6), ...two('MouthLowerDown', 0.35), ...two('NoseSneer', 0.15)],
  browIn: [['BrowInnerUp', 1]], browOut: two('BrowOuterUp', 0.9), browDown: [...two('BrowDown', 1), ...two('NoseSneer', 0.35)],
  eyeX: [['EyeLookOutLeft', 1.9], ['EyeLookInRight', 1.9], ['EyeLookInLeft', 1.9, -1], ['EyeLookOutRight', 1.9, -1]], eyeY: [...two('EyeLookUp', 2.4), ...two('EyeLookDown', 2.4, -1)],
};
function makeFace(meshes) {
  const all = new Set(meshes.flatMap((m) => Object.keys(m.morphTargetDictionary))); let extra = {};
  return { set: (c) => { const o = { ...extra }; for (const k in c) for (const [n, w, s = 1] of CH[k] || []) { const x = c[k] * s; if (x > 0) o[n] = (o[n] || 0) + x * w; }
    // two things that would tear the lids or lips when added up
    for (const q of ['Left', 'Right']) { const b = cl(o['EyeBlink' + q] || 0, 0, 1); for (const n of ['EyeWide', 'EyeSquint', 'EyeLookDown']) if (o[n + q]) o[n + q] *= 1 - b; }
    for (const m of meshes) for (const n in m.morphTargetDictionary) m.morphTargetInfluences[m.morphTargetDictionary[n]] = cl(o[n] || 0, 0, 1); },
    /** the face's own 52 shapes directly, on top: { TongueOut: 1, CheekPuff: 0.5 } */ raw: (e) => { extra = e || {}; }, shapes: [...all] };
}

let seeds = 0;
export async function person({ who = 'dan', wear, height, without = [], tint, seed = ++seeds, extra = {} } = {}) {
  const headId = LEADS[who] || who, sex = headId[0], bodyId = wear ? `${sex}_${wear}` : headId; if (!HEADS.includes(headId) || !HEADS.includes(bodyId)) throw new Error(`cast: no "${who}" wearing "${wear}" (heads: ${HEADS.join(' ')}; or dan, rose)`);
  const [rig, H, B] = await Promise.all([json(sex + '_rig.json'), geometry(headId), geometry(bodyId)]);
  const root = new THREE.Group(), model = new THREE.Group(); root.add(model); root.name = who; const tall = sex === 'm' ? 1.81 : 1.735, size = (height || tall) / tall; model.scale.setScalar(0.01 * size);
  const list = rig.map((b) => { const o = new THREE.Bone(); o.name = b.n; o.position.set(...b.pos); o.quaternion.set(...b.q); return o; }), bones = {}, rest = {}; rig.forEach((b, i) => { (b.p < 0 ? model : list[b.p]).add(list[i]); const n = alias(b.n); bones[n] = list[i]; rest[n] = list[i].quaternion.clone(); }); const restPelvis = bones.pelvis.position.clone();
  model.updateMatrixWorld(true); const im = model.matrixWorld.clone().invert(), skeleton = new THREE.Skeleton(list, list.map((b) => im.clone().multiply(b.matrixWorld).invert()));
  const own = H.parts.find((p) => p.part === 'body')?.skin, faces = [];
  const add = async (p, kind) => { if (without.includes(p.part)) return; const map = p.tex ? (kind === 'cloth' && p.part === 'body' ? await bodyTexture(p, own) : await once('tex:' + p.tex, async () => tex(await image(p.tex)))) : null;
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.9 }); if (tint != null && kind === 'cloth' && p.part === 'body') m.color.set(tint); if (p.alpha) { m.alphaTest = 0.45; m.side = 2; }
    const o = new THREE.SkinnedMesh(p.geo, m); o.name = kind; o.userData.part = p.part; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (p.morphs.length) { o.morphTargetDictionary = p.dict; o.morphTargetInfluences = p.morphs.map(() => 0); faces.push(o); } model.add(o); o.bind(skeleton, new THREE.Matrix4()); };
  for (const p of H.parts) if (p.part === 'head') await add(p.bare && bodyId !== headId ? { ...p, tex: p.bare } : p, 'head'); else if (HAIR.test(p.part)) await add(p, 'hair');
  for (const p of B.parts) if (p.part !== 'head' && !HAIR.test(p.part)) await add(p, 'cloth');

  // fingertips (the skeleton stops at the last joint)
  for (const s of ['l', 'r']) for (const f of FING) { const b = bones[`${f}_03_${s}`], o = new THREE.Object3D(); o.position.copy(b.position).multiplyScalar(0.92); b.add(o); bones[`${f}_04_leaf_${s}`] = o; rest[`${f}_04_leaf_${s}`] = o.quaternion.clone(); }
  // ---- fingers: each joint turns about the hand's own cross axis, measured in the rest pose
  root.updateMatrixWorld(true); const P = (n) => bones[n].getWorldPosition(V()), flex = {};
  for (const s of ['l', 'r']) { const al = P('middle_01_' + s).sub(P('hand_' + s)).normalize(), n = V().crossVectors(P('index_01_' + s).sub(P('pinky_01_' + s)), al).multiplyScalar(s === 'r' ? 1 : -1).normalize(), ax = V().crossVectors(al, n).normalize(), across = P('pinky_01_' + s).sub(P('index_01_' + s)).normalize();
    for (const f of FING) for (const j of [1, 2, 3]) { const k = `${f}_0${j}_${s}`, dir = P(j < 3 ? `${f}_0${j + 1}_${s}` : k).sub(P(j < 3 ? k : `${f}_02_${s}`)).normalize(), a = f === 'thumb' ? V().crossVectors(dir, n.clone().multiplyScalar(j === 1 ? 0.9 : 0.35).addScaledVector(across, j === 1 ? 0.5 : 0.9)).normalize() : ax; flex[k] = a.clone().applyQuaternion(bones[k].parent.getWorldQuaternion(Q()).invert()); } }
  const ANG = { thumb: [0.62, 0.55, 0.95], finger: [1.35, 1.72, 1.05] };
  const curlRaw = (s, g) => { for (const f of FING) { const u = typeof g === 'object' ? g[f] ?? (f === 'thumb' ? (g.fingers ?? 0.25) * 0.8 : g.fingers ?? 0.25) : f === 'thumb' ? g * 0.8 : g, A = ANG[f === 'thumb' ? 'thumb' : 'finger']; for (const j of [1, 2, 3]) { const k = `${f}_0${j}_${s}`; bones[k].quaternion.copy(rest[k]).premultiply(Q().setFromAxisAngle(flex[k], u * A[j - 1])); } } };
  let lastT = 0, motion = null; const face = makeFace(faces), life = makeLife({ root, model, bones, face, seed });
  const hands = makeHands({ bones, seed, curl: curlRaw, restFingers: Object.fromEntries(Object.entries(rest).filter(([k]) => /^(thumb|index|middle|ring|pinky)_/.test(k))) });
  const driven = {}; const curl = (s, g) => { if (hands.asked(s)) curlRaw(s, hands.value(s, lastT, g)); else { hands.value(s, lastT, g); if (!driven[s]) curlRaw(s, g); } };
  const stand = () => { for (const n in rest) bones[n].quaternion.copy(rest[n]); bones.pelvis.position.copy(restPelvis); root.updateWorldMatrix(true, true); const f = V(0, 0, 1).applyQuaternion(root.getWorldQuaternion(Q()));   // no movement given: arms down
    for (const s of ['l', 'r']) { const b = bones['upperarm_' + s], q = Q().setFromAxisAngle(f, (s === 'l' ? -1 : 1) * 0.72); b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q.multiply(b.getWorldQuaternion(Q())))); b.updateWorldMatrix(false, true); } curl('l', 0.24); curl('r', 0.24); };
  const update = (t) => { lastT = t; driven.l = driven.r = false; if (motion) motion(t); else stand(); life.apply(t); };
  root.userData = { update, bones, face, live: life, hands, model, height: tall * size, sex, curl, palmRest: rest,
    /** fingers as recorded: 30 turns from the rest pose (motion.js) */
    fingers: (F) => { FINGERS.forEach((n, i) => bones[n].quaternion.copy(rest[n]).multiply(F[i])); driven.l = driven.r = true; for (const s of ['l', 'r']) if (hands.asked(s)) curlRaw(s, hands.value(s, lastT, 0.25)); else hands.value(s, lastT, 0.25); },
    setMotion: (f) => { motion = f; },
    restWorld: () => { const keep = list.map((b) => b.quaternion.clone()), pp = bones.pelvis.position.clone(); for (const n in rest) bones[n].quaternion.copy(rest[n]); bones.pelvis.position.copy(restPelvis); root.updateWorldMatrix(true, true); const iq = root.getWorldQuaternion(Q()).invert(), o = {}; for (const n in bones) o[n] = { q: iq.clone().multiply(bones[n].getWorldQuaternion(Q())), p: root.worldToLocal(bones[n].getWorldPosition(V())) }; list.forEach((b, i) => b.quaternion.copy(keep[i])); bones.pelvis.position.copy(pp); root.updateWorldMatrix(true, true); return o; },
    /** turn a hand: the palm faces `palm`, the fingers point along `fingers` (world directions) */
    palmTo: (side, palm, fingers, k = 1) => { const W = (n) => P(`${n}_${side}`), h = bones[`hand_${side}`], al = W('middle_01').sub(W('hand')).normalize(), n = V().crossVectors(W('index_01').sub(W('pinky_01')).normalize(), al).multiplyScalar(side === 'r' ? 1 : -1).normalize(), f1 = V(...(fingers || al.toArray())).normalize(), n1 = V(...palm); n1.addScaledVector(f1, -n1.dot(f1)).normalize(); const M = (a, b) => Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, V().crossVectors(a, b))); n.addScaledVector(al, -n.dot(al)).normalize();
      const q = Q().slerp(M(f1, n1).multiply(M(al, n).invert()), k); h.quaternion.copy(h.parent.getWorldQuaternion(Q()).invert().multiply(q.multiply(h.getWorldQuaternion(Q())))); h.updateWorldMatrix(false, true); },
    ...extra };
  update(0); return root;
}
