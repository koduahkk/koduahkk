// Each effect by itself, to look at. params: { what, sky, cam, look, fov }
export const meta = (P = {}) => ({ dur: P.dur || 8, style: 'day', fov: P.fov || 32, look: 'flat', soft: true, place: true, crisp: true, inkFar: 90, blur: 0.2, paper: 0.35, shadowSize: 16, rim: 0.6, override: { sky: null, grade: { tint: [1.01, 1.0, 0.98], sat: 0.72, lift: 0.0, gamma: 1.0, gain: 1.04, vig: 0.75, grain: 0.02 } } });
export async function build(kit) {
  const { THREE, world, vehicles, outdoors, place, effects, params: P = {} } = kit, { scene, camera } = world, w = P.what || 'fire', wet = ['splash', 'plume'].includes(w);
  outdoors.sky(world, P.sky || 'day', { sun: { az: 130, el: P.sky && /night|moon/.test(P.sky) ? 35 : 42 }, north: 0 }); let sea = null;
  if (wet) { sea = vehicles.sea(world, { swell: 0.35, name: P.sky || 'day' }); scene.add(sea); } else { const g = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: P.ground || 0x8d8a7a, roughness: 1 })); g.receiveShadow = true; scene.add(g); }
  const E = effects.make(world, { sea, wind: P.wind || [1.2, 0.2] }); let T = [], cam = P.cam || [3, 1.6, 7], look = P.look || [0, 1.2, 0];
  if (w === 'fire') { E.fire({ at: [-2.2, 0, 0], size: [0.5, 0.6, 0.5], smoke: 0.4 }); E.fire({ at: [1.2, 0, 0], size: [2.2, 2.2, 1.4] }); const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x9a8f80 })); b.position.set(-0.7, 0.5, -1.6); b.castShadow = true; scene.add(b); }
  if (w === 'explode') { E.explode({ at: [0, 0, 0], t: 1, size: P.size || 5, kind: P.kind || 'bomb' }); cam = P.cam || [6, 2, 24]; look = P.look || [0, 4, 0]; }
  if (w === 'splash') { E.splash({ at: [0, 0, 0], t: 1, size: P.size || 0.7, speed: P.speed || 7 }); cam = P.cam || [1.5, 1.8, 6]; look = [0, 0.6, 0]; }
  if (w === 'plume') { E.plume({ at: [0, 0, 0], t: 1, size: P.size || 20 }); cam = P.cam || [10, 5, 60]; look = [0, 8, 0]; }
  if (w === 'glass') { E.glass({ w: 1.2, h: 1.5, pos: [0, 1.7, 0], t: 1, point: [0.2, 0.1] }); for (const [x, y, a, b] of [[0, 0.9, 1.4, 0.1], [0, 2.5, 1.4, 0.1], [-0.65, 1.7, 0.1, 1.6], [0.65, 1.7, 0.1, 1.6]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, 0.09), new THREE.MeshStandardMaterial({ color: 0xe6ddc8 })); m.position.set(x, y, 0); m.castShadow = true; scene.add(m); } cam = P.cam || [1.6, 1.7, 4.2]; look = [0, 1.2, 0.3]; }
  if (w === 'wall') { E.wall({ w: 5, h: 3, t: 1, hole: [0, 1.2, 1.1], push: 6 }); cam = P.cam || [3.5, 1.9, 8]; look = [0, 1.2, 1]; }
  if (w === 'crate') { E.crate({ size: [0.9, 0.6, 0.6], pos: [0, 0, 0], turn: 0.4, t: 1, drop: 2.2 }); cam = P.cam || [1.5, 1.5, 4.2]; look = [0, 0.7, 0]; }
  if (w === 'pour') { E.pour({ from: [-1, 1.6, 0], dir: [1, 0.15, 0.2], speed: 4, at: 0.5, width: P.width || 0.07, floor: 0 }); cam = P.cam || [0.8, 1.2, 4]; look = [0.4, 0.8, 0]; }
  if (w === 'hits') ['earth', 'stone', 'wood', 'metal'].forEach((on, i) => E.hit({ at: [-1.8 + i * 1.2, 0.02 + (i > 1 ? 0.8 : 0), 0], t: 1, on, normal: i > 1 ? [0, 0.2, 1] : [0, 1, 0] }));
  if (w === 'smoke') { E.smoke({ at: [-2, 0, 0], size: 0.8, colour: 'grey' }); E.smoke({ at: [2, 0, 0], size: 1.6, colour: 'black', rise: 2.6 }); cam = P.cam || [2, 2, 15]; look = [0, 3.4, 0]; }
  if (w === 'tracks') { const v = await vehicles.get('jeep'); scene.add(v); vehicles.road(v, vehicles.line([[-14, 3], [-5, 0], [4, 1.5], [16, -3]]), { speed: 5 }); E.tracks(v, { from: 0, dur: 8, before: 3 }); T.push((t) => v.userData.update(t)); cam = P.cam || [-3, 2.6, 8]; look = [-1, 0.2, 0]; }
  return (t) => { T.forEach((f) => f(t)); camera.position.set(...cam); camera.lookAt(...look); world.aimKey?.(look[0], 0, look[2]); E.update(t); return camera.position.distanceTo(new THREE.Vector3(...look)); };
}
