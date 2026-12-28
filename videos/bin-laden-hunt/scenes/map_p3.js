// part 3, map: 105 a hundred and sixty miles inside Pakistan, the long way back. Card: maps/north.json. The way of the helicopters was never published in detail.
import { look } from '/engine/lib/atlas.js'; import { Q } from './_film.js'; void Q;
const D = 5.93, M = '/fs/home/user/koduahkk/videos/bin-laden-hunt/maps/', J = [70.45, 34.43], H = [73.22, 34.15];
export const meta = look('day', { dur: D });
export async function build({ world, atlas, graphic, sound }) {
  const g = graphic.layer(world); world.aimKey(0, 0, 0); const map = await atlas.make(world, M + 'north', { width: 100 }); sound.room('open'); map.route([H, [72.6, 34.05], [71.9, 34.12], [71.1, 34.2], J], { at: 1.6, dur: 2.6, color: '#b8322a' });
  g.tag('The house', { on: map.at(...H), at: 0.2, key: true, ring: true, side: 't', gap: 44 }); g.tag('Jalalabad', { on: map.at(...J), at: 0.9, side: 'l', gap: 34 }); g.tag('160 miles', { on: map.at(71.9, 34.12), at: 3.0, side: 'b', gap: 40, dot: false, size: 62 }); g.note('Route simplified', { at: 0.5 });
  const fly = map.fly([[0, map.view(72.9, 34.2, { span: 150, tilt: 40 })], [2.4, map.view(71.95, 34.3, { span: 380, tilt: 34 })], [D, map.view(71.95, 34.3, { span: 345, tilt: 38 })]]); return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}
