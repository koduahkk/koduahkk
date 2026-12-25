import { tableLook } from '/engine/lib/atlas.js';
export const meta = tableLook({ dur: 12 });
export async function build({ THREE, world, atlas, graphic }) {
  const { scene } = world; world.aimKey(0, 0.8, 0);
  await atlas.desk(world, { w: 2.3, d: 1.5 });
  const map = await atlas.make(world, '/fs/home/user/koduahkk/videos/animation-test/maps/europe_paper', { width: 1.7, y: 0.8 }), g = graphic.layer(world);
  map.pin('Huelva', { at: 0.5, color: '#c8452f' }); map.pin('London', { at: 0.8, color: '#2f5f9e' }); map.pin('Berlin', { at: 2.4, color: '#222428' }); map.string(['London', 'Huelva', 'Madrid', 'Berlin'], { at: 1.4 }); map.pin('Madrid', { at: 1.9 });
  map.arrow('Berlin', 'Greece', { at: 4, color: '#8f2f26' }); map.arrow('Berlin', 'Sardinia', { at: 4.5, color: '#8f2f26', bend: -0.15 });
  const s = map.put(map.token('ship'), 4, 38.6, { turn: 80, at: 3 }), p = map.put(map.token('plane'), -9.2, 45, { turn: 170, at: 3.3 }), k = map.put(map.token('tank'), 2.5, 35.3, { turn: 60, at: 3.6 }), m = map.put(map.token('man'), 9.2, 34.4, { at: 3.8 }), c = map.put(map.token('sub', { color: '#5a5f66' }), -11.5, 38.5, { turn: 150, at: 3.8 });
  g.tag('Huelva', { on: map.at(...map.place('Huelva')), at: 1, side: 'l', key: true, dot: false });
  const fly = map.fly([[0, map.view(3, 45, { span: 3900, tilt: 30, turn: -8 })], [6, map.view(8, 42, { span: 2600, tilt: 55, turn: 10 })], [12, map.view(-6, 38.5, { span: 1100, tilt: 62, turn: 14 })]]);
  return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}
