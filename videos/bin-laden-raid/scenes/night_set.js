// The awake man's room at night, open window on the town. mode: awake (from outside, in through the window) | tweet (the screen) | look (he looks up, two dark helicopters pass)
import * as C from './_common.js';
export const meta = { dur: 6, style: 'night', fov: 36, look: 'flat', shadowSize: 14 };
export async function build({ THREE, world, found, fx, humans, params }) {
  const { scene, camera } = world, { V, box, smooth, lerp } = C, mode = params.mode || 'awake';
  // upper-floor room: window wall at z = 0, room behind it (z < 0), town in front (z > 0)
  const Y = 6, room = new THREE.Group(); scene.add(room); const pl = 0x565b68, inn = 0xb98a58; scene.fog.density = 0.0013; world.key.intensity *= 0.6;
  room.add(box(1.5, 3, 0.25, pl, -1.75, 1.5, 0), box(1.5, 3, 0.25, pl, 1.75, 1.5, 0), box(2, 0.85, 0.25, pl, 0, 0.42, 0), box(2, 0.6, 0.25, pl, 0, 2.7, 0), box(5, 0.12, 5, 0x4d4a48, 0, -0.06, -2.4), box(5, 0.12, 5, 0x5b6170, 0, 3.05, -2.4), box(5, 3, 0.12, inn, 0, 1.5, -3.6), box(0.12, 3, 4, inn, -2.5, 1.5, -1.8), box(0.12, 3, 4, inn, 2.5, 1.5, -1.8));
  for (const x of [-1, 1]) room.add(box(0.07, 1.6, 0.3, 0x4a3a2c, x, 1.62, 0)); room.add(box(2.1, 0.07, 0.3, 0x4a3a2c, 0, 2.4, 0), box(2.2, 0.08, 0.42, 0x4a3a2c, 0, 0.88, 0));
  // the house under it
  scene.add(box(5.4, Y - 0.1, 5.6, 0x4c515d, 0, Y / 2 - 0.05, -2.5), box(6, 0.25, 6.2, 0x434854, 0, Y + 3.2, -2.5), box(5.6, 0.7, 0.2, 0x4a4f5b, 0, Y + 3.6, 0.3)); for (const x of [-1.5, 1.5]) scene.add(box(1.0, 1.2, 0.1, 0x14171f, x, 3.1, 0.33));
  const sh = box(1.5, 0.05, 0.28, 0x5a4330, -1.35, 1.85, -3.42); room.add(sh); const R = C.rnd(5); for (let i = 0; i < 15; i++) room.add(box(0.05 + R() * 0.03, 0.2 + R() * 0.1, 0.17, [0x8a3a30, 0x3b5f74, 0xa88a4a, 0x4f6a48, 0xb8b2a0][i % 5], -2.0 + i * 0.09, 2.0, -3.42));
  // desk under the window, so he faces the night
  room.add(box(1.9, 0.05, 0.75, 0x6e4c30, 0, 0.74, -0.72)); for (const x of [-0.88, 0.88]) room.add(box(0.06, 0.72, 0.66, 0x55391f, x, 0.36, -0.72));
  const lap = C.matte(await found.model(C.M('laptop'), { width: 0.44 }), 1.2); lap.rotation.y = Math.PI; lap.position.set(0, 0.765, -0.7); room.add(lap);
  const txt = 'Helicopter hovering above Abbottabad at 1AM (is a rare event).', scr = C.canvasTex(1100, 760, () => {}), q = scr.image.getContext('2d');
  const draw = (n, cur) => { q.fillStyle = '#e9edf2'; q.fillRect(0, 0, 1100, 760); q.fillStyle = '#33506e'; q.fillRect(0, 0, 1100, 90); q.fillStyle = '#ffffff'; for (const x of [50, 90, 130]) { q.beginPath(); q.arc(x, 45, 11, 0, 7); q.fill(); } q.fillStyle = '#b9c3ce'; q.fillRect(60, 130, 90, 90); q.fillRect(180, 142, 260, 22); q.fillRect(180, 184, 170, 16); q.fillStyle = '#fff'; q.fillRect(55, 250, 990, 400); q.strokeStyle = '#8a9aab'; q.lineWidth = 5; q.strokeRect(55, 250, 990, 400);
    q.fillStyle = '#15181d'; q.font = '700 78px Oswald, sans-serif'; let x = 90, y = 345; const s = txt.slice(0, n); for (const w of s.split(/(?<= )/)) { const W = q.measureText(w).width; const full = txt.slice(0).split(/(?<= )/).find((f) => f.startsWith(w)) || w; if (x + q.measureText(full).width > 1020) { x = 90; y += 104; } q.fillText(w, x, y); x += W; } if (cur) q.fillRect(x + 4, y - 66, 7, 78); q.fillStyle = '#33506e'; q.fillRect(845, 672, 200, 62); scr.needsUpdate = true; };
  let S = null; lap.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(lap);
  if (mode === 'tweet') { // a clean screen in front of the model's dark one
    const m = C.flat(new THREE.PlaneGeometry(0.312, 0.262), 0xffffff, { map: scr }); S = m; room.add(m); }
  const glowS = new THREE.PointLight(0xbfe0ff, 3.2, 3.2, 1.3); glowS.position.set(0, 1.15, -0.75); room.add(glowS);
  const bulb = new THREE.PointLight(0xffc27a, 7, 9, 1.2); bulb.position.set(1.4, 2.1, -2.3); room.add(bulb); const shade = C.flat(new THREE.CylinderGeometry(0.12, 0.2, 0.22, 18), 0xffd89a); shade.position.set(1.7, 1.45, -3.1); room.add(shade, box(0.05, 1.35, 0.05, 0x3a3430, 1.7, 0.7, -3.1));
  const man = await humans.human({ body: 'man', outfit: 'casual', clothes: [['shirt', { color: 0x9a5b3c }], ['trousers', { color: 0x4a4f5a }]], hair: 'short', beard: 'stubble', seed: 12, pose: mode === 'look' ? 'stand' : 'sit' }); room.add(man); man.position.set(0, 0, -1.4); if (mode !== 'look') C.seat(man, 0.44); if (mode !== 'look') room.add(box(0.5, 0.06, 0.48, 0x4c3626, 0, 0.44, -1.45), box(0.5, 0.55, 0.05, 0x4c3626, 0, 0.78, -1.72)); room.position.y = Y; scene.updateMatrixWorld(true);
  if (mode !== 'tweet') await C.sleepingTown(scene, { avoid: (x, z) => Math.abs(x) < 16 && z > -14 && z < (mode === 'look' ? 40 : 22), mountains: true, mk: 0.8, lamps: 80, area: [[-230, 230], [-260, 230]] });
  let hs = []; if (mode === 'look') { for (let i = 0; i < 2; i++) { const h = await C.blackhawk({ bright: 1.5 }); scene.add(h); hs.push(h); } }
  return (t) => {
    const T = t;
    if (mode === 'awake') { man.userData.setPose(C.typing(humans, T > 1 ? T : 0, 8)); const u = smooth(T, 0, meta.dur); camera.position.set(lerp(3.4, 0.9, u), Y + lerp(2.6, 1.75, u), lerp(9.5, 3.1, u)); camera.lookAt(lerp(0.2, 0, u), Y + 1.35, -1); return 4; }
    if (mode === 'tweet') { const n = Math.floor(C.clamp((T - 0.5) * 15, 0, 43)) + Math.floor(C.clamp((T - 4.6) * 14, 0, 19)); draw(Math.min(n, txt.length), Math.floor(T * 2.4) % 2 === 0 || (T > 0.5 && T < 3.4)); man.userData.setPose(C.typing(humans, T, 12)); S.position.set(0.0, 0.992, -0.624); S.rotation.set(-0.2, Math.PI, 0); const u = smooth(T, 0, 7); camera.position.set(-0.2 + 0.14 * u, Y + 1.3 - 0.1 * u, -1.36 + 0.14 * u); camera.lookAt(0.0, Y + 0.96, -0.62); fx.handheld(camera, T, 0.25); return 0.8; }
    // from inside, over his shoulder: he leans to the window as two dark shapes cross the sky
    const k = smooth(T, 0.3, 1.3), up = { ...humans.POSES.stand, neck: [0, 0.96, -0.12], spine: [0, 1, 0.2], upperarm_l: [0.35, -0.8, 0.45], lowerarm_l: [0.1, -0.5, 0.85], upperarm_r: [-0.35, -0.8, 0.45], lowerarm_r: [-0.1, -0.5, 0.85], grip: 0.4 };
    man.position.set(-0.42, 0, -1.3 + 0.16 * k); man.rotation.y = 0.28; man.userData.setPose(humans.mixPose(humans.POSES.stand, up, k));
    hs.forEach((h, i) => { h.userData.spin(T); h.position.set(lerp(-34, 40, (T + 0.4) / 5) - i * 26, Y + 12.5 + i * 3 + Math.sin(T + i) * 0.4, 92 + i * 22); h.rotation.set(0, Math.PI / 2, 0); h.rotation.z = -0.07; });
    const u = smooth(T, 0, 5); camera.position.set(0.62 - 0.12 * u, Y + 1.5, -3.15 + 0.35 * u); camera.lookAt(0.1, Y + 1.72 + 0.06 * u, 0); fx.handheld(camera, T, 0.4); return 8;
  };
}
