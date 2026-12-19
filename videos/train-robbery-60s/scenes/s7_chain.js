// F (6.4 s): Bridego Bridge. The engine and the money coach stand on the embankment; a human chain of men passes
// mailbags down the slope from the coach door to a Land Rover and a lorry waiting on the lane below.
import { loco, coach, track, fields, embankment, mailbag, landrover } from './_common.js';
export const meta = { dur: 6.4, style: 'night', fov: 34, look: 'flat', shadowSize: 18, override: { fog: 0.006 } };
export async function build({ THREE, world, found, props, humans }) {
  const { scene, camera } = world; world.key.intensity *= 1.15;
  const H = 4.0;                                   // embankment height
  const tr = track(THREE, { x0: -300, x1: 300 }); tr.position.y = H; scene.add(tr);
  scene.add(embankment(THREE, { h: H + 0.05, colour: 0x243020 }));
  scene.add(fields(THREE, props, { seed: 13, trees: 30, hedges: false, avoid: 20 }));
  const train = new THREE.Group(); train.position.set(12, H, 0); scene.add(train);
  train.add(await loco(THREE, found, { length: 20 }));
  const c = coach(THREE); c.position.x = -20.3; train.add(c);      // coach centre at world x = -8.3
  // slope: top edge z = -5.5 at y = H, foot at z = -14.5 at y = 0 (ground -0.55)
  const slopeY = (z) => THREE.MathUtils.clamp(H - 0.5 - (-(z) - 5.5) / 9 * (H - 0.05), -0.55, H - 0.5);
  // lane along x at the foot, vehicles on it
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(200, 5), new THREE.MeshStandardMaterial({ color: 0x3a3a36, roughness: 1 }));
  lane.rotation.x = -Math.PI / 2; lane.position.set(0, -0.54, -17.5); scene.add(lane);
  const lr = await landrover(THREE, found); lr.position.set(-10.4, -0.55, -17.4); scene.add(lr);
  const lr2 = await landrover(THREE, found, { colour: 0x3e4a3a }); lr2.position.set(-16.0, -0.55, -17.6); scene.add(lr2);
  // chain: from the coach door (x -6.3, z -1.6, floor H+1.1) down to the Land Rover's tail (x -13.6, z -18)
  const A0 = new THREE.Vector3(-6.3, H + 1.6, -1.6), B0 = new THREE.Vector3(-12.6, 0.5, -15.6);
  const N = 10, men = [], hands = [];
  const wear = [0x33363a, 0x2c2e2c, 0x3a3832, 0x2a2c30, 0x38383c, 0x30332e, 0x2e2e32];
  const pass = { ...humans.POSES.stand, upperarm_l: [0.25, -0.55, 0.8], upperarm_r: [-0.25, -0.55, 0.8], lowerarm_l: [0.05, 0.1, 1], lowerarm_r: [-0.05, 0.1, 1] };
  for (let i = 0; i < N; i++) {
    const k = (i + 0.5) / N; const p = A0.clone().lerp(B0, k);
    const off = (i % 2 ? 0.3 : -0.3);
    const m = await humans.human({ body: 'man', clothes: [['shirt', { color: wear[(i + 2) % 7] }], ['trousers', { color: 0x2a2b2e }], ['jacket', { color: wear[i], vneck: 0.25 }]],
      hat: i % 3 === 0 ? 'flatcap' : undefined, hatColor: 0x2c2a28, pose: 'stand', seed: 50 + i, hairColor: [0x2a2018, 0x4a3828, 0x1c1712, 0x6a5038][i % 4] });
    const z = p.z; m.position.set(p.x + off, slopeY(z), z + off * 0.3);
    m.rotation.y = Math.atan2(-off, 0) ; m.userData.setPose(pass); scene.add(m); men.push(m);
    hands.push(new THREE.Vector3(p.x, slopeY(z) + 1.05, z));
  }
  hands.unshift(A0.clone()); hands.push(B0.clone());
  // bags: each travels the chain, hop by hop (0.55 s a hop), a new one every 0.55 s
  const bags = []; for (let i = 0; i < 14; i++) { const b = mailbag(THREE, { seed: i, colour: [0x6a6250, 0x625a48, 0x726a56][i % 3] }); b.scale.setScalar(0.8); scene.add(b); bags.push(b); }
  const pile = []; for (let i = 0; i < 10; i++) { const b = mailbag(THREE, { seed: 40 + i, colour: 0x6e6752 }); b.rotation.set(1.4, i * 0.7, 0.3); b.position.set(-14.6 + (i % 4) * 0.45, -0.3 + Math.floor(i / 4) * 0.3, -19 + (i % 3) * 0.3); scene.add(b); pile.push(b); }
  for (const b of pile) b.position.add(new THREE.Vector3(1.2, 0, 1.4));
  const hop = 0.55;
  return (t, u) => {
    for (let i = 0; i < bags.length; i++) {
      const s = (t + 2.0 - i * hop * 1.6) / hop;   // hop index along the chain
      const b = bags[i]; if (s < 0 || s >= hands.length - 1) { b.visible = false; continue; }
      b.visible = true; const j = Math.floor(s), f = s - j; const e = f * f * (3 - 2 * f);
      b.position.copy(hands[j]).lerp(hands[j + 1], e); b.position.y += Math.sin(Math.PI * f) * 0.25;
      b.rotation.set(0.4 * Math.sin(s * 2.1 + i), s * 0.7, 1.2);
    }
    for (let i = 0; i < men.length; i++) {          // turn up-chain to receive, swing round to pass down-chain
      const per = hop * 1.6, ti = (i + 1) * hop - 2.0; const ph = (((t - ti) % per) + per) % per / per;
      const sm = (x) => x * x * (3 - 2 * x);
      const a = ph < 0.62 ? sm(ph / 0.62) : 1 - sm((ph - 0.62) / 0.38);
      men[i].rotation.y = 0.15 + (Math.PI - 0.3) * a;
    }
    camera.position.set(3.0 - u * 2.0, 1.8, -24.5 + u * 1.0);
    camera.lookAt(-10, 1.8, -10.5);
    world.aimKey(-10, 0, -10);
    return 16;
  };
}
