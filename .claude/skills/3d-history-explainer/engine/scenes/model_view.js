// Check sheet for a found model: three-quarter view with axes (red = +x, blue = +z) and its size / part names logged.
// params: { src, length|height, yaw, paint, hide, view:[x,y,z] (camera direction), names, metal (true = tame metallic) }
export const meta = { dur: 4, style: 'day', fov: 30, look: 'flat', shadowSize: 80 };
export async function build({ THREE, world, found, params }) {
  const { scene, camera } = world;
  const m = await found.model(params.src, { size: params.length || params.height ? undefined : 10, ...params });
  m.traverse((o) => { if (o.isMesh) for (const x of [].concat(o.material)) { x.metalness = Math.min(x.metalness ?? 0, 0.15); x.roughness = 0.6; if (params.gain) x.color.multiplyScalar(params.gain); } });
  scene.add(m); m.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), r = s.length() / 2;
  console.warn('SIZE', params.src.split('/').slice(-2)[0], s.toArray().map((v) => v.toFixed(1)).join(' x '));
  const ax = (d, col) => { const a = new THREE.ArrowHelper(new THREE.Vector3(...d), new THREE.Vector3(0, b.min.y, 0), r * 1.2, col, r * 0.12, r * 0.06); scene.add(a); };
  ax([1, 0, 0], 0xff2020); ax([0, 0, 1], 0x2040ff); world.scene.fog = null;
  const v = new THREE.Vector3(...(params.view || [0.8, 0.45, 1])).normalize();
  camera.position.copy(c).addScaledVector(v, r * 4.0); camera.lookAt(c);
  return () => r * 4;
}
