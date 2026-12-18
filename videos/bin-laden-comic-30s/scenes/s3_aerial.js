// S3 (10.40–16.48): high aerial over a misty mountain valley, two helicopters far below flying away.
export const meta = { dur: 6.1, style: 'night', fov: 36, look: 'flat', shadowSize: 400,
  override: { sky: ['#1a2236', '#59667f'], fog: 0.0009, flat: { hemi: 0.8 } } };

export function build({ THREE, world, props, fx }) {
  const { scene, camera } = world;
  scene.add(props.terrain({ size: 6000, height: 260, seed: 23, scale: 700, color: '#1f2924', flatRadius: 0 }));
  world.key.intensity = 1.2;
  const h1 = props.blackhawk(), h2 = props.blackhawk(); scene.add(h1, h2);
  const fly = (h, x, z0, y, t) => {
    h.position.set(x + Math.sin(t * 0.3) * 4, y, z0 - t * 42);
    h.rotation.set(0, Math.PI / 2, 0); h.rotateZ(-0.14);
  };
  return (t, u) => {
    fly(h1, -10, -60, 210, t); fly(h2, 26, -30, 214, t);
    const k = fx.ease.sine(u);
    camera.position.set(-40 + k * 10, 330, 140 - t * 34);
    camera.lookAt(10, 140, -520 - t * 40);
    world.aimKey(0, 200, -100 - t * 40);
    return 260;
  };
}
