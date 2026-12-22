// Then the swell of a distant typhoon: long black hills of water lift the bow and drop it.
import * as C from './_common.js';
export const meta = { dur: 4.5, style: 'seanight', fov: 44, look: 'flat', shadowSize: 220, override: { fog: 0.003, bg: 0x3a4a56, sky: ['#1a2732', '#5c6c74'], hemi: [0xb4c4d2, 0x26323a, 2.3], key: [0xdfe8ee, 1.8, [-60, 60, 50]] } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world, { V } = C; const o = sea.ocean({ amp: 5.2, dir: 0.25, size: 620, div: 200, color: 0x1c3642, crest: 0x9fb8bf }); scene.add(o); const S = await C.explorer({ crates: false }); scene.add(S); scene.add(fx.rain({ count: 2600, size: [130, 60, 90], centre: [20, 28, 60], speed: 24, wind: [12, 0], len: 1.3 }));
  const R = C.rnd(7), sp = [...Array(160)].map(() => { const g = C.glow(0xeaf5f6, 0.4 + R() * 0.9); g.userData.v = [R(), (R() - 0.5) * 2, 0.6 + R(), R()]; scene.add(g); return g; });
  return (t) => { const T = t * 1.25 + 2.2; o.userData.update ? 0 : 0; sea.ride(S, o, T, { len: 150, beam: 28, yaw: 0.0, k: 1.15 }); const bow = S.localToWorld(V(92, 2, 0)); sp.forEach((g) => { const [p, a, s, q] = g.userData.v, k = (t * 0.55 + p * 0.4) % 1; g.visible = k < 0.62; g.position.set(bow.x + 4 + k * 16 * (q - 0.35), bow.y + k * 34 * s - k * k * 46, bow.z + a * (6 + k * 34)); g.scale.setScalar(1.4 * (1 - k)); }); camera.position.set(150 - t * 3, 15 + o.userData.height(150, 105, T) * 0.45, 105); camera.lookAt(28, 24, 0); camera.rotation.z += 0.05 * Math.sin(t * 1.1); fx.handheld(camera, t, 2.4); return 130; };
}
