// Decision scene: officials in a dark wood-panelled office, one seated at a desk, slow push-in.
// Figures are generic (no real likenesses).
export const meta = { dur: 6, style: 'interior', fov: 34, dof: { aperture: 0.008, maxblur: 0.01 }, shadowSize: 8 };

export async function build({ THREE, world, props, fx, humans }) {
  const { scene, camera } = world;
  scene.add(props.room({ w: 9, d: 7, h: 3.2, base: '#5a4a3c', floor: 0x2a2220, door: false }));
  for (const x of [-2.5, 2.5]) { // windows with cool night light behind
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.0), new THREE.MeshBasicMaterial({ color: 0x4a5a90 })); w.position.set(x, 1.7, -3.42); scene.add(w);
  }
  const desk = props.table({ w: 2.2, d: 1.0, h: 0.78, color: 0x4a2e1e }); desk.position.set(0, 0, -1.2); scene.add(desk);
  const chair = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.12), new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.6 })); chair.position.set(0, 0.95, -2.3); scene.add(chair);
  const boss = await humans.human({ body: 'man', outfit: 'suit', pose: 'think', seed: 3 }); boss.position.set(0, 0, -2.0); scene.add(boss);
  boss.userData.setPose('sit'); boss.children[0].position.y = -0.46; // seated behind the desk
  const staff = [['heavy', 'crossed'], ['woman2', 'stand'], ['man', 'think'], ['man', 'crossed']];
  const spots = [[-2.2, -1.5], [2.0, -1.8], [-1.4, -2.8], [1.4, -2.9]];
  for (let i = 0; i < spots.length; i++) {
    const [x, z] = spots[i];
    const f = await humans.human({ body: staff[i][0], outfit: 'suit', pose: staff[i][1], seed: 10 + i });
    f.position.set(x, 0, z); f.rotation.y = Math.atan2(0 - x, -1.4 - z); scene.add(f); // officials look at the desk
  }
  const lamp = props.lamp({ intensity: 16, distance: 8 }); lamp.position.set(-0.6, 2.9, -0.4); scene.add(lamp);
  const move = fx.moves.push(camera, { pos: [0.6, 1.55, 3.6], target: [0, 1.2, -1.8], amount: 0.28 });
  return (t, u) => move(u);
}
