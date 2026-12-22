// Shared pieces for "The CIA's Stolen Submarine". Vessels face +x, waterline at their own y = 0 (draft handled here).
import * as THREE from 'three';
import { model } from '/engine/lib/found.js';
export const DIR = '/home/user/koduahkk/videos/stolen-submarine/assets';
export const M = (n) => `${DIR}/models/${n}/scene.gltf`;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rnd = (seed) => { let s = seed * 7919 + 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
export const box = (w, h, d, color, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.8 })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
export const glow = (color, s = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 8), new THREE.MeshBasicMaterial({ color })); m.userData.keepMaterial = true; return m; };

const matte = (g, gain = 1) => { g.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { m.metalness = 0; m.roughness = 0.75; m.side = THREE.DoubleSide; if (gain !== 1) m.color.multiplyScalar(gain); } }); return g; };

/** the found ship's red paint turned to white and grey (the real ship carried none) */
const unredded = new Map();
/** tape decks: the maker's red lettering on the reels painted out */
export function unbrand(m) {
  const im = m.map?.image; if (!im) return; let tex = unredded.get(im);
  if (!tex) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4) if (a[i] > 90 && a[i] > a[i + 1] * 1.18 && a[i] > a[i + 2] * 1.12) { a[i + 1] = a[i + 2] = a[i]; if (a[i] > 150) a[i] = a[i + 1] = a[i + 2] = 215; } x.putImageData(d, 0, 0); tex = m.map.clone(); tex.source = new THREE.Source(c); tex.needsUpdate = true; unredded.set(im, tex); }
  m.map = tex;
}
/** texture in greys only (a hull repainted, its plating and markings kept) */
function greyMap(m) {
  const im = m.map?.image; if (!im) return; const c = document.createElement('canvas'); c.width = Math.min(2048, im.width); c.height = Math.min(2048, im.height); const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const v = 26 + 0.75 * Math.max(a[i], a[i + 1], a[i + 2]); a[i] = a[i + 1] = a[i + 2] = Math.min(230, v); } x.putImageData(d, 0, 0); m.map = m.map.clone(); m.map.source = new THREE.Source(c); m.map.needsUpdate = true;
}
function unred(g) {
  g.traverse((o) => { if (!o.isMesh || !o.material.map?.image) return; const im = o.material.map.image; let tex = unredded.get(im);
    if (!tex) { const c = document.createElement('canvas'); c.width = Math.min(2048, im.width); c.height = Math.min(2048, im.height); const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
      for (let i = 0; i < a.length; i += 4) { const m = Math.max(a[i + 1], a[i + 2]); if (a[i] > 60 && a[i] > m * 1.55) { const v = Math.min(215, 40 + a[i] * 0.8); a[i] = v; a[i + 1] = v * 1.0; a[i + 2] = v * 0.97; } }
      x.putImageData(d, 0, 0); tex = o.material.map.clone(); tex.image = c; tex.source = new THREE.Source(c); tex.needsUpdate = true; unredded.set(im, tex); }
    o.material.map = tex; });
  return g;
}

/** keep only the triangles whose centre (in the group's own space) passes keep(x, y, z). subdivide(x, y, z) → max edge there, so cuts look torn, not stepped */
export function carve(g, keep, subdivide = null) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert();
  g.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, mx = inv.clone().multiply(o.matrixWorld);
    const names = Object.keys(geo.attributes).filter((n) => ['position', 'normal', 'uv', 'color'].includes(n)), out = Object.fromEntries(names.map((n) => [n, []]));
    const A = names.map((n) => geo.attributes[n]), pi = names.indexOf('position'), v = V(0, 0, 0);
    const vert = (i) => A.map((a) => { const r = []; for (let k = 0; k < a.itemSize; k++) r.push(a.getComponent(i, k)); return r; });
    const mid = (a, b) => a.map((x, j) => x.map((q, k) => (q + b[j][k]) / 2)), world = (q) => v.fromArray(q[pi]).applyMatrix4(mx).clone();
    const go = (a, b, c, depth) => {
      const p = [world(a), world(b), world(c)], m = V(0, 0, 0).add(p[0]).add(p[1]).add(p[2]).multiplyScalar(1 / 3);
      const lim = subdivide ? subdivide(m, p) : Infinity, e = [p[0].distanceTo(p[1]), p[1].distanceTo(p[2]), p[2].distanceTo(p[0])], L = Math.max(...e);
      if (L > lim && depth < 9) { const i = e.indexOf(L), [x, y, z] = [[a, b, c], [b, c, a], [c, a, b]][i], q = mid(x, y); go(x, q, z, depth + 1); go(q, y, z, depth + 1); return; }
      if (keep(m.x, m.y, m.z, o)) for (const q of [a, b, c]) names.forEach((n, j) => out[n].push(...q[j]));
    };
    const mats = [].concat(o.material), n = geo.attributes.position.count;
    for (let i = 0; i < n; i += 3) go(vert(i), vert(i + 1), vert(i + 2), 0);
    const ng = new THREE.BufferGeometry(); names.forEach((k, j) => ng.setAttribute(k, new THREE.BufferAttribute(new Float32Array(out[k]), A[j].itemSize)));
    if (!out.position.length) { o.visible = false; return; }
    ng.computeBoundingSphere(); o.geometry = ng; o.material = mats[0];
  });
  return g;
}

/** steelwork from a list of [from, to, radius] members, one instanced mesh */
export function steel(members, color = 0xb9c0c2, seg = 6) {
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, seg), new THREE.MeshStandardMaterial({ color, roughness: 0.7 }), members.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0);
  members.forEach(([a, b, r], i) => { const d = b.clone().sub(a), L = d.length(); m.compose(a.clone().add(b).multiplyScalar(0.5), q.setFromUnitVectors(up, d.normalize()), V(r, L, r)); im.setMatrixAt(i, m); });
  im.castShadow = true; im.frustumCulled = false; return im;
}
/** square lattice tower: members for steel(). centre x,z; from y0 to y1; half-widths b (bottom), t (top) */
export function lattice(x, z, y0, y1, b, t, n, r = 0.3) {
  const out = [], P = (i, k) => { const u = i / n, w = b + (t - b) * u, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]][k % 4]; return V(x + c[0] * w, y0 + (y1 - y0) * u, z + c[1] * w); };
  for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) { out.push([P(i, k), P(i + 1, k), r], [P(i + 1, k), P(i + 1, k + 1), r * 0.55], [P(i, k + (i % 2)), P(i + 1, k + 1 - (i % 2)), r * 0.5]); }
  return out;
}

/** Hughes Glomar Explorer, 188 m, from a found cargo ship (hull, houses, funnel, fittings) refitted after the 1974
 *  photographs: black hull, white houses fore and aft, derrick on its working platform between two docking-leg towers,
 *  pipe racks, and the helideck over the stern. userData: { deckY, heli: Vector3 (centre of the helideck, local) } */
export async function explorer({ crates = true, detail = true } = {}) {
  const g = new THREE.Group(), L = 188, k = L / 100, draft = 8.6;
  const load = async () => unred(matte(await model(M('cargo'), { length: L })));
  const hull = await load(); hull.traverse((o) => { if (!o.isMesh) return; if (o.name === 'Object_9') { o.material.color.set(0x2b3138); o.material.map = null; } });
  carve(hull, (x, y, z, o) => o.name === 'Object_9' || (y / k < 10.4 && x / k < 44) || (x / k < 50.1 && x / k >= 44 && y / k < 13.5) || x / k < -34.2 || (x / k < -31.5 && y / k > 17 && y / k < 24), (m, p) => { const a = p.map((q) => q.x / k), b = p.map((q) => q.y / k); return Math.min(...a) < -30 && Math.max(...a) > -36 && Math.max(...b) > 10 ? 2.5 : Infinity; }); g.add(hull); hull.position.y = -draft;
  // the forward bridge house: the aft house again, without its funnel, turned to look over the bow
  const fwd = await load(); carve(fwd, (x, y, z, o) => o.name !== 'Object_9' && x / k < -34.4 && x / k > -47.5 && y / k > 10.7 && y / k < 20.8); fwd.position.set(-22, -draft + 3.8, 0); fwd.scale.set(-1, 0.8, 0.86); g.add(fwd);
  const D = 10.4 * k - draft, white = 0xd9dcd6, grey = 0x9aa3a5; // deck level above water
  // working platform and derrick over the moon pool
  const legs = [], pf = D + 17; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { legs.push([V(sx * 13, D, sz * 11), V(sx * 7, pf, sz * 7), 0.75], [V(sx * 13, D, sz * 11), V(sx * 7, pf, -sz * 7), 0.35], [V(sx * 13, D, sz * 11), V(-sx * 7, pf, sz * 7), 0.35]); }
  g.add(steel(legs, white), box(18, 2.2, 18, grey, 0, pf + 1, 0), box(11, 5, 9, white, 0, pf + 4.4, 0), box(7, 8, 7, 0xb9beba, -9, D + 4, 0), box(6, 6, 9, 0xb0482c, 10, D + 3, 0));
  g.add(steel(lattice(0, 0, pf + 2, pf + 47, 7.6, 1.5, 9, 0.42), 0x4c565c), box(4, 1.2, 4, 0x4c565c, 0, pf + 47.4, 0), steel([[V(0, D, 0), V(0, pf + 40, 0), 0.32]], 0xc9b48a));
  for (const x of [-33, 33]) { g.add(steel(lattice(x, 0, D, D + 46, 2.6, 2.6, 14, 0.3), white), box(9, 5, 14, 0xc4c9c4, x, D + 2.5, 0)); }
  // pipe racks, conveyor and deck clutter
  const pipes = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 12 - r; c++) for (const s of [0, 1]) { const z = (c - (11 - r) / 2) * 0.95, y = D + 1.2 + r * 0.82; pipes.push(s ? [V(12, y, z + (c % 2) * 0.02), V(29, y, z), 0.42] : [V(-28, y, z), V(-13, y, z), 0.42]); }
  g.add(steel(pipes, 0x8a5a3a, 8), steel([[V(-52, D + 3, 5), V(-6, pf + 1, 5), 0.7], [V(-52, D + 3, 6.6), V(-6, pf + 1, 6.6), 0.7]], white));
  const R = rnd(5); if (detail) for (let i = 0; i < 34; i++) { const x = (R() < 0.5 ? -1 : 1) * (16 + R() * 38), z = (R() < 0.5 ? -1 : 1) * (7.5 + R() * 4.2); g.add(box(2 + R() * 4, 1.4 + R() * 2.6, 2 + R() * 2.4, [0xd3d6cf, 0xa8afae, 0x8d5a3c, 0x566a70, 0xb89a4a][Math.floor(R() * 5)], x, D + 1, z)); }
  // helideck over the stern on struts, with its net frame, white circle, and the crates that keep helicopters off
  const hx = -97, hy = D + 11, deck = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 12.5, 0.7, 8).rotateY(Math.PI / 8), new THREE.MeshStandardMaterial({ color: 0x55605f, roughness: 0.9 })); deck.position.set(hx, hy, 0); deck.receiveShadow = deck.castShadow = true; g.add(deck);
  const ring = new THREE.Mesh(new THREE.RingGeometry(7.2, 7.8, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe8e4d6 })); ring.position.set(hx, hy + 0.37, 0); g.add(ring);
  for (const [w, d, x, z] of [[0.6, 4.6, -1.4, 0], [0.6, 4.6, 1.4, 0], [2.4, 0.6, 0, 0]]) { const b = box(w, 0.03, d, 0xe8e4d6, hx + x, hy + 0.37, z); g.add(b); }
  const st = []; for (const z of [-8, 0, 8]) st.push([V(hx + 8, hy - 0.4, z), V(-86, D - 2, z * 0.8), 0.35], [V(hx - 5, hy - 0.4, z), V(-88, D - 1, z * 0.7), 0.35]); g.add(steel(st, white));
  const net = []; for (let i = 0; i < 8; i++) { const a = (i + 0) * Math.PI / 4 + Math.PI / 8, b = a + Math.PI / 4, p = (q, r, y) => V(hx + Math.cos(q) * r, hy + y, Math.sin(q) * r); net.push([p(a, 14, 0.3), p(b, 14, 0.3), 0.08], [p(a, 12.4, 0), p(a, 14, 0.3), 0.08]); } g.add(steel(net, 0xe0e0d8));
  if (crates) {
    const c1 = matte(await model(M('crate'), { height: 1.7 })), c2 = matte(await model(M('crate'), { height: 1 }), 1.25); c2.children[0].scale.multiply(V(3.0, 1.35, 1.5));
    for (const [x, z, y, r, s] of [[-5.2, -3.2, 0, 0.2, 1], [-3.1, -3.6, 0, -0.1, 1.05], [-4.3, -3.4, 1.72, 0.5, 0.9], [4.6, 3.8, 0, 0.3, 1.1], [6.6, 2.2, 0, -0.4, 0.9], [-0.8, 5.4, 0, 0.15, 1.15], [1.2, -5.8, 0, 0.7, 1], [3.2, -5.4, 0, 0.1, 1.1], [2.4, -5.5, 1.8, 0.3, 0.85], [-7, 3.2, 0, 0.5, 1.2]]) { const c = c1.clone(); c.scale.setScalar(s); c.position.set(hx + x, hy + 0.35 + y, z); c.rotation.y = r; g.add(c); }
    for (const [x, z, r] of [[0.4, 0.6, 0.35], [-4.6, 1.6, 1.4], [5.2, -1.4, -0.5]]) { const c = c2.clone(); c.position.set(hx + x, hy + 0.35, z); c.rotation.y = r; g.add(c); }
  }
  g.userData.deckY = D; g.userData.heli = V(hx, hy + 0.35, 0); g.userData.hullGroup = hull; return g;
}

/** Kamov Ka-25 (found model): nose +x, both coaxial rotors turning in opposite directions; grey as the Soviet Navy flew it */
export async function ka25({ blur = true } = {}) {
  const m = matte(await model(M('ka25'), { length: 13.7, yaw: Math.PI + 0.51, tint: 0xd8c8b8 }), 2.1), g = new THREE.Group(); g.add(m); m.updateMatrixWorld(true);
  const up = /^(Line4[278]|Object1[589]|Object17|Cylinder74)-/, low = /^(Line49|Line5[01]|Object2[0123]|Cylinder75)-/, parts = { up: [], low: [] }; let shaft;
  m.traverse((o) => { if (!o.isMesh) return; if (/^Cylinder08-/.test(o.name)) shaft = o; if (up.test(o.name)) parts.up.push(o); else if (low.test(o.name)) parts.low.push(o); });
  const c = new THREE.Box3().setFromObject(shaft).getCenter(V(0, 0, 0)), rot = [];
  for (const [k, dir] of [['up', 1], ['low', -1]]) { const p = new THREE.Group(); p.position.set(c.x, 0, c.z); g.add(p); p.updateMatrixWorld(true); parts[k].forEach((o) => p.attach(o)); rot.push([p, dir]);
    if (blur) { const y = new THREE.Box3().setFromObject(p), d = new THREE.Mesh(new THREE.CircleGeometry(7.87, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1d2326, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })); d.userData.keepMaterial = true; d.position.y = (y.min.y + y.max.y) / 2; p.add(d); } }
  const beacon = glow(0xff3a2a, 0.14); beacon.position.set(0, -0.05, 0); g.add(beacon);
  // centre the machine on its rotor shaft so banking looks right
  const root = new THREE.Group(); g.position.set(-c.x, 0, -c.z); root.add(g);
  root.userData.update = (t) => { rot.forEach(([p, d]) => (p.rotation.y = d * t * 23)); beacon.visible = t % 0.9 < 0.12; };
  return root;
}

/** the K-129 stand-in: a found Hotel II hull, the same generation with the same long sail holding the missile tubes, at Golf length */
export async function k129({ tint = null, gain = 5 } = {}) {
  const m = matte(await model(M('hotel'), { length: 98.4, yaw: Math.PI / 2 }), 1);
  m.traverse((o) => { if (o.isMesh) for (const x of [].concat(o.material)) { if (!x.map) x.color.lerp(new THREE.Color(0x566066), 0.35); x.color.multiplyScalar(gain); if (tint) x.color.multiply(new THREE.Color(tint)); } });
  return m;
}

/** K-129 on the sea floor: the forward section with the sail, torn off behind it, open steel frames showing; the after
 *  body lies apart (aft: true). Origin: middle of the forward section, on the silt. */
export async function wreck({ aft = true, tint = 0xb4bfa8, holes = true, torn = true } = {}) {
  const n3 = (x, y, z) => Math.sin(x * 1.3 + y * 2.1) * 0.5 + Math.sin(z * 2.3 - y * 1.1 + 1) * 0.5 + Math.sin((x + z) * 4.1 + y * 3) * 0.35;
  const g = new THREE.Group(), f = await k129({ tint, gain: 34 }), cutX = 3.2, bowX = 46.5;
  const near = (p, c, w) => Math.min(p[0].x, p[1].x, p[2].x) < c + w && Math.max(p[0].x, p[1].x, p[2].x) > c - w;
  const hole = (x, y, z) => holes && (Math.hypot((x - 13) / 3.6, (y - 15) / 3.0) + n3(x, y, z) * 0.22 < 1 || Math.hypot((x - 34) / 3.4, (y - 6.5) / 2.2) + n3(x, y, z) * 0.25 < 1 && z > 0);
  carve(f, (x, y, z) => x > cutX + n3(0, y, z) * 1.9 && x < bowX + n3(1, y, z) * 1.2 && (!torn || !hole(x, y, z)), torn && ((m, p) => (near(p, cutX, 5) || near(p, bowX, 3) || near(p, 13, 5) || near(p, 34, 5) ? 0.75 : Infinity)));
  const fw = new THREE.Group(); f.position.set(-25, 0, 0); fw.add(f);
  const ribs = (x0, x1, step, r) => { const G = new THREE.Group(); for (let x = x0; x <= x1; x += step) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.13, 6, 40), new THREE.MeshStandardMaterial({ color: 0x4d4a3e })); t.rotation.y = Math.PI / 2; t.position.set(x, 4.1, 0); G.add(t); } return G; };
  if (torn) fw.add(ribs(-22.6, -14, 1.15, 3.15), ribs(6, 13, 1.15, 3.1));
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 30, 32, 1, true).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1a201f, side: THREE.DoubleSide })); inner.position.set(-4, 4.1, 0); if (torn) fw.add(inner);
  // one missile still in its tube, showing through the torn sail
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 9, 24), new THREE.MeshStandardMaterial({ color: 0x8f8566 })), nose = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 12, 0, 6.3, 0, 1.6), tube.material); nose.scale.y = 1.7; nose.position.y = 4.5; tube.add(nose); tube.position.set(-11.6, 8.2, 0); fw.add(tube); fw.userData.missile = tube;
  fw.rotation.set(0.16, 0, 0.015); fw.position.y = -1.7; g.add(fw); g.userData.forward = fw;
  const R = rnd(9), plate = new THREE.MeshStandardMaterial({ color: 0x6b6a58, roughness: 1, side: THREE.DoubleSide });
  for (let i = 0; i < 60; i++) { const a = R() * 6.28, d = 4 + R() * R() * 26, m = new THREE.Mesh(R() < 0.6 ? new THREE.CylinderGeometry(2 + R() * 2, 2 + R() * 2, 0.6 + R() * 2.4, 8, 1, true, 0, 0.3 + R() * 0.8) : new THREE.CylinderGeometry(0.08 + R() * 0.12, 0.08 + R() * 0.1, 1 + R() * 4, 6), plate); m.position.set(-24 - Math.cos(a) * d * 0.9, 0.1 + R() * 0.3, Math.sin(a) * d * 0.8); m.rotation.set(R() * 6, R() * 6, R() * 6); m.castShadow = true; g.add(m); }
  if (aft) { const a = await k129({ tint, gain: 34 }); carve(a, (x, y, z) => x < -4 + n3(2, y, z) * 2.4, torn && ((m, p) => (near(p, -4, 6) ? 0.8 : Infinity))); const w = new THREE.Group(); a.position.x = 27; w.add(a); w.position.set(-86, -2.4, -34); w.rotation.set(-0.42, 0.75, -0.03); g.add(w); }
  return g;
}

/** USS Halibut stand-in: a found 1950s hull shape painted US Navy black, with the photographed hump over the bow hangar */
export async function halibut() {
  const m = matte(await model(M('foxtrot'), { length: 106, yaw: Math.PI / 2 }));
  m.traverse((o) => { if (o.isMesh) for (const x of [].concat(o.material)) { greyMap(x); x.color.set(0x9aa6ac); } });
  const g = new THREE.Group(); g.add(m); return g;
}
export async function petya() {
  const m = matte(await model(M('petya'), { length: 82, yaw: -Math.PI / 2 }), 1.5), g = new THREE.Group(); m.position.y = -4.6; g.add(m); return g;
}

/** big live number fixed to the lower right of the frame: text(t) → [value, unit] */
export function counter(world, text, { a = 0, b = 1e9, plate = false } = {}) {
  const c = document.createElement('canvas'); c.width = 1100; c.height = 220; const q = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const cam = world.camera, d = 2, m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.userData.keepMaterial = true; m.renderOrder = 999;
  world.scene.add(cam); cam.add(m);
  m.userData.update = (t) => { const h = 2 * d * Math.tan(cam.fov * Math.PI / 360), w = h * cam.aspect, W = w * 0.42; m.scale.setScalar(W); m.position.set(w / 2 - W / 2 - w * 0.04, -h / 2 + W * 0.1 + h * 0.055, -d);
    const o = THREE.MathUtils.clamp((t - a) / 0.3, 0, 1) * THREE.MathUtils.clamp((b - t) / 0.3, 0, 1); m.material.opacity = o; const [v, u] = text(t);
    q.clearRect(0, 0, 1100, 220); q.textBaseline = 'alphabetic'; q.textAlign = 'right'; q.shadowColor = 'rgba(0,0,0,0.8)'; if (plate) { q.shadowBlur = 0; q.fillStyle = 'rgba(8,12,16,0.78)'; q.font = '700 170px Oswald'; const w1 = q.measureText(v).width; q.font = '500 62px Oswald'; q.fillRect(1100 - (w1 + q.measureText(u).width + 70), 20, 1100, 200); } q.shadowBlur = 14; q.fillStyle = '#e6e6e6'; q.font = '500 62px Oswald'; q.fillText(u, 1085, 190); const uw = q.measureText(u).width; q.fillStyle = '#fff'; q.font = '700 170px Oswald'; q.fillText(v, 1085 - uw - 24, 190); tex.needsUpdate = true; };
  return m;
}
export const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;

/* ---------------------------------------------------------------- part 2: the machine */
/** the hidden pool: cut the near side of the ship open and build the well inside. Well about 199 x 74 x 65 ft
 *  (60 x 22 x 20 m). Returns the ship; userData.gates(k) slides the floor open (0 shut … 1 open), userData.well = floor y */
export async function explorerCut({ crates = false, half = 30 } = {}) {
  const s = await explorer({ crates, detail: false }), D = s.userData.deckY, y0 = -8.4, H = half;
  // the near half of the hull and deck goes, between the well's ends
  carve(s.userData.hullGroup, (x, y, z) => !(Math.abs(x) < H + 2 && z > -10.8), (m, p) => (Math.min(...p.map((q) => Math.abs(q.x))) < H + 6 && Math.max(...p.map((q) => q.z)) > -14 ? 3 : Infinity));
  s.children.filter((o) => o.isMesh && !o.isInstancedMesh && Math.abs(o.position.x) < H && o.position.y < D + 6 && o.position.z > -5).forEach((o) => (o.visible = false)); // boxes standing on the removed deck
  const wall = 0xaab3ad, dk = 0x59655f, g = new THREE.Group(); s.add(g);
  g.add(box(H * 2 + 3, D - y0, 0.8, wall, 0, (D + y0) / 2, -11), box(0.9, D - y0, 22, wall, -H - 1, (D + y0) / 2, 0), box(0.9, D - y0, 22, wall, H + 1, (D + y0) / 2, 0));
  const ribs = []; for (let x = -H + 2; x < H; x += 4) ribs.push([V(x, y0, -10.4), V(x, D, -10.4), 0.28]); for (const y of [y0 + 5, y0 + 10, y0 + 15]) ribs.push([V(-H, y, -10.4), V(H, y, -10.4), 0.22]); g.add(steel(ribs, dk));
  g.add(box(H * 2 + 3, 1.1, 0.5, 0xb23a2a, 0, D + 0.4, -10.6)); // cut edge, red like an engineer's section
  const cut = 0xb23a2a; for (const x of [-H - 1.5, H + 1.5]) g.add(box(0.7, D - y0 + 1, 0.7, cut, x, (D + y0) / 2, 11));
  const ga = new THREE.Group(), gb = new THREE.Group(); ga.add(box(H, 1.1, 21, 0x7a8580, -H / 2, 0, 0), box(H, 0.3, 0.8, 0xd9a93a, -H / 2, 0.65, 10)); gb.add(box(H, 1.1, 21, 0x7a8580, H / 2, 0, 0), box(H, 0.3, 0.8, 0xd9a93a, H / 2, 0.65, 10)); ga.position.y = gb.position.y = y0; g.add(ga, gb);
  // lamps down the well
  for (const x of [-22, -8, 8, 22]) { const l = glow(0xffedc0, 0.35); l.position.set(x, D - 2.5, -10); g.add(l); }
  s.userData.gates = (k) => { ga.position.x = -k * H * 0.98; gb.position.x = k * H * 0.98; }; s.userData.well = y0; return s;
}

/** the capture vehicle: a long steel spine over the hull, eight arms hinged along it (five one side, three the other),
 *  four stout legs, lifting bridle. 40 m long. Its own y = 0 is the underside of the spine.
 *  userData.close(k | [k0..k7]): 0 open … 1 round a hull 8 m wide. */
export function claw({ color = 0xc8872c, legs = true } = {}) {
  const g = new THREE.Group(), m = [], c2 = 0x7d6a4a; for (const z of [-3.1, 0, 3.1]) g.add(box(41, 1.5, 0.9, color, 0, 1, z)); for (let x = -20; x <= 20; x += 5) g.add(box(0.8, 1.3, 7.2, color, x, 1, 0));
  for (let x = -20; x < 20; x += 5) { m.push([V(x, 1.7, -3.1), V(x + 5, 1.7, 0), 0.18], [V(x, 1.7, 3.1), V(x + 5, 1.7, 0), 0.18]); } for (const x of [-17, 17]) for (const z of [-2.6, 2.6]) m.push([V(x, 1.7, z), V(0, 13, 0), 0.3]); g.add(steel(m, 0x8a8f88), box(3, 2.2, 3, 0x6f7a78, 0, 13.6, 0));
  for (const [x, z] of [[-14, 1.9], [-5, -1.9], [5, 1.9], [14, -1.9]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.7, 18), new THREE.MeshStandardMaterial({ color: 0x5c676a })); p.position.set(x, 2.4, z); g.add(p); } // hydraulics
  if (legs) for (const x of [-19, 19]) for (const z of [-7.4, 7.4]) { const l = steel([[V(x, 1, Math.sign(z) * 3), V(x, 0.8, z), 0.55], [V(x, 1.6, z), V(x, -10.6, z), 0.8]], c2, 14); g.add(l); const f = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 0.6, 18), new THREE.MeshStandardMaterial({ color: c2 })); f.position.set(x, -10.8, z); g.add(f); }
  const arms = [[-16, 1], [-12, -1], [-8, 1], [-2, 1], [1, -1], [6, 1], [12, -1], [15.5, 1]].map(([x, s]) => {
    const hinge = new THREE.Group(); hinge.position.set(x, 0.9, s * 3.7); const w = 1.5, seg = (a, b, t0, t1) => { const d = V(0, b[1] - a[1], (b[0] - a[0]) * s), L = d.length(), o = box(w, L * 1.04, (t0 + t1) / 2, color, 0, (a[1] + b[1]) / 2, ((a[0] + b[0]) / 2) * s); o.rotation.x = Math.atan2(d.z, d.y); return o; };
    const P = [[0, 0.3], [1.5, -1.6], [1.9, -4.2], [1.1, -6.8], [-1.1, -8.7], [-3.2, -9.3]]; for (let i = 0; i < 5; i++) hinge.add(seg(P[i], P[i + 1], 1.25 - i * 0.14, 1.1 - i * 0.14)); const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.1, 16).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3d4648 })); hinge.add(pin); g.add(hinge); return [hinge, s]; });
  g.userData.close = (k) => arms.forEach(([h, s], i) => { h.rotation.x = -s * lerp(0.95, 0, clamp(Array.isArray(k) ? k[i] : k, 0, 1)); }); g.userData.close(0); g.userData.arms = arms.map(([h]) => h); return g;
}

/** the forward section of K-129 that the claw goes for, lying level, origin at its middle, keel at y = 0 */
export async function target(opt = {}) { const w = await wreck({ aft: false, ...opt }), f = w.userData.forward; w.remove(f); f.rotation.set(0, 0, 0); f.position.set(0, 0, 0); const g = new THREE.Group(); g.add(f); g.userData.forward = f; return g; }

/** the covered barge HMB-1: 99 x 32 m, a windowless shed on a flat hull, its arched roof in sections that slide back.
 *  Waterline y = 0. userData.roof(k): 0 shut … 1 open. cut: true leaves the near wall off */
export function barge({ cut = false } = {}) {
  const g = new THREE.Group(), L = 99, B = 32, h = 15, d = 4, hullC = 0x6d3b30, skin = 0xb9beb6, rib = 0x8d958e;
  g.add(box(L, 1.6, B, hullC, 0, -d + 0.8, 0)); for (const z of cut ? [-1] : [-1, 1]) { g.add(box(L, d + 2, 1.4, hullC, 0, -d / 2 + 1, z * (B / 2 - 0.7)), box(L, h - 2, 0.7, skin, 0, 2 + (h - 2) / 2, z * (B / 2 - 0.5))); for (let x = -L / 2 + 1; x < L / 2; x += 3.2) g.add(box(0.5, h - 2, 0.35, rib, x, 2 + (h - 2) / 2, z * (B / 2 - 0.05))); }
  for (const x of [-1, 1]) g.add(box(1.4, h + d, B, x > 0 ? 0xaeb4ac : 0xaeb4ac, x * (L / 2 - 0.7), h / 2 - d / 2, 0));
  const R = 20.5, a = Math.asin((B / 2) / R), pan = []; const n = 8, w = (L - 1) / n; for (let i = 0; i < n; i++) { const p = new THREE.Group(), sh = new THREE.Mesh(new THREE.CylinderGeometry(R, R, w * 0.985, 24, 1, true, -a, 2 * a).rotateZ(Math.PI / 2).rotateX(0), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xa7ada5 : 0xb7bdb5, side: THREE.DoubleSide })); sh.geometry.computeVertexNormals(); sh.castShadow = true; p.add(sh); p.position.set(-L / 2 + 0.5 + w * (i + 0.5), h - R * Math.cos(a), 0); g.add(p); pan.push(p); }
  // the shell's arc must face up: find which way it points and turn it
  pan.forEach((p) => { const c = new THREE.Box3().setFromObject(p.children[0]).getCenter(V(0, 0, 0)), top = V(0, 1, 0), v = V(0, c.y - p.position.y, c.z - p.position.z); if (v.length() > 0.1) p.children[0].rotation.x = Math.atan2(v.y, v.z) - Math.PI / 2; });
  g.userData.roof = (k) => pan.forEach((p, i) => { const x0 = -L / 2 + 0.5 + w * (i + 0.5), end = i < n / 2 ? -L / 2 - w * 0.45 + i * 0.5 : L / 2 + w * 0.45 - (n - 1 - i) * 0.5; p.position.x = lerp(x0, end, k); p.scale.setScalar(1 + (i < n / 2 ? i : n - 1 - i) * 0.008); }); return g;
}
export async function tug() { const m = matte(await model(M('tug'), { length: 32, yaw: Math.PI / 2 }), 1.7), g = new THREE.Group(); m.position.y = -3.6; g.add(m); return g; }
/** the real extent of a carved object: only the vertices still used by a triangle count */
export function span(o) { o.updateMatrixWorld(true); const b = new THREE.Box3(), v = V(0, 0, 0); o.traverse((m) => { if (!m.isMesh || !m.visible) return; const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count; for (let i = 0; i < n; i++) b.expandByPoint(v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld)); }); return b; }
/** wave-lit water seen from below: bright disc overhead, and shafts of light. Surface at y */
export function underlight(scene, { y = 0, color = 0x9adbe0, shafts = 10, spread = 90, seed = 3 } = {}) {
  const top = new THREE.Mesh(new THREE.CircleGeometry(900, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color })); top.userData.keepMaterial = true; top.position.y = y + 0.1; scene.add(top); const R = rnd(seed), out = [];
  for (let i = 0; i < shafts; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3 + R() * 7, 90), new THREE.MeshBasicMaterial({ color: 0xd8fbff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.userData.keepMaterial = true; m.position.set((R() - 0.5) * 2 * spread, y - 44, -20 - R() * 60); m.rotation.set(0.1, 0.3, 0.2); m.userData.p = R() * 6; scene.add(m); out.push(m); }
  return (t) => out.forEach((m) => (m.material.opacity = 0.06 + 0.05 * Math.sin(t * 0.9 + m.userData.p)));
}
/** a crowd or crew of men in work or street clothes: spec [[x, z, ry, shirt, trousers, pose, seed]] */
export async function crew(humans, parent, list, y = 0, extra = {}) { const out = []; for (const [x, z, ry, s, t, pose, seed] of list) { const m = await humans.human({ outfit: 'casual', clothes: [['shirt', { color: s }], ['trousers', { color: t }]], seed, pose, ...extra }); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); out.push(m); } return out; }
export function bubbles(n, seed, place, speed = 5, size = 0.35) { const R = rnd(seed), g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xd6f4f8, transparent: true, opacity: 0.65 }); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(size * (0.4 + R()), 8, 6), mat); m.userData = { keepMaterial: true, o: place(R), s: speed * (0.7 + R() * 0.6), p: R() * 30 }; g.add(m); } g.userData.update = (t, h = 30) => g.children.forEach((m) => { const { o, s, p } = m.userData, u = (t * s + p) % h; m.position.set(o[0] + Math.sin(u * 0.7 + p) * 0.8, o[1] + u, o[2] + Math.cos(u * 0.6 + p) * 0.6); }); return g; }

/* ---------------------------------------------------------------- part 3: the Soviets, the deck, the drop */
/** Chazhma: a 459 ft Soviet range ship that began as an ore carrier, so a found freighter hull cleared of its cargo,
 *  painted light grey, with a big radar dome, masts and a helicopter deck over the stern. userData.heli = the deck */
export async function chazhma() {
  const g = new THREE.Group(), L = 140, k = L / 100, draft = 6.4, w = 0xd4d9d8, gr = 0x8b979c; const hull = unred(matte(await model(M('cargo'), { length: L })));
  hull.traverse((o) => { if (o.isMesh && o.name === 'Object_9') { o.material.color.set(0xa9b6bc); o.material.map = null; } });
  carve(hull, (x, y, z, o) => o.name === 'Object_9' || (y / k < 10.4 && x / k < 44) || (x / k < 50.1 && x / k >= 44 && y / k < 13.5) || x / k < -34.2 || (x / k < -31.5 && y / k > 17 && y / k < 24)); hull.position.y = -draft; // same trim as the explorer hull
  hull.position.y = 0; const f = new THREE.Box3().setFromObject(hull); hull.position.y = -draft - f.min.y; g.add(hull); const D = 10.4 * k - draft;
  g.add(box(34, 5, 15, w, 2, D + 2.5, 0), box(20, 4, 12, w, 5, D + 7, 0), box(9, 3.4, 13, w, 11, D + 10.6, 0), box(9.2, 1, 13.2, 0x2c3a44, 11.1, D + 11.2, 0), box(24, 3, 11, w, 33, D + 1.5, 0));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(6.4, 28, 18), new THREE.MeshStandardMaterial({ color: 0xf1f3ee })); dome.position.set(-1, D + 14.5, 0); g.add(dome); for (const [x, y, r] of [[33, 5.6, 2.8], [-20, 5, 2.4]]) { const d = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), dome.material); d.position.set(x, D + y, 0); g.add(d); }
  g.add(steel([...lattice(19, 0, D + 8, D + 29, 1.6, 0.5, 6, 0.16), ...lattice(-14, 0, D + 4, D + 24, 1.4, 0.5, 6, 0.15), [V(19, D + 24, -5), V(19, D + 24, 5), 0.16], [V(-14, D + 20, -4), V(-14, D + 20, 4), 0.14]], gr));
  const hx = -75, hy = D + 6, dk = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 0.6, 8).rotateY(Math.PI / 8), new THREE.MeshStandardMaterial({ color: 0x5f6b66 })); dk.position.set(hx, hy, 0); g.add(dk); const ring = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.1, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf0ecda })); ring.position.set(hx, hy + 0.33, 0); g.add(ring); const st = []; for (const z of [-7, 0, 7]) st.push([V(hx + 7, hy, z), V(hx + 11, D - 2, z * 0.7), 0.3], [V(hx - 4, hy, z), V(hx + 9, D - 2, z * 0.7), 0.3]); g.add(steel(st, w));
  g.userData.heli = V(hx, hy + 0.3, 0); g.userData.deckY = D; return g;
}
/** SB-10: the 155 ft salvage tug that stayed for two weeks. x is forward, waterline y = 0 */
export async function sb10() { const m = matte(await model(M('sb10'), { length: 47.2 }), 1.6), g = new THREE.Group(); const b = new THREE.Box3().setFromObject(m); m.position.y -= b.min.y + 4.2; g.add(m); return g; }
/** white water along a moving hull and behind it. place(t, x, z, yaw, speed, len, beam) every frame */
export function wake(n = 160, seed = 6) { const R = rnd(seed), g = new THREE.Group(), fm = new THREE.MeshBasicMaterial({ color: 0xe6f1f2, transparent: true, opacity: 0.55, depthWrite: false }); for (let i = 0; i < n; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(1, 8).rotateX(-Math.PI / 2), fm); f.userData = { keepMaterial: true, u: R(), v: R(), s: 0.5 + R() * 1.4 }; g.add(f); }
  g.userData.place = (t, o, x, z, yaw, sp, len, beam) => { const c = Math.cos(yaw), s = Math.sin(yaw), T = len * 2; g.children.forEach((f) => { const { u, v, s: q } = f.userData, w = (u + t * sp / T) % 1, lx = len / 2 - w * T, side = v < 0.5 ? -1 : 1, lz = side * (Math.min(1, w * 5) * beam * 0.5 + Math.max(0, w - 0.1) * beam * 0.9 * ((v * 2) % 1)), px = x + lx * c + lz * s, pz = z - lx * s + lz * c; f.position.set(px, o.userData.height(px, pz, t) + 0.12, pz); f.rotation.y = yaw; f.scale.set(q * beam * 0.16 * (1 - w * 0.6), 1, q * beam * 0.07 * (1 - w * 0.5)); }); }; return g; }
/** the drill floor under the derrick: rotary table, pipe racks and an iron roughneck; returns { set(phase, dir) } where one
 *  phase unit is one pipe length. Pipe lengths are shortened to 9 m so that a joint is always in the picture */
export function drillfloor(scene) {
  const J = 9, floor = 0x5c6663, y = 0xd9a02c; scene.add(box(40, 0.4, 30, floor, 0, -0.2, 0)); for (let i = -9; i <= 9; i++) scene.add(box(0.06, 0.02, 30, 0x434c4a, i * 2, 0.01, 0));
  const legs = []; for (const x of [-6.5, 6.5]) for (const z of [-6, 6]) legs.push([V(x, 0, z), V(x * 0.62, 34, z * 0.62), 0.42]); for (let h = 0; h < 5; h++) { const a = h * 6.4, b = a + 6.4, f = (q) => 1 - 0.38 * q / 34; for (const [p, q] of [[[-1, -1], [1, -1]], [[-1, -1], [-1, 1]], [[1, -1], [1, 1]]]) { const P = (c, hh) => V(c[0] * 6.5 * f(hh), hh, c[1] * 6 * f(hh)); if (h) legs.push([P(p, a), P(q, a), 0.2]); if (h) legs.push([P(p, a), P(q, b), 0.16], [P(q, a), P(p, b), 0.16]); } } scene.add(steel(legs, 0x3c464b, 8));
  const cyl = (r0, r1, h, c, n = 32) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })); const table = new THREE.Group(); table.add(cyl(1.75, 1.95, 0.5, 0x8a3a2a)); for (let i = 0; i < 8; i++) { const b = box(0.3, 0.16, 0.5, 0xe0d8c0, Math.cos(i * 0.785) * 1.4, 0.3, Math.sin(i * 0.785) * 1.4); b.rotation.y = -i * 0.785; table.add(b); } table.position.y = 0.25; scene.add(table);
  const joint = () => { const g = new THREE.Group(), p = cyl(0.36, 0.36, J - 0.9, 0xa9764a); p.position.y = J / 2; const c = cyl(0.56, 0.56, 0.85, 0xd8d2c0); c.position.y = J - 0.45; const s = cyl(0.375, 0.375, 0.3, 0xe8e4d6); s.position.y = 1.0; g.add(p, c, s); return g; }; const string = joint(), next = joint(), low = joint(); scene.add(string, next, low);
  const hook = new THREE.Group(); hook.add(box(2.6, 1.1, 1.4, y, 0, 0.6, 0), box(1.0, 1.4, 1.0, 0x39434a, 0, -0.5, 0), steel([[V(-0.8, 1, 0), V(-0.8, 40, 0), 0.06], [V(0.8, 1, 0), V(0.8, 40, 0), 0.06], [V(-0.8, 1, 0.4), V(-0.8, 40, 0.4), 0.06], [V(0.8, 1, 0.4), V(0.8, 40, 0.4), 0.06]], 0x222a2e)); scene.add(hook);
  const wr = new THREE.Group(); wr.add(box(2.6, 1.0, 1.5, y, 2.5, 0, 0), box(1.3, 0.35, 0.4, 0x39434a, 0.95, 0.25, 0.55), box(1.3, 0.35, 0.4, 0x39434a, 0.95, 0.25, -0.55), box(0.5, 2.6, 0.5, 0x39434a, 3.2, -1.4, 0)); scene.add(wr); const rack = []; for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) rack.push([V(-11 - c * 1.05, 0.2, -9.5 + r * 1.15), V(-10.6 - c * 1.05, 26, -9.5 + r * 1.15), 0.36]); scene.add(steel(rack, 0xa9764a, 12));
  // lower: new joint swings in (0–.3), spins and locks (.3–.55), all runs down (.6–1). dir < 0 plays it backwards
  return { table, set(ph) { const u = ((ph % 1) + 1) % 1, a = smooth(u, 0, 0.28), sp = smooth(u, 0.28, 0.5), d = smooth(u, 0.58, 0.98); string.position.set(0, 1.1 - J - 0.0 + J - J * d - 0 , 0); string.position.y = 1.1 - J * d - (J - 1.9); low.position.set(0, string.position.y - J, 0); next.position.set(lerp(-9, 0, a), lerp(6, 1.9 + 0.35, a) - 0.35 * sp - J * d + 0.1, lerp(-3.5, 0, a)); next.rotation.set(0, sp * 14, (1 - a) * 0.12); hook.position.set(next.position.x, next.position.y + J + 1.1, next.position.z); table.rotation.y = sp * 3; const k = smooth(u, 0.2, 0.3) * (1 - smooth(u, 0.5, 0.58)); wr.position.set(lerp(6.2, 0, k), 2.25, 0); return { spin: sp > 0 && sp < 1, u }; } };
}
export async function hardhat(m, col = 0xf0b429) { m.updateMatrixWorld(true); const p = V(0, 0, 0), h = new THREE.Mesh(new THREE.SphereGeometry(0.155, 20, 10, 0, 7, 0, 1.6), new THREE.MeshStandardMaterial({ color: col })), b = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.015, 24), h.material), hd = m.userData.bones.head || m.userData.bones.Head; if (!hd) return m; hd.getWorldPosition(p); hd.worldToLocal(p); const G = new THREE.Group(); G.add(h, b); m.add(G); const w = hd.getWorldPosition(V(0, 0, 0)); m.worldToLocal(w); G.position.copy(w).add(V(0, 0.105, 0.03)); m.updateMatrixWorld(true); hd.attach(G); return m; }
/** the forward section as two halves for the break-up: { bow, lost }. The 38 ft bow stays in the claw, the rest (sail, missile) goes */
export async function halves(opt = {}) { const cut = 8.6, n = (y, z) => Math.sin(y * 1.9 + z * 1.3) * 0.7 + Math.sin(z * 3.7 - y) * 0.4, out = {}; for (const k of ['bow', 'lost']) { const t = await target(opt), f = t.userData.forward; t.updateMatrixWorld(true); carve(t, (x, y, z) => (x > cut + n(y, z)) === (k === 'bow'), (m, p) => (Math.min(...p.map((q) => q.x)) < cut + 1.6 && Math.max(...p.map((q) => q.x)) > cut - 1.6 ? 0.8 : Infinity)); f.children.forEach((o) => { if (k === 'bow' && o === f.userData.missile) o.visible = false; }); if (k === 'bow') t.traverse((o) => { if (o === f.userData.missile) o.visible = false; }); out[k] = t; } return out; }

/* ---------------------------------------------------------------- part 4: the ending */
/** a canvas picture: draw(ctx, w, h) now, and again by calling .userData.redraw(k) */
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { redraw: (k) => { q.clearRect(0, 0, w, h); draw(q, w, h, k); t.needsUpdate = true; } }; t.userData.redraw(0); return t; }
/** the Soviet naval flag (white, pale-blue foot, star, hammer and sickle): the flag that covered the coffins */
export function navalFlagTex() { return canvasTex(1200, 800, (q, w, h) => { q.fillStyle = '#f1f0ea'; q.fillRect(0, 0, w, h); q.fillStyle = '#5b9bd0'; q.fillRect(0, h * 0.8, w, h * 0.2); q.fillStyle = q.strokeStyle = '#c62218'; const sx = w * 0.28, sy = h * 0.4, r = h * 0.26; q.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.382 : r; q[i ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * k, sy + Math.sin(a) * k); } q.closePath(); q.fill();
  const x = w * 0.7, y = h * 0.4; q.lineWidth = 34; q.lineCap = 'butt'; q.beginPath(); q.arc(x - 6, y - 10, 128, -1.25, 2.2); q.stroke(); q.save(); q.translate(x - 88, y + 98); q.rotate(-Math.PI / 4); q.fillRect(-52, -13, 60, 26); q.restore(); q.save(); q.translate(x, y); q.rotate(-Math.PI / 4); q.fillRect(-14, -96, 28, 250); q.fillRect(-66, -132, 112, 44); q.restore(); }); }
/** the steel casket, 3.2 m long, with or without the flag laid over it; y = 0 is its underside */
export function casket(flag = true) { const g = new THREE.Group(), L = 3.2, W = 1.64, H = 1.05, st = 0x8a9498; g.add(box(L, H, W, st, 0, H / 2, 0)); for (const x of [-1.55, -0.52, 0.52, 1.55]) g.add(box(0.1, H + 0.05, W + 0.08, 0x6d777b, x, H / 2, 0)); for (const x of [-1.2, 1.2]) for (const z of [-0.6, 0.6]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 18), new THREE.MeshStandardMaterial({ color: 0x41494c })); r.position.set(x, H + 0.08, z); r.visible = !flag; g.add(r); } if (flag) { const geo = new THREE.PlaneGeometry(2.9, 2.75, 40, 60), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), s = p.getY(i), a = Math.abs(s), e = W / 2 + 0.06; if (a <= e) p.setXYZ(i, x, H + 0.045, -s); else p.setXYZ(i, x * (1 + (a - e) * 0.03), H + 0.045 - (a - e), -Math.sign(s) * (e + 0.03 + 0.035 * Math.sin(x * 7 + s) * (a - e) * 3)); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: navalFlagTex(), side: THREE.DoubleSide, roughness: 1 })); m.castShadow = m.receiveShadow = true; g.add(m); } return g; }
/** seat a person made with pose 'sit': pelvis 0.12 above the seat height */
export function seat(m, y = 0.44) { m.updateMatrixWorld(true); const p = V(0, 0, 0); (m.userData.bones.pelvis || Object.values(m.userData.bones)[0]).getWorldPosition(p); m.position.y += y + 0.12 - p.y; return m; }
/** black curtain in front of the lens: set(0..1) */
export function curtain(world) { const m = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); m.userData.keepMaterial = true; m.renderOrder = 1000; m.position.z = -1; world.camera.add(m); world.scene.add(world.camera); return (k) => { m.material.opacity = clamp(k, 0, 1); m.visible = k > 0.001; }; }
/** people with bowed heads: hands folded in front */
export const mourn = (humans) => ({ ...humans.POSES.stand, neck: [0, 1, 0.5], spine: [0, 1, 0.06], upperarm_l: [0.28, -0.92, 0.25], lowerarm_l: [-0.62, -0.6, 0.6], upperarm_r: [-0.28, -0.92, 0.25], lowerarm_r: [0.62, -0.6, 0.6], grip: 0.4 });
/** typed page with black bars. words: [[text, x, y, size]] */
export function secretPage(seed, { bars = 0.6, words = [], stamp } = {}) { return canvasTex(700, 940, (q, w, h) => { const R = rnd(seed); q.fillStyle = '#efe9d9'; q.fillRect(0, 0, w, h); q.fillStyle = '#23211e'; for (let y = 90; y < 860; y += 34) { let x = 60; const end = R() < 0.16 ? 330 : 640; while (x < end) { const l = 24 + R() * 86; q.fillStyle = '#55514a'; q.fillRect(x, y + 7, Math.min(l, end - x), 10); x += l + 12; } if (R() < bars) { q.fillStyle = '#0b0b0b'; const a = 55 + R() * 160; q.fillRect(a, y - 4, 200 + R() * (380 - a * 0.8), 31); } } if (stamp) { q.save(); q.translate(w / 2, 480); q.rotate(-0.16); q.strokeStyle = q.fillStyle = '#c21d14'; q.lineWidth = 12; q.font = '700 110px Oswald, sans-serif'; q.textAlign = 'center'; const sw = q.measureText(stamp).width / 2 + 36; q.fillStyle = 'rgba(239,233,217,0.86)'; q.fillRect(-sw, -92, sw * 2, 150); q.strokeRect(-sw, -92, sw * 2, 150); q.fillStyle = '#c21d14'; q.fillText(stamp, 0, 24); q.restore(); } q.textAlign = 'left'; for (const [s, x, y, z] of words) { q.font = `700 ${z}px Oswald, sans-serif`; q.fillStyle = '#efe9d9'; q.fillRect(x - 14, y - z, q.measureText(s).width + 28, z * 1.3); q.fillStyle = '#1b1917'; q.fillText(s, x, y); } }); }
