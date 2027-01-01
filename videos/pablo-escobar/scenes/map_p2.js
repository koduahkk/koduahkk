// part 2, map on a table: 63 from Colombia to a prison in the United States. Card: maps/north.json. The line is a direction, not a real route; the northern pin stands for no real prison.
import { tableLook } from '/engine/lib/atlas.js'; const D = 7.18;
export const meta = tableLook({ dur: D });
export async function build({ world, atlas, graphic, sound }) {
  const g = graphic.layer(world); world.aimKey(0, 0.8, 0); await atlas.desk(world, { w: 2.05, d: 1.45 }); const map = await atlas.make(world, '/fs/home/user/koduahkk/videos/pablo-escobar/maps/north', { width: 1.45, y: 0.8, at: [0, 0] }), US = [-82.3, 29.4]; sound.room('room', { floor: 'wood' }); const RED = '#a33a2c';
  map.pin('Bogotá', { at: 0.3, color: RED }); map.pin(US, { at: 3.9, color: '#2b3a55' }); map.string(['Bogotá', US], { at: 2.6, dur: 1.4 }); g.tag('COLOMBIA', { on: map.at(...map.place('Bogotá')), at: 0.5, side: 'r', key: true }); g.tag('U.S. PRISON', { on: map.at(...US), at: 4.0, side: 'r', key: true });
  const fly = map.fly([[0, map.view(-74.5, 7.0, { span: 2300, tilt: 32, turn: 4 })], [2.4, map.view(-75.2, 9.0, { span: 2700, tilt: 32, turn: 3 })], [D, map.view(-78.0, 16.2, { span: 5300, tilt: 14, turn: -3 })]]); return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}
