// Every kind of word and number on one sheet, over a quiet map. The figures here are examples, not facts. params.shot = a | b | c | d | e
import { look } from '/engine/lib/atlas.js';
const DUR = { a: 5, b: 5, c: 5.5, d: 5.5, e: 6 };
export const meta = (p) => look({ a: 'day', b: 'evening', c: 'storm', d: 'night', e: 'day' }[p.shot || 'a'], { dur: DUR[p.shot || 'a'] });
export async function build({ world, atlas, graphic, params }) {
  const s = params.shot || 'a', g = graphic.layer(world), map = await atlas.make(world, '/fs/home/user/koduahkk/videos/animation-test/maps/europe_land', { width: 100 }), ex = 'example'; world.aimKey(0, 0, 0);
  if (s === 'a') g.number(48250, { label: 'example: people on the move', at: 0.4, dur: 1.6, source: ex });
  if (s === 'b') g.bars([{ label: 'First winter', value: 120 }, { label: 'Second winter', value: 310, key: true }, { label: 'Third winter', value: 185 }], { title: 'Example: ships lost', unit: 'ships', at: 0.3, source: ex });
  if (s === 'c') g.count(20, { on: 7, label: 'Example: 7 of 20 never came back', at: 0.3, source: ex });
  if (s === 'd') g.quote('Handle with care. Optical instruments.', { who: 'Words on the canister, 1943', at: 0.3, source: 'nationalww2museum.org' });
  if (s === 'e') g.chain([{ id: 'a', text: 'A body', x: 0.18, y: 0.3 }, { id: 'b', text: 'A briefcase', x: 0.5, y: 0.3 }, { id: 'c', text: 'A letter', x: 0.82, y: 0.3, key: true }, { id: 'd', text: 'Madrid', x: 0.34, y: 0.7 }, { id: 'e', text: 'Berlin', x: 0.66, y: 0.7 }], [['a', 'b'], ['b', 'c'], ['c', 'e', 'copied'], ['d', 'e'], ['b', 'd', 'by hand']], { at: 0.3, step: 0.55 });
  if (/[abc]/.test(s)) g.note('Example figures');
  const fly = map.fly([[0, map.view(4, 46, { span: 3300, tilt: 30 })], [6, map.view(7, 45, { span: 3000, tilt: 36 })]]);
  return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}
