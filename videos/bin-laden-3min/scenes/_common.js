// Shared bits for the Bin Laden raid remake: found helicopters with spinning rotors, the found compound,
// found snowy mountains tiled into a range. All models from Sketchfab (CC BY 4.0), credited in CREDITS.md.
export const A = (p) => decodeURIComponent(new URL('../assets/' + p, import.meta.url).pathname);

const lighten = (o, k, metal = 0.15) => o.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { m.metalness = metal; m.roughness = 0.6; m.color && m.color.multiplyScalar(k); } });

/** re-parent `mesh` under a pivot at its vertex centroid (the hub), so it can spin about its own centre */
function hubPivot(THREE, mesh) {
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
export async function blackhawk(THREE, found, { length = 19, bright = 2.6 } = {}) {
  const h = await found.model(A('models/blackhawk/scene.gltf'), { length });
  lighten(h, bright);
  h.updateMatrixWorld(true);
  let main, tail;
  h.traverse((o) => { if (o.isMesh && /main.rotor/i.test(o.parent.name)) main = o; if (o.isMesh && /TAIL.ROTOR/i.test(o.parent.name)) tail = o; });
  const mp = hubPivot(THREE, main), tp = hubPivot(THREE, tail);
  const g = new THREE.Group(); g.add(h);
  g.userData.spin = (t) => { mp.rotation.y = t * 26; tp.rotation.x = t * 60; };
  return g;
}

/** Chinook (Boeing CH-47, Sketchfab CC BY). */
export async function chinook(THREE, found, { length = 30, bright = 2.0 } = {}) {
  const h = await found.model(A('models/chinook/scene.gltf'), { length });
  lighten(h, bright);
  const g = new THREE.Group(); g.add(h); g.userData.spin = () => {};
  return g;
}

/** The Abbottabad compound (Sketchfab CC BY, "Osama bin laden House/compound"), ~length m along its long side.
 *  Toned down for night (the model's plaster is near white). */
export async function compound(THREE, found, { length = 62, k = 0.72 } = {}) {
  const c = await found.model(A('models/compound/scene.gltf'), { length });
  c.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { m.metalness = 0; m.color && m.color.multiplyScalar(k); } });
  return c;
}

/** a range of the found snowy mountain, tiled with seeded scale/rotation in a ring of [r0,r1] m around the origin */
export async function range(THREE, found, { count = 14, r = [500, 1800], size = [700, 1300], seed = 3, k = 0.8, skip } = {}) {
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const base = await found.model(A('models/mountain/scene.gltf'), { length: 1 });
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
export function glow(THREE, geo, color) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color })); m.userData.keepMaterial = true; return m; }

/** the town around the compound: found flat-roofed houses (Sketchfab CC BY "Desert Mud Concrete House Lowpoly") on
 *  a rough street grid, yaw in quarter turns, skipping cells where avoid(x,z) is true. */
export async function town(THREE, found, { area = [[-220, 220], [-220, 220]], cell = 22, h = [5, 9], seed = 4, avoid = null, k = 0.75 } = {}) {
  const src = await found.model(A('models/town/scene.gltf'), { height: 1 });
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
export async function texGround(THREE, found, name, { size = 800, repeat = 120, k = 0.6, y = 0 } = {}) {
  const map = await found.surface(A('tex/' + name), { repeat });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map, color: new THREE.Color(k, k, k), roughness: 1 }));
  g.rotation.x = -Math.PI / 2; g.position.y = y; g.receiveShadow = true; return g;
}
