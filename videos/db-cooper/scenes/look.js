// looking at a found model: params { m: name, o: {found options}, cam, at, fov }
const Q = JSON.parse(new URLSearchParams(location.search).get('params') || '{}');
export const meta = { dur: 2, style: 'day', fov: Q.fov || 35, look: 'flat', soft: true, crisp: true };
export async function build({ THREE, world, found }) {
  const { scene, camera } = world, g = await found.model(`/home/user/koduahkk/videos/db-cooper/assets/models/${Q.m}/scene.gltf`, Q.o || { size: 3 }); scene.add(g); camera.far = 500;
  const b = new THREE.Box3().setFromObject(g), s = b.getSize(new THREE.Vector3()); console.log('SIZE', s.toArray().map((x) => x.toFixed(2)).join(' '), 'min', b.min.toArray().map((x) => x.toFixed(2)).join(' '));
  const c = b.getCenter(new THREE.Vector3()), r = s.length(); return () => { const v = Q.cam || [0.7, 0.4, 0.9]; camera.position.set(c.x + v[0] * r, c.y + v[1] * r, c.z + v[2] * r); camera.lookAt(...(Q.at || c.toArray())); return camera.position.distanceTo(c); };
}
