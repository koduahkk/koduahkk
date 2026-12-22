// First comes the fog: only her lamps and the top of the derrick show.
import * as C from './_common.js';
export const meta = { dur: 3.5, style: 'sea', fov: 42, look: 'flat', shadowSize: 220, override: { fog: 0.0085, bg: 0x8d9ba0, sky: ['#7d8c93', '#a9b4b6'], hemi: [0xb6c4ca, 0x4c585c, 1.6], key: [0xd8e0e2, 0.8, [40, 70, 40]] } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world; const o = sea.ocean({ amp: 0.7, dir: 2.2, size: 460, div: 160 }); scene.add(o); const S = await C.explorer(); scene.add(S); scene.add(sea.fogBanks({ count: 34, area: [240, 14, 90], centre: [0, 9, 50], opacity: 0.34, color: 0xc2cbcd, drift: [9, 0] }));
  const L = [[0, 75, 0, 0xff5040], [-33, 52, 0, 0xfff0c8], [33, 52, 0, 0xfff0c8], [-70, 24, 8, 0xfff0c8], [-20, 18, 12, 0xfff0c8], [20, 18, 12, 0xfff0c8]].map(([x, y, z, c]) => { const g = C.glow(c, 0.8), h = C.glow(c, 2.6); h.material.transparent = true; h.material.opacity = 0.25; h.material.fog = g.material.fog = false; g.add(h); g.position.set(x, y, z); S.add(g); return g; });
  return (t) => { sea.ride(S, o, t, { len: 188, beam: 28, yaw: -0.12, k: 0.5 }); L[0].visible = t % 1.4 < 0.8; camera.position.set(40 - t * 4, 12, 150); camera.lookAt(0, 30, 0); fx.handheld(camera, t, 1); return 150; };
}
