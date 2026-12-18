// S3 — Ground action: operators moving down a narrow corridor toward a door, over-the-shoulder, handheld.
export const meta = { dur: 5, style: 'interior', fov: 42, dof: { aperture: 0.006, maxblur: 0.01 }, shadowSize: 8 };

export function build({ THREE, world, props, fx }) {
  const { scene, camera } = world;
  scene.add(props.corridor({ len: 16, w: 2.0 }));
  const team = [0, 1, 2, 3].map((i) => {
    const f = props.figure({ kind: 'operator', pose: 'walk', seed: i, speed: 0.55 });
    scene.add(f); return f;
  });
  const lights = [-4, -10].map((z) => { const l = props.lamp({ color: 0xbfc8ff, intensity: 9, distance: 9 }); l.position.set(0, 2.55, z); scene.add(l); return l; });
  const door = props.lamp({ color: 0xffa050, intensity: 2, distance: 5 }); door.position.set(0, 1.9, -15.4); scene.add(door);
  world.key.intensity = 0.4;
  const fill = new THREE.PointLight(0x9aa6ff, 5, 7); scene.add(fill);
  return (t) => {
    team.forEach((f, i) => f.position.set(i % 2 ? 0.45 : -0.45, 0, -2 - i * 1.3 - t * 0.9));
    team.forEach((f) => (f.rotation.y = Math.PI));
    const lead = team[3].position;
    camera.position.set(0.55, 1.45, -0.2 - t * 0.9);
    camera.lookAt(0, 1.3, lead.z - 3);
    fill.position.copy(camera.position);
    fx.handheld(camera, t, 1.2);
    return camera.position.distanceTo(team[1].position) + 0.3;
  };
}
