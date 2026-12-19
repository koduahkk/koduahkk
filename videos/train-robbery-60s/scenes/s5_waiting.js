// D (3.2 s): fifteen men waiting in the dark. Figures in dark clothes along the lineside by the signal, seen from
// behind as silhouettes, looking down the line where the train's lamp is coming.
import { loco, coach, track, fields, signal } from './_common.js';
export const meta = { dur: 3.2, style: 'night', fov: 32, look: 'flat', shadowSize: 16, override: { fog: 0.008 } };
export async function build({ THREE, world, found, props, humans }) {
  const { scene, camera } = world;
  scene.add(track(THREE, { x0: -300, x1: 200 }));
  scene.add(fields(THREE, props, { seed: 7, trees: 30 }));
  const sig = signal(THREE, { red: true, glove: true }); sig.position.set(0, -0.2, -2.5); scene.add(sig);
  const train = new THREE.Group(); scene.add(train);
  train.add(await loco(THREE, found, { length: 20 }));
  for (let i = 0; i < 2; i++) { const c = coach(THREE); c.position.x = -20.3 - i * 20.2; train.add(c); }
  const looks = [
    { clothes: [['shirt', { color: 0x3a3c40 }], ['trousers', { color: 0x2c2d30 }], ['jacket', { color: 0x2f3236, vneck: 0.2 }]], hat: 'flatcap', hatColor: 0x2e2e30 },
    { outfit: 'dark' },
    { clothes: 'labourer', colours: { jacket: 0x33373a, shirt: 0x4a4f56, trousers: 0x2b2e33 } },
    { clothes: [['shirt', { color: 0x40423e }], ['trousers', { color: 0x2c2d30 }], ['jacket', { color: 0x3a3a34, vneck: 0.3, length: 'hip' }]], hat: 'beret', hatColor: 0x2a2a2c },
    { outfit: 'dark', hat: 'flatcap', hatColor: 0x3a3632 },
    { clothes: 'labourer', colours: { jacket: 0x2c2e2c, shirt: 0x3c4046, trousers: 0x26282c } },
  ];
  const spots = [[-3.2, -4.4, 0.2], [-1.4, -5.8, -0.1], [-5.2, -6.2, 0.3], [0.4, -4.6, -0.2], [-7.0, -5.0, 0.1], [1.8, -6.6, 0.0]];
  const men = [];
  for (let i = 0; i < spots.length; i++) {
    const m = await humans.human({ body: 'man', ...looks[i], pose: i === 0 ? 'point' : i === 3 ? 'crossed' : 'stand', seed: 30 + i, hairColor: [0x2a2018, 0x4a3828, 0x1c1712, 0x6a5038, 0x2a2018, 0x3a2a1c][i] });
    m.position.set(spots[i][0], -0.5, spots[i][1]); m.rotation.y = -Math.PI / 2 + spots[i][2]; scene.add(m); men.push(m);
  }
  // torch in the first man's hand, beam towards the line
  const torch = new THREE.SpotLight(0xfff0c0, 60, 25, 0.28, 0.6, 1.4); scene.add(torch, torch.target);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff4d0 })); bulb.userData.keepMaterial = true; scene.add(bulb);
  const hp = new THREE.Vector3();
  return (t, u) => {
    const m0 = men[0]; m0.userData.update(t); m0.updateWorldMatrix(true, true);
    m0.userData.bones.middle_01_r.getWorldPosition(hp); bulb.position.copy(hp); torch.position.copy(hp);
    torch.target.position.set(-14, 0, -1);
    train.position.x = -110 + 8 * t;
    camera.position.set(7.5 - u * 1.2, 1.2, -9.0 + u * 0.6);
    camera.lookAt(-30, 1.6, -1.5);
    world.aimKey(-3, 0, -4);
    return 9;
  };
}
