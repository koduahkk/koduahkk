// More than six hundred feet from end to end: the whole ship from the air, and the line that measures her.
import * as C from './_common.js';
export const meta = { dur: 8, style: 'sea', fov: 38, look: 'flat', shadowSize: 220, override: { fog: 0.0016, key: [0xfff4dc, 3.0, [70, 80, 60]] } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world, { smooth } = C; const o = sea.ocean({ amp: 0.6, dir: 2.2, size: 620, div: 180 }); scene.add(o); const S = await C.explorer({ crates: false }); scene.add(S);
  const m = fx.measure([-94, 3, 24], [94, 3, 24], { label: '619 FEET', color: 0xff3a2a, width: 1.3, tick: 9, textH: 13, offset: -20, onTop: true }); scene.add(m);
  return (t) => { sea.ride(S, o, t, { len: 188, beam: 28, k: 0.25 }); m.setProgress(smooth(t, 2.2, 3.7)); const a = 1.0 + t * 0.062; camera.position.set(Math.cos(a) * 250, 92 - t * 2, Math.sin(a) * 250); camera.lookAt(0, 22, 0); return 250; };
}
