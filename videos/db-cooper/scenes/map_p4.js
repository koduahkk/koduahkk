// part 4: 140 the map from the search area to the beach. Card: maps/search.json. Both places are about right: the middle of the search, and Tena Bar on the Columbia.
import { tableLook } from '/engine/lib/atlas.js'; import { Q } from './_film.js'; const D = 4.35;
export const meta = tableLook({ dur: D });
export async function build({ world, atlas, graphic, sound }) {
  const g = graphic.layer(world); world.aimKey(0, 0.8, 0); await atlas.desk(world, { w: 2.05, d: 1.45 }); const map = await atlas.make(world, '/fs/home/user/koduahkk/videos/db-cooper/maps/search', { width: 1.45, y: 0.8, at: [0, 0] }), RED = '#c9281c', S = [-122.57, 45.95], B = [-122.76, 45.72]; sound.room('room', { floor: 'wood' }); void Q;
  map.pin(S, { at: 0.2, color: '#2f4358' }); g.tag('THE SEARCH', { on: map.at(...S), at: 0.35, side: 'r' }); map.route([S, [-122.62, 45.82], B], { at: 1.2, dur: 1.2, color: RED }); map.pin(B, { at: 2.3, color: RED }); g.tag('THE MONEY', { on: map.at(...B), at: 2.4, side: 'l', key: true, ring: true }); g.note?.('About 30 km');
  const fly = map.fly([[0, map.view(-122.6, 45.92, { span: 170, tilt: 22, turn: -4 })], [D, map.view(-122.67, 45.83, { span: 105, tilt: 30, turn: 3 })]]);
  return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}
