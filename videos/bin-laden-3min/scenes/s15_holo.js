// N, O, P: the plan, on a hologram table in a dark planning room (params.mode):
//   route (17 s)  purple hologram mountains (found model); two green helicopter holograms fly a low dashed route
//                 along the valleys, under red radar domes on the peaks
//   rope  (11.3 s) the compound as a blue hologram (found model); helicopter 1 hovers over the main house and
//                 green figures slide down ropes onto the roof
//   front (10.7 s) helicopter 2 puts a team down at the front; red arrows close in from several sides
import { A, blackhawk, compound } from './_common.js';
export const meta = { dur: 11, style: 'hologram', fov: 34, look: 'flat', shadowSize: 6 };
export async function build({ THREE, world, found, fx, params }) {
  const { scene, camera } = world;
  const mode = params.mode || 'route';
  const table = await found.model(A('models/conftable/scene.gltf'), { length: 4.4 });
  table.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { m.metalness = 0; m.color && m.color.multiplyScalar(0.5); } });
  scene.add(table); const top = new THREE.Box3().setFromObject(table).max.y;
  const grid = fx.holoGrid(4.0, 40); grid.scale.z = 0.33; grid.position.y = top + 0.01; scene.add(grid);
  const glowL = new THREE.PointLight(0x6a50ff, 3, 6); glowL.position.set(0, top + 0.8, 0.4); scene.add(glowL);
  const G = 0x39ff5a, holoH = async (len = 0.34) => { const h = await blackhawk(THREE, found, { length: len }); fx.hologram(h, { color: G, edge: 0xb8ffc0, strength: 0.6 }); return h; };
  const add = new THREE.Group(); add.position.y = top + 0.02; scene.add(add);
  const lineMat = (c, o = 1) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }); return m; };
  const keep = (o) => { o.userData.keepMaterial = true; return o; };
  let tick = () => {};
  if (mode === 'route') {
    const mts = await found.model(A('models/mountain/scene.gltf'), { length: 1.5 }); fx.hologram(mts, { color: 0x8a3cff, edge: 0xd2a8ff, strength: 0.55 });
    const tiles = new THREE.Group(); [[-1.2, 0, 0], [0, 0, 1.4], [1.2, 0, 0.6]].forEach(([x, z, r]) => { const m = mts.clone(); m.position.set(x, 0, z * 0.08); m.rotation.y = r; m.scale.y = 1.1; tiles.add(m); });
    add.add(tiles);
    // route: a dashed line weaving between the peaks, low
    const pts = []; for (let i = 0; i <= 60; i++) { const s = i / 60; pts.push(new THREE.Vector3(-1.9 + s * 3.8, 0.07 + 0.02 * Math.sin(s * 9), 0.35 * Math.sin(s * 7.5) + 0.05)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const dashes = []; for (let i = 0; i < 70; i++) { const p = curve.getPoint(i / 70), q = curve.getPoint(i / 70 + 0.006); const d = keep(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.006, 0.006), lineMat(0x5cff7a))); d.position.copy(p); d.lookAt(q); d.rotateY(Math.PI / 2); add.add(d); dashes.push(d); }
    const domes = [[-1.2, 0.35, 0.0], [0.05, 0.4, 0.15], [1.2, 0.35, 0.05]].map(([x, y, z]) => { const d = keep(new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 16, 0, 6.29, 0, Math.PI / 2), lineMat(0xff2a3a, 0.07))); d.position.set(x, 0, z); add.add(d);
      const ring = keep(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.004, 6, 64), lineMat(0xff3a4a, 0.8))); ring.rotation.x = Math.PI / 2; d.add(ring); return d; });
    const h1 = await holoH(0.2), h2 = await holoH(0.2); add.add(h1, h2);
    tick = (t, u) => {
      dashes.forEach((d, i) => { d.visible = i / 70 < Math.min(1, t / 6); });
      for (const [h, off] of [[h1, 0], [h2, 0.05]]) { const s = Math.min(0.98, Math.max(0, t / 15 - off)); const p = curve.getPoint(s), q = curve.getPoint(Math.min(1, s + 0.01)); h.position.copy(p); h.position.y += 0.03; h.lookAt(q.x, p.y + 0.03, q.z); h.userData.spin(t); }
      domes.forEach((d, i) => { d.scale.setScalar(1 + 0.03 * Math.sin(t * 3 + i)); });
      camera.position.set(-1.4 + u * 1.2, top + 1.9 - u * 0.3, 3.4 - u * 0.3); camera.lookAt(-0.2 + u * 0.4, top, 0);
    };
  } else {
    const L = 2.6, f = L / 62;
    const comp = await compound(THREE, found, { length: L });
    comp.traverse((x) => { if (x.isMesh && /Plane\.011|Branch|Trunk|Metal|Grass|Soil|Brick/.test([].concat(x.material)[0].name)) x.visible = false; }); fx.hologram(comp, { color: 0x2f6bff, edge: 0xa8c4ff, strength: 0.2 }); add.add(comp);
    const roof = new THREE.Vector3(-3 * f, 8.6 * f, 9 * f);
    const h1 = await holoH(); h1.scale.setScalar(19 * f / 0.34); add.add(h1);
    const fig = () => { const g = new THREE.Group(); const b = keep(new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.035, 4, 8), lineMat(G, 0.9))); b.position.y = 0.03; g.add(b); const hd = keep(new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), lineMat(G, 0.9))); hd.position.y = 0.067; g.add(hd); g.scale.setScalar(1.7); return g; };
    const ropes = [], men = [];
    for (let i = 0; i < 2; i++) { const r = keep(new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 1, 4), lineMat(0xb8ffc0, 0.8))); add.add(r); ropes.push(r);
      for (let j = 0; j < 3; j++) { const m = fig(); add.add(m); men.push([m, i, j]); } }
    const hov = roof.clone().add(new THREE.Vector3(0, 0.24, 0));
    let h2, arrows = [];
    if (mode === 'front') {
      h2 = await holoH(); h2.scale.setScalar(19 * f / 0.34); add.add(h2);
      const team2 = []; for (let j = 0; j < 4; j++) { const m = fig(); add.add(m); team2.push(m); }
      const arrow = (from, to) => { const g = new THREE.Group(); const dir = to.clone().sub(from), len = dir.length();
        const shaft = keep(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 1), lineMat(0xff2a3a))); shaft.position.z = 0.5; g.add(shaft);
        const head = keep(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 3), lineMat(0xff2a3a))); head.rotation.x = Math.PI / 2; head.position.z = 1; g.add(head);
        g.position.copy(from); add.add(g); add.updateMatrixWorld(true); g.lookAt(add.localToWorld(to.clone())); g.userData.len = len; add.add(g); return g; };
      const house = new THREE.Vector3(-3 * f, 0.03, 9 * f);
      arrows = [[0.75, 0.03, 0.75], [-0.9, 0.03, 0.75], [0.9, 0.03, -0.15]].map((p) => arrow(new THREE.Vector3(...p), house));
      h1.position.copy(hov); h1.rotation.y = -0.6;
      tick = (t, u) => {
        h1.userData.spin(t); h2.userData.spin(t);
        ropes.forEach((r) => (r.visible = false)); men.forEach(([m, i, j]) => { m.position.set(roof.x - 0.05 + j * 0.04, roof.y, roof.z + i * 0.04); });
        const k = fx.seg(t, 0.5, 4.5); h2.position.set(1.6 - k * 0.55, 0.05 + (1 - k) * 0.5, 0.3 + k * 0.15); h2.rotation.y = -1.9;
        team2.forEach((m, j) => { const s = fx.seg(t, 5 + j * 0.3, 7 + j * 0.3); m.position.set(1.05 - s * 0.55 + j * 0.03, 0, 0.45 + s * 0.05 - j * 0.04); m.visible = t > 4.8; });
        arrows.forEach((a, i) => { const s = fx.seg(t, 6.5 + i * 0.6, 8 + i * 0.6); a.scale.set(1, 1, Math.max(0.001, s * a.userData.len * 0.85)); a.visible = s > 0; });
        camera.position.set(2.4 - u * 0.5, top + 1.9 - u * 0.2, 2.8 - u * 0.3); camera.lookAt(0.1, top + 0.15, 0.1);
      };
    } else {
      tick = (t, u) => {
        const k = fx.seg(t, 0, 3.5); h1.position.copy(hov).add(new THREE.Vector3((1 - k) * -1.6, (1 - k) * 0.3, (1 - k) * -0.8)); h1.rotation.y = -0.6; h1.userData.spin(t);
        ropes.forEach((r, i) => { const d = fx.seg(t, 3.8, 4.6); const top2 = hov.clone().add(new THREE.Vector3(-0.04 + i * 0.08, -0.05, 0)); const L2 = 0.2 * d; r.scale.y = Math.max(0.001, L2); r.position.copy(top2).add(new THREE.Vector3(0, -L2 / 2, 0)); r.visible = d > 0; });
        men.forEach(([m, i, j]) => { const s = fx.seg(t, 5 + j * 1.2 + i * 0.4, 6.2 + j * 1.2 + i * 0.4); m.position.copy(hov).add(new THREE.Vector3(-0.04 + i * 0.08, -0.1 - s * 0.14 - 0.07, 0)); m.visible = t > 5 + j * 1.2 + i * 0.4; if (s >= 1) m.position.x += (j - 1) * 0.04; });
        camera.position.set(-1.5 + u * 0.3, top + 0.75 - u * 0.1, 1.6 - u * 0.2); camera.lookAt(-0.12, top + 0.32, 0.35);
      };
    }
  }
  return (t, u) => { tick(t, u); return 2.5; };
}
