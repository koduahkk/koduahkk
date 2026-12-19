// S1+S2 — The raid: a helicopter hovers over the compound, a second circles, operators move in the yard.
// params: { seed, camFrom, camTo }  (orbit angles in degrees)
export const meta = { dur: 6, style: 'night', fov: 32, dof: { aperture: 0.0015, maxblur: 0.008 } };

export async function build({ THREE, world, props, fx, params, humans }) {
  const { scene, camera } = world;
  scene.add(props.ground({ size: 300, color: '#3d4838' }));
  scene.add(props.compound({ seed: params.seed ?? 7 }));
  const r = props.rng(5);
  for (let i = 0; i < 30; i++) { const t = props.tree({ h: 3 + r() * 4, seed: i }); const a = r() * 6.28, d = 35 + r() * 70; t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); scene.add(t); }
  const h1 = props.helicopter({ color: 0x2c3038 }), h2 = props.helicopter({ color: 0x2c3038 });
  scene.add(h1, h2);
  const beam = fx.lightCone({ length: 14, radius: 3.5, opacity: 0.08 }); h1.add(beam); beam.position.set(1.5, 1, 0);
  const team = [];
  for (let i = 0; i < 6; i++) { const f = await humans.human({ body: 'man', outfit: 'operator', walk: true, speed: 1, seed: i }); scene.add(f); team.push(f); }
  world.aimKey(0, 0, 0);
  const cam = fx.moves.orbit(camera, { target: [0, 4, -2], radius: 70, height: 38, from: params.camFrom ?? 110, to: params.camTo ?? 135 });
  return (t, u) => {
    h1.position.set(-10, 15 + Math.sin(t * 1.3) * 0.4, -8); h1.rotation.set(Math.sin(t) * 0.03, 0.6, Math.sin(t * 0.8) * 0.04);
    const a = t * 0.35 + 1; h2.position.set(Math.cos(a) * 40, 30, Math.sin(a) * 40); h2.rotation.set(0, -a, 0.25);
    team.forEach((f, i) => { f.position.set(-16 + t * f.userData.groundSpeed + (i % 2) * 1.2, 0, -12 + Math.floor(i / 2) * 1.4); f.rotation.y = Math.PI / 2; });
    return cam(u);
  };
}
