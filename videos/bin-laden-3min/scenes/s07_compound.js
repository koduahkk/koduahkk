// The compound in Abbottabad (found model, Sketchfab CC BY), in its town at night. One scene, many shots (params.mode):
//   push  F  (5 s)   high three-quarter view, slow push in
//   wall  G  (8.6 s) low on the south wall, barbed wire on top, "12 FT" bracket grows, tilt up to the house
//   drone H  (9 s)   straight down from high above, green night-vision look, slow turn
//   aerial J (4.5 s) wide aerial: compound in the town, two helicopters coming in low
//   crash T  (9 s)   Black Hawk 1 hovers over the west yard, wobbles, drops hard; tail on the wall
//   tail  U  (5.3 s) close on the wreck, tail across the wall, dust
//   land  V  (5.4 s) Black Hawk 2 sets down in the field outside the north-east wall
//   stack W  (7.9 s) SEALs stacked at the house door, rifles up
import { A, compound, blackhawk, town, texGround, glow } from './_common.js';
export const meta = { dur: 5, style: 'night', fov: 35, look: 'flat', shadowSize: 120 };
export async function build({ THREE, world, found, humans, fx, params }) {
  const { scene, camera } = world;
  const mode = params.mode || 'push';
  const comp = await compound(THREE, found, { k: 0.5 }); scene.add(comp);
  scene.add(await texGround(THREE, found, 'grass/grass_ground_diff_1k.jpg', { k: 0.45 }));
  const field = await texGround(THREE, found, 'dirt/brown_mud_dry_diff_1k.jpg', { size: 60, repeat: 10, k: 0.5, y: 0.03 }); field.position.set(55, 0.03, -10); scene.add(field);
  const inComp = (x, z) => x > -60 && x < 50 && z > -45 && z < 55;
  const inField = (x, z) => x > 30 && x < 85 && z > -40 && z < 20;
  scene.add(await town(THREE, found, { h: [4, 7], cell: 26, avoid: (x, z) => inComp(x, z) || inField(x, z) }));
  const trees = await found.forest(A('models/pines3/scene.gltf'), { count: 60, area: [[-160, 160], [-160, 160]], h: [7, 12], seed: 7, tint: 0x5a8098, avoid: (x, z) => inComp(x, z) || inField(x, z) }); scene.add(trees);
  // a few lit windows in the town
  let s = 99; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) { const x = (R() - 0.5) * 400, z = (R() - 0.5) * 400; if (inComp(x, z) || inField(x, z)) continue;
    const w = glow(THREE, new THREE.SphereGeometry(0.5, 6, 4), 0xffc070); w.position.set(x, 2 + R() * 4, z); scene.add(w); }
  // barbed wire along the top of the south wall (found coil, Sketchfab CC BY)
  if (mode === 'wall' || mode === 'push') {
    const coil = await found.model(A('models/barbed/scene.gltf'), { length: 4 });
    coil.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { m.metalness = 0.1; m.color && m.color.setHex(0x8a8c90); } });
    for (let x = -27; x < 3; x += 2.1) { const c = coil.clone(); c.scale.multiplyScalar(0.55); c.position.set(x, 3.75, 15.0); scene.add(c); }
  }
  const h1 = await blackhawk(THREE, found), h2 = await blackhawk(THREE, found); scene.add(h1, h2); h1.visible = h2.visible = false;
  const R2 = new THREE.Vector3();
  // measurement bracket for the wall
  let bracket = null;
  if (mode === 'wall') { bracket = fx.measure(new THREE.Vector3(-2, 0, 15.9), new THREE.Vector3(-2, 4.0, 15.9), { label: '12 FT', up: [1, 0, 0], textH: 0.7, width: 0.07, tick: 0.6 }); scene.add(bracket); }
  // night-vision overlay (multiply green) and crosshair, fixed to the camera
  if (mode === 'drone') {
    const nv = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), new THREE.MeshBasicMaterial({ color: 0x48ff70, blending: THREE.MultiplyBlending, transparent: true, depthTest: false }));
    nv.userData.keepMaterial = true; nv.position.z = -1; nv.renderOrder = 999; camera.add(nv); scene.add(camera);
  }
  // dust for the crash
  const dust = [];
  if (mode === 'crash' || mode === 'tail') for (let i = 0; i < 60; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0x8a8578, transparent: true, opacity: 0.35, depthWrite: false })); d.userData.keepMaterial = true; d.userData.v = new THREE.Vector3(R() - 0.5, R() * 0.4, R() - 0.5).normalize(); scene.add(d); dust.push(d); }
  // SEALs for the stack
  const team = [];
  if (mode === 'stack') for (let i = 0; i < 5; i++) { const m = await humans.human({ body: 'man', outfit: 'operator', pose: i ? 'lowready' : 'aim', seed: 30 + i, clothes: [['shirt', { color: 0x4d5240 }], ['trousers', { color: 0x464b39 }]] }); scene.add(m); team.push(m); }
  // crash pose: hovering over the west yard, then down with the tail across the south-west wall
  const hover = new THREE.Vector3(-14, 13, 4), rest = new THREE.Vector3(-14, 0.4, 5);
  const wreck = (h, k) => { h.position.lerpVectors(hover, rest, k); h.rotation.set(0.18 * k, -0.6 + 0.5 * k, -0.22 * k); };
  return (t, u) => {
    h1.userData.spin(t); h2.userData.spin(t);
    if (mode === 'push') { camera.position.set(-18 + u * 6, 46 - u * 8, -78 + u * 18); camera.lookAt(0, 2, 0); }
    if (mode === 'wall') { const k = fx.seg(t, 0.8, 3.2); bracket.scale.y = Math.max(0.001, k); const tl = fx.seg(t, 4.5, 8.4);
      camera.position.set(5 - u * 2, 1.6 + tl * 3, 26 - tl * 2); camera.lookAt(-2, 2.2 + tl * 5, 14); }
    if (mode === 'drone') { camera.position.set(0, 170, 0.01); camera.up.set(Math.sin(t * 0.04), 0, -Math.cos(t * 0.04)); camera.lookAt(-2, 0, -2); camera.fov = 22 - u * 4; camera.updateProjectionMatrix(); }
    if (mode === 'aerial') { h1.visible = h2.visible = true;
      for (const [h, o] of [[h1, 0], [h2, 16]]) { const k = t / 6; h.position.set(45 - k * 50 + o * 0.6, 24 - k * 4, 70 - k * 62 + o); h.rotation.order = 'YXZ'; h.rotation.set(0.06, -2.48, 0); }
      camera.position.set(60 - u * 8, 55, 75 - u * 8); camera.lookAt(-25, 8, -20); }
    if (mode === 'crash') { h1.visible = true; const app = fx.seg(t, 0, 3.0), fall = fx.seg(t, 4.6, 6.2, fx.ease.in);
      if (t < 3) { h1.position.set(-14 + (1 - app) * 60, 13 + (1 - app) * 6, 4 - (1 - app) * 30); h1.rotation.set(0.1 * (1 - app), -0.6, 0); }
      else { wreck(h1, fall); h1.position.x += Math.sin(t * 7) * 0.5 * (t > 3.6 ? 1 : 0) * (1 - fall); h1.rotation.z += Math.sin(t * 5) * 0.08 * (1 - fall); }
      dust.forEach((d, i) => { const a = Math.max(0, t - 3.4 - i * 0.03); d.position.set(-14, 0.5, 5).addScaledVector(d.userData.v, Math.min(a, 3) * 4); d.scale.setScalar(Math.min(4, 0.8 + a * 1.2)); d.material.opacity = Math.max(0, 0.22 - a * 0.05); d.visible = t > 3.4; });
      camera.position.set(28 - u * 6, 30, 40 - u * 6); camera.lookAt(-12, 4, 2); }
    if (mode === 'tail') { h1.visible = true; wreck(h1, 1);
      dust.forEach((d, i) => { const a = 2 + t * 0.4; d.position.set(-14, 0.5, 5).addScaledVector(d.userData.v, a * 3 + (i % 5)); d.scale.setScalar(1.2 + a * 0.5); d.material.opacity = 0.08; });
      camera.position.set(-1 - u * 2, 10, 20 - u * 2); camera.lookAt(-15, 2, 6); }
    if (mode === 'land') { h1.visible = h2.visible = true; wreck(h1, 1); const k = fx.seg(t, 0, 4.2);
      h2.position.set(55 - (1 - k) * 30, 0.2 + (1 - k) * 18, -8 - (1 - k) * 25); h2.rotation.set(-0.1 * (1 - k), -2.6, 0);
      camera.position.set(82 - u * 5, 14, 22 - u * 3); camera.lookAt(45, 3, -6); }
    if (mode === 'stack') { team.forEach((m, i) => { m.position.set(-5.6 + i * 0.85, 0.5, 3.95); m.rotation.y = -Math.PI / 2; m.userData.update?.(t); });
      camera.position.set(1.2 - u * 0.6, 1.8, -0.6 + u * 0.3); camera.lookAt(-4.2, 1.3, 4.2); }
    return 30;
  };
}
