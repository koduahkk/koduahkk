import { look } from '/engine/lib/atlas.js';
export const meta = look('day', { dur: 12 });
export async function build({ world, atlas, graphic, params }) {
  const map = await atlas.make(world, '/fs/home/user/koduahkk/videos/animation-test/maps/med_land', { width: 100 }), g = graphic.layer(world); world.aimKey(0, 0, 0);
  await map.inset('/fs/home/user/koduahkk/videos/animation-test/maps/huelva');
  map.area(['Germany', 'Austria', 'Czechoslovakia', 'Italy', 'France', 'Yugoslavia', 'Greece', 'Hungary', 'Romania', 'Bulgaria', 'Albania'], { at: 0.5, dur: 2, from: [11, 48], color: '#9c3026' });
  map.arrow('Tunis', 'Sicily', { at: 3, dur: 1.4, color: '#2f6fa8' }); map.arrow('Tunis', 'Greece', { at: 4, dur: 1.4, color: '#c9a13a', bend: -0.2 });
  map.route([[-10, 44.5], [-10.5, 40], [-9.5, 36.6], 'Huelva'], { at: 1, dur: 4, thing: map.token('sub', { base: false, color: '#59636d', size: 0.4 }) });
  map.pin('Sicily', { at: 5 }); g.tag('Huelva', { on: map.at(...map.place('Huelva')), at: 5, key: true, ring: true }); g.tag('Tunis', { on: map.at(...map.place('Tunis')), at: 2, side: 'b' }); g.tag('Sicily', { on: map.at(...map.place('Sicily')), at: 5.2, side: 'r', gap: 40 }); g.place('THE MEDITERRANEAN', 'April 1943', { at: 0.3 }); g.note('Positions simplified');
  const fly = map.fly([[0, map.view(8, 41, { span: 3300, tilt: 20 })], [6, map.view(9, 39.5, { span: 2300, tilt: 48 })], [12, map.view(-6.5, 37.4, { span: 260, tilt: 60 })]]);
  return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}
