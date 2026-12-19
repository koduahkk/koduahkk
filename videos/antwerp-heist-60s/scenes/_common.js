// Shared bits for the Antwerp diamond heist test: a generic round bank-vault door (no maker's marks), the wall of
// steel safe-deposit boxes, loose diamonds, envelopes, rubbish bags, and a basement room shell.
export const A = (p) => decodeURIComponent(new URL('../assets/' + p, import.meta.url).pathname);
const M = (THREE, c, r = 0.7, m = 0.0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

/** Round vault door, 2.2 m across, 0.6 m thick, hinged on its left edge (local x = -R). Faces +z when closed.
 *  userData.swing(a): opens it by a radians about the hinge. Bolts round the rim, a spoked handwheel, a dial. */
export function vaultDoor(THREE, { R = 1.1, thick = 0.55, bolts = true } = {}) {
  const pivot = new THREE.Group(), door = new THREE.Group();
  const steel = M(THREE, 0x7a8089, 0.45, 0.6), dark = M(THREE, 0x55595f, 0.5, 0.5), brass = M(THREE, 0xb89a5a, 0.35, 0.7);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, thick, 48), steel); disc.rotation.x = Math.PI / 2; door.add(disc);
  // stepped face
  const step = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.9, 0.06, 48), steel); step.rotation.x = Math.PI / 2; step.position.z = thick / 2 + 0.03; door.add(step);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.62, 0.025, 8, 48), dark); ring.position.z = thick / 2 + 0.07; door.add(ring);
  // locking bolts round the rim (edge of the door)
  for (let i = 0; i < (bolts ? 16 : 0); i++) {
    const a = (i / 16) * Math.PI * 2, b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 12), M(THREE, 0xc8ccd2, 0.3, 0.8));
    b.position.set(Math.cos(a) * (R + 0.08), Math.sin(a) * (R + 0.08), 0); b.rotation.z = a + Math.PI / 2; door.add(b);
  }
  // handwheel with spokes
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 16), brass); hub.rotation.x = Math.PI / 2; hub.position.set(0.15, -0.05, thick / 2 + 0.14); door.add(hub);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.3, s = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.7, 8), brass);
    s.position.set(0.15 + Math.cos(a) * 0.35, -0.05 + Math.sin(a) * 0.35, thick / 2 + 0.2); s.rotation.z = a + Math.PI / 2; door.add(s);
    const k = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), brass); k.position.set(0.15 + Math.cos(a) * 0.7, -0.05 + Math.sin(a) * 0.7, thick / 2 + 0.2); door.add(k);
  }
  // combination dial and keyhole plate, upper left of centre
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 32), M(THREE, 0x2e3136, 0.4, 0.5)); dial.rotation.x = Math.PI / 2; dial.position.set(-0.42, 0.42, thick / 2 + 0.1); door.add(dial);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.03), brass); plate.position.set(-0.42, 0.05, thick / 2 + 0.08); door.add(plate);
  const hole = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.08, 0.01), M(THREE, 0x111111)); hole.position.set(-0.42, 0.05, thick / 2 + 0.1); door.add(hole);
  // hinge block on the left
  const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.2, 0.5), dark); hinge.position.set(-R - 0.1, 0, 0); door.add(hinge);
  door.position.x = R; pivot.add(door); door.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  pivot.userData.swing = (a) => { pivot.rotation.y = -a; };
  pivot.userData.R = R; pivot.userData.door = door; pivot.userData.thick = thick;
  return pivot;
}

/** Concrete wall with a round opening (the vault's doorway) and a steel frame ring. Wall in the x-y plane at z=0. */
export function vaultWall(THREE, { R = 1.12, w = 8, h = 3.2, cy = 1.25, color = 0x66696e } = {}) {
  const g = new THREE.Group(); const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  const holeP = new THREE.Path(); holeP.absarc(0, cy, R + 0.02, 0, Math.PI * 2, true); s.holes.push(holeP);
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false, curveSegments: 48 }), M(THREE, color, 0.9));
  wall.position.z = -0.6; wall.receiveShadow = true; g.add(wall);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(R + 0.06, 0.08, 10, 48), M(THREE, 0x7d838c, 0.4, 0.6)); frame.position.set(0, cy, 0.02); g.add(frame);
  return g;
}

/** Wall of steel safe-deposit boxes: cols x rows small doors, each with a two-key lock. `open` = set of indices
 *  forced open (door hanging at an angle, dark inside, some drawers pulled out). Wall in x-y, facing +z. */
export function boxWall(THREE, { cols = 12, rows = 8, bw = 0.28, bh = 0.2, x0 = 0, y0 = 0.3, open = new Set(), seed = 1 } = {}) {
  const g = new THREE.Group(); let s = seed * 9301 + 49297; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const face = M(THREE, 0x7e838b, 0.45, 0.5), frame = M(THREE, 0x6c7076, 0.5, 0.5), inside = M(THREE, 0x3a3c41, 0.9), lockM = M(THREE, 0xc9a85e, 0.3, 0.7);
  const W = cols * bw, H = rows * bh;
  const back = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, H + 0.08, 0.5), frame); back.position.set(x0, y0 + H / 2, -0.25); g.add(back);
  for (let c = 0; c < cols; c++) for (let rr = 0; rr < rows; rr++) {
    const i = rr * cols + c, x = x0 - W / 2 + bw * (c + 0.5), y = y0 + bh * (rr + 0.5);
    if (open.has(i)) {
      const cav = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.03, bh - 0.03, 0.02), inside); cav.position.set(x, y, 0.005); g.add(cav);
      // the forced door hangs off its hinge
      const hp = new THREE.Group(); hp.position.set(x - bw / 2 + 0.012, y, 0.02);
      const d = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.025, bh - 0.025, 0.015), face); d.position.x = (bw - 0.025) / 2; hp.add(d);
      hp.rotation.y = -(0.9 + r() * 1.1); hp.rotation.z = (r() - 0.5) * 0.25; g.add(hp);
      if (r() < 0.35) { const dr = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.05, bh - 0.06, 0.32), M(THREE, 0x5a5e64, 0.6, 0.3)); dr.position.set(x, y - 0.01, 0.12 + r() * 0.08); g.add(dr); }
    } else {
      const d = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.02, bh - 0.02, 0.015), face); d.position.set(x, y, 0.01); g.add(d);
      for (const dx of [-0.035, 0.035]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 10), lockM); l.rotation.x = Math.PI / 2; l.position.set(x + dx, y, 0.024); g.add(l); }
    }
  }
  return g;
}

/** A loose brilliant-cut diamond (octahedron-ish), a few mm–1 cm across; bright so it reads in the comic look. */
export function diamond(THREE, size = 0.012) {
  // unshaded pale blue-white facets (kept out of the cel shading so a stone never goes dark), a tiny glint sprite on top
  const geo = new THREE.OctahedronGeometry(size, 0).toNonIndexed(), n = geo.attributes.position.count, col = new Float32Array(n * 3);
  for (let f = 0; f < n / 3; f++) { const v = [0.78, 0.9, 1.0, 0.86, 0.95, 0.7, 0.98, 0.82][f % 8]; for (let j = 0; j < 3; j++) col.set([v * 0.92, v * 0.97, v], (f * 3 + j) * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })); m.userData.keepMaterial = true;
  m.scale.y = 0.7; return m;
}

/** Plain manila envelope (no printing), lying flat, w x h metres. */
export function envelope(THREE, { w = 0.23, h = 0.11, color = 0xcdb48a } = {}) {
  const g = new THREE.Group(); const e = new THREE.Mesh(new THREE.BoxGeometry(w, 0.003, h), M(THREE, color, 0.9)); g.add(e);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.0035, h * 0.35), M(THREE, 0xbfa478, 0.9)); flap.position.set(0, 0.001, -h * 0.32); g.add(flap);
  return g;
}

/** Black plastic rubbish bag, tied at the top, ~0.6 m tall. `torn` spills it open on one side. */
export function binBag(THREE, { s = 1, color = 0x2f3238, seed = 1 } = {}) {
  const g = new THREE.Group(); const geo = new THREE.SphereGeometry(0.3 * s, 18, 14);
  const p = geo.attributes.position; let k = seed;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); k = (k * 16807) % 2147483647; const n = 1 + ((k / 2147483647) - 0.5) * 0.12;
    const sq = y < -0.15 * s ? 0.8 : 1; p.setXYZ(i, p.getX(i) * n * (y > 0.15 * s ? 0.75 : 1), y * 0.9 * sq, p.getZ(i) * n * (y > 0.15 * s ? 0.75 : 1)); }
  geo.computeVertexNormals();
  const bag = new THREE.Mesh(geo, M(THREE, color, 0.35, 0.1)); bag.position.y = 0.26 * s; bag.castShadow = true; g.add(bag);
  const neck = new THREE.Mesh(new THREE.ConeGeometry(0.07 * s, 0.16 * s, 10), M(THREE, color, 0.35, 0.1)); neck.position.y = 0.58 * s; g.add(neck);
  return g;
}

/** Plain basement room: floor, back wall at z = -d/2, side walls, ceiling with strip lights. Open toward +z. */
export function basement(THREE, { w = 8, d = 8, h = 3.2, wall = 0x66686c, floor = 0x48484a } = {}) {
  const g = new THREE.Group();
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M(THREE, floor, 0.85)); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; g.add(f);
  const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M(THREE, 0x6e6c68, 0.9)); c.rotation.x = Math.PI / 2; c.position.y = h; g.add(c);
  for (const sx of [-1, 1]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(d, h), M(THREE, wall, 0.9)); s.rotation.y = -sx * Math.PI / 2; s.position.set(sx * w / 2, h / 2, 0); s.receiveShadow = true; g.add(s); }
  return g;
}

/** Fluorescent strip light on the ceiling (a glowing bar plus a soft point light). */
export function strip(THREE, x, y, z, { len = 1.2, intensity = 2.2, color = 0xe8f0ff } = {}) {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.12), new THREE.MeshBasicMaterial({ color })); bar.userData.keepMaterial = true; g.add(bar);
  const l = new THREE.PointLight(color, intensity, 7, 1.6); l.position.y = -0.2; g.add(l);
  g.position.set(x, y, z); return g;
}

/** Forest from a found tree model (Sketchfab pines are alpha-textured leaf cards): each mesh of the model is one
 *  tree variant; `count` copies are scattered over area [[x0,x1],[z0,z1]] with random variant, height h[min,max]
 *  and turn. avoid(x,z) -> true skips a spot. Leaf cards get a hard alpha cut so they sort and ink cleanly. */
export async function forest(THREE, found, path, { count = 80, area = [[-20, 20], [-30, -4]], h = [8, 14], seed = 5, avoid = null, tint = null } = {}) {
  const src = await found.model(path, { height: 1 });
  src.updateMatrixWorld(true);
  const variants = [];
  src.traverse((o) => { if (!o.isMesh) return;
    for (const m of [].concat(o.material)) { m.transparent = false; m.alphaTest = 0.5; m.depthWrite = true; m.side = THREE.DoubleSide; m.metalness = 0; if (tint && m.color) m.color.multiply(new THREE.Color(tint)); }
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld); g.computeBoundingBox();
    const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3()); g.translate(-c.x, -bb.min.y, -c.z);
    const hh = bb.max.y - bb.min.y; variants.push({ g, m: o.material, hh }); });
  const out = new THREE.Group(); let k = seed * 7919 + 1; const R = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  for (let i = 0, tries = 0; i < count && tries < count * 20; tries++) {
    const x = area[0][0] + R() * (area[0][1] - area[0][0]), z = area[1][0] + R() * (area[1][1] - area[1][0]);
    if (avoid && avoid(x, z)) continue;
    const v = variants[Math.floor(R() * variants.length)], H = h[0] + R() * (h[1] - h[0]);
    const t = new THREE.Mesh(v.g, v.m); t.scale.setScalar(H / v.hh); t.position.set(x, 0, z); t.rotation.y = R() * 6.28; t.castShadow = true; out.add(t); i++;
  }
  return out;
}
