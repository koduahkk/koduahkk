// Thumbnail only: the first helicopter comes down, tail breaking on the wall. params.v picks the camera
// Final picture: render.mjs scenes/thumb_crash.js --look flat --still 0.05 -o youtube/art/crash2.jpg --params '{"pitch":0.26,"y":3.9,"q":12,"w":130,"key":0.1,"wind":0,"dust":0.9,"tilt":-0.12,"cam":[[13.4,1.2,0],[20.2,3.4,11]],"men":[[13.6,2.9,0.7,3]]}'
// crash-above.jpg: {"pitch":0.3,"y":3.6,"q":14,"w":30,"key":0.22,"wind":0.5,"dust":0,"py":7,"tilt":0.1,"cam":[[35,8.6,-1],[22.6,2.6,8.6]]}
// crash-squad.jpg: {"pitch":0.26,"y":3.9,"q":20,"w":100,"key":0.25,"wind":0,"dust":0.6,"tilt":0.08,"cam":[[14.2,1.1,-1],[20,3.2,11]],"men":[[14.6,1.45,3.7,3],[13.45,4.9,3.6,5],[14.2,7.9,3.5,8]]}
// crash-poster.jpg: {"sil":1,"pitch":0.24,"y":7,"py":9.6,"tilt":-0.06,"cam":[[3,1.0,4],[20,5,10]],"men":[[6.6,7.6,1.2,3],[8.9,11,1.2,5],[12,14.8,1.2,8]],"R":21,"dy":5}
import * as C from './_common.js';
export const meta = { dur: 2, style: 'night', fov: 50, look: 'flat', shadowSize: 50 };
const HX = 21, HZ = 9.9, G0 = 0.44;
export async function build({ THREE, world, humans, params = {} }) {
  const { scene, camera } = world, { V } = C, v = params.v || 0; camera.near = 0.3; camera.updateProjectionMatrix();
  await C.raidNight(world, { key: params.key ?? 0.26 });
  const h = await C.blackhawk({ bright: 9 }); scene.add(h); h.position.set(HX, params.y ?? 4.6, HZ); h.rotation.set(params.pitch ?? 0.3, Math.PI + 0.1, params.roll ?? 0.26, 'YXZ'); h.userData.spin(params.spin ?? 1.1);
  const P = V(HX, params.py ?? 6.2, 18.9), R = C.rnd(9), up = V(0, 1, 0);
  // warm light from the break, cool light on the near side
  const w = new THREE.PointLight(0xff7a20, params.w ?? 120, 60, 1.2); w.position.copy(P).add(V(0, 1, -1)); scene.add(w); const q = new THREE.PointLight(0xaec4ff, params.q ?? 9, 60, 1); scene.add(q);
  for (let i = 0; i < 120; i++) { const d = V((R() - 0.5) * 2, (R() - 0.3) * 1.6, (R() - 0.65) * 2).normalize(), l = 0.4 + R() * 1.5, m = C.flat(new THREE.BoxGeometry(0.08, l, 0.08), [0xffe08a, 0xff9a30, 0xffffff, 0xff6a20][i % 4]); m.position.copy(P).addScaledVector(d, 1 + R() * 8); m.quaternion.setFromUnitVectors(up, d); m.userData.spk = true; scene.add(m); }
  for (let i = 0; i < 46; i++) { const d = V((R() - 0.5) * 2, R() * 1.1 - 0.2, (R() - 0.5) * 2), m = C.mesh(new THREE.TetrahedronGeometry(0.16 + R() * 0.4, 0).scale(1, 0.45 + R() * 0.5, 1.5), i % 3 ? 0x5a4030 : 0x2c2a2e); m.position.copy(P).addScaledVector(d, 1.5 + R() * 4.5); m.position.y = Math.max(0.6, m.position.y); m.rotation.set(R() * 6, R() * 6, 0); scene.add(m); }
  const du = C.dustCloud(scene, { n: 60, color: 0xa07850, size: 1.2 }), wl = C.windLines(scene, { n: 90, w: 0.06 });
  for (const [x, z, ry, sd] of params.men || []) { const m = await C.soldier(humans, { pose: 'lowready', seed: sd, beard: 'full', rifleShown: true, walk: true, speed: 1.7 }); scene.add(m); m.userData.man = true; m.position.set(x, G0, z); m.rotation.y = ry; m.userData.update(params.step ?? 0.3 + sd * 0.2); }
  if (params.sil) { // poster: black shapes in front of one huge glowing disc
    const black = new THREE.MeshBasicMaterial({ color: 0x080406 }), keep = [h, ...scene.children.filter((o) => o.userData.man)]; scene.children.forEach((o) => { if (!keep.includes(o) && !o.isLight && !o.isCamera && !o.userData.spk) o.visible = false; });
    keep.forEach((k) => k.traverse((o) => { if (o.isMesh) { o.material = black; o.userData.keepMaterial = true; } }));
    const [p, a] = params.cam, d = V(...a).sub(V(...p)).normalize(), back = new THREE.Group(), pl = C.flat(new THREE.PlaneGeometry(400, 300), 0xb01210, { fog: false }), disc = C.flat(new THREE.CircleGeometry(params.R ?? 24, 72), 0xff8a1e, { fog: false }), core = C.flat(new THREE.CircleGeometry((params.R ?? 24) * 0.72, 72), 0xffc23c, { fog: false }); disc.position.z = 0.6; core.position.z = 1.2; back.add(pl, disc, core); back.position.set(...p).addScaledVector(d, 62); back.lookAt(...p); back.translateX(params.dx ?? 0); back.translateY(params.dy ?? 0); scene.add(back);
    const g = C.flat(new THREE.BoxGeometry(120, 0.4, 120), 0x080406); g.position.set(HX, G0 - 0.2, HZ); scene.add(g); }
  const cams = [[[9, 1.6, -3], [21, 5, 10]], [[31, 1.6, -5], [21, 5.2, 9]], [[11, 2, 2], [21, 5.4, 11]], [[36, 9, 26], [21, 5, 11]], [[14, 1.4, -7], [20, 6, 9]], [[34, 3, 6], [21, 5.4, 10.5]]];
  return (t) => { const [p, a] = params.cam || cams[v]; if (!params.sil) du(t + 5, HX, G0, HZ + 2, { r: 10, rise: 4.5, speed: 0.6, amt: params.dust ?? 0.6 }); if (!params.sil) wl(t + 2, HX, G0, HZ, { r: 9, len: 2.4, amt: params.wind ?? 0.25 }); camera.position.set(...p); camera.lookAt(...a); camera.rotateZ(params.tilt ?? 0); q.position.set(p[0], p[1] + 4, p[2]); return camera.position.distanceTo(h.position); };
}
