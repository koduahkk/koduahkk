// Obstacle 1: two Black Hawks skim low along a valley at night, nap-of-the-earth; camera tracks alongside.
export const meta = { dur: 5.5, style: 'night', fov: 38, look: 'flat', shadowSize: 140,
  override: { sky: ['#1a2440', '#5a6886'], fog: 0.0022, flat: { hemi: 1.6 } } };

export function build({ THREE, world, props }) {
  const { scene, camera } = world;
  world.key.intensity = 1.8;
  scene.add(props.terrain({ size: 3000, height: 110, seed: 23, scale: 300, color: '#34463b', flatRadius: 220, flatCentre: [0, 0] }));
  const r = props.rng(4); // scattered trees give scale and speed on the flat valley floor
  for (let i = 0; i < 160; i++) { const tr = props.tree({ h: 5 + r() * 5, seed: i }); tr.position.set(-80 + r() * 320, 0, -110 + r() * 150); scene.add(tr); }
  const h1 = props.blackhawk(), h2 = props.blackhawk(); scene.add(h1, h2);
  const fly = (h, z, y, x0, t, ph) => { // along +x, low
    h.position.set(x0 + t * 24, y + Math.sin(t * 0.9 + ph) * 0.8, z + Math.sin(t * 0.5 + ph) * 1.2);
    h.rotation.set(Math.sin(t * 0.7 + ph) * 0.04, 0, -0.12);
  };
  return (t, u) => {
    fly(h1, 0, 14, -30, t, 0); fly(h2, -26, 17, -58, t, 1.3);
    camera.position.set(-30 + t * 24 + 22 - u * 8, 26 + u * 2, 40 - u * 4);
    camera.lookAt(h1.position.x - 8 + u * 4, 9, -12);
    world.aimKey(h1.position.x, 0, 0);
    return camera.position.distanceTo(h1.position);
  };
}
