// Two Black Hawks, no lights, low through a mountain valley on a night with almost no moon.
import * as C from './_common.js';
export const meta = { dur: 8, style: 'night', fov: 36, look: 'flat', shadowSize: 60 };
export async function build({ THREE, world, params }) {
  world.camera.near = 0.8; world.camera.updateProjectionMatrix(); const { scene, camera } = world, { smooth, lerp } = C; scene.fog.density = 0.0011; world.key.intensity *= 0.75;
  scene.add(await C.texGround('dirt/brown_mud_dry_diff_1k.jpg', { size: 7000, repeat: 260, k: 0.32 }));
  scene.add(await C.range({ count: 26, r: [520, 1700], size: [560, 1100], seed: 5, k: 0.75 }));
  // valley walls beside the flight path (flown along +x)
  const v = await C.range({ count: 30, r: [1, 2], size: [190, 330], seed: 9, k: 0.62 }); let i = 0; v.children.forEach((m) => { const s = i % 2 ? 1 : -1; m.position.x = -260 + Math.floor(i / 2) * 105; m.position.z = s * (165 + (i * 37) % 60); i++; }); scene.add(v);
  const hs = [await C.blackhawk({ bright: 1.9 }), await C.blackhawk({ bright: 1.9 })]; scene.add(...hs);
  return (t) => { const x = -90 + t * 42; hs.forEach((h, i) => { h.position.set(x - i * 34, 30 + i * 7 + Math.sin(t * 0.8 + i) * 0.8, i * -19); h.rotation.set(Math.sin(t * 0.6 + i) * 0.02, Math.PI / 2, 0); h.rotation.z = -0.09; h.userData.spin(t); });
    if (params.mode === 'low') { hs.forEach((h, i) => { h.position.set(x - i * 26, 17 + i * 3.5 + Math.sin(t * 0.9 + i * 2) * 1.2, 5 - i * 15 + Math.sin(t * 0.5) * 4); h.rotation.set(-0.1 * Math.sin(t * 0.7 + i), Math.PI / 2, -0.08 + 0.08 * Math.cos(t * 0.5), 'YXZ'); }); const w = smooth(t, 0, 6); camera.position.set(x - lerp(66, 52, w), lerp(17, 23, w), lerp(16, 6, w)); camera.lookAt(x + 40, 17, -4); return 50; }
    const u = smooth(t, 0, 8); camera.position.set(x + lerp(44, 20, u), lerp(37, 41, u), lerp(38, 46, u)); camera.lookAt(x - 8, 32, -12); return 60; };
}
