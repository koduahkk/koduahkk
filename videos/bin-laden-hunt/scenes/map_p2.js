// part 2, map: 61 fly in, take the house, fly out. Card: maps/north.json. The way of the helicopters was never published in detail: a simple line stands for it.
import { look } from '/engine/lib/atlas.js'; import { Q } from './_film.js'; void Q;
const D = 3.5, M = '/fs/home/user/koduahkk/videos/bin-laden-hunt/maps/', J = [70.45, 34.43], H = [73.22, 34.15];
export const meta = look('day', { dur: D });
export async function build({ world, atlas, graphic, sound }) {
  const g = graphic.layer(world); world.aimKey(0, 0, 0); const map = await atlas.make(world, M + 'north', { width: 100 }); sound.room('open'); map.route([J, [71.1, 34.62], [71.9, 34.6], [72.7, 34.4], H], { at: 0.15, dur: 1.0, color: '#b8322a', solid: true }); map.route([H, [72.6, 34.05], [71.9, 34.12], [71.1, 34.2], J], { at: 2.0, dur: 1.0, color: '#23262c' });
  g.tag('Jalalabad', { on: map.at(...J), at: 0.1, side: 'l', gap: 34 }); g.tag('Abbottabad', { on: map.at(...H), at: 0.95, key: true, ring: true, side: 't', gap: 44 }); g.tag('In', { on: map.at(71.9, 34.6), at: 0.55, side: 't', gap: 26, dot: false, size: 34 }); g.tag('Out', { on: map.at(71.9, 34.12), at: 2.3, side: 'b', gap: 26, dot: false, size: 34 }); g.note('Route simplified', { at: 0.4 });
  const fly = map.fly([[0, map.view(71.95, 34.3, { span: 400, tilt: 32 })], [D, map.view(71.95, 34.3, { span: 350, tilt: 38 })]]); return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}
