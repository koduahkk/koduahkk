// S1 — Miniature establishing: the compound at night, slow orbit, shallow depth of field.
export const meta = { dur: 6, style: 'night', fov: 30, dof: { aperture: 0.0018, maxblur: 0.009 } };

export function build({ THREE, world, props, fx }) {
  const { scene, camera } = world;
  scene.add(props.ground({ size: 260, color: '#3d4838' }));
  const c = props.compound({ seed: 7 }); scene.add(c);
  // neighbours: a few houses and fields around, out of focus
  const r = props.rng(3);
  for (let i = 0; i < 14; i++) {
    const h = props.house({ floors: 1 + Math.floor(r() * 2), w: 8 + r() * 6, d: 7 + r() * 4, seed: 40 + i, balcony: false, tank: r() < 0.5 });
    const a = r() * Math.PI * 2, d = 50 + r() * 50; h.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); h.rotation.y = r() * 0.4; scene.add(h);
  }
  for (let i = 0; i < 40; i++) { const t = props.tree({ h: 3 + r() * 4, seed: i }); const a = r() * 6.28, d = 35 + r() * 80; t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); scene.add(t); }
  const lamp = props.lamp({ intensity: 30, distance: 25 }); lamp.position.set(-12, 3.2, 3); scene.add(lamp); // warm practical by the annex
  world.aimKey(0, 0, 0);
  const move = fx.moves.orbit(camera, { target: [2, 3, -2], radius: 62, height: 34, from: 35, to: 58 });
  return (t, u) => move(u);   // returning the distance keeps the target in focus
}
