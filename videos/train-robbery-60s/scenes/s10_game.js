// H2 (3.2 s): passing the time. Men round a kitchen table under a hanging lamp, playing a property-trading board
// game (generic board, no names or logos) with stacks of the stolen notes as the play money.
import { gameBoard, bundle } from './_common.js';
export const meta = { dur: 3.2, style: 'interior', fov: 34, look: 'flat', shadowSize: 4, override: { fog: 0.0 } };
export async function build({ THREE, world, humans }) {
  const { scene, camera } = world;
  const M = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), M(0x4a3a2c)); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), M(0x8a8068)); back.position.set(0, 2, -2.4); scene.add(back);
  const tH = 0.76; const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 1.1), M(0x6a4a30, 0.6)); table.position.y = tH; scene.add(table);
  for (const [x, z] of [[-0.68, -0.48], [0.68, -0.48], [-0.68, 0.48], [0.68, 0.48]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, tH, 0.06), M(0x5a3e28)); l.position.set(x, tH / 2, z); scene.add(l); }
  const board = gameBoard(THREE, { size: 0.62 }); board.position.y += tH + 0.025; scene.add(board);
  const top = tH + 0.025;
  // stacks of real notes as play money in front of each player
  const stacks = [[-0.55, 0.0], [0.55, 0.05], [0.0, -0.42], [0.05, 0.42]];
  stacks.forEach(([x, z], s) => { for (let i = 0; i < 4 + s; i++) { const b = bundle(THREE, (i + s) % 2 ? 1 : 5); b.position.set(x + (i % 2) * 0.03, top + 0.007 + i * 0.0145, z + (i % 3) * 0.01); b.rotation.y = (s % 2 ? Math.PI / 2 : 0) + i * 0.08; scene.add(b); } });
  // dice and tokens
  const dice = []; for (const dx of [-0.05, 0.03]) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.018), M(0xe8e4d8, 0.4)); d.position.set(dx, top + 0.02, 0.06); scene.add(d); dice.push(d); }
  for (const [x, z, c] of [[-0.2, 0.22, 0xb08a40], [0.22, 0.2, 0x8a8c90], [0.2, -0.21, 0xb08a40]]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.03, 10), new THREE.MeshStandardMaterial({ color: c, metalness: 0.7, roughness: 0.3 })); k.position.set(x, top + 0.025, z); scene.add(k); }
  // players: seated on stools round the table
  const sit = humans.POSES.sit;
  const lean = { ...sit, spine: [0, 1, 0.3], neck: [0, 1, 0.45], upperarm_l: [0.15, -0.6, 0.7], lowerarm_l: [0.1, -0.1, 1], upperarm_r: [-0.15, -0.6, 0.7], lowerarm_r: [-0.1, -0.1, 1] };
  const seats = [[-0.95, 0, Math.PI / 2], [0.95, 0, -Math.PI / 2], [0, -0.85, 0]];
  const looks = [{ clothes: 'worker', colours: { shirt: 0xbcb5a5, waistcoat: 0x3a3a3e } }, { clothes: [['shirt', { color: 0x7a8494 }], ['trousers', { color: 0x30323a }]] }, { clothes: [['shirt', { color: 0x4a5a6a }], ['trousers', { color: 0x3a3630 }]] }];
  const men = [];
  for (let i = 0; i < seats.length; i++) {
    const [x, z, r] = seats[i]; const m = await humans.human({ body: 'man', ...looks[i], pose: 'sit', hairColor: [0x2a2018, 0x5a4028, 0x1c1712][i], facial: i === 1 ? 'moustache' : undefined, seed: 70 + i });
    m.position.set(x, 0, z); m.rotation.y = r; m.userData.setPose(lean); scene.add(m); men.push(m);
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.45, 14), M(0x5a3e28)); stool.position.set(x * 1.12, 0.225, z * 1.12); scene.add(stool);
  }
  // hanging lamp
  const lamp = new THREE.PointLight(0xffd8a0, 4, 5, 2); lamp.position.set(0, 1.75, 0); scene.add(lamp);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.2, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a4a3a, side: THREE.DoubleSide })); shade.position.set(0, 1.9, 0); scene.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c8 })); bulb.userData.keepMaterial = true; bulb.position.set(0, 1.82, 0); scene.add(bulb);
  return (t, u) => {
    const k = THREE.MathUtils.smoothstep(t, 0.6, 1.2); dice.forEach((d, i) => { d.rotation.set(k * 9 + i, k * 7, k * 5); d.position.x = [-0.05, 0.03][i] + (1 - k) * 0.15; });
    camera.position.set(0.8 - u * 0.2, 1.75 - u * 0.12, 1.75 - u * 0.25);
    camera.lookAt(0, tH + 0.05, -0.05);
    world.aimKey(0, 0, 0);
    return 2.2;
  };
}
