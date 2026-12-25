// Maps and graphics: one true story told with nothing but maps, words and numbers. params.shot = 1 … 6
import { look, tableLook } from '/engine/lib/atlas.js';
const M = '/fs/home/user/koduahkk/videos/animation-test/maps/', W = 'en.wikipedia.org/wiki/Operation_Mincemeat';
const AXIS = ['Germany', 'Austria', 'Czechoslovakia', 'Poland', 'Italy', 'France', 'Belgium', 'Netherlands', 'Denmark', 'Norway', 'Yugoslavia', 'Greece', 'Hungary', 'Romania', 'Bulgaria', 'Albania', 'Estonia', 'Latvia', 'Lithuania', 'Luxembourg'];
const RED = '#a33a2c', BLUE = '#2f6fa8', GOLD = '#d0a53a', LOOK = { 1: ['day'], 2: ['day'], 4: ['night'], 5: ['evening'], 6: ['day'] };
export const DUR = { 1: 7, 2: 6, 3: 9, 4: 8.6, 5: 8, 6: 10 };
export const meta = (p) => { const s = p.shot || 1, dur = DUR[s]; return s === 3 ? tableLook({ dur }) : look(LOOK[s][0], { dur }); };
export async function build({ THREE, world, atlas, graphic, params, dress, motion, touch, act, sound }) {
  const s = params.shot || 1, g = graphic.layer(world), dur = DUR[s];
  if (s === 3) return table({ THREE, world, atlas, g, dress, motion, touch, act, sound });
  world.aimKey(0, 0, 0); const map = await atlas.make(world, M + 'europe_land', { width: 100 }), P = (n) => map.at(...map.place(n)); let fly; sound.room('open');
  if (s === 1) { map.area(AXIS, { at: 1.4, dur: 2.6, from: [13.4, 52.5], color: RED }); g.place('EUROPE', 'April 1943', { at: 0.4, out: 6.8 }); g.tag('Berlin', { on: P('Berlin'), at: 1.3, key: true, sub: 'allies and occupied lands' }); g.tag('London', { on: P('London'), at: 2.6, side: 'l' }); g.note('Borders of 1937 · front in Russia not shown');
    fly = map.fly([[0, map.view(8, 47, { span: 4300, tilt: 8 })], [7, map.view(9, 45, { span: 3300, tilt: 34 })]]); }
  if (s === 2) { await map.inset(M + 'sicily'); map.area(AXIS, { at: -9, dur: 0.1, color: RED }); map.arrow('Tunis', 'Sicily', { at: 1.2, dur: 1.3, color: BLUE }); g.place('AFTER AFRICA', 'Where will they land?', { at: 0.4 }); g.tag('Tunis', { on: P('Tunis'), at: 0.4, side: 'l' }); g.tag('Sicily', { on: P('Sicily'), at: 2.4, key: true, ring: true, side: 'r', gap: 44 }); g.callout('The obvious next step', { on: P('Sicily'), to: [0.66, 0.2], at: 3.0 });
    fly = map.fly([[0, map.view(11, 40, { span: 2300, tilt: 34 })], [6, map.view(12.9, 37.35, { span: 860, tilt: 54, turn: 12 })]]); }
  if (s === 4) { await map.inset(M + 'huelva'); const sub = map.token('sub', { base: false, color: '#59636d', size: 0.42 }); map.route([[-12.5, 46.5], [-11.6, 42.5], [-10.8, 39], [-9.9, 36.8], [-8.4, 36.45], [-7.05, 36.95]], { at: -4, dur: 9.6, thing: sub, color: '#e9dfc4' }); g.tag('Huelva', { on: P('Huelva'), at: 4.4, key: true, ring: true, side: 'r', gap: 44 }); g.place('OFF THE COAST OF SPAIN', '30 April 1943, 4:15 a.m.', { at: 4.9 }); g.note('Route simplified');
    fly = map.fly([[0, map.view(-10.5, 41.5, { span: 1300, tilt: 42, turn: -14 })], [4.6, map.view(-8.2, 37.4, { span: 520, tilt: 58, turn: 6 })], [8, map.view(-7.2, 37.15, { span: 250, tilt: 62, turn: 16 })]]); sound.bed('waves', { gain: -8 }); }
  if (s === 5) { map.area(AXIS, { at: -9, dur: 0.1, color: RED }); map.arrow([4.5, 46.5], 'Salonika', { at: 1.0, dur: 2.2, color: '#2b2a30', bend: -0.12 }); map.area('Greece', { at: 3.0, dur: 1.2, from: [22.9, 40.6], color: GOLD }); g.tag('1st Panzer Division', { on: map.at(4.5, 46.5), at: 0.7, side: 't', sub: 'leaves France' }); g.tag('Salonika', { on: P('Salonika'), at: 3.0, key: true, side: 'b', sub: 'waits for a landing' }); g.tag('Sicily', { on: P('Sicily'), at: 4.6, side: 'b', sub: 'gets nothing' }); g.note('Movement simplified');
    fly = map.fly([[0, map.view(10, 44, { span: 2700, tilt: 38, turn: -6 })], [8, map.view(16, 41.2, { span: 2350, tilt: 46, turn: 8 })]]); }
  if (s === 6) { map.area(AXIS, { at: -9, dur: 0.1, color: RED }); map.arrow('Tunis', 'Sicily', { at: 5.0, dur: 0.9, color: BLUE }); g.timeline([[1943 + 108 / 365, '19 April|the submarine sails'], [1943 + 119 / 365, '30 April|the body is found'], [1943 + 140 / 365, '21 May|the order is read'], [1943 + 190 / 365, '10 July|the landings']].map(([a, b]) => [a, b.replace('|', ': ')]), { at: 0.5, from: 1943 + 100 / 365, to: 1943 + 200 / 365, now: (t) => 1943 + (100 + 91 * Math.min(1, Math.max(0, (t - 0.9) / 4.1))) / 365 }); g.tag('Sicily', { on: P('Sicily'), at: 5.4, key: true, ring: true, side: 'r', gap: 40 });
    fly = map.fly([[0, map.view(12, 40, { span: 2300, tilt: 40, turn: 8 })], [8, map.view(13, 37.6, { span: 1500, tilt: 48, turn: 0 })]]); }
  return (t) => { map.update(t); const f = fly(t); g.update(t); return f; };
}

async function table({ THREE, world, atlas, g, dress, motion, touch, act, sound }) {
  world.aimKey(0, 0.8, 0); await atlas.desk(world, { w: 2.05, d: 1.45 }); const map = await atlas.make(world, M + 'europe_paper', { width: 1.45, y: 0.8, at: [-0.24, 0] }), P = (n) => map.at(...map.place(n)); sound.room('room', { floor: 'wood' });
  map.pin('Greenock', { at: 0.9, color: BLUE }); map.pin('Huelva', { at: 1.6, color: RED }); map.string(['Greenock', 'Huelva'], { at: 2.0, dur: 0.8 });
  const sub = map.token('sub', { color: '#5a5f66', size: 1.1 }), way = map.route([[-9.6, 55.6], [-12.2, 54.0], [-12.6, 50], [-11.8, 44], [-10.6, 38], [-9.2, 36.4], [-7.6, 36.7]], { at: 3.4, dur: 3.8, thing: sub, color: RED, face: 0 });
  const m = await dress.person({ who: 'dan', outfit: 'officer_navy', hat: null }); m.name = 'officer'; world.scene.add(m); await motion.actor(m, [{ clip: 'm_idle', at: -2, still: true }], { pos: [-1.07, 0, -0.2], turn: Math.PI / 2 });
  touch.lean(m, { side: 'l', at: -1, until: 20, point: [-0.93, 0.812, -0.5], palm: [0, -1, 0], fingers: [1, 0, -0.2] }); touch.lean(m, { side: 'r', at: -1, until: 1.9, point: [-0.93, 0.812, 0.08], palm: [0, -1, 0], fingers: [1, 0, 0.2] });
  touch.goal(m, { side: 'r', at: 3.2, until: 9.5, in: 1.0, point: (t) => { const u = Math.min(1, Math.max(0, (t - 7.4) / 1.3)), k = u * u * (3 - 2 * u); return way.at(t).add(new THREE.Vector3(-0.02 - 0.34 * k, 0.055 + 0.13 * Math.sin(u * 1.9), -0.12 * k)); }, palm: [0.25, -1, 0], fingers: [1, -0.35, 0.1], shape: 'relaxed', name: 'the wooden submarine' });
  g.tag('Greenock', { on: P('Greenock'), at: 1.0, side: 'r', out: 5.6 }); g.tag('Huelva', { on: P('Huelva'), at: 1.7, side: 'r', key: true }); g.number(10, { label: 'days at sea', at: 6.4, x: 0.8, y: 0.3, source: W + ': sailed 19 April, arrived 29 April' }); g.note('Route simplified');
  const fly = map.fly([[0, map.view(3, 45.5, { span: 4300, tilt: 22, turn: -14 })], [3, map.view(-2, 45.6, { span: 3700, tilt: 34, turn: -8 })], [9, map.view(-2, 43.5, { span: 2500, tilt: 44, turn: 2 })]]);
  return (t) => { map.update(t); m.userData.update(t); const f = fly(t); g.update(t); return f; };
}
