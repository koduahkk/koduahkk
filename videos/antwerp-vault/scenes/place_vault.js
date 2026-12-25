// the vault, for the approval board: params.shot = tour | hall | door | boxes | night | after
import { meta as lit } from '/engine/lib/light.js'; import { vault, mess, DIM } from './_vault.js';
const Q = (() => { try { return JSON.parse(new URLSearchParams(location.search).get('params') || '{}'); } catch { return {}; } })(), S = Q.shot || 'tour';
const SET = { tour: 'tubes', hall: 'tubes', door: 'tubes', boxes: 'tubes', night: 'torchlight', after: 'tubes' }[S], MOOD = S === 'night' ? 'still_night' : S === 'after' ? 'first_light' : 'enemy';
export const meta = lit(SET, { dur: 6, fov: 40, mood: MOOD, ...(MOOD === 'enemy' ? { override: { grade: { tint: [0.985, 1.0, 1.015], sat: 0.6 } } } : {}) });
export async function build({ THREE, world, character, motion, place, light, hold }) {
  const { scene, camera } = world, V = (...a) => new THREE.Vector3(...a), X = DIM.doorX, z1 = DIM.d / 2 + DIM.wall, M = [], co = await character.company('/fs/home/user/koduahkk/videos/antwerp-vault/characters.json');
  const night = S === 'night', after = S === 'after', v = await vault({ THREE, place }, { door: { tour: 0.95, boxes: 0.95, after: 0.95, night: 0.95 }[S] || (S === 'hall' ? 0.98 : 0), gate: S === 'hall' ? 0 : 0.95, robbed: night || after, taped: night || after, bagged: night || after, dead: after, lights: night ? 0 : 1, cut: S === 'hall' || S === 'door' ? ['hallend'] : [] }); scene.add(v.group);
  const who = async (id, o, clip, at, turn, live = {}) => { const m = await co.get(id, o); scene.add(m); await motion.actor(m, [{ clip, at: -2 }], { pos: at, turn }); m.userData.live.set({ weight: 0, ...live }); M.push(m); return m; };
  if (S === 'tour' || S === 'boxes') await who('tenant', {}, 'm_idle', S === 'boxes' ? [-0.75, 0, -1.95] : [0.6, 0, 0.7], Math.PI + (S === 'boxes' ? 0.5 : 0.1));
  if (S === 'hall') { await who('tenant', {}, 'm_idle', [X - 0.35, 0, z1 + 1.75], Math.PI + 0.1); await who('doorman', {}, 'm_idle', [X + 0.95, 0, z1 + 1.0], -0.9); }
  if (night || after) scene.add(await mess({ THREE, place }, { avoid: night ? [[-1.35, -1.0, 0.4], [1.0, -0.9, 0.4]] : [[1.45, 1.1, 0.5]] }));
  if (night) { await who('thief', {}, 'm_look_around', [-1.35, 0, -1.0], Math.PI - 0.5); await who('thief', {}, 'm_idle', [1.0, 0, -0.9], Math.PI + 0.5); for (const [m, p, pw] of [[M[0], [-1.75, 0.95, -2.75], 55], [M[1], [0.0, 0.05, -0.75], 34]]) { const t = await hold.prop('torch'); hold.rig(scene, m, t, [[-2, 'point', { target: V(...p) }]]); scene.add(hold.beam(t, { power: pw, angle: 0.3, air: 0.28, color: 0xf0f2f0, raw: true })); m.userData.torch = t; } }
  if (after) await who('dealer', {}, 'm_nervous', [1.45, 0, 1.1], Math.PI + 0.7);
  const cams = { tour: [[3.0, 1.75, 2.7], [-0.9, 1.0, -1.5], 58], hall: [[X - 1.35, 1.65, z1 + 3.3], [X + 0.2, 1.12, z1], 46], door: [[X + 0.95, 1.55, z1 + 2.5], [X + 0.02, 1.3, z1], 46], boxes: [[0.55, 1.62, -0.75], [-1.1, 1.3, -2.8], 44], night: [[1.9, 1.35, 1.9], [-0.6, 0.85, -1.4], 48], after: [[3.1, 1.9, 2.7], [-0.7, 0.75, -1.3], 60] }[S];
  const cam = (t) => { const [p, a, f] = cams, u = t / 6; camera.fov = f; camera.updateProjectionMatrix(); camera.position.set(p[0] - 0.12 * u, p[1], p[2] - 0.2 * u); camera.lookAt(...a); return camera.position.distanceTo(M[0] ? M[0].position.clone().setY(1.2) : V(X, 1.2, z1)); }; cam(0);
  const spot = { tour: [[0, 0, -0.6], [0.2, 2.5, 0.6]], hall: [[X, 0, z1 + 1.2], [X - 0.2, 2.5, z1 + 1.8]], door: [[X, 0, z1 + 0.5], [X - 0.3, 2.4, z1 + 1.5]], boxes: [[-0.9, 0, -2.0], [-0.4, 2.5, -0.8]], night: [[-0.4, 0, -1.2], [-1.2, 1.9, 0.2]], after: [[0, 0, -0.5], [0.3, 2.5, 0.8]] }[S];
  light.set(world, SET, { at: spot[0], from: spot[1], lamps: night ? [] : S === 'hall' || S === 'door' ? [[X - 0.2, 2.45, z1 + 1.5]] : [[-1.7, 2.45, -0.5], [1.6, 2.45, -0.5]], wall: [-0.6, 1.4, -2.7] });
  return (t) => { M.forEach((m) => { m.userData.update(t); m.userData.torch?.userData.update?.(t); }); return cam(t); };
}
