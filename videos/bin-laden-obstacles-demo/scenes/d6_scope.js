// Scope POV: the compound from high above at night, slow drift (scope mask is a HUD overlay).
export const meta = { dur: 4, style: 'night', fov: 14, look: 'flat', shadowSize: 120,
  override: { fog: 0.0008 } };

export function build({ THREE, world, props }) {
  const { scene, camera } = world;
  scene.add(props.terrain({ size: 2000, height: 40, seed: 9, scale: 300, color: '#25302a', flatRadius: 80, flatCentre: [0, 0] }));
  const c = props.compound(); scene.add(c);
  for (let i = 0; i < 6; i++) { const h = props.house({ floors: 2, seed: 20 + i }); h.position.set(-60 + i * 24, 0, 50 + (i % 2) * 14); scene.add(h); }
  const lamp = new THREE.PointLight(0xffc27a, 120, 30, 2); lamp.position.set(4, 6, -12); scene.add(lamp);
  return (t, u) => {
    camera.position.set(140 - u * 12, 150, 160 - u * 6);
    camera.lookAt(2 + u * 2, 2, -4);
    world.aimKey(0, 0, 0);
    return 220;
  };
}
