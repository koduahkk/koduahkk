import { A } from './_common.js';
// I (7.7 s): February 1980, a sandy bank of the Columbia River under a grey sky. A child's spade stands in a fresh
// hole; three rotted, rubber-banded bundles of twenties lie half out of the sand. Slow low push in.
export const meta = { dur: 7.5, style: 'day', fov: 38, look: 'flat', shadowSize: 6, override: { fog: 0.0 } };
export async function build({ THREE, world, found }) {
  const { scene, camera } = world;
  await found.sky(world, A('sky/beach_cloudy_bridge/sky.jpg'), { yaw: -0.55, grounded: { height: 1.7, radius: 60 } });
  const M = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  // a soft dark patch of damp, dug sand (radial alpha) with little heaps of spoil around it
  const c = document.createElement('canvas'); c.width = c.height = 128; const g2 = c.getContext('2d');
  const gr = g2.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, 'rgba(60,46,32,0.95)'); gr.addColorStop(1, 'rgba(60,46,32,0)');
  g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
  const damp = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  damp.rotation.x = -Math.PI / 2; damp.position.y = 0.003; damp.userData.keepMaterial = true; scene.add(damp);
  // bundles: faded green-grey, ragged, one band left
  const billM = M(0x545a42), edgeM = M(0x76765c), band = M(0x5a4030, 0.7);
  const mk = (x, z, ry, rx, sink) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.035, 0.066), [edgeM, edgeM, billM, edgeM, edgeM, edgeM]); g.add(b);
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.037, 0.068), band); r.position.x = 0.03; g.add(r);
    g.position.set(x, 0.017 - sink, z); g.rotation.set(rx, ry, 0); scene.add(g); return g;
  };
  mk(-0.06, 0.05, 0.4, 0.12, 0.008); mk(0.12, -0.04, -0.7, -0.2, 0.012); mk(0.02, 0.16, 1.4, 0.05, 0.01);
  // loose torn bills scattered
  for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.064), billM); p.rotation.set(-Math.PI / 2 + (i % 2) * 0.1, 0, i * 1.3); p.position.set(-0.3 + i * 0.11, 0.006 + i * 0.001, 0.32 - (i % 3) * 0.2); scene.add(p); }
  // the child's spade stuck in the sand
  const spade = new THREE.Group(); spade.position.set(0.5, 0, -0.25); spade.rotation.set(0.25, 0.4, -0.2); scene.add(spade);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.01), M(0xb02a22, 0.5)); blade.position.y = 0.02; spade.add(blade);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8), M(0xd8c89a, 0.6)); shaft.position.y = 0.3; spade.add(shaft);
  return (t, u) => {
    camera.position.set(0.2 - u * 0.1, 0.42 - u * 0.08, 1.25 - u * 0.35);
    camera.lookAt(0.0, 0.08, -0.4);
    world.aimKey(0, 0, 0);
    return 1.2;
  };
}
