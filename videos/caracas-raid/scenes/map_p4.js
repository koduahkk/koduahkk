// 120 from one country into another: one line over the border. Living land, today's borders. Card: maps/caribbean.json
import { look } from '/engine/lib/atlas.js';
const D = 4.41; export const meta = look('evening', { dur: D });
export async function build({ world, atlas, graphic, sound }) { world.aimKey(0, 0, 0); const g = graphic.layer(world), map = await atlas.make(world, '/fs/home/user/koduahkk/videos/caracas-raid/maps/caribbean', { width: 100 }), P = map.at(...map.place('Caracas')); sound.room('open');
  map.area('Venezuela', { at: 0.2, dur: 0.9, from: [-66.92, 10.49], color: '#a33a2c' }); map.arrow([-79.6, 25.2], [-67.0, 10.9], { at: 0.7, dur: 1.6, color: '#d0a53a', air: 0.16 }); g.tag('United States', { on: map.at(-81.5, 27.6), at: 0.2, side: 't', gap: 30 }); g.tag('Venezuela', { on: P, at: 1.9, key: true, side: 'b', gap: 60 });
  const fly = map.fly([[0, map.view(-73, 19.3, { span: 4900, tilt: 8 })], [D, map.view(-72.5, 18.8, { span: 4600, tilt: 12 })]]); return (t) => { map.update(t); const f = fly(t); g.update(t); return f; }; }
