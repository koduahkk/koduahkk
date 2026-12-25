// 12: where Antwerp is. Living land, today's borders (the same in 2003 for these countries). Card: maps/lowlands.json (atlas.py make)
import { look } from '/engine/lib/atlas.js';
export const meta = look('day', { dur: 2.35 });
export async function build({ THREE, world, atlas, graphic, sound }) {
  world.aimKey(0, 0, 0); const g = graphic.layer(world), map = await atlas.make(world, '/fs/home/user/koduahkk/videos/antwerp-vault/maps/lowlands', { width: 100 }), P = (n) => map.at(...map.place(n)); sound.room('open');
  map.area('Belgium', { at: 0.1, dur: 0.8, from: [4.42, 51.21], color: '#d0a53a' }); g.tag('Antwerp', { on: P('Antwerp'), at: 0.35, key: true, ring: true, side: 'r', gap: 44, sub: 'Belgium' }); g.tag('London', { on: P('London'), at: 0, side: 'l' });
  const fly = map.fly([[0, map.view(3.0, 50.7, { span: 1250, tilt: 20 })], [2.35, map.view(3.4, 51.0, { span: 800, tilt: 32 })]]);
  return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}
