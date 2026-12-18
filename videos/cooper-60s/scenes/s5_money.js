// E (5.7 s): the demands laid out on a table under a hanging lamp: bundled twenty-dollar bills stacking up
// (bundles drop in), and four parachute packs. Generic bill art (no portrait, no real note design).
export const meta = { dur: 5.5, style: 'indoor', fov: 36, look: 'flat', shadowSize: 6, override: { fog: 0.0 } };
export async function build({ THREE, world }) {
  const { scene, camera } = world;
  const M = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const table = new THREE.Mesh(new THREE.BoxGeometry(4, 0.08, 2.2), M(0x33271e, 0.6)); table.position.y = -0.04; scene.add(table);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), M(0x2a2a2e)); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.8; scene.add(floor);
  // bill face: pale green, darker border, "20" in the corners, an oval in the middle
  const c = document.createElement('canvas'); c.width = 512; c.height = 216; const g = c.getContext('2d');
  g.fillStyle = '#6d8a62'; g.fillRect(0, 0, 512, 216); g.strokeStyle = '#1f3a24'; g.lineWidth = 10; g.strokeRect(12, 12, 488, 192);
  g.lineWidth = 3; g.strokeRect(28, 28, 456, 160); g.beginPath(); g.ellipse(256, 108, 58, 70, 0, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#1f3a24'; g.font = 'bold 54px Oswald, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [x, y] of [[70, 62], [442, 62], [70, 156], [442, 156]]) g.fillText('20', x, y);
  const bill = new THREE.CanvasTexture(c); bill.colorSpace = THREE.SRGBColorSpace;
  const top = new THREE.MeshStandardMaterial({ map: bill, roughness: 0.8 }), side = M(0x6f8464, 0.9), band = M(0x9a7e4a, 0.6);
  top.userData = {}; 
  const bw = 0.156, bd = 0.066, bh = 0.012;      // a bundle of 100 bills, ~12 mm thick
  const bundleGeo = new THREE.BoxGeometry(bw, bh, bd);
  const mats = [side, side, top, side, side, side];
  const bundles = [];
  for (let layer = 0; layer < 7; layer++) for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
    const b = new THREE.Group(); const m = new THREE.Mesh(bundleGeo, mats); b.add(m);
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, bh + 0.0008, bd + 0.0008), band); b.add(st);
    b.userData.home = new THREE.Vector3(-0.32 + i * (bw + 0.006), bh / 2 + layer * (bh + 0.001), 0.12 + j * (bd + 0.006));
    b.userData.t0 = 0.2 + (layer * 20 + i * 5 + j) * 0.018;
    scene.add(b); bundles.push(b);
  }
  // four parachute packs: canvas packs with webbing straps and a ripcord handle
  const canvas = M(0x44442c, 0.95), strap = M(0x2e2e26, 0.8), steel = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.3, metalness: 0.7 });
  const packs = [];
  for (let k = 0; k < 4; k++) {
    const p = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.48), canvas); body.position.y = 0.08; p.add(body);
    for (const z of [-0.12, 0.12]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.17, 0.04), strap); s.position.set(0, 0.08, z); p.add(s); }
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 14), steel); h.rotation.x = Math.PI / 2; h.position.set(0.12, 0.165, 0); p.add(h);
    p.position.set(-0.78 + k * 0.52, 0, -0.42); p.rotation.y = Math.PI / 2 + (k - 1.5) * 0.06;
    p.userData.t0 = 2.6 + k * 0.45; scene.add(p); packs.push(p);
  }
  const lamp = new THREE.PointLight(0xffe2b0, 7, 5, 2); lamp.position.set(0, 1.5, 0.1); scene.add(lamp);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.22, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x2c3a2e, side: THREE.DoubleSide })); shade.position.set(0, 1.62, 0.1); scene.add(shade);
  return (t, u) => {
    for (const b of bundles) { const k = THREE.MathUtils.clamp((t - b.userData.t0) / 0.25, 0, 1); b.visible = k > 0;
      b.position.copy(b.userData.home); b.position.y += (1 - k) * (1 - k) * 0.25; }
    for (const p of packs) { const k = THREE.MathUtils.clamp((t - p.userData.t0) / 0.3, 0, 1); p.visible = k > 0; p.position.y = (1 - k) * (1 - k) * 0.35; }
    camera.position.set(0.25 + u * 0.08, 0.6 - u * 0.08, 1.25 - u * 0.2);
    camera.lookAt(-0.05, 0.06, -0.05);
    world.aimKey(0, 0, 0);
    return 2;
  };
}
