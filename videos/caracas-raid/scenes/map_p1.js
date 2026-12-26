// 15 the country, 36 the way out that was offered (reports). Living land, today's borders. Cards: maps/caribbean.json, maps/atlantic.json (atlas.py make)
import { look } from '/engine/lib/atlas.js'; import { Q } from './_film.js';
const N = Q.shot || 15, D = { 15: 3.98, 36: 5.96 }[N];
export const meta = look(N === 15 ? 'day' : 'evening', { dur: D });
export async function build({ world, atlas, graphic, sound }) {
  world.aimKey(0, 0, 0); const g = graphic.layer(world), map = await atlas.make(world, '/fs/home/user/koduahkk/videos/caracas-raid/maps/' + (N === 15 ? 'caribbean' : 'atlantic'), { width: 100 }), P = (n) => map.at(...map.place(n)); sound.room('open'); let fly;
  if (N === 15) { map.area('Venezuela', { at: 0.3, dur: 1.2, from: [-66.92, 10.49], color: '#a33a2c' }); g.tag('Caracas', { on: P('Caracas'), at: 0.6, key: true, ring: true, side: 't', gap: 40 }); g.place('VENEZUELA', 'Ruled by Maduro since 2013', { at: 1.5 }); fly = map.fly([[0, map.view(-68, 11.5, { span: 3400, tilt: 14 })], [D, map.view(-66.5, 8.5, { span: 2300, tilt: 32 })]]); }
  else { map.arrow('Caracas', 'Turkey', { at: 1.2, dur: 2.0, color: '#d0a53a', air: 0.2 }); g.tag('Caracas', { on: P('Caracas'), at: 0.2, side: 'b', gap: 40 }); g.tag('Turkey', { on: P('Turkey'), at: 3.0, key: true, ring: true, side: 't', gap: 40 }); g.place('A WAY OUT', 'According to news reports', { at: 0.6 }); fly = map.fly([[0, map.view(-18, 22, { span: 14400, tilt: 12 })], [D, map.view(-18, 24, { span: 13600, tilt: 18 })]]); }
  return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}
