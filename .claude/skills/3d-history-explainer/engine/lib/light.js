// Light and colour for each kind of scene, with a light meter that looks at the finished picture. New films only (meta.lit). Guide: references/light.md
//   export const meta = light.meta('office_night', { dur: 6, fov: 30, blur: 0.8, shadowSize: 4 });
//   light.set(world, 'office_night', { at: [0, 0, 0], window: [1.5, 1.7, -2.8], lamps: [[2.9, 1.7, -2.2]], from: [-1.6, 2.1, 1.4], people: [a, b] });   // last thing in build()
// Outside: outdoors.make / outdoors.sky first (sky: light.SCENES.sunset.sky[0]); light.set sees that and only measures and grades.
import * as THREE from 'three';
import * as place from './place.js';
import { noise } from './life.js';
import { MOODS } from './mood.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), cl = THREE.MathUtils.clamp, W = (o) => o.getWorldPosition(V());
export const SCENES = await fetch('/engine/assets/lights.json').then((r) => r.json()); delete SCENES._;
const get = (n) => { const S = SCENES[n]; if (!S) throw new Error(`light: no scene "${n}": ${Object.keys(SCENES).join(' ')}`); return S; };

/** the meta of a scene: look, grade and limits of that light. mood: a mood of the film plan (assets/moods.json) for its tint and amount of colour */
export function meta(name, { mood = null, override = {}, ...o } = {}) {
  const S = get(name), room = S.in === 'room', M = mood ? MOODS[mood] : null; if (mood && !M) throw new Error(`light: no mood "${mood}"`); const g = M?.grade || {};
  return { style: room ? 'indoor' : 'day', fov: 32, look: 'flat', soft: true, crisp: true, place: true, lit: true, rim: S.mean[1] < 0.4 ? 0.9 : 0.6, ...(room ? { blur: 0.8, shadowSize: 5 } : { inkFar: 60, blur: 0.45, paper: 0.35, shadowSize: 14 }), ...o,
    override: { ...(room ? { fog: 0 } : { sky: null }), ...override, grade: { tint: g.tint || [1, 1, 1], sat: Math.max(0.55, g.sat ?? 0.68), lift: 0, gamma: 1, gain: 1.03, vig: S.mean[1] < 0.3 ? 0.95 : 0.8, grain: 0.02, ...(override.grade || {}) } } };
}

// ------------------------------------------------------------------ the lamps
// a lamp that gives `E` at the subject, however far away it stands
function spot(world, from, to, [color, E], { angle = 0.7, soft = 0.8, shadow = false, reach = 0 } = {}) {
  const a = V(...from), b = V(...to), d = a.distanceTo(b), l = new THREE.SpotLight(color, E * d ** 1.2, reach || d * 3.2, angle, soft, 1.2); l.userData.raw = true; l.position.copy(a); l.target.position.copy(b); l.userData.E = l.intensity;
  if (shadow) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0008; l.shadow.normalBias = 0.02; l.shadow.radius = 4; l.shadow.camera.near = 0.1; } world.scene.add(l, l.target); return l;
}
/** sets the lamps and starts the meter. at: the middle of the action (feet). from: where the main light stands (window or lamp); without it the window, else the first lamp, else up at the left
 *  lamps: lamps one can see [x, y, z] (they glow, they light little). wall: a place on the back wall that gets some light. power: factors { key, fill, back }. free: [[t0, t1]] no correction (lights go out, a bomb)
 *  fresh: true takes away the lamps the scene had before
 *  people: who is measured (default: everybody whose face can be seen; not masked people, nor person.userData.noFace = true). face, mean: other goals than those of the list */
export function set(world, name, { at = [0, 0, 0], from = null, window: win = null, lamps = [], wall = null, sun = null, north = 0, power = {}, free = [], people = null, face = null, mean = null, exposure = 1, meter = true, fresh = false, k = {} } = {}) {
  if (!world.lit) throw new Error('light: the scene needs light.meta(…) (or lit: true in its meta)');
  const S = { ...get(name) }, P = { key: 1, fill: 1, back: 1, lamp: 1, wall: 1, ...power }, u = world.grade.uniforms, moving = [], c = V(...at), head = [c.x, c.y + 1.45, c.z]; if (face) S.face = face; if (![S.face].flat().every(Number.isFinite)) throw new Error('light.set: face is a number or [from, to]'); if (mean) S.mean = mean;
  u.satCap.value = S.sat; u.shade.value.set(...S.shade); u.high.value.set(...S.high); u.toe.value = S.toe || 0; world.tone.skinHue.value = S.hue;
  const lit = !!world.hemi.userData.raw && S.in !== 'room';      // the sky has been set already (lib/outdoors.js)
  let main = null;
  if (fresh) { const L = []; world.scene.traverse((o) => { if ((o.isPointLight || o.isSpotLight) && o.name !== 'face lamp') L.push(o); }); L.forEach((o) => { (o.parent?.isGroup && o.parent.children.length < 4 && !o.parent.name ? o.parent : o).removeFromParent(); }); }
  if (S.in === 'room') {
    main = from || (win && S.key && !S.above ? win : null) || lamps[0] || [c.x - 1.6, c.y + 2.3, c.z + 1.6];
    world.key.intensity = 0; world.key.castShadow = false; world.hemi.color.set(S.fill[0]); world.hemi.groundColor.set(S.fill[1]); world.hemi.intensity = S.fill[2] * P.fill; world.hemi.userData.raw = true;
    const K = spot(world, main, S.above ? [c.x, c.y + 0.8, c.z] : head, [S.key[0], S.key[1] * P.key], { angle: S.above ? 1.1 : 1.2, soft: 0.9, shadow: true }); moving.push([K, S.flicker || 0]);
    const d = V(...main).sub(V(...head)).setY(0); if (d.length() < 0.3) d.set(-0.6, 0, 0.8); d.normalize(); if (P.back) spot(world, [c.x - d.x * 2.2, c.y + 2.35, c.z - Math.abs(d.z) * 1.4 - 0.7], head, [S.back[0], S.back[1] * P.back], { angle: 0.8 });
    if (S.bounce) { const b = new THREE.PointLight(S.bounce[0], S.bounce[1] * P.fill, 3.2, 0.9); b.userData.raw = true; b.position.set(c.x, c.y + 0.7, c.z); world.scene.add(b); }      // paper throws light up into the faces
    if (wall) { const f = V(...wall).lerp(V(...head), 0.55); spot(world, [f.x, f.y + 0.7, f.z], wall, [S.wall[0], S.wall[1] * P.wall], { angle: 0.75, soft: 1 }); }
  } else { if (!lit) place.light(world, S.lights, { sun: sun || { az: 140, el: 35 }, north }); if (from) { main = from; moving.push([spot(world, from, head, [S.lamp?.[0] || '#ffc37a', (S.lamp?.[1] || 1) * 1.6 * P.key], { angle: 0.95, shadow: true }), S.flicker || 0]); } }
  for (const l of lamps) { const o = place.lamp(l, { color: S.lamp?.[0] || '#ffc37a', power: 1.6 * (S.lamp?.[1] ?? 0.8) * P.lamp, reach: 4.5, halo: 0.5, air: 0.4, shadow: false }); o.name = 'lamp'; world.scene.add(o); if (S.flicker) o.userData.update = (t) => o.userData.set(1 + S.flicker * noise(t * 7, 3)); }
  world.renderer.toneMappingExposure = S.exp * exposure; world.tone.surfMax.value = (S.paper || 0.95) / (S.exp * exposure); if (S.flicker) { const o = new THREE.Object3D(); o.userData.update = (t) => { for (const [l, f] of moving) l.intensity = l.userData.E * (1 + f * (noise(t * 5, 51) * 0.6 + noise(t * 13, 52) * 0.4)); }; world.scene.add(o); }
  const M = makeMeter(world, S, { main, people, free, exposure, k }); if (meter) M.on(); return (world.light = { scene: S, name, main, meter: M, report: M.report });
}

// ------------------------------------------------------------------ the meter
const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360; const g2 = cv.getContext('2d', { willReadFrequently: true });
const headAt = (m) => { const U = m.userData, q = U.bones.Head.getWorldQuaternion(Q()).multiply(U.headRest || Q()), h = (U.height || 1.8) / 1.8, z = V(0, 0, 1).applyQuaternion(q), y = V(0, 1, 0).applyQuaternion(q); return { p: W(U.bones.Head).addScaledVector(y, 0.045 * h).addScaledVector(z, 0.085 * h), z, y, x: V(1, 0, 0).applyQuaternion(q), h }; };
/** how light the skin itself is: 1 for a light one. A dark face is meant to be darker in the picture, not lifted to grey */
const skins = new WeakMap(); export function skin(m) {
  if (skins.has(m)) return skins.get(m); let o = null; m.traverse((q) => { if (!o && q.isMesh && q.name === 'head') o = q; }); let k = 1; const mt = o && [o.material].flat()[0];
  if (mt?.map?.image && o.geometry.attributes.uv) { // the front of the face only: no hair, no neck
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }), G = o.geometry, P = G.attributes.position, U = G.attributes.uv, L = []; g.drawImage(mt.map.image, 0, 0, 256, 256); const d = g.getImageData(0, 0, 256, 256).data; let zm = -1e9; for (let i = 0; i < P.count; i++) zm = Math.max(zm, P.getZ(i));
    for (let i = 0; i < P.count; i++) if (P.getZ(i) > zm - 0.055 && Math.abs(P.getX(i)) < 0.055) { const u = ((U.getX(i) % 1) + 1) % 1, v = ((U.getY(i) % 1) + 1) % 1, y = mt.map.flipY ? 1 - v : v, k2 = ((Math.min(255, y * 256 | 0)) * 256 + Math.min(255, u * 256 | 0)) * 4; L.push((0.3 * d[k2] + 0.55 * d[k2 + 1] + 0.15 * d[k2 + 2]) / 255); } L.sort((a, b) => a - b); const t = L[Math.floor(L.length * 0.6)] ?? 0.6; m.userData.tone = t; k = cl((t / 0.62) ** 0.75, 0.5, 1.06); }
  if (mt) skins.set(m, k); return k;
}
const people_ = (scene) => { const L = []; scene.traverse((o) => { if (o.userData.bones?.Head && o.userData.update && !o.userData.crowd && !o.userData.character?.mask && !o.userData.noFace) L.push(o); }); return L; };
const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
/** looks at the picture that was just drawn: brightness of each face, of the whole, black, burnt, colour */
export function measure(world, who = null) {
  const { camera, scene, renderer } = world; g2.drawImage(renderer.domElement, 0, 0, 640, 360); const D = g2.getImageData(0, 0, 640, 360).data, lum = (i) => (0.2126 * D[i] + 0.7152 * D[i + 1] + 0.0722 * D[i + 2]) / 255, cam = W(camera), F = [], L = (who || people_(scene)).filter(shown), H = L.map(headAt);
  L.forEach((m, n) => { const { p, z, x, y, h } = H[n], to = cam.clone().sub(p), d = to.length(); to.divideScalar(d); const f = z.dot(to); if (f < 0.12) return; const s = p.clone().project(camera); if (s.z > 1 || Math.abs(s.x) > 0.97 || Math.abs(s.y) > 0.97) return; const r = 0.058 * h / d / Math.tan(camera.fov * Math.PI / 360) * 180; if (r < 2.2) return;
    if (H.some((q, j) => { if (j === n) return false; const a = q.p.clone().sub(cam), b = a.dot(to) * -1; return b > 0 && b < d - 0.25 && a.addScaledVector(to, b).length() < 0.13; })) return;   // somebody stands in front
    const B = m.userData.bones, over = ['l', 'r'].some((q) => ['hand_' + q, 'middle_02_' + q].some((b) => { if (!B[b]) return false; const a = W(B[b]).sub(p), k2 = a.dot(to); return k2 > -0.02 && k2 < 0.5 && a.addScaledVector(to, -k2).length() < 0.12; }));   // a hand or a glass before the face
    const cx = (s.x + 1) * 320, cy = (1 - s.y) * 180, A = []; for (let j = -Math.ceil(r); j <= r; j += Math.max(1, r / 9)) for (let i = -Math.ceil(r * 0.8); i <= r * 0.8; i += Math.max(1, r / 9)) { if ((i / 0.8) ** 2 + j * j > r * r) continue; const X = Math.round(cx + i), Y = Math.round(cy + j); if (X < 0 || Y < 0 || X > 639 || Y > 359) continue; A.push(lum((Y * 640 + X) * 4)); }
    if (A.length < 6) return; A.sort((a, b) => a - b); const at = (q) => A[Math.min(A.length - 1, Math.floor(A.length * q))]; F.push({ man: m, name: m.name || 'person', v: at(0.6), dark: at(0.2), high: at(0.9), over, r, skin: skin(m) }); });
  let sum = 0, black = 0, white = 0, sat = 0, n = 0; const hist = new Uint32Array(64); for (let i = 0; i < D.length; i += 16) { const l = lum(i); sum += l; hist[Math.min(63, l * 64 | 0)]++; if (l < 0.045) black++; if (l > 0.955) white++; const a = Math.max(D[i], D[i + 1], D[i + 2]), b = Math.min(D[i], D[i + 1], D[i + 2]); if (a > 30) sat += (a - b) / a; n++; }
  const pc = (q) => { let s = 0; for (let i = 0; i < 64; i++) { s += hist[i]; if (s >= n * q) return (i + 0.5) / 64; } return 1; }; F.sort((a, b) => b.r - a.r);
  return { faces: F, mean: sum / n, black: black / n, white: white / n, sat: sat / n, low: pc(0.04), high: pc(0.96) };
}
/** how bright this face should be. face: one number, or a range [from, to] inside which it is left alone */
const wanted = (face, f, k = 1) => (Array.isArray(face) ? cl(f.v, face[0] * f.skin * k, face[1] * f.skin * k) : face * f.skin * k);
/** what a viewer would complain about. S: a scene of the list */
export function judge(m, S) {
  const n = [], T = S || { face: 0.48, mean: [0.12, 0.6], sat: 0.6 }, big = m.faces.filter((f) => f.r > 5 && !f.over); for (const f of big) { const w = wanted(T.face, f); if (f.v < w * 0.72) n.push(`${f.name}: face too dark (${f.v.toFixed(2)}, wanted ${w.toFixed(2)})`); else if (f.v > Math.max(w * 1.4, w + 0.14)) n.push(`${f.name}: face too bright (${f.v.toFixed(2)}, wanted ${w.toFixed(2)})`); }
  if (m.mean < T.mean[0] * 0.85) n.push('the whole picture is too dark'); if (m.mean > T.mean[1] * 1.15) n.push('the whole picture is too bright'); if (m.black > (T.mean[1] < 0.3 ? 0.45 : 0.25)) n.push(`${Math.round(m.black * 100)}% is black: phones show nothing there`); if (m.white > 0.1) n.push(`${Math.round(m.white * 100)}% is burnt out`); if (m.sat > T.sat + 0.04) n.push('colours too strong'); if (m.high - m.low < 0.3) n.push('flat: no real dark or bright'); return n;
}
function makeMeter(world, S, { main, people, free, exposure, k: K }) {
  const { scene, camera, renderer, tone } = world, N = 3, draw = world.render.bind(world), base = S.exp * exposure, ST = new Map(), cap0 = tone.skinMax.value || 0.3; const hemi0 = world.hemi.intensity; let shot = null, exp = 1, fill = 1, last = -9;
  // three small lamps, one for each of the nearest faces. They stand on the side of the main light, so nobody asks where the light comes from
  const L = Array.from({ length: N }, () => { const l = new THREE.SpotLight(0xffffff, 0, 3.2, 0.36, 1, 0.4); l.userData.raw = true; l.castShadow = false; l.name = 'face lamp'; const T = new THREE.Object3D(); l.target = T; scene.add(l, T); return l; }), used = new Map(), warm = new THREE.Color(S.key?.[0] || (S.lamp && main ? S.lamp[0] : '#ffffff')).lerp(new THREE.Color(1, 1, 1), 0.55);
  const lampFor = (m) => { if (!used.has(m)) { const f = L.find((l) => ![...used.values()].includes(l)); if (!f) return null; f.color.copy(warm); used.set(m, f); } return used.get(m); }, state = (m) => { if (!ST.has(m)) ST.set(m, { k: 0, side: null }); return ST.get(m); };
  const aim = (m) => { const l = used.get(m), s = state(m), H = headAt(m); if (!l) return; if (!s.side) { const src = main ? V(...main).sub(H.p) : world.key.position.clone().sub(world.key.target.position), side = Math.sign(src.dot(H.x)) || 1, f = H.z.clone().setY(0).normalize(), r = H.x.clone().setY(0).normalize(), c = W(camera).sub(H.p).setY(0).normalize(); s.side = f.multiplyScalar(0.75).add(c.multiplyScalar(0.35)).addScaledVector(r, 0.65 * side).normalize().multiplyScalar(1.25).setY(0.5); } l.position.copy(H.p).add(s.side); l.target.position.copy(H.p); l.target.updateMatrixWorld(); l.intensity = s.k; };
  const apply = () => { renderer.toneMappingExposure = base * exp; tone.surfMax.value = (S.paper || 0.95) / (base * exp); }, isFree = (t) => free.some(([a, b]) => t >= a && t <= b), goal = (f) => wanted(S.face, f, K[f.name] ?? 1);
  const gains = (m, v) => m.traverse((o) => { if (o.isMesh) for (const q of [o.material].flat()) if (q?.userData?.skinGain) q.userData.skinGain.value = v; });      // the whole skin of one person, hands too
  const cap = () => { tone.skinMax.value = cap0 * 1.15 / Math.max(0.5, base * exp / 1.05); world.hemi.intensity = hemi0 * fill; for (const [m, s] of ST) gains(m, s.g ?? 1); };
  const correct = (m, speed) => { let off = 0; const F = m.faces.filter((f) => f.r > 3.5 && !f.over).slice(0, N); for (const f of F) { const w = goal(f), s = state(f.man), e = (w / Math.max(0.02, f.v)) ** 2.1; if (Math.abs(f.v / w - 1) < (speed < 1 ? 0.14 : 0.07)) continue; off = Math.max(off, Math.abs(f.v / w - 1));
      s.g ??= 1; if (e > 1) { if (s.g < 1) s.g = Math.min(1, s.g * (1 + (Math.min(e, 1.8) - 1) * speed)); else if (s.k < 1.8 && lampFor(f.man)) s.k = Math.min(1.8, s.k + cl((e - 1) * (0.25 + s.k * 0.6), 0, 0.8) * speed); if (s.g >= 1 && (s.k > 0.5 || !used.has(f.man))) s.g = Math.min(1.7, s.g * (1 + (Math.min(e, 1.7) - 1) * speed)); }
      else if (s.g > 1) s.g = Math.max(1, s.g * (1 - (1 - Math.max(e, 0.5)) * speed)); else if (s.k > 0.02) s.k = Math.max(0, s.k * (1 - (1 - Math.max(e, 0.35)) * speed) - 0.01 * speed); else { s.k = 0; s.g = Math.max(0.72, s.g * (1 - (1 - Math.max(e, 0.5)) * 0.9 * speed)); } } return off; };
  const go = (t) => { for (const m of used.keys()) aim(m); cap(); apply(); draw(t); };
  function render(t) {
    const now = (camera.userData.shots || []).filter((q) => q.at <= t + 1e-6).at(-1)?.at ?? 0, cut = now !== shot || t < last || t - last > 0.3; last = t;
    if (cut && !isFree(t)) { shot = now; used.clear(); ST.clear(); for (const l of L) l.intensity = 0; exp = fill = 1; go(t);
      for (let i = 0; i < 9; i++) { const m = measure(world, people); let off = 0; if (m.black > (S.black ?? 0.2) && fill < 3.6) { fill = Math.min(3.6, fill * (1 + cl(m.black - (S.black ?? 0.2), 0.08, 0.5) * 1.6)); off = 1; } if (m.mean < S.mean[0] || m.mean > S.mean[1]) { const w = m.mean < S.mean[0] ? S.mean[0] * 1.06 : S.mean[1] * 0.95, e = (w / Math.max(0.01, m.mean)) ** 1.5; exp = cl(exp * cl(e, 0.6, 1.7), 0.5, 1.9); off = 1; } off = Math.max(off, correct(m, 1)); if (!off) break; go(t); }
      return; }
    go(t); if (!isFree(t)) correct(measure(world, people), 0.05);      // while the shot runs: slowly, like an eye that gets used to it
  }
  return { on: () => { world.render = render; }, off: () => { world.render = draw; }, report: () => ({ exposure: +exp.toFixed(2), fill: +fill.toFixed(2), faces: [...ST].map(([m, s]) => [m.name, +s.k.toFixed(2), +(s.g ?? 1).toFixed(2)]) }) };
}
