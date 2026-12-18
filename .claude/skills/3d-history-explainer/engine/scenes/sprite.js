// Bake one engine object as a flat 2D sprite (used by scripts/bake_sprite.py, which renders it on two
// backgrounds and pulls a clean alpha matte). params: { make: 'period.vintageCar', args: {...}, yaw, elev,
// fov, bg: '#ff00ff' }. Animated objects are posed at the --still time. make is '<module>.<function>' from kit: period, props, humans (async ok).
export const meta = { dur: 1, style: 'day', fov: 14, shadowSize: 30, override: { fog: 0, sky: null } };

export async function build({ THREE, world, period, props, humans, found, params }) {
  const { scene, camera } = world;
  scene.background = new THREE.Color(params.bg || '#ff00ff');
  scene.fog = null;
  scene.children.filter((o) => o.isMesh && o.material?.side === THREE.BackSide).forEach((o) => (o.visible = false));
  const [mod, fn] = (params.make || 'period.vintageCar').split('.');
  const lib = { period, props, humans, found }[mod];
  const obj = mod === 'found' ? await found.model(params.src, params.args || {}) : await lib[fn](params.args || {});
  if (params.setup) new Function('obj', 'THREE', params.setup)(obj, THREE);  // e.g. "obj.rotation.y=.3"
  scene.add(obj);
  const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const r = 0.5 * s.length();
  const yaw = THREE.MathUtils.degToRad(params.yaw ?? 90), elev = THREE.MathUtils.degToRad(params.elev ?? 6);
  camera.fov = params.fov || 14; camera.updateProjectionMatrix();
  const dist = (r * (params.margin ?? 1.05)) / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2));
  camera.position.set(c.x + dist * Math.cos(elev) * Math.sin(yaw), c.y + dist * Math.sin(elev), c.z + dist * Math.cos(elev) * Math.cos(yaw));
  camera.lookAt(c);
  camera.far = dist * 4; camera.updateProjectionMatrix();
  // light the side we look at, whatever the yaw (the style's key light is fixed in the world)
  const fill = new THREE.DirectionalLight(0xfff4e6, params.fill ?? 1.6);
  fill.position.copy(camera.position).add(new THREE.Vector3(-dist * 0.3, dist * 0.6, 0)); fill.target.position.copy(c);
  scene.add(fill, fill.target);
  if (obj.userData.cycle) console.warn('SPRITE_CYCLE', obj.userData.cycle);  // bake_sprite.py reads this
  return () => dist;  // the engine calls obj.userData.update(t) itself, with the --still time
}
