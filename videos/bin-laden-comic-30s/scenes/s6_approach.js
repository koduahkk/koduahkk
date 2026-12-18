// S6 (23.38–25.72): two helicopters come toward camera over hazy hills at dusk, camera low on a hillside.
export const meta = { dur: 2.34, style: 'night', fov: 34, look: 'flat', shadowSize: 120,
  override: { sky: ['#1c2438', '#3e4a62'], fog: 0.0018, flat: { hemi: 0.8 } } };

export function build({ THREE, world, props, fx }) {
  const { scene, camera } = world;
  world.key.intensity = 1.2;
  scene.add(props.terrain({ size: 3000, height: 75, seed: 41, scale: 380, color: '#34413a' }));
  const h1 = props.blackhawk(), h2 = props.blackhawk(); scene.add(h1, h2);
  const fly = (h, x, y, z0, t) => { // toward camera (+z)
    h.position.set(x + Math.sin(t * 0.7) * 1.5, y, z0 + t * 22);
    h.rotation.set(0, -Math.PI / 2, 0); h.rotateZ(-0.16); h.rotateX(Math.sin(t * 0.6 + x) * 0.05);
  };
  return (t, u) => {
    fly(h1, -9, 168, -70, t); fly(h2, 13, 160, -52, t);
    camera.position.set(0, 158, 60);
    camera.lookAt(0, 150 + u * 6, -80);
    world.aimKey(0, 100, -100);
    return 150;
  };
}
