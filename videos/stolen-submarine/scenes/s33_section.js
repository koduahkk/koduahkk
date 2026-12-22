// The piece they want, measured: 132 feet, about 1,750 tons.
import * as C from './_common.js';
export const meta = { dur: 7, style: 'hologram', fov: 32, look: 'flat' };
export async function build({ THREE, world, fx }) {
  const { scene, camera } = world, { V, smooth } = C; scene.fog = null; const grid = fx.holoGrid(260, 52); grid.position.y = -1; scene.add(grid);
  const sub = await C.target(); sub.updateMatrixWorld(true); const b = C.span(sub), k = 40.2 / (b.max.x - b.min.x), cx = (b.max.x + b.min.x) / 2; fx.xray(sub, { wire: 0.004, strength: 0.13 }); const S = new THREE.Group(); sub.position.x -= cx; S.add(sub); S.scale.setScalar(k); scene.add(S);
  const m = fx.measure([-20.1, 0.2, 11], [20.1, 0.2, 11], { label: '132 FEET', color: 0xff4636, width: 0.34, tick: 2.6, textH: 3.6, offset: -5.6, onTop: true }); scene.add(m);
  // a man for scale
  const man = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.2, 4, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })); man.userData.keepMaterial = true; man.position.set(-24.5, 0.2, 8); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), man.material); hd.userData.keepMaterial = true; hd.position.y = 1.15; man.add(hd); scene.add(man);
  return (t) => { m.setProgress(smooth(t, 0.8, 2.0)); const a = 1.25 + t * 0.045; camera.position.set(Math.cos(a) * 82, 21, Math.sin(a) * 82); camera.lookAt(0, 5, 0); return 82; };
}
