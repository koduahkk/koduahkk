// C, second half (2.8 s) and R–S (9.8 s, params.watch): a dim government briefing room at night. Found conference
// table and office chairs (Sketchfab CC BY); officials in dark suits seen from behind (no faces, no seals) looking at
// a wall screen. params.watch: the screen shows a green night-vision feed of a compound; slow push on the screen.
import { A, glow } from './_common.js';
export const meta = { dur: 2.8, style: 'night', fov: 40, look: 'flat', shadowSize: 8 };
export async function build({ THREE, world, found, humans, params }) {
  const { scene, camera } = world;
  const M = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), M(0x2a2622)); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  for (const [w, x, z, ry] of [[10, 0, -4, 0], [10, -4.5, 0, Math.PI / 2], [10, 4.5, 0, -Math.PI / 2]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 3), M(0x4a4438)); p.position.set(x, 1.5, z); p.rotation.y = ry; scene.add(p); }
  // wood panel strips
  for (let x = -4.5; x <= 4.5; x += 0.9) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, 3, 0.03), M(0x2e2a24)); s.position.set(x, 1.5, -3.98); scene.add(s); }
  const table = await found.model(A('models/conftable/scene.gltf'), { length: 5.2, yaw: Math.PI / 2 });
  table.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { m.metalness = 0; m.color && m.color.multiplyScalar(0.8); } });
  scene.add(table); const tb = new THREE.Box3().setFromObject(table); const top = tb.max.y;
  // screen on the far wall
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360; const g = cv.getContext('2d');
  if (params.watch) {
    g.fillStyle = '#0c2a12'; g.fillRect(0, 0, 640, 360); g.fillStyle = '#3fa04e';
    g.beginPath(); g.moveTo(140, 300); g.lineTo(520, 300); g.lineTo(560, 80); g.lineTo(260, 60); g.closePath(); g.fill();
    g.fillStyle = '#7fe08a'; g.fillRect(300, 150, 120, 80); g.fillRect(330, 120, 60, 30); g.strokeStyle = '#a8ffb0'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(320, 0); g.lineTo(320, 360); g.moveTo(0, 180); g.lineTo(640, 180); g.stroke();
    g.font = '18px monospace'; g.fillStyle = '#a8ffb0'; g.fillText('LIVE  01:02:14Z', 20, 30);
  } else {
    g.fillStyle = '#0c1424'; g.fillRect(0, 0, 640, 360); g.strokeStyle = '#3c64ff'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(120, 260); g.bezierCurveTo(200, 120, 330, 210, 420, 120); g.lineTo(520, 160); g.stroke();
    g.fillStyle = '#ff2a2a'; g.beginPath(); g.arc(470, 150, 9, 0, 7); g.fill(); g.font = 'bold 22px sans-serif'; g.fillText('CLASSIFIED', 40, 40);
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.46), new THREE.MeshBasicMaterial({ map: tex })); scr.userData.keepMaterial = true; scr.position.set(0, 1.7, -3.95); scene.add(scr);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(2.72, 1.58, 0.05), M(0x111214)); bezel.position.set(0, 1.7, -3.99); scene.add(bezel);
  const glowL = new THREE.PointLight(params.watch ? 0x6aff80 : 0x6a8cff, 3, 7, 1.5); glowL.position.set(0, 1.6, -3.2); scene.add(glowL);
  const lamp = new THREE.PointLight(0xffd8a0, 5, 9, 1.4); lamp.position.set(0, 2.8, 1); scene.add(lamp);
  // chairs and seated officials along both sides, facing the table; two standing at the back
  const chairB = await found.model(A('models/chair/scene.gltf'), { height: 1.05 });
  chairB.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { m.metalness = 0.1; m.color && m.color.multiplyScalar(1.3); } });
  const seats = [];
  for (const side of [-1, 1]) for (const z of [-1.6, -0.6, 0.4, 1.4]) seats.push([side * 1.05, z, side]);
  let i = 0;
  for (const [x, z, side] of seats) {
    const face = params.watch ? Math.PI + side * 0.35 : (side < 0 ? Math.PI / 2 : -Math.PI / 2) + (side < 0 ? -0.5 : 0.5);
    const ch = chairB.clone(); ch.position.set(x * 1.05, 0, z); ch.rotation.y = face + (params.chairYaw ?? 0); scene.add(ch);
    if (i++ % 4 === 3) continue;
    const p = await humans.human({ body: 'man', outfit: 'suit', pose: 'sit', seed: 60 + i, hair: ['short', 'receding', 'side', 'balding'][i % 4] });
    p.position.set(x * 1.05, 0.0, z); p.rotation.y = face; scene.add(p);
  }
  const watch = !!params.watch;
  return (t, u) => {
    if (watch) { camera.position.set(0.3 - u * 0.2, 1.55, 4.4 - u * 1.6); camera.lookAt(0, 1.25, -3.9); }
    else { camera.position.set(2.6 - u * 0.5, 2.1, 3.6 - u * 0.3); camera.lookAt(-0.2, 0.9, -1.2); }
    return camera.position.distanceTo(new THREE.Vector3(0, 1, 0));
  };
}
