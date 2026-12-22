// The Soviet Navy searches: warships quartering a black, empty ocean with searchlights.
import * as C from './_common.js';
export const meta = { dur: 7, style: 'seanight', fov: 40, look: 'flat', shadowSize: 150, override: { fog: 0.0034, grade: { tint: [0.95, 1.0, 1.04], sat: 0.38, lift: 0.0, gamma: 1.0, gain: 1.1, vig: 1.15, grain: 0.045 }, hemi: [0x9db4dc, 0x1c2836, 2.4], sky: ['#0b1626', '#33485e'], bg: 0x22344a } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world, { V } = C;
  const o = sea.ocean({ amp: 1.9, dir: 2.5, size: 460, div: 180, color: 0x16242f, crest: 0x64808f }); scene.add(o);
  const A = await C.petya(), B = await C.petya(), D = await C.petya(); scene.add(A, B, D); const heli = await C.ka25(); scene.add(heli);
  const L = [0, 1, 2, 3].map((i) => { const l = sea.lamp({ intensity: i ? 1600 : 2200, length: 110, angle: 0.085, beam: 0.11, color: 0xfff2cf }); scene.add(l); return l; });
  const bulbs = [0, 1, 2, 3].map(() => { const b = C.glow(0xfff6dc, 0.6); scene.add(b); return b; });
  scene.add(fx.rain({ count: 2600, size: [90, 40, 70], centre: [30, 18, 30], speed: 16, wind: [5, 0], len: 0.9 }));
  return (t) => {
    const place = (g, x, z, yaw, sp) => sea.ride(g, o, t, { len: 82, beam: 9, yaw, x: x + Math.cos(yaw) * sp * t, z: z - Math.sin(yaw) * sp * t, k: 0.85 });
    place(A, -36, 0, -0.16, 7); place(B, 30, -120, 0.1, 6); place(D, -150, -95, -0.05, 6);
    heli.position.set(70 - t * 13, 34, -46 + t * 3); heli.rotation.order = 'YXZ'; heli.rotation.set(0.06, Math.PI + 0.2, -0.14);
    const src = [A.localToWorld(V(5, 15, 0)), B.localToWorld(V(5, 15, 0)), D.localToWorld(V(5, 15, 0)), heli.position.clone().add(V(-3, -0.4, 0))];
    const dst = [V(62 + 16 * Math.sin(t * 0.7 + 0.4), 0, -6 + 16 * Math.sin(t * 0.6)), V(-20 + 26 * Math.sin(t * 0.6 + 2), 0, -70), V(-80 + 20 * Math.sin(t * 0.8), 0, -40), heli.position.clone().add(V(-10 + 7 * Math.sin(t * 1.2), -34, 9))];
    L.forEach((l, i) => { l.userData.aim(src[i], dst[i]); bulbs[i].position.copy(src[i]); });
    camera.position.set(58 - t * 1.4, 7 + o.userData.height(58, 58, t) * 0.6, 60); camera.lookAt(-6 + t * 2.2, 11, -8); camera.rotation.z += 0.03 * Math.sin(t * 0.9); fx.handheld(camera, t, 1.4); return 60;
  };
}
