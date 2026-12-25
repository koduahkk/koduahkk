// 105: the plan as it is usually told: everything to France. 106: what happened: a wood by the motorway near Machelen. The routes are simplified, the exact spot is not known.
import { look } from '/engine/lib/atlas.js';
import { Q as PQ } from './_film.js';
const N = PQ.shot || 105, A = N === 105, D = A ? 6.65 : 7.2;
export const meta = look(A ? 'day' : 'evening', { dur: D });
export async function build({ THREE, world, atlas, graphic, sound }) {
  void THREE; world.aimKey(0, 0, 0); const g = graphic.layer(world), M = '/fs/home/user/koduahkk/videos/antwerp-vault/maps/', map = await atlas.make(world, M + 'lowlands', { width: 100 }), P = (n) => map.at(...map.place(n)); sound.room('open');
  if (A) { map.area('Belgium', { at: 0, dur: 0.01, from: [4.42, 51.21], color: '#d0a53a' }); map.area('France', { at: 3.6, dur: 1.9, from: [3.2, 50.4], color: '#8d5a3a' }); map.route([[4.42, 51.21], [4.38, 50.88], [3.95, 50.45], [3.3, 50.2], [2.9, 49.75]], { at: 1.7, dur: 3.2, color: '#f4efe0' }); g.tag('Antwerp', { on: P('Antwerp'), at: 0.1, side: 'r', gap: 40 }); g.tag('France', { on: map.at(2.9, 49.75), at: 4.6, key: true, ring: true, side: 'l', gap: 44, sub: 'to burn everything' }); g.note('The plan as it is usually told · route simplified', { at: 0.6 });
    const fly = map.fly([[0, map.view(4.2, 50.9, { span: 520, tilt: 22 })], [D, map.view(3.6, 50.45, { span: 470, tilt: 34 })]]); return (t) => { map.update(t); const f = fly(t); g.update(t); return f; }; }
  const fine = await map.inset(M + 'brabant'); map.area('Belgium', { at: 0, dur: 0.01, from: [4.42, 51.21], color: '#d0a53a' }); const Q = fine?.place ? (n) => map.at(...fine.place(n)) : (n) => map.at(...{ Machelen: [4.44, 50.91] }[n]); map.route([[4.42, 51.21], [4.43, 51.14], [4.45, 51.05], [4.43, 50.97], [4.44, 50.91]], { at: 0.7, dur: 2.9, color: '#f4efe0', dash: 0.22, width: 0.5 }); g.tag('Antwerp', { on: P('Antwerp'), at: 0.1, side: 'r', gap: 40 }); g.tag('Brussels', { on: P('Brussels'), at: 0.1, side: 'l', gap: 40 }); g.tag('The wood', { on: Q('Machelen'), at: 3.7, key: true, ring: true, side: 'r', gap: 50, sub: 'near Machelen' }); g.note('Route simplified · exact spot not known', { at: 0.6 });
  const fly = map.fly([[0, map.view(4.42, 51.06, { span: 150, tilt: 24 })], [D, map.view(4.45, 50.99, { span: 92, tilt: 36 })]]); return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}
