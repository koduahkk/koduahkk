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
import { makeLife, noise } from './life.js'; import { makeHands, SHAPES } from './grasp.js';
const BASE = '/engine/assets/cast/', V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), cl = THREE.MathUtils.clamp;
export const LEADS = { dan: 'm_shirt', rose: 'f_cardigan' };
export const WEAR = { m: ['shirt', 'suit', 'casual', 'police', 'vest', 'soldier', 'doctor', 'blue', 'worker'], f: ['cardigan', 'suit', 'soldier', 'doctor', 'police', 'pilot', 'casual'] };
export const HEADS = [...WEAR.m.map((w) => 'm_' + w), ...WEAR.f.map((w) => 'f_' + w)];
// more people, for crowds and small parts (pictures half as fine). Their clothes: wear the same names. blue overalls: m_blueman, robe: m_kurta, f_abaya, f_shawl
export const MORE = ['grey', 'curly', 'waistcoat', 'red', 'denim', 'bald', 'kurta', 'sport', 'elder', 'white', 'blueman', 'check', 'beige'].map((w) => 'm_' + w).concat(['pink', 'skirt', 'shawl', 'tee', 'long', 'dress', 'short', 'boots', 'dark', 'grey', 'abaya'].map((w) => 'f_' + w), 'b_boy');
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
  blinkL: [['EyeBlinkLeft', 1]], blinkR: [['EyeBlinkRight', 1]], wide: [...two('EyeWide', 1.8), ...two('EyeBlink', 0.35, -1)], squint: [...two('EyeSquint', 0.9), ...two('CheekSquint', 0.8)],
  jaw: [['JawOpen', 1.15], ...two('MouthLowerDown', 0.25)], smile: [...two('MouthSmile', 2.5), ...two('CheekSquint', 0.8), ...two('MouthFrown', 1.5, -1), ['MouthShrugLower', 0.35, -1]], stretch: [...two('MouthStretch', 0.8), ...two('MouthDimple', 0.3), ['MouthPucker', 0.35, -1]],
  pucker: [['MouthPucker', 0.75], ['MouthFunnel', 0.35]], press: [...two('MouthPress', 0.8), ['MouthClose', 0.12], ['MouthRollLower', 0.25]], upper: [...two('MouthUpperUp', 0.6), ...two('MouthLowerDown', 0.35), ...two('NoseSneer', 0.15)],
  browIn: [['BrowInnerUp', 1]], browOut: two('BrowOuterUp', 0.9), browDown: [...two('BrowDown', 1), ...two('NoseSneer', 0.35)],
  eyeX: [['EyeLookOutLeft', 1.9], ['EyeLookInRight', 1.9], ['EyeLookInLeft', 1.9, -1], ['EyeLookOutRight', 1.9, -1]], eyeY: [...two('EyeLookUp', 2.4), ...two('EyeLookDown', 2.4, -1)],
};
function makeFace(meshes) {
  const all = new Set(meshes.flatMap((m) => Object.keys(m.morphTargetDictionary))); let extra = {};
  return { alive: 1, set(c) { c = { ...c }; for (const k in c) if (!/^(blink|eye[XY]|jaw|EyeBlink)/.test(k)) c[k] *= this.alive; const o = { ...extra }; for (const k in c) for (const [n, w, s = 1] of CH[k] || (all.has(k) ? [[k, 1]] : [])) { const x = c[k] * s; if (x > 0) o[n] = (o[n] || 0) + x * w; }
    // two things that would tear the lids or lips when added up
    for (const q of ['Left', 'Right']) { const b = cl(o['EyeBlink' + q] || 0, 0, 1); for (const n of ['EyeWide', 'EyeSquint', 'EyeLookDown']) if (o[n + q]) o[n + q] *= 1 - b; }
    for (const m of meshes) for (const n in m.morphTargetDictionary) m.morphTargetInfluences[m.morphTargetDictionary[n]] = cl(o[n] || 0, 0, /^(MouthSmile|EyeWide|MouthFrown|JawOpen)/.test(n) ? (n[5] === 'S' ? 2.5 : 1.8) : 1); },
    /** the face's own 52 shapes directly, on top: { TongueOut: 1, CheekPuff: 0.5 } */ raw: (e) => { extra = e || {}; }, shapes: [...all] };
}

// ---- feelings: the whole person, not just the face. live.set({ mood: [[0, 'calm'], [2, 'afraid', 0.3], [4, 'relief']] })
// face: channels of lib/face.js or the face's own shapes. body: slump (back and neck give way), chin (+ down, - up), up (shoulders to the
// ears), lean (+ towards what is in front, - away), tilt (head to one side), shake (trembling), fists (0…1), breath (0…1), heave (sobbing, laughing).
// clip: recorded movement that goes with it, [man, woman]: motion.actor(m, [{ clip: cast.clipFor('afraid', 'f'), … }])
const B2 = (n, k) => Object.fromEntries(two(n, k).map(([q, w]) => [q, w]));
export const FEEL = {
  calm: { face: {}, body: {}, clip: ['m_idle', 'f_idle'] },
  happy: { face: { smile: 0.9, squint: 0.35, jaw: 0.07, browOut: 0.15, ...B2('MouthUpperUp', 0.12) }, body: { chin: -0.05, up: -0.1 }, clip: ['m_talk', 'f_talk'] },
  laugh: { face: { smile: 1, squint: 0.75, jaw: 0.4, browOut: 0.2, ...B2('MouthUpperUp', 0.35) }, body: { chin: -0.12, heave: 0.8 }, clip: ['m_laugh', 'f_laugh'] },
  proud: { face: { smile: 0.35, squint: 0.2, press: 0.3, ...B2('EyeLookDown', 0.15) }, body: { chin: -0.16, slump: -0.35 }, clip: ['m_talk_sure', 'f_talk_sure'] },
  surprised: { face: { browIn: 0.8, browOut: 1, wide: 0.8, jaw: 0.3 }, body: { lean: -0.25, up: 0.25, chin: -0.04 }, clip: ['m_listen', 'f_listen'] },
  shocked: { face: { browIn: 1, browOut: 1, wide: 1, jaw: 0.75 }, body: { lean: -0.6, up: 0.5, breath: 0.3 }, clip: ['m_nervous', 'f_nervous'] },
  worried: { face: { browIn: 1, browDown: 0.25, smile: -0.4, press: 0.4, squint: 0.1 }, body: { slump: 0.2, chin: 0.05, up: 0.2 }, clip: ['m_nervous', 'f_nervous'] },
  afraid: { face: { browIn: 1, browOut: 0.6, browDown: 0.2, wide: 0.9, jaw: 0.2, stretch: 0.8 }, body: { lean: -0.7, slump: 0.35, up: 0.8, shake: 0.7, fists: 0.45, breath: 0.7 }, clip: ['m_talk_nervous', 'f_talk_nervous'] },
  terrified: { face: { browIn: 1, browOut: 0.9, wide: 1, jaw: 0.75, stretch: 1, upper: 0.3 }, body: { lean: -0.6, slump: 0.6, up: 1, shake: 1, fists: 0.6, breath: 1 }, clip: ['scared', 'scared'] },
  sad: { face: { browIn: 1, smile: -0.8, wide: -0.6, MouthShrugLower: 0.4, ...B2('EyeLookDown', 0.35) }, body: { slump: 0.7, chin: 0.28, up: -0.2 }, clip: ['m_listen_sad', 'f_listen_sad'] },
  crying: { face: { browIn: 1, browDown: 0.45, squint: 0.9, smile: -1, jaw: 0.22, stretch: 0.6, upper: 0.5, ...B2('EyeBlink', 0.45) }, body: { slump: 1, chin: 0.42, up: 0.45, heave: 1, breath: 0.4 }, clip: ['m_touch_face', 'f_listen_sad'] },
  angry: { face: { browDown: 1, squint: 0.4, press: 0.75, smile: -0.3, ...B2('NoseSneer', 0.45) }, body: { lean: 0.35, chin: 0.1, up: 0.25, fists: 0.85, breath: 0.45 }, clip: ['m_angry', 'f_angry'] },
  furious: { face: { browDown: 1, wide: 0.5, jaw: 0.55, stretch: 0.7, upper: 0.9, ...B2('NoseSneer', 1) }, body: { lean: 0.8, up: 0.5, chin: 0.05, shake: 0.25, breath: 0.9 }, clip: ['m_talk_angry', 'f_talk_angry'] },
  disgusted: { face: { browDown: 0.7, squint: 0.65, upper: 0.7, smile: -0.5, ...B2('NoseSneer', 1), MouthLeft: 0.2 }, body: { lean: -0.5, chin: -0.06, tilt: 0.12 }, clip: ['m_listen_no', 'f_listen_no'] },
  doubt: { face: { BrowDownLeft: 0.9, BrowOuterUpRight: 1, EyeSquintLeft: 0.6, MouthLeft: 0.45, press: 0.3, MouthDimpleLeft: 0.6 }, body: { tilt: 0.16, chin: 0.04, lean: -0.15 }, clip: ['m_shrug', 'f_shrug'] },
  thinking: { face: { browDown: 0.4, squint: 0.35, MouthPucker: 0.25, MouthRight: 0.35, ...B2('EyeLookUp', 0.35) }, body: { chin: 0.06, tilt: -0.08 }, clip: ['m_think', 'f_think'] },
  determined: { face: { browDown: 0.75, squint: 0.4, press: 0.6, JawForward: 0.35 }, body: { lean: 0.25, slump: -0.3, chin: 0.06, fists: 0.6 }, clip: ['m_idle', 'f_idle'] },
  tired: { face: { wide: -1, browIn: 0.35, browOut: 0.25, smile: -0.25, jaw: 0.08, ...B2('EyeBlink', 0.3) }, body: { slump: 0.8, chin: 0.2, up: -0.4 }, clip: ['m_yawn', 'f_yawn'] },
  pain: { face: { browDown: 1, browIn: 0.5, squint: 1, stretch: 0.9, upper: 0.7, jaw: 0.15, ...B2('EyeBlink', 0.6) }, body: { slump: 0.8, chin: 0.2, up: 0.7, shake: 0.3, fists: 0.9, breath: 0.6 }, clip: ['m_walk_hurt', 'f_listen_sad'] },
  relief: { face: { smile: 0.4, browIn: 0.5, jaw: 0.14, ...B2('EyeBlink', 0.35) }, body: { slump: 0.3, up: -0.6, chin: -0.06, breath: 0.35 }, clip: ['m_breathe', 'f_idle'] },
};
FEEL.smile = FEEL.happy; FEEL.focus = FEEL.determined; FEEL.effort = { face: { browDown: 0.8, squint: 0.7, stretch: 0.5, jaw: 0.14, upper: 0.5 }, body: { breath: 0.6 }, clip: ['m_run', 'f_run'] };
export const clipFor = (feel, sex) => FEEL[feel].clip[sex === 'f' ? 1 : 0];
const smooth = (u) => { u = cl(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };

let seeds = 0;
export async function person({ who = 'dan', wear, height, without = [], tint, seed = ++seeds, extra = {} } = {}) {
  const headId = LEADS[who] || who, sex = headId[0], bodyId = wear ? `${sex}_${wear}` : headId; const known = (n) => HEADS.includes(n) || MORE.includes(n); if (!known(headId) || !known(bodyId)) throw new Error(`cast: no "${who}" wearing "${wear}" (heads: ${[...HEADS, ...MORE].join(' ')}; or dan, rose)`);
  const [rig, H, B] = await Promise.all([json(sex + '_rig.json'), geometry(headId), geometry(bodyId)]);
  const root = new THREE.Group(), model = new THREE.Group(); root.add(model); root.name = who; const tall = { m: 1.81, f: 1.735, b: 1.434 /* a boy of about nine */ }[sex], size = (height || tall) / tall; model.scale.setScalar(0.01 * size);
  const list = rig.map((b) => { const o = new THREE.Bone(); o.name = b.n; o.position.set(...b.pos); o.quaternion.set(...b.q); return o; }), bones = {}, rest = {}; rig.forEach((b, i) => { (b.p < 0 ? model : list[b.p]).add(list[i]); const n = alias(b.n); bones[n] = list[i]; rest[n] = list[i].quaternion.clone(); }); const restPelvis = bones.pelvis.position.clone();
  model.updateMatrixWorld(true); const im = model.matrixWorld.clone().invert(), skeleton = new THREE.Skeleton(list, list.map((b) => im.clone().multiply(b.matrixWorld).invert()));
  const own = H.parts.find((p) => p.part === 'body')?.skin, faces = [];
  const add = async (p, kind) => { if (without.includes(p.part)) return; const map = p.tex ? (kind === 'cloth' && p.part === 'body' ? await bodyTexture(p, own) : await once('tex:' + p.tex, async () => tex(await image(p.tex)))) : null;
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.9 }); if (tint != null && kind === 'cloth' && p.part === 'body') m.color.set(tint); m.userData.inner = kind === 'head'; if (p.alpha) { m.alphaTest = 0.45; m.side = 2; }
    const o = new THREE.SkinnedMesh(p.geo, m); o.name = kind; o.userData.part = p.part; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (p.morphs.length) { o.morphTargetDictionary = p.dict; o.morphTargetInfluences = p.morphs.map(() => 0); faces.push(o); } model.add(o); o.bind(skeleton, new THREE.Matrix4()); };
  for (const p of H.parts) if (p.part === 'head') await add(p.bare && bodyId !== headId ? { ...p, tex: p.bare } : p, 'head'); else if (HAIR.test(p.part)) await add(p, 'hair');
  for (const p of B.parts) if (p.part !== 'head' && !HAIR.test(p.part)) await add(p, 'cloth');

  // fingertips (the skeleton stops at the last joint)
  for (const s of ['l', 'r']) for (const f of FING) { const b = bones[`${f}_03_${s}`], o = new THREE.Object3D(); o.position.copy(b.position).multiplyScalar(0.92); b.add(o); bones[`${f}_04_leaf_${s}`] = o; rest[`${f}_04_leaf_${s}`] = o.quaternion.clone(); }
  root.updateWorldMatrix(true, true); const chestRest = bones.spine_03.getWorldQuaternion(Q()).invert();
  // ---- fingers: each joint turns about the hand's own cross axis, measured in the rest pose
  root.updateMatrixWorld(true); const P = (n) => bones[n].getWorldPosition(V()), flex = {};
  for (const s of ['l', 'r']) { const al = P('middle_01_' + s).sub(P('hand_' + s)).normalize(), n = V().crossVectors(P('index_01_' + s).sub(P('pinky_01_' + s)), al).multiplyScalar(s === 'r' ? 1 : -1).normalize(), ax = V().crossVectors(al, n).normalize(), across = P('pinky_01_' + s).sub(P('index_01_' + s)).normalize();
    for (const f of FING) for (const j of [1, 2, 3]) { const k = `${f}_0${j}_${s}`, dir = P(j < 3 ? `${f}_0${j + 1}_${s}` : k).sub(P(j < 3 ? k : `${f}_02_${s}`)).normalize(), a = f === 'thumb' ? V().crossVectors(dir, n.clone().multiplyScalar(j === 1 ? 0.9 : 0.35).addScaledVector(across, j === 1 ? 0.5 : 0.9)).normalize() : ax; flex[k] = a.clone().applyQuaternion(bones[k].parent.getWorldQuaternion(Q()).invert()); } }
  const ANG = { thumb: [0.62, 0.55, 0.95], finger: [1.35, 1.72, 1.05] };
  const curlRaw = (s, g) => { for (const f of FING) { const u = typeof g === 'object' ? g[f] ?? (f === 'thumb' ? (g.fingers ?? 0.25) * 0.8 : g.fingers ?? 0.25) : f === 'thumb' ? g * 0.8 : g, A = ANG[f === 'thumb' ? 'thumb' : 'finger']; for (const j of [1, 2, 3]) { const k = `${f}_0${j}_${s}`; bones[k].quaternion.copy(rest[k]).premultiply(Q().setFromAxisAngle(flex[k], u * A[j - 1])); } } };
  let lastT = 0, motion = null; const face = makeFace(faces), life = makeLife({ root, model, bones, face, seed });
  // feelings by name: the face goes to lib/life.js, the body is done here, after the movement and before breath and gaze
  let feel = [[0, 'calm']]; const lifeSet = life.set, live = { set: (o) => { if (o.mood) { feel = o.mood; o = { ...o, mood: o.mood.map(([t, m, d]) => [t, typeof m === 'string' ? (FEEL[m] || FEEL.calm).face : m?.face || m, d ?? 0.35]) }; } lifeSet(o); }, apply: life.apply, get options() { return life.options; }, get mood() { return feel; } };
  const turn = (b, axis, a) => { if (Math.abs(a) < 1e-5) return; b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(Q().setFromAxisAngle(axis, a).multiply(b.getWorldQuaternion(Q())))); b.updateWorldMatrix(false, true); };
  const posture = (t) => { let i = 0; while (i < feel.length - 1 && t >= feel[i + 1][0]) i++; const of = (m) => (typeof m === 'string' ? FEEL[m]?.body : m?.body) || {}, a = of(feel[i][1]), b = i ? of(feel[i - 1][1]) : a, k = i ? smooth((t - feel[i][0]) / ((feel[i][2] ?? 0.35) * 1.6)) : 1, g = (n) => (b[n] || 0) * (1 - k) + (a[n] || 0) * k, ph = seed * 3.1;
    face.alive = 1 + 0.13 * noise(t * 1.7 + ph, 21) + 0.05 * noise(t * 5 + ph, 22); const q = bones.spine_03.getWorldQuaternion(Q()).multiply(chestRest), X = V(1, 0, 0).applyQuaternion(q), Y = V(0, 1, 0).applyQuaternion(q), Z = V(0, 0, 1).applyQuaternion(q);
    const slump = g('slump'), lean = g('lean'), up = g('up'), chin = g('chin'), sh = g('shake'), heave = g('heave'), hv = heave * Math.max(0, Math.sin(t * 13 + ph)) * (0.55 + 0.45 * noise(t * 0.9 + ph, 23)), tr = (n) => sh * noise(t * 17 + ph, n);
    turn(bones.spine_01, X, 0.07 * slump + 0.13 * lean); turn(bones.spine_02, X, 0.1 * slump + 0.05 * hv + 0.004 * tr(1)); turn(bones.spine_03, X, 0.11 * slump - 0.04 * lean + 0.035 * hv); turn(bones.neck_01, X, 0.09 * slump + 0.35 * chin - 0.05 * lean); turn(bones.Head, X, 0.65 * chin - 0.12 * Math.max(0, slump) + 0.03 * hv + 0.007 * tr(2)); turn(bones.Head, Z, g('tilt') + 0.006 * tr(3));
    for (const [s, S] of [['l', 1], ['r', -1]]) { turn(bones['clavicle_' + s], Z, S * (0.17 * up + 0.05 * hv)); turn(bones['clavicle_' + s], Y, -S * 0.12 * slump); turn(bones['upperarm_' + s], Z, -S * 0.15 * Math.max(0, up)); if (sh) { turn(bones['lowerarm_' + s], X, 0.014 * tr(S > 0 ? 4 : 5)); turn(bones['hand_' + s], X, 0.035 * tr(S > 0 ? 6 : 7)); } }
    const f = g('fists'); if (f > 0.02) for (const s of ['l', 'r']) if (!hands.asked(s)) for (const n of FING) for (const j of [1, 2, 3]) { const k2 = `${n}_0${j}_${s}`, A = ANG[n === 'thumb' ? 'thumb' : 'finger'][j - 1]; bones[k2].quaternion.slerp(rest[k2].clone().premultiply(Q().setFromAxisAngle(flex[k2], (n === 'thumb' ? 0.8 : 1) * A)), f); }
    return g('breath'); };
  const hands = makeHands({ bones, seed, curl: curlRaw, restFingers: Object.fromEntries(Object.entries(rest).filter(([k]) => /^(thumb|index|middle|ring|pinky)_/.test(k))) });
  const driven = {}; const curl = (s, g) => { if (hands.asked(s)) curlRaw(s, hands.value(s, lastT, g)); else { hands.value(s, lastT, g); if (!driven[s]) curlRaw(s, g); } };
  const stand = () => { for (const n in rest) bones[n].quaternion.copy(rest[n]); bones.pelvis.position.copy(restPelvis); root.updateWorldMatrix(true, true); const f = V(0, 0, 1).applyQuaternion(root.getWorldQuaternion(Q()));   // no movement given: arms down
    for (const s of ['l', 'r']) { const b = bones['upperarm_' + s], q = Q().setFromAxisAngle(f, (s === 'l' ? -1 : 1) * 0.72); b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q.multiply(b.getWorldQuaternion(Q())))); b.updateWorldMatrix(false, true); } curl('l', 0.24); curl('r', 0.24); };
  const stages = { time: [], before: [], after: [] };   // (lib/act.js, lib/touch.js) time: (t) => seconds the recorded movement lags; before: under feelings, breath and gaze; after: the last word on the bones
  const update = (t) => { lastT = t; driven.l = driven.r = false; if (motion) motion(stages.time.reduce((q, f) => q - f(t), t)); else stand(); for (const f of stages.before) f(t); const br = posture(t), e0 = life.options.effort; if (br > e0) lifeSet({ effort: br }); life.apply(t); if (br > e0) lifeSet({ effort: e0 }); for (const f of stages.after) f(t); };
  root.userData = { castId: { head: headId, body: bodyId }, update, stages, turn, bones, face, live, hands, model, height: tall * size, sex, curl, palmRest: rest,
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
