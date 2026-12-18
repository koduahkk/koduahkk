// S8 (28.75–31.0+): a helicopter banks left over a steep misty mountain slope; chase camera alongside.
export const meta = { dur: 4.05, style: 'night', fov: 38, look: 'flat', shadowSize: 80,
  override: { sky: ['#1a2236', '#56637d'], fog: 0.0017, flat: { hemi: 0.8 } } };

export function build({ THREE, world, props, fx }) {
  const { scene, camera } = world;
  world.key.intensity = 1.2;
  const t0 = props.terrain({ size: 3000, height: 200, seed: 52, scale: 300, color: '#202a25' });
  t0.position.set(0, -40, 0); scene.add(t0);
  const heli = props.blackhawk(); scene.add(heli);
  const P = new THREE.Vector3();
  return (t, u) => {
    const a = 0.25 * t; // curving left
    P.set(Math.sin(a) * 120 - 0, 175 - t * 2, -Math.cos(a) * 120 + 120 - t * 35);
    heli.position.copy(P);
    heli.rotation.set(0, Math.PI / 2 + a, 0); heli.rotateX(-0.3 - fx.seg(t, 0, 2) * 0.2); heli.rotateZ(-0.12);
    camera.position.set(P.x + 22, P.y + 6, P.z + 30);
    camera.lookAt(P.x - 6, P.y - 12, P.z - 30);
    world.aimKey(P.x, P.y, P.z);
    return 38;
  };
}
