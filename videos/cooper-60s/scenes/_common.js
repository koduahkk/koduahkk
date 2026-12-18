// Shared bits for the D. B. Cooper film: asset paths, the 727 (found model, livery painted plain), the cabin shell.
export const A = (p) => decodeURIComponent(new URL('../assets/' + p, import.meta.url).pathname);

export async function tex(found, path, repeat = 1) { return found.surface(A(path), { repeat }); }

/** the Boeing 727 (CC BY, Sketchfab), nose towards -x, wheels on y = 0. Object_2 is a dark translucent overlay
 *  that turns the wings olive in the flat look: hidden. */
export async function jet(THREE, found, { length = 44, gear = true } = {}) {
  return found.model(A('models/b727/scene.gltf'), { length, hide: '^Object_2 ' });
}

/** the 727's ventral airstair under the tail, hinged at its top: returns a group to add to the jet group (jet at
 *  length 44: fuselage underside at the hinge ~ (13.4, 3.0, 0)). setOpen(k): 0 = stowed flush, 1 = hanging ~40° down. */
export function airstair(THREE, { steps = 11, length = 3.6, width = 0.9 } = {}) {
  const hinge = new THREE.Group(); hinge.position.set(13.4, 3.0, 0);
  const M = (c, r = 0.6, m = 0.3) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const alu = M(0xb4b8bc), dark = M(0x2a2c30, 0.8, 0.1);
  const stair = new THREE.Group(); hinge.add(stair);
  for (const z of [-width / 2, width / 2]) { const s = new THREE.Mesh(new THREE.BoxGeometry(length, 0.22, 0.06), alu); s.position.set(length / 2, -0.11, z); stair.add(s); }
  for (let i = 0; i < steps; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, width), dark); t.position.set(0.25 + i * (length - 0.4) / (steps - 1), -0.05, 0); stair.add(t); }
  const skin = new THREE.Mesh(new THREE.BoxGeometry(length, 0.04, width + 0.1), M(0xe8e8e4, 0.5, 0.2)); skin.position.set(length / 2, -0.24, 0); stair.add(skin);
  hinge.userData.setOpen = (k) => { stair.rotation.z = -0.7 * k; };
  hinge.userData.end = (k) => new THREE.Vector3(length * Math.cos(0.7 * k), -length * Math.sin(0.7 * k), 0).add(hinge.position);
  return hinge;
}

/** 727 coach cabin shell along z (aft = +z): floor at y=0, sidewalls with windows, open hat racks, light strip.
 *  returns a group; userData.rows = z of each seat row (front to back). */
export async function cabin(THREE, found, { rows = 8, pitch = 0.86, aft = 0, colour = 0xd9d2c2 } = {}) {
  const g = new THREE.Group();
  const L = rows * pitch + 4, z0 = aft - L + 1.5;
  const W = 3.5, H = 2.15;
  // cross-section: flat floor, sidewalls bowing out, rounded ceiling
  const s = new THREE.Shape();
  s.moveTo(-W / 2 + 0.15, 0); s.lineTo(W / 2 - 0.15, 0);
  s.quadraticCurveTo(W / 2 + 0.05, 0.9, W / 2 - 0.05, 1.55);
  s.quadraticCurveTo(W / 2 - 0.4, H, 0, H + 0.05);
  s.quadraticCurveTo(-W / 2 + 0.4, H, -W / 2 + 0.05, 1.55);
  s.quadraticCurveTo(-W / 2 - 0.05, 0.9, -W / 2 + 0.15, 0);
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false, curveSegments: 16 }),
    new THREE.MeshStandardMaterial({ color: colour, roughness: 0.9, side: THREE.BackSide }));
  shell.position.z = z0; g.add(shell);
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, L), new THREE.MeshStandardMaterial({ color: 0x4a5a78, roughness: 1, map: await tex(found, 'tex/dirty_carpet', 6) }));
  carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, 0.005, z0 + L / 2); carpet.receiveShadow = true; g.add(carpet);
  // windows: small rounded dark panes, one per row, grey daylight behind
  const winM = new THREE.MeshBasicMaterial({ color: 0x9aa4b0 });
  const frameM = new THREE.MeshStandardMaterial({ color: 0xb9b1a2, roughness: 0.8 });
  const rows_ = [];
  for (let i = 0; i < rows; i++) rows_.push(aft - (rows - 1 - i) * pitch);
  for (const sx of [-1, 1]) for (const z of rows_) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.34), winM); w.userData.keepMaterial = true;
    w.position.set(sx * (W / 2 - 0.02), 1.12, z - 0.25); w.rotation.y = -sx * Math.PI / 2; w.rotation.z = sx * 0.12; g.add(w);
    const f = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 20), frameM); f.scale.set(0.8, 1.1, 1);
    f.position.copy(w.position).add(new THREE.Vector3(-sx * 0.01, 0, 0)); f.rotation.copy(w.rotation); g.add(f);
  }
  // open hat racks (the 1960s-70s parcel shelf) and a centre light strip
  const rackM = new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: 0.8 });
  for (const sx of [-1, 1]) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, L - 1), rackM); shelf.position.set(sx * (W / 2 - 0.42), 1.86, z0 + L / 2); g.add(shelf);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, L - 1), rackM); lip.position.set(sx * (W / 2 - 0.68), 1.9, z0 + L / 2); g.add(lip);
  }
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.5, L - 1), new THREE.MeshBasicMaterial({ color: 0xfff6e2 }));
  strip.rotation.x = Math.PI / 2; strip.position.set(0, H - 0.02, z0 + L / 2); strip.userData.keepMaterial = true; g.add(strip);
  // aft bulkhead
  const bh = new THREE.Mesh(new THREE.PlaneGeometry(W, H + 0.1), new THREE.MeshStandardMaterial({ color: 0xbdb4a4, roughness: 0.9 }));
  bh.position.set(0, H / 2, aft + 1.6); bh.rotation.y = Math.PI; g.add(bh);
  g.userData = { rows: rows_, W, H };
  return g;
}

/** a row of three seats (found model), facing -z, outer edge at x = side * 1.55 */
export async function seatRow(THREE, found, side, { tint = 0x7a6248 } = {}) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const m = await found.model(A('models/seat/scene.gltf'), { height: 1.08, tint });
    m.position.x = side * (0.42 + i * 0.5); g.add(m);
  }
  return g;
}
