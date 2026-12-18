// Contact sheet of the people library (or one pack): everyone standing, numbered, in the comic look.
// node render.mjs scenes/people_sheet.js --still 0.3 -o sheet.jpg [--params '{"pack":"citizen","pose":"stand","yaw":0.45}']
// Set "debug":true to see each person (red wire) over the donor skeleton's body (blue) in the auto-rig's matched pose.
export const meta = { dur: 2, style: 'day', fov: 24, look: 'flat' };
export async function build({ THREE, world, humans, fx, params }) {
  const lib = await humans.peopleLibrary();
  const ids = Object.keys(lib).filter((k) => !lib[k].base && (!params.pack || lib[k].pack === params.pack));
  const perRow = Math.min(7, ids.length), rows = Math.ceil(ids.length / perRow);
  for (let i = 0; i < ids.length; i++) {
    const row = Math.floor(i / perRow), col = i % perRow, x = (col - (perRow - 1) / 2) * 0.95, z = -row * 2.2;
    const p = await humans.human({ person: ids[i], pose: params.pose || 'stand', seed: i, debugMatch: !!params.debug });
    p.position.set(x, 0, z); p.rotation.y = params.debug ? 0 : (params.yaw ?? 0.45);
    world.scene.add(p);
    const lab = fx.textPlane(ids[i], { height: 0.2, color: '#111' });
    lab.position.set(x, 0.02, z + 0.42); lab.rotation.x = -Math.PI / 2; world.scene.add(lab);
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x9a9a90 }));
  ground.rotation.x = -Math.PI / 2; world.scene.add(ground);
  const back = (rows - 1) * 2.2;
  world.camera.position.set(0, 2.4 + rows * 0.2, 8.5 + back * 0.6); world.camera.lookAt(0, 0.7, -back / 2);
  return () => 9 + back / 2;
}
