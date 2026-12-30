// part 2, map on a table: 65 fly to Mexico. Card: maps/west.json. No route was ever fixed beyond the first leg: a thread from pin to pin stands for the wish.
import { tableLook } from '/engine/lib/atlas.js'; const D = 3.85;
export const meta = tableLook({ dur: D });
export async function build({ world, atlas, graphic, sound }) {
  const g = graphic.layer(world); world.aimKey(0, 0.8, 0); await atlas.desk(world, { w: 2.05, d: 1.45 }); const map = await atlas.make(world, '/fs/home/user/koduahkk/videos/db-cooper/maps/west', { width: 1.45, y: 0.8, at: [0, 0] }), P = (n) => map.at(...map.place(n)); sound.room('room', { floor: 'wood' }); const RED = '#a33a2c';
  map.pin('Seattle', { at: 0.25, color: RED }); map.pin('Mexico City', { at: 2.0, color: RED }); map.string(['Seattle', 'Mexico City'], { at: 2.3, dur: 0.75 }); g.tag('Seattle', { on: P('Seattle'), at: 0.4, side: 'l' }); g.tag('Mexico City', { on: P('Mexico City'), at: 2.2, side: 'r', key: true });
  const fly = map.fly([[0, map.view(-111, 35.5, { span: 6900, tilt: 22, turn: -6 })], [D, map.view(-110.5, 33.6, { span: 6300, tilt: 30, turn: 3 })]]); return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}
