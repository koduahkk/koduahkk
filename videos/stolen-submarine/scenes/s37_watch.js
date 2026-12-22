// What a watcher sees through binoculars: an ordinary ship, doing nothing at all.
import * as C from './_common.js';
export const meta = { dur: 4.5, style: 'sea', fov: 20, look: 'flat', shadowSize: 200, override: { fog: 0.0012 } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world; const o = sea.ocean({ amp: 0.9, dir: 2.2, size: 700, div: 170 }); scene.add(o); const S = await C.explorer(); scene.add(S);
  const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const q = c.getContext('2d'); q.fillStyle = '#000'; q.fillRect(0, 0, 1920, 1080); q.globalCompositeOperation = 'destination-out'; for (const x of [660, 1260]) { q.beginPath(); q.arc(x, 540, 500, 0, 7); q.fill(); } q.globalCompositeOperation = 'source-over'; q.fillStyle = 'rgba(0,0,0,0.75)'; for (let i = -4; i <= 4; i++) q.fillRect(1258 + i * 60, i % 2 ? 530 : 520, 3, i % 2 ? 20 : 40); q.fillRect(1010, 539, 500, 2);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6 * 1.112, 1.0 * 1.0), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, fog: false })); m.userData.keepMaterial = true; m.renderOrder = 50; m.position.z = -2.75; const h = 2 * 2.75 * Math.tan(10 * Math.PI / 180); m.scale.set(h * 16 / 9 / (1.6 * 1.112), h, 1); camera.add(m); scene.add(camera);
  return (t) => { sea.ride(S, o, t, { len: 188, beam: 28, yaw: 0.12, k: 0.4 }); camera.position.set(-60 + t * 3, 9 + 0.5 * Math.sin(t * 1.3), 640); camera.lookAt(-6 + 4 * Math.sin(t * 0.9), 24 + 1.6 * Math.sin(t * 1.7), 0); return 640; };
}
