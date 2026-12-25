// moving clothes and hair, one person: params { who, outfit | wear, clip | segs, wind, dir, view, h, y, still, off, title }
const Q = JSON.parse(new URLSearchParams(location.search).get('params') || '{}');
export const meta = { dur: Q.dur || 5, style: 'day', fov: 26, look: 'flat', shadowSize: 5, soft: true, rim: 0.6, crisp: true };
export async function build({ THREE, world, dress, cast, motion, sway, params: P }) {
  const { scene, camera } = world, V = (x, y, z) => new THREE.Vector3(x, y, z); const fl = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xa69f92 })); fl.receiveShadow = true; scene.add(fl);
  if (P.wind) sway.wind({ speed: P.wind, dir: P.dir || [1, 0], gust: P.gust ?? 0.6 });
  const m = P.outfit ? await dress.person({ who: P.who || 'dan', outfit: P.outfit, sway: !P.off, ...(P.over || {}) }) : await cast.person({ who: P.who || 'rose', wear: P.wear }); if (!P.outfit && !P.off) sway.on(m);
  scene.add(m); await motion.actor(m, P.segs || [{ clip: P.clip || 'm_walk', at: P.at || 0, still: P.still }], { turn: P.turn || 0 });
  let o = null; if (P.twin) { o = await dress.person({ who: P.who || 'dan', outfit: P.outfit, sway: false }); scene.add(o); await motion.actor(o, P.segs || [{ clip: P.clip || 'm_walk', at: 0 }]); for (const [q, s] of [[m, 1], [o, -1]]) { const g = new THREE.Group(); g.position.set(Math.cos(P.view ?? 0.7) * P.twin * s / 2, 0, -Math.sin(P.view ?? 0.7) * P.twin * s / 2); scene.add(g); g.add(q); } }   // the old way beside the new
  const a = P.view ?? 0.7, H = P.h || 2.0, c = V(); let c0 = null;
  return (t) => { m.userData.update(t); o?.userData.update(t); m.updateWorldMatrix(true, true); c.setFromMatrixPosition(m.userData.bones.pelvis.matrixWorld); if (o) { c.x -= m.parent.position.x; c.z -= m.parent.position.z; } if (P.fix) { c0 ??= c.clone(); c.copy(c0); } const d = H / 2 / Math.tan(13 * Math.PI / 180); c.y = P.y ?? 0.95; camera.position.set(c.x + Math.sin(a) * d, c.y + (P.up ?? 0.25), c.z + Math.cos(a) * d); camera.lookAt(c); world.aimKey(c.x, 0, c.z); return d; };
}
