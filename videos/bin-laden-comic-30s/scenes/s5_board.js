// S5 (22.05–23.38): investigation corkboard close-up: map, unknown-target poster (no likeness),
// red strings to pins, newspaper clipping, sticky note, unit emblem. Slow push.
export const meta = { dur: 1.33, style: 'interior', fov: 30, look: 'flat', shadowSize: 3,
  override: { flat: { hemi: 3.0, point: 0.6, exposure: 1.1 } } };

function tex(THREE, w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function build({ THREE, world, props }) {
  const { scene, camera } = world;
  const font = (px, w = 900) => `${w} ${px}px Inter, "DejaVu Sans", sans-serif`;
  const card = (w, h, texture, x, y, z = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.004), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 }));
    m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = m.receiveShadow = true; scene.add(m); return m;
  };
  // cork
  const cork = tex(THREE, 1024, 640, (g, w, h) => {
    g.fillStyle = '#a77a4c'; g.fillRect(0, 0, w, h);
    const R = props.rng(4); for (let i = 0; i < 9000; i++) { g.fillStyle = R() < 0.5 ? '#8f6238' : '#bd9363'; g.fillRect(R() * w, R() * h, 2, 2); }
  });
  card(3.2, 2.0, cork, 0, 0, -0.01);
  // map of the district
  const map = tex(THREE, 1024, 900, (g, w, h) => {
    g.fillStyle = '#eee9dc'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#555'; g.lineWidth = 5; g.beginPath();
    const R = props.rng(7); const pts = [];
    for (let a = 0; a < Math.PI * 2; a += 0.12) { const r = 330 + (R() - 0.5) * 120; pts.push([w / 2 + Math.cos(a) * r * 1.1, h / 2 + Math.sin(a) * r]); }
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
    g.strokeStyle = '#999'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(R() * w, R() * h); g.bezierCurveTo(R() * w, R() * h, R() * w, R() * h, R() * w, R() * h); g.stroke(); }
    g.fillStyle = '#333'; g.font = font(34, 700);
    g.fillText('HARIPUR', 170, 640); g.fillText('DISTRICT', 170, 680); g.fillText('ABBOTTABAD', 520, 420); g.fillText('MANSEHRA', 560, 180);
    g.fillStyle = '#c21d1d'; g.beginPath(); g.arc(620, 450, 14, 0, 7); g.fill();
  });
  card(1.25, 1.1, map, -0.55, 0.12, 0.002, 0.03);
  // unknown target poster
  const poster = tex(THREE, 600, 760, (g, w, h) => {
    g.fillStyle = '#f2efe6'; g.fillRect(0, 0, w, h); g.fillStyle = '#20232b'; g.fillRect(40, 40, w - 80, 560);
    g.fillStyle = '#5b6070'; g.beginPath(); g.arc(w / 2, 260, 110, 0, 7); g.fill(); g.fillRect(w / 2 - 190, 390, 380, 210);
    g.fillStyle = '#f2efe6'; g.font = font(200); g.textAlign = 'center'; g.fillText('?', w / 2, 330);
    g.fillStyle = '#c21d1d'; g.font = font(64); g.fillText('TARGET', w / 2, 690);
  });
  card(0.62, 0.79, poster, 0.32, 0.12, 0.006, -0.04);
  // newspaper clipping
  const news = tex(THREE, 700, 300, (g, w, h) => {
    g.fillStyle = '#e6e1d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.font = font(40, 700); g.fillText('The Morning Ledger', 30, 60);
    g.fillRect(30, 75, w - 60, 4); g.font = font(84); g.fillText('U.S. ATTACKED', 30, 170);
    g.fillStyle = '#777'; for (let y = 200; y < 290; y += 16) g.fillRect(30, y, w - 60 - (y % 3) * 40, 8);
  });
  card(0.7, 0.3, news, -0.35, -0.62, 0.008, 0.06);
  // sticky note and emblem
  const sticky = tex(THREE, 256, 256, (g, w, h) => { g.fillStyle = '#f2d14a'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.font = font(110); g.fillText('#4', 40, 170); });
  card(0.22, 0.22, sticky, 0.78, -0.55, 0.01, 0.12);
  const emblem = tex(THREE, 512, 512, (g, w) => {
    g.fillStyle = '#1d2b55'; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill();
    g.strokeStyle = '#d4a93a'; g.lineWidth = 20; g.beginPath(); g.arc(256, 256, 220, 0, 7); g.stroke();
    g.fillStyle = '#d4a93a'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.beginPath(); g.arc(256 + Math.cos(a) * 180, 256 + Math.sin(a) * 180, 12, 0, 7); g.fill(); }
    g.beginPath(); g.moveTo(256, 120); g.lineTo(300, 300); g.lineTo(256, 390); g.lineTo(212, 300); g.closePath(); g.fill(); // trident blade
    g.fillRect(150, 240, 212, 22);
  });
  card(0.5, 0.5, emblem, 1.15, 0.62, 0.004, 0.05);
  // photo of a compound
  const photo = tex(THREE, 400, 300, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#7d8a6c'; g.fillRect(16, 16, w - 32, h - 60);
    g.fillStyle = '#d9d4c4'; g.fillRect(140, 80, 140, 120); g.fillStyle = '#4a4a4a'; for (let i = 0; i < 3; i++) g.fillRect(160 + i * 40, 110, 16, 20);
  });
  card(0.42, 0.32, photo, 0.95, 0.05, 0.007, -0.1);
  // pins and strings
  const pinM = props.mat.flat(0xd01818), strM = new THREE.MeshStandardMaterial({ color: 0xc81515, roughness: 0.6 });
  const pin = (x, y) => { const p = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), pinM); p.position.set(x, y, 0.04); scene.add(p); return p.position; };
  const hub = pin(0.32, 0.1);
  for (const [x, y] of [[-0.62, 0.15], [-0.9, -0.15], [-0.2, 0.55], [-0.4, -0.55], [0.95, 0.1], [0.78, -0.5], [1.1, 0.55]]) {
    const a = pin(x, y), d = a.clone().sub(hub), len = d.length();
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, len, 5), strM);
    s.position.copy(hub).add(a).multiplyScalar(0.5); s.position.z = 0.035;
    s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); scene.add(s);
  }
  const lamp = new THREE.PointLight(0xffd2a0, 3, 6); lamp.position.set(0.5, 1.2, 1.6); scene.add(lamp);
  world.key.position.set(2, 4, 6); world.key.intensity = 1.5; world.aimKey(0, 0, 0);
  return (t, u) => {
    camera.position.set(0.05 - u * 0.05, 0.02, 2.5 - u * 0.25);
    camera.lookAt(0.05, 0.05, 0); camera.rotation.z = 0.02 - u * 0.02;
    return 2.4;
  };
}
