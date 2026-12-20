// C, first half (3.4 s): an investigator's cork board (found, Sketchfab CC BY) covered in notes; in the middle a
// card with a plain head-and-shoulders silhouette and "TARGET", red string out to the notes. Slow push in.
import { A, glow } from './_common.js';
export const meta = { dur: 3.4, style: 'night', fov: 34, look: 'flat', shadowSize: 4 };
export async function build({ THREE, world, found, fx }) {
  const { scene, camera } = world;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 1 })); wall.position.set(0, 1.5, -0.08); scene.add(wall);
  const board = await found.model(A('models/corkboard/scene.gltf'), { length: 2.4 });
  board.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { m.metalness = 0; m.color && m.color.multiplyScalar(1.2); } });
  board.position.set(0, 0.35, 0); scene.add(board);
  const bb = new THREE.Box3().setFromObject(board), c = bb.getCenter(new THREE.Vector3()), zf = bb.max.z + 0.01;
  // silhouette card
  const cv = document.createElement('canvas'); cv.width = 300; cv.height = 380; const g = cv.getContext('2d');
  g.fillStyle = '#e8e2d2'; g.fillRect(0, 0, 300, 380); g.fillStyle = '#16171b';
  g.beginPath(); g.ellipse(150, 140, 58, 72, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(30, 320); g.quadraticCurveTo(40, 220, 150, 215); g.quadraticCurveTo(260, 220, 270, 320); g.fill();
  g.fillStyle = '#c0141c'; g.font = 'bold 42px sans-serif'; g.textAlign = 'center'; g.fillText('TARGET', 150, 365);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.53), new THREE.MeshBasicMaterial({ map: tex })); card.userData.keepMaterial = true;
  card.position.set(c.x, c.y + 0.02, zf + 0.01); card.rotation.z = -0.04; scene.add(card);
  const pin = glow(THREE, new THREE.SphereGeometry(0.018, 10, 8), 0xe02020); pin.position.set(c.x, c.y + 0.27, zf + 0.03); scene.add(pin);
  // red strings from the card's pin to points round the board
  const ends = [[-0.95, 0.4], [-0.8, -0.35], [0.9, 0.45], [0.85, -0.4], [-0.3, 0.5], [0.35, -0.5]];
  const strings = ends.map(([x, y]) => {
    const a = pin.position.clone(), b = new THREE.Vector3(c.x + x, c.y + y, zf + 0.03);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6), new THREE.MeshBasicMaterial({ color: 0xd0181c })); l.userData.keepMaterial = true;
    const e = glow(THREE, new THREE.SphereGeometry(0.014, 8, 6), 0xe02020); e.position.copy(b); scene.add(l, e);
    return { l, a, b };
  });
  const lamp = new THREE.SpotLight(0xffe2b0, 30, 8, 0.6, 0.6, 1.2); lamp.position.set(0.5, 2.8, 2.2); lamp.target.position.copy(c); scene.add(lamp, lamp.target);
  return (t, u) => {
    strings.forEach((s, i) => { const k = fx.seg(t, 0.2 + i * 0.25, 1.0 + i * 0.25); const b = s.a.clone().lerp(s.b, Math.max(k, 0.001));
      s.l.position.copy(s.a).add(b).multiplyScalar(0.5); s.l.scale.y = s.a.distanceTo(b); s.l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(s.a).normalize()); s.l.visible = k > 0; });
    camera.position.set(c.x + 0.25 - u * 0.15, c.y + 0.05, 3.2 - u * 1.1); camera.lookAt(c.x, c.y, 0);
    return camera.position.z;
  };
}
