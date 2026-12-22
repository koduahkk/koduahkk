// Shared pieces for "The Hunt for Bin Laden".
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import * as found from '/engine/lib/found.js';
export const DIR = '/home/user/koduahkk/videos/bin-laden-raid/assets';
export const M = (n) => `${DIR}/models/${n}/scene.gltf`;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rnd = (seed) => { let s = seed * 7919 + 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
export const box = (w, h, d, color, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.8 })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
export const glow = (color, s = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 8), new THREE.MeshBasicMaterial({ color })); m.userData.keepMaterial = true; return m; };
export const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
export const matte = (g, gain = 1) => { g.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { m.metalness = 0; m.roughness = 0.75; m.side = THREE.DoubleSide; if (gain !== 1) m.color.multiplyScalar(gain); } }); return g; };
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { redraw: (k) => { q.clearRect(0, 0, w, h); draw(q, w, h, k); t.needsUpdate = true; } }; t.userData.redraw(0); return t; }
export function seat(m, y = 0.44) { m.updateMatrixWorld(true); const p = V(0, 0, 0); (m.userData.bones.pelvis || Object.values(m.userData.bones)[0]).getWorldPosition(p); m.position.y += y + 0.12 - p.y; return m; }
export function curtain(world) { const m = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); m.userData.keepMaterial = true; m.renderOrder = 1000; m.position.z = -1; world.camera.add(m); world.scene.add(world.camera); return (k) => { m.material.opacity = clamp(k, 0, 1); m.visible = k > 0.001; }; }
export function secretPage(seed, { bars = 0.6, words = [], stamp } = {}) { return canvasTex(700, 940, (q, w, h) => { const R = rnd(seed); q.fillStyle = '#efe9d9'; q.fillRect(0, 0, w, h); q.fillStyle = '#23211e'; for (let y = 90; y < 860; y += 34) { let x = 60; const end = R() < 0.16 ? 330 : 640; while (x < end) { const l = 24 + R() * 86; q.fillStyle = '#55514a'; q.fillRect(x, y + 7, Math.min(l, end - x), 10); x += l + 12; } if (R() < bars) { q.fillStyle = '#0b0b0b'; const a = 55 + R() * 160; q.fillRect(a, y - 4, 200 + R() * (380 - a * 0.8), 31); } } if (stamp) { q.save(); q.translate(w / 2, 480); q.rotate(-0.16); q.strokeStyle = q.fillStyle = '#c21d14'; q.lineWidth = 12; q.font = '700 110px Oswald, sans-serif'; q.textAlign = 'center'; const sw = q.measureText(stamp).width / 2 + 36; q.fillStyle = 'rgba(239,233,217,0.86)'; q.fillRect(-sw, -92, sw * 2, 150); q.strokeRect(-sw, -92, sw * 2, 150); q.fillStyle = '#c21d14'; q.fillText(stamp, 0, 24); q.restore(); } q.textAlign = 'left'; for (const [s, x, y, z] of words) { q.font = `700 ${z}px Oswald, sans-serif`; q.fillStyle = '#efe9d9'; q.fillRect(x - 14, y - z, q.measureText(s).width + 28, z * 1.3); q.fillStyle = '#1b1917'; q.fillText(s, x, y); } }); }
export function counter(world, text, { a = 0, b = 1e9, plate = false } = {}) {
  const c = document.createElement('canvas'); c.width = 1100; c.height = 220; const q = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const cam = world.camera, d = 2, m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.userData.keepMaterial = true; m.renderOrder = 999;
  world.scene.add(cam); cam.add(m);
  m.userData.update = (t) => { const h = 2 * d * Math.tan(cam.fov * Math.PI / 360), w = h * cam.aspect, W = w * 0.42; m.scale.setScalar(W); m.position.set(w / 2 - W / 2 - w * 0.04, -h / 2 + W * 0.1 + h * 0.055, -d);
    const o = THREE.MathUtils.clamp((t - a) / 0.3, 0, 1) * THREE.MathUtils.clamp((b - t) / 0.3, 0, 1); m.material.opacity = o; const [v, u] = text(t);
    q.clearRect(0, 0, 1100, 220); q.textBaseline = 'alphabetic'; q.textAlign = 'right'; q.shadowColor = 'rgba(0,0,0,0.8)'; if (plate) { q.shadowBlur = 0; q.fillStyle = 'rgba(8,12,16,0.78)'; q.font = '700 170px Oswald'; const w1 = q.measureText(v).width; q.font = '500 62px Oswald'; q.fillRect(1100 - (w1 + q.measureText(u).width + 70), 20, 1100, 200); } q.shadowBlur = 14; q.fillStyle = '#e6e6e6'; q.font = '500 62px Oswald'; q.fillText(u, 1085, 190); const uw = q.measureText(u).width; q.fillStyle = '#fff'; q.font = '700 170px Oswald'; q.fillText(v, 1085 - uw - 24, 190); tex.needsUpdate = true; };
  return m;
}
const lighten = (o, k, metal = 0.15) => o.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { m.metalness = metal; m.roughness = 0.6; m.color && m.color.multiplyScalar(k); } });

/** re-parent `mesh` under a pivot at its vertex centroid (the hub), so it can spin about its own centre */
function hubPivot(mesh) {
  mesh.updateWorldMatrix(true, false);
  const p = mesh.geometry.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) c.add(v.fromBufferAttribute(p, i));
  c.divideScalar(p.count).applyMatrix4(mesh.matrixWorld);
  const parent = mesh.parent, piv = new THREE.Group();
  parent.worldToLocal(piv.position.copy(c)); parent.add(piv); piv.attach(mesh);
  return piv;
}

/** Black Hawk (UH-60M low poly, Sketchfab CC BY). Nose +z, skids at y=0, ~length m long including rotors.
 *  userData.spin(t) turns the rotors; userData.rotorBlur toggles a faint disc for motion. */
export async function blackhawk({ length = 19, bright = 2.6 } = {}) {
  const h = await found.model(M('blackhawk'), { length });
  lighten(h, bright);
  h.updateMatrixWorld(true);
  let main, tail;
  h.traverse((o) => { if (o.isMesh && /main.rotor/i.test(o.parent.name)) main = o; if (o.isMesh && /TAIL.ROTOR/i.test(o.parent.name)) tail = o; });
  const mp = hubPivot(main), tp = hubPivot(tail);
  // spin about the true vertical (main) and the true side axis (tail), whatever way the found model's own axes point
  const g = new THREE.Group(); g.add(h); g.updateMatrixWorld(true); const ax = (p, v) => v.applyQuaternion(p.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize(), am = ax(mp, V(0, 1, 0)), at = ax(tp, V(1, 0, 0));
  g.userData.spin = (t) => { mp.quaternion.setFromAxisAngle(am, t * 26); tp.quaternion.setFromAxisAngle(at, t * 60); };
  return g;
}

/** Chinook (Boeing CH-47, Sketchfab CC BY). */
export async function chinook({ length = 30, bright = 2.0 } = {}) {
  const h = await found.model(M('chinook'), { length });
  lighten(h, bright);
  const g = new THREE.Group(); g.add(h); g.userData.spin = () => {};
  return g;
}

/** The Abbottabad compound (Sketchfab CC BY, "Osama bin laden House/compound"), ~length m along its long side.
 *  Toned down for night (the model's plaster is near white). */
export async function compound({ length = 62, k = 0.72 } = {}) {
  const c = await found.model(M('compound'), { length });
  c.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { m.metalness = 0; m.color && m.color.multiplyScalar(k); } });
  dry(c); return c;
}
/** dry, dusty earth: the ground round the house, by day (EARTH) and inside its walls (YARD) */
export const EARTH = 0xc79c78, YARD = 0xbfa377;
/** stones scattered on open desert ground */
export const stones = (scene, { n = 700, area = [[-200, 200], [-200, 150]], seed = 21, avoid = (x, z) => x > -42 && x < 40 && z > -20 && z < 21 } = {}) => { const R = rnd(seed), im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xa88560, roughness: 1 }), n), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(); for (let i = 0; i < n; i++) { let x, z; do { x = lerp(area[0][0], area[0][1], R()); z = lerp(area[1][0], area[1][1], R()); } while (avoid(x, z)); const s = 0.12 + Math.pow(R(), 3) * 0.6; q.setFromEuler(new THREE.Euler(R() * 3, R() * 6, R() * 3)); im.setMatrixAt(i, M4.compose(V(x, s * 0.25, z), q, V(s * 1.3, s * 0.7, s))); } im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im; };
/** the found compound comes with a lawn: turn every grass surface into bare earth */
const dry = (o) => o.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) if (/grass/i.test(m.name)) { m.map = null; m.color.set(YARD); m.needsUpdate = true; } });

/** a range of the found snowy mountain, tiled with seeded scale/rotation in a ring of [r0,r1] m around the origin */
export async function range({ count = 14, r = [500, 1800], size = [700, 1300], seed = 3, k = 0.8, skip } = {}) {
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const base = await found.model(M('mountain'), { length: 1 });
  base.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { m.metalness = 0; m.color && m.color.multiplyScalar(k); } });
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rnd() * 0.4, d = r[0] + rnd() * (r[1] - r[0]);
    if (skip && skip(a)) continue;
    const m = base.clone(); const sc = size[0] + rnd() * (size[1] - size[0]);
    m.scale.set(sc, sc * (0.7 + rnd() * 0.6), sc); m.rotation.y = rnd() * 6.28;
    m.position.set(Math.cos(a) * d, -sc * 0.04, Math.sin(a) * d); g.add(m);
  }
  return g;
}

/** a thin unlit glow (for lamps, windows, beacons) */

/** the town around the compound: found flat-roofed houses (Sketchfab CC BY "Desert Mud Concrete House Lowpoly") on
 *  a rough street grid, yaw in quarter turns, skipping cells where avoid(x,z) is true. */
export async function town({ area = [[-220, 220], [-220, 220]], cell = 22, h = [5, 9], seed = 4, avoid = null, k = 0.75 } = {}) {
  const src = await found.model(M('town'), { height: 1 });
  src.updateMatrixWorld(true);
  const vars = [];
  src.traverse((o) => { if (!o.isMesh) return;
    for (const m of [].concat(o.material)) { m.metalness = 0; m.color && m.color.multiplyScalar(k); }
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld); g.computeBoundingBox();
    const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3()); g.translate(-c.x, -bb.min.y, -c.z);
    vars.push({ g, m: o.material, hh: bb.max.y - bb.min.y }); });
  let s = seed * 7919 + 1; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out = new THREE.Group();
  for (let x = area[0][0]; x <= area[0][1]; x += cell) for (let z = area[1][0]; z <= area[1][1]; z += cell) {
    for (const [dx, dz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
      const px = x + dx * cell + (R() - 0.5) * 2, pz = z + dz * cell + (R() - 0.5) * 2;
      if (R() < 0.4 || (avoid && avoid(px, pz))) continue;
      const v = vars[Math.floor(R() * vars.length)], H = h[0] + R() * (h[1] - h[0]);
      const m = new THREE.Mesh(v.g, v.m); m.scale.setScalar(H / v.hh); m.position.set(px, 0, pz); m.rotation.y = Math.floor(R() * 4) * Math.PI / 2; m.castShadow = m.receiveShadow = true; out.add(m);
    }
  }
  return out;
}

/** ground with a found Poly Haven texture (CC0), darkened by k */
export async function texGround(name, { size = 800, repeat = 120, k = 0.6, y = 0 } = {}) {
  const map = await found.surface(DIR + '/tex/' + name, { repeat });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size, Math.ceil(size / 25), Math.ceil(size / 25)), new THREE.MeshStandardMaterial({ map, color: new THREE.Color(k, k, k), roughness: 1 }));
  g.rotation.x = -Math.PI / 2; g.position.y = y; g.receiveShadow = true; return g;
}

/* ---------------------------------------------------------------- sets for part 1 */
export const mesh = (geo, color) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.85 })); m.castShadow = m.receiveShadow = true; return m; };
export const flat = (geo, color, o = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, ...o })); m.userData.keepMaterial = true; return m; };
export const loadTex = async (p) => { const t = await new THREE.TextureLoader().loadAsync(p); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/** Abbottabad asleep: found houses on a grid, trees, a few lamps, mountains round it. avoid(x, z) keeps ground free */
export async function sleepingTown(scene, { avoid = () => false, area = [[-230, 230], [-260, 160]], k = 0.55, lamps = 60, seed = 4, trees = 70, mountains = true, mk = 0.42 } = {}) {
  scene.add(await texGround('dirt/brown_mud_dry_diff_1k.jpg', { k: 0.5, size: 5000, repeat: 700 }));
  scene.add(await town({ area, cell: 24, h: [4, 8], seed, avoid, k }));
  scene.add(await found.forest(M('pines3'), { count: trees, area, h: [6, 11], seed: 7, tint: 0x4f7488, avoid }));
  const R = rnd(seed + 9), pts = []; for (let i = 0; i < lamps; i++) { const x = lerp(area[0][0], area[0][1], R()), z = lerp(area[1][0], area[1][1], R()); if (avoid(x, z)) continue; const g = glow([0xffc070, 0xffb050, 0xffd898][i % 3], 0.42); g.position.set(x, 3 + R() * 3, z); scene.add(g); pts.push(g); }
  if (mountains) scene.add(await range({ count: 22, r: [650, 1500], size: [560, 1050], seed: 13, k: mk }));
  return pts;
}
/** a seated person at rest height, typing hands */
export const typing = (humans, t = 0, spd = 9) => { const a = Math.sin(t * spd) * 0.05, b = Math.sin(t * spd * 1.3 + 1) * 0.05; return { ...humans.POSES.sit, spine: [0, 1, 0.16], neck: [0, 1, 0.16], upperarm_l: [0.12, -0.86, 0.5], lowerarm_l: [-0.12, -0.06 + a, 1], hand_l: [-0.05, -0.2 + a, 1], upperarm_r: [-0.12, -0.86, 0.5], lowerarm_r: [0.12, -0.06 + b, 1], hand_r: [0.05, -0.2 + b, 1], grip: 0.35 }; };
/** the white Suzuki (found scan): its ground patch cut away, plate painted out; nose +x, rear at -x; rhino picture on the spare wheel */
export async function suzuki({ rhino = true, gain = 1 } = {}) {
  const m = matte(await found.model(M('jimny'), { length: 4.32, yaw: Math.PI }), gain), g = new THREE.Group(); m.position.y -= 0.53; g.add(m); // the scan's ground lies 0.53 m up, and its own street is longer than the car
  m.updateMatrixWorld(true); const v = V(0, 0, 0);
  m.traverse((o) => { if (!o.isMesh) return; const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), p = geo.attributes.position, keep = []; for (let i = 0; i < p.count; i += 3) { let hi = -9; const w = []; for (let j = 0; j < 3; j++) { v.fromBufferAttribute(p, i + j).applyMatrix4(o.matrixWorld); hi = Math.max(hi, v.y); w.push(v.clone()); } const n = w[1].sub(w[0]).cross(w[2].sub(w[0])).normalize(); if (hi > 0.05 && !(hi < 0.24 && Math.abs(n.y) > 0.55)) keep.push(i, i + 1, i + 2); } geo.setIndex(keep); o.geometry = geo; o.frustumCulled = false; });
  g.userData.body = m;
  if (rhino) { const im = await new THREE.ImageLoader().loadAsync('/fs' + DIR + '/img/rhino.png'); const tx = canvasTex(700, 700, (q, w) => { q.fillStyle = '#f3f1ea'; q.fillRect(0, 0, w, w); q.strokeStyle = '#1b1c1f'; q.lineWidth = 22; q.beginPath(); q.arc(w / 2, w / 2, w * 0.46, 0, 7); q.stroke(); const W = w * 0.76, H = W * im.height / im.width; q.drawImage(im, (w - W) / 2, (w - H) / 2 + 8, W, H); });
    g.userData.cover = tx; }
  return g;
}

/** a soldier in a proper field uniform: camouflage jacket and trousers, covered helmet with chin strap, plate carrier with straps and pouches, gloves, knee pads, flag patch */
let CAMO; const camoTex = () => CAMO ||= (() => { const R = rnd(77), t = canvasTex(1024, 1024, (q, w) => { q.fillStyle = '#8f8a63'; q.fillRect(0, 0, w, w); for (const [col, n, s] of [['#5c6b3c', 46, 74], ['#6b5233', 34, 58], ['#24281d', 30, 36]]) { q.fillStyle = col; for (let i = 0; i < n; i++) { const x = R() * w, y = R() * w, bl = []; for (let k = 0; k < 7; k++) bl.push([(R() - 0.5) * s * 2.6, (R() - 0.5) * s * 1.1, s * (0.3 + R() * 0.45)]); for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) for (const [a, b, r] of bl) { q.beginPath(); q.ellipse(x + a + ox, y + b + oy, r * 1.35, r * 0.72, 0.3, 0, 7); q.fill(); } } } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.keep = true; return t; })();
const camoUV = (geo, k) => { const p = geo.attributes.position, uv = new Float32Array(p.count * 2); geo.computeBoundingBox(); for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) + p.getZ(i) * 0.8) * k; uv[i * 2 + 1] = (p.getY(i) + p.getZ(i) * 0.25) * k; } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); };
export async function soldier(humans, o = {}) {
  const pose = o.pose || 'stand', m = await humans.human({ body: 'man', outfit: 'operator', clothes: [['shirt', { color: 0xffffff }], ['trousers', { color: 0xffffff }]], hair: 'cropped', shoes: 0x6a5f48, ...o }), B = m.userData.bones, std = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }), tan = std(0x86795a), web = std(0x4f5138), dk = std(0x24261f), glove = std(0x35362c), camo = new THREE.MeshStandardMaterial({ map: camoTex(), roughness: 0.95, side: THREE.DoubleSide });
  m.traverse((n) => { if (!n.isMesh || Array.isArray(n.material)) return; if (/^(arm|fist|wrist|hand)_/.test(n.name)) n.material = glove; else if (n.material.color?.getHex() === 0xffffff && (n.userData.shell || (!n.material.map && !n.material.vertexColors))) { if (n.userData.shell) { n.geometry = n.geometry.clone(); camoUV(n.geometry, o.camoScale || 1.5); n.material = camo; } else if (n.isSkinnedMesh || n.geometry.attributes.position.count > 60) n.material = web; } });
  const helmet = B.Head.children.find((c) => c.isMesh && c.geometry.type === 'SphereGeometry'); if (helmet) { camoUV(helmet.geometry, 2.2); helmet.material = camo; }
  const vest = B.spine_03.children.find((c) => c.isGroup && c.children.length > 5); if (vest) vest.children.forEach((c, i) => { c.material = i === 6 ? dk : i < 2 ? web : tan; });
  // straps, belt, patch, knee pads, boots: placed while he stands straight, then carried by the bones
  m.userData.setPose('stand'); m.updateWorldMatrix(true, true); const W = (n) => B[n].getWorldPosition(V(0, 0, 0)), put = (bone, mesh, p) => { mesh.position.copy(p); mesh.updateMatrixWorld(true); mesh.applyMatrix4(B[bone].matrixWorld.clone().invert()); mesh.castShadow = true; B[bone].add(mesh); return mesh; }, bx = (w, h, d, mt) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.3), mt);
  const ch = W('spine_03'); for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 0.12, 0.08, 0.15), V(s * 0.125, 0.165, 0.09), V(s * 0.125, 0.185, 0.0), V(s * 0.125, 0.165, -0.09), V(s * 0.12, 0.08, -0.14)]), 20, 0.02, 8), web); st.scale.x = 1; put('spine_03', st, ch); const sd = bx(0.05, 0.12, 0.26, web); put('spine_03', sd, V(ch.x + s * 0.185, ch.y - 0.1, ch.z)); }
  put('spine_03', bx(0.15, 0.045, 0.012, tan), V(ch.x - 0.03, ch.y + 0.06, ch.z + 0.152)); 
  for (const k of ['l', 'r']) { const kn = W('calf_' + k), pad = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(Math.PI / 2), tan); pad.scale.set(0.95, 1.2, 0.55); put('calf_' + k, pad, V(kn.x, kn.y - 0.015, kn.z + 0.048)); const bt = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.012, 8, 24).rotateX(Math.PI / 2), web); put('calf_' + k, bt, V(kn.x, kn.y - 0.055, kn.z)); const an = W('foot_' + k), shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.15, 18), std(0x6a5f48)); put('calf_' + k, shaft, V(an.x, an.y + 0.075, an.z - 0.005)); }
  const flag = canvasTex(190, 100, (q) => { for (let i = 0; i < 13; i++) { q.fillStyle = i % 2 ? '#e8e4d8' : '#a8232c'; q.fillRect(0, i * 100 / 13, 190, 100 / 13 + 1); } q.fillStyle = '#26365e'; q.fillRect(114, 0, 76, 54); q.fillStyle = '#e8e4d8'; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) q.fillRect(120 + x * 12, 5 + y * 10, 4, 4); });
  const a = W('upperarm_r'), b = W('lowerarm_r'), mid = a.clone().lerp(b, 0.42), dir = b.clone().sub(a).normalize(), out = V(Math.sign(a.x - ch.x), 0, 0); out.addScaledVector(dir, -out.dot(dir)).normalize(); const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.048), new THREE.MeshStandardMaterial({ map: flag, side: THREE.DoubleSide })), up = dir.clone().negate(), rx = up.clone().cross(out); fl.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(rx, up, out)); put('upperarm_r', fl, mid.clone().addScaledVector(out, 0.047));
  // chin strap
  const hd = W('Head'), cs = new THREE.Mesh(new THREE.TorusGeometry(0.083, 0.006, 6, 28, Math.PI * 1.02).rotateZ(Math.PI), dk); cs.scale.y = 1.35; if (helmet) { const hp = helmet.getWorldPosition(V(0, 0, 0)); put('Head', cs, V(hp.x, hp.y - 0.015, hp.z + 0.025)); }
  m.userData.setPose(pose); if (m.userData.rifle && !o.rifleShown) m.userData.rifle.visible = false; return m;
}

/* ---------------------------------------------------------------- part 2 */
export const DAY = { sky: ['#7f9ab8', '#f0d9b4'], fog: 0.0009, hemi: [0xffecd2, 0x4a3f3a, 1.35] };
/** Abbottabad by day around the compound (74 m long, house at x -9..0, z 6..19, garden x -25..-11, field x 8..36) */
export async function dayTown(scene, { free = (x, z) => x > -52 && x < 52 && z > -34 && z < 36, seed = 4, trees = 90, comp = true, k = 0.95, area = [[-260, 220], [-260, 190]] } = {}) {
  const g = await texGround('dirt/brown_mud_dry_diff_1k.jpg', { size: 4000 }); g.material = new THREE.MeshStandardMaterial({ color: EARTH, roughness: 1 }); scene.add(g); scene.fog.density = 0.0009; if (comp) stones(scene, {});
  const T = await town({ area, cell: 27, h: [4, 7], seed, avoid: free, k }); scene.add(T); scene.add(await found.forest(M('pines3'), { count: Math.round(trees * 0.3), area, h: [5, 9], seed: 7, tint: 0xa8a078, avoid: free }));
  const rg = await range({ count: 24, r: [620, 1400], size: [560, 1000], seed: 13, k: 1 }); rg.traverse((o) => { o.castShadow = false; }); scene.add(rg);
  const c = comp ? await compound({ k, length: 74 }) : null; if (c) scene.add(c); return { town: T, comp: c };
}
/** flat red frame on the ground (or at height y) */
export const frame = (x0, x1, z0, z1, y, w = 1, color = 0xff2430) => { const g = new THREE.Group(); for (const [a, b, x, z] of [[x1 - x0 + w, w, (x0 + x1) / 2, z0], [x1 - x0 + w, w, (x0 + x1) / 2, z1], [w, z1 - z0, x0, (z0 + z1) / 2], [w, z1 - z0, x1, (z0 + z1) / 2]]) { const m = flat(new THREE.BoxGeometry(a, w * 0.5, b), color); m.position.set(x, y, z); g.add(m); } return g; };
/** the outline of the compound wall (74 m model), as a red line at height y */
export const OUT = [[-38, 14.6], [-38, 19], [37.4, 19], [37.6, 10.5], [29, 1], [12, -15], [4, -19], [-5, -14], [-16, 0], [-25, 9]];
export const outline = (y = 5.6, w = 0.9, color = 0xff2430, pts = OUT) => { const g = new THREE.Group(); pts.forEach(([x, z], i) => { const [a, b] = pts[(i + 1) % pts.length], L = Math.hypot(a - x, b - z), m = flat(new THREE.BoxGeometry(L + w * 0.6, w * 0.5, w), color); m.position.set((x + a) / 2, y, (z + b) / 2); m.rotation.y = -Math.atan2(b - z, a - x); g.add(m); }); return g; };
/** a wall of concrete panels along x with pilasters, coping and coiled barbed wire */
export function bigWall({ x0 = -30, x1 = 30, h = 5.5, z = 0, color = 0xc9b594, wire = true } = {}) { const g = new THREE.Group(); g.add(box(x1 - x0, h, 0.3, color, (x0 + x1) / 2, h / 2, z), box(x1 - x0, 0.14, 0.46, 0xa8957a, (x0 + x1) / 2, h + 0.05, z)); for (let x = x0; x <= x1; x += 3) g.add(box(0.36, h, 0.5, 0xb7a383, x, h / 2, z)); if (wire) { const p = []; for (let i = 0; i <= (x1 - x0) * 26; i++) { const a = i * 0.55; p.push(V(x0 + a * 0.07 / 1 * ((x1 - x0) / ((x1 - x0) * 26 * 0.55 * 0.07)), h + 0.48 + Math.sin(a) * 0.33, z + Math.cos(a) * 0.33)); } const l = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 4), new THREE.MeshStandardMaterial({ color: 0x3a3c40 }), p.length - 1), d = new THREE.Object3D(); for (let i = 0; i < p.length - 1; i++) { d.position.copy(p[i]).lerp(p[i + 1], 0.5); d.scale.set(1, p[i].distanceTo(p[i + 1]), 1); d.quaternion.setFromUnitVectors(V(0, 1, 0), p[i + 1].clone().sub(p[i]).normalize()); d.updateMatrix(); l.setMatrixAt(i, d.matrix); } l.frustumCulled = false; g.add(l); } return g; }
/** comic smoke column / flames: opaque balls */
export function smoker(scene, { n = 34, color = 0x6b6660, x = 0, y = 0, z = 0, h = 14, r = 1.1, drift = 3, speed = 0.16, seed = 5 } = {}) { const R = rnd(seed), P = []; for (let i = 0; i < n; i++) { const m = mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.Color(color).multiplyScalar(0.8 + R() * 0.4).getHex()); m.castShadow = false; scene.add(m); P.push([m, R(), R() * 6.28, R()]); } return (t) => P.forEach(([m, o, a, b]) => { const k = (t * speed + o) % 1; m.position.set(x + drift * k * k + Math.cos(a) * r * (0.1 + k * 1.3) * b, y + k * h, z + Math.sin(a) * r * (0.1 + k * 1.3) * b); m.scale.setScalar(Math.max(0.001, r * (0.12 + k * 0.95) * Math.min(1, (1 - k) * 4) * (0.6 + b * 0.5))); }); }
export function flames(scene, { x = 0, y = 0, z = 0, r = 0.3, h = 1, n = 16, seed = 3 } = {}) { const R = rnd(seed), P = []; for (let i = 0; i < n; i++) { const m = flat(new THREE.IcosahedronGeometry(1, 1), [0xff7a1c, 0xffb52e, 0xffe27a, 0xf2461c][i % 4]); scene.add(m); P.push([m, R(), R() * 6.28, R()]); } return (t) => P.forEach(([m, o, a, b]) => { const k = (t * 1.5 + o) % 1; m.position.set(x + Math.cos(a) * r * b * (1 - k), y + k * h, z + Math.sin(a) * r * b * (1 - k)); const s = r * 0.4 * (1 - k); m.scale.set(s, s * 1.9, s); }); }

/* ---------------------------------------------------------------- part 3: the raid */
/** a picture through night-vision goggles: everything green */
export const NVG = { bg: 0x061208, sky: ['#04100a', '#0d2415'], fog: 0.004, exposure: 1.2, hemi: [0xd8ffe0, 0x4a5a4c, 1.5], key: [0xe8ffee, 1.1, [-20, 40, 25]], grade: { tint: [0.34, 1.22, 0.42], sat: 0.0, lift: 0.02, gamma: 1.05, gain: 1.15, vig: 1.5, grain: 0.13 }, flat: { hemi: 1.3, point: 0.6 } };
/** the black round edge of the goggles, fixed to the camera */
export function goggles(world, r = 0.62) { const cam = world.camera, d = 0.6, h = 2 * d * Math.tan(cam.fov * Math.PI / 360), m = new THREE.Mesh(new THREE.RingGeometry(h * r, h * 3, 96, 1), new THREE.MeshBasicMaterial({ color: 0x010301, depthTest: false, depthWrite: false, fog: false })); m.userData.keepMaterial = true; m.renderOrder = 900; m.position.z = -d; cam.add(m); world.scene.add(cam); return m; }
/** big printed words in the picture, never crossed by ink lines */
export function word(scene, fx, txt, h, color = '#ffffff') { const l = fx.textPlane(txt, { height: h, color, stroke: 0.16, strokeColor: '#14161a' }); l.traverse((q) => { q.userData.keepMaterial = true; if (q.material) { Object.assign(q.material, { depthTest: false, depthWrite: true, alphaTest: 0.02, transparent: true, fog: false }); q.userData.overlay = true; q.layers.set(5); } q.renderOrder = 30; }); scene.add(l); return l; }
/** the compound on a night with almost no moon. Returns { comp, G(x, z) } (G = ground height there) */
export async function raidNight(world, { trees = 30, lamps = 26, k = 0.5, area = [[-190, 190], [-230, 150]], townK = 0.5, key = 0.42, comp = true, free = (x, z) => x > -46 && x < 46 && z > -34 && z < 38, mountains = true } = {}) {
  const { scene } = world; scene.fog.density = 0.0014; world.key.intensity *= key; world.hemi.intensity *= 0.8;
  await sleepingTown(scene, { avoid: free, area, k: townK, mk: 0.6, lamps, trees, mountains }); const c = comp ? await compound({ length: 74, k }) : null;
  if (c) { scene.add(c); scene.updateMatrixWorld(true); c.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (/soil/i.test(m.name)) { m.map = null; m.color.set(0x6b5a48); m.needsUpdate = true; } else if (/grass/i.test(m.name)) m.color.multiplyScalar(0.55); }); }
  const G = (x, z, top = 40) => { const h = new THREE.Raycaster(V(x, top, z), V(0, -1, 0)).intersectObject(c, true)[0]; return h ? h.point.y : 0; }; return { comp: c, G };
}
/** soft dust with no outline. at(t, i, k) is left to puff(): origin, spread, rise */
export function dustCloud(scene, { n = 40, color = 0x8d7c68, size = 1, seed = 8, opacity = 0.45 } = {}) { const R = rnd(seed), P = [], tx = canvasTex(256, 256, (q) => { q.clearRect(0, 0, 256, 256); const Q = rnd(seed + 3); for (let i = 0; i < 26; i++) { const a = Q() * 6.28, d = Q() * 62, r = 26 + Q() * 34, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * 0.7, g = q.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.34)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 256, 256); } }); for (let i = 0; i < n; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, color, transparent: true, opacity, depthWrite: false, rotation: R() * 6.28 })); m.userData.o = [R(), R() * 6.283, R(), R()]; m.userData.s = size * 2.6; scene.add(m); P.push(m); }
  return (t, x, y, z, { r = 10, rise = 2.5, speed = 0.4, amt = 1, grow = 2.2 } = {}) => P.forEach((m) => { const [a, b, c, d] = m.userData.o, k = (t * speed + a) % 1; m.visible = amt > 0.01; m.position.set(x + Math.cos(b) * r * (0.15 + k), y + 0.3 + k * rise * c, z + Math.sin(b) * r * (0.15 + k)); m.scale.setScalar(m.userData.s * (0.35 + k * grow * (0.5 + d * 0.7))); m.material.opacity = opacity * 1.5 * amt * Math.sin(k * 3.1416); }); }
/** white streaks of rotor wind running out along the ground */
export function windLines(scene, { n = 46, seed = 4, color = 0xffffff, w = 0.05 } = {}) { const R = rnd(seed), P = []; for (let i = 0; i < n; i++) { const m = flat(new THREE.BoxGeometry(1, w, w), color); m.userData.o = [R(), R() * 6.283, R()]; scene.add(m); P.push(m); }
  return (t, x, y, z, { r = 9, len = 1.6, speed = 0.5, amt = 1 } = {}) => P.forEach((m) => { const [o, a, b] = m.userData.o, k = (t * speed + o) % 1; m.visible = amt > 0.02; m.position.set(x + Math.cos(a) * (2 + k * r), y + 0.25 + b * 0.9, z + Math.sin(a) * (2 + k * r)); m.rotation.y = -a; m.scale.set(len * amt * Math.sin(k * 3.14) + 0.01, 1, 1); }); }
/** a gun flash in a window or doorway */
export const spark = (scene, x, y, z, r = 0.6, color = 0xffe08a) => { const sh = new THREE.Shape(); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, q = r * (i % 2 ? 0.42 : 0.8 + 0.5 * ((i * 7) % 5) / 5); i ? sh.lineTo(Math.cos(a) * q, Math.sin(a) * q) : sh.moveTo(q, 0); } const m = flat(new THREE.ShapeGeometry(sh), color, { depthTest: false, side: THREE.DoubleSide }), core = flat(new THREE.CircleGeometry(r * 0.34, 14), 0xffffff, { depthTest: false }); m.add(core); core.position.z = 0.01; for (const c of [m, core]) { c.userData.overlay = true; c.layers.set(5); c.renderOrder = c === m ? 40 : 41; } m.position.set(x, y, z); m.onBeforeRender = (a, b, cam) => {}; const l = new THREE.PointLight(0xffc870, 0, r * 26, 1); l.userData.raw = true; l.position.set(x, y, z); scene.add(m, l); return (t, times, d = 0.07, cam) => { const on = times.some((a) => t >= a && t < a + d); m.visible = on; if (cam) { m.quaternion.copy(cam.quaternion); m.rotateZ(t * 40); } l.intensity = on ? Math.min(24, 6 + r * 8) : 0; }; };

/* ---------------------------------------------------------------- part 4 */
/** first light: orange low in the sky */
export const DAWN = { sky: ['#56617f', '#f3a868'], fog: 0.0009, hemi: [0xffd8b8, 0x4a3f4a, 1.15], key: [0xffc08a, 1.7, [40, 22, -50]] };
