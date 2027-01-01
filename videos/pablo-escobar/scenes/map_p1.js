// part 1, map on a table: 24 from Medellín to Miami. Card: maps/north.json. The line is a direction, not a real route.
import { tableLook } from '/engine/lib/atlas.js'; const D = 7.2;
export const meta = tableLook({ dur: D });
export async function build({ world, atlas, graphic, sound }) {
  const g = graphic.layer(world); world.aimKey(0, 0.8, 0); await atlas.desk(world, { w: 2.05, d: 1.45 }); const map = await atlas.make(world, '/fs/home/user/koduahkk/videos/pablo-escobar/maps/north', { width: 1.45, y: 0.8, at: [0, 0] }), P = (n) => map.at(...map.place(n)); sound.room('room', { floor: 'wood' }); const RED = '#a33a2c';
  map.pin('Medellín', { at: 0.3, color: RED }); map.pin('Miami', { at: 3.2, color: RED }); map.string(['Medellín', 'Miami'], { at: 3.5, dur: 1.5 }); g.tag('Medellín', { on: P('Medellín'), at: 0.5, side: 'r', key: true }); g.tag('Miami', { on: P('Miami'), at: 3.4, side: 'r' });
  const fly = map.fly([[0, map.view(-75.2, 8.0, { span: 2300, tilt: 32, turn: 5 })], [2.6, map.view(-75.6, 10.0, { span: 2700, tilt: 32, turn: 4 })], [D, map.view(-77.6, 15.2, { span: 4100, tilt: 24, turn: -3 })]]); return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}
