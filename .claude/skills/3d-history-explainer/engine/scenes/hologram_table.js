// S4 — War-room hologram: translucent blue model of the target on a dark table, green hero asset.
export const meta = { dur: 6, style: 'hologram', fov: 32, dof: { aperture: 0.004, maxblur: 0.01 }, shadowSize: 6 };

export async function build({ THREE, world, props, fx, humans }) {
  const { scene, camera } = world;
  const tbl = props.table({ w: 4.2, d: 2.6, h: 0.9, color: 0x2a1c14 }); scene.add(tbl);
  const model = props.compound({ seed: 7 }); fx.hologram(model, { color: 0x2f55ff, edge: 0x9db4ff });
  model.scale.setScalar(0.06); model.position.set(0, 0.94, 0); scene.add(model);
  const grid = fx.holoGrid(3.6, 36); grid.position.y = 0.935; scene.add(grid);
  const heli = props.helicopter(); fx.hologram(heli, { color: 0x3cff3c, edge: 0xb8ffb0, strength: 1.2 });
  heli.scale.setScalar(0.035); scene.add(heli);
  const glow = new THREE.PointLight(0x4a70ff, 2, 4); glow.position.set(0, 1.3, 0); scene.add(glow);
  const lamp = props.lamp({ intensity: 3, distance: 6 }); lamp.position.set(0, 2.6, 0.6); scene.add(lamp);
  // planners standing round the table, dark and out of focus
  const poses = ['point', 'crossed', 'think'];
  const spots = [[-1.2, -1.75], [1.4, -1.7], [2.5, 0.3]];
  for (let i = 0; i < 3; i++) {
    const [x, z] = spots[i];
    const p = await humans.human({ body: i === 1 ? 'woman2' : 'man', outfit: i === 2 ? 'uniform' : 'suit', pose: poses[i], seed: i });
    p.position.set(x, 0, z); p.rotation.y = Math.atan2(-x, -z); scene.add(p); // facing the table
  }
  const cam = fx.moves.orbit(camera, { target: [0, 1.05, 0], radius: 3.6, height: 1.5, from: 60, to: 85 });
  return (t, u) => {
    const a = t * 0.5; // helicopter circles the model and descends
    heli.position.set(Math.cos(a) * 1.0, 1.45 - fx.seg(t, 0, 6) * 0.2, Math.sin(a) * 0.7);
    heli.rotation.y = -a - Math.PI;
    return cam(u);
  };
}
