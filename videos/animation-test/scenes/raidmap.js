// the flight to Abbottabad, the same map as in the finished film, in the new look (only for comparison)
import { look } from '/engine/lib/atlas.js';
export const meta = look('night', { dur: 7 });
export async function build({ world, atlas, graphic }) {
  const g = graphic.layer(world); world.aimKey(0, 0, 0); const map = await atlas.make(world, '/fs/home/user/koduahkk/videos/animation-test/maps/raid', { width: 100 }), P = (n) => map.at(...map.place(n));
  map.route(['Jalalabad', [71.2, 34.75], [72.2, 34.62], 'Abbottabad'], { at: 0.6, dur: 3.6, color: '#ffd76a', width: 1.3, air: 0.22 }); g.tag('Jalalabad', { on: P('Jalalabad'), at: 0.5, side: 'b', sub: 'Afghanistan' }); g.tag('Abbottabad', { on: P('Abbottabad'), at: 3.8, side: 'b', key: true, ring: true, sub: 'Pakistan' }); g.number(90, { label: 'minutes in the dark', at: 2.2, x: 0.15, y: 0.24, source: 'videos/bin-laden-raid: script, fact list' }); g.note('Route simplified');
  const fly = map.fly([[0, map.view(71.2, 34.2, { span: 620, tilt: 40, turn: -8 })], [7, map.view(72, 34.25, { span: 470, tilt: 52, turn: 6 })]]);
  return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}
