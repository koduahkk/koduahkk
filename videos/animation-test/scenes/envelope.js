// "The envelope": a costume and acting test in the office. He comes in, she hands him an envelope, and he understands what it means.
// Everything new at once: dress.person, act.react / listen / gesture, touch.carry, cam.plan, sound. (The room is the 1995 one, the clothes are not.)
import { build as office, meta as room } from './office.js';
export const meta = { ...room, dur: 14, crisp: true };
export async function build(kit) {
  const { THREE, world, dress, motion, act, touch, sound, cam, place, params } = kit, { scene, camera } = world, V = (...a) => new THREE.Vector3(...a);
  await office({ ...kit, params: { guest: true, lock: true } }); const z = 1.25;
  scene.add(place.lamp([0.2, 2.3, 3.1], { color: 0xffd9b0, power: 1.5, reach: 8, halo: 0, shadow: false }), place.lamp([0, 2.45, 1.9], { color: 0xffe6cc, power: 0.9, reach: 5, halo: 0 }));
  { const wall = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.85).rotateY(Math.PI), new THREE.MeshStandardMaterial({ color: 0x8b7a60 })); wall.position.set(0, 1.425, 2.36); wall.receiveShadow = true; const dado = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 0.98).rotateY(Math.PI), new THREE.MeshStandardMaterial({ color: 0x6a5a48 })); dado.position.set(0, 0.49, 2.35); scene.add(wall, dado); }   // the fourth wall: seen from inside only
  const he = await dress.person({ who: 'dan', outfit: 'detective_1940s', coat: { color: 0x6e5f49, length: 0.5, belt: true } }), she = await dress.person({ who: 'rose', outfit: 'woman_1940s' }); he.name = 'the detective'; she.name = 'the woman'; scene.add(he, she);
  const walk = [{ clip: 'm_walk', at: -0.6 }, { clip: 'm_walk_stop', at: 0.95, blend: 0.3 }, { clip: 'm_idle', at: 3.1, blend: 0.5, still: true }]; await motion.actor(he, walk, { pos: [0, 0, 0], turn: Math.PI / 2 }); he.userData.update(6); he.updateMatrixWorld(true); const end = he.userData.bones.pelvis.getWorldPosition(V());
  await motion.actor(he, walk, { pos: [-0.4 - end.x, 0, z - end.z], turn: Math.PI / 2 }); await motion.actor(she, [{ clip: 'f_nervous', at: -2, still: true }], { pos: [0.4, 0, z], turn: -Math.PI / 2 });
  he.userData.live.set({ weight: 0, sway: 0.4, look: [[-1, she]], mood: [[-1, 'calm']], say: [{ at: 3.5, dur: 1.5, text: 'You said it could not wait.' }, { at: 12.0, dur: 1.2, text: 'Get your coat. Now.', loud: 1.1 }] });
  she.userData.live.set({ weight: 0, sway: 0.4, look: [[-1, 'ahead'], [0.7, he]], mood: [[-1, 'worried']], say: [{ at: 9.75, dur: 1.5, text: 'They know your name.' }] });
  const env = new THREE.Group(); env.add(place.box(0.21, 0.115, 0.004, 0xd8c49a, 0, 0, 0), place.box(0.03, 0.03, 0.0055, 0x9a2f2a, 0, 0, 0)); env.name = 'the envelope'; scene.add(env);
  touch.carry(scene, env, [[-3, she, 'r', { shift: [0.05, 0, 0] }], [6.2, he, 'r', { shift: [0.05, 0, 0], carryAt: [0.05, -0.17, 0.34] }]], { tilt: [0.75, 0, 0], r: 0.006, shape: { index: 0.45, middle: 0.5, ring: 0.55, pinky: 0.6, thumb: 0.35 }, carryAt: [0.08, -0.26, 0.29] });
  act.look(he, 7.0, env); act.react(he, { at: 7.9, feel: 'shocked', size: 0.65, step: 0.12, hands: null }); act.look(he, 8.95, she); act.mood(he, 11.3, 'determined', 0.6); act.nod(he, 11.7, { n: 1, deep: 0.15 }); act.gesture(he, 'determined', 11.9, 1.8, { side: 'l' });
  act.listen(she, 3.3, 5.4, { seed: 2 }); act.breath(she, 5.0, 0.7); act.mood(she, 9.4, 'afraid', 0.6); act.glance(she, 10.9, V(-1.25, 1.5, -2.3), 0.8);
  const shots = cam.plan([{ at: 0, what: 'where', shot: cam.at([1.9, 1.5, 4.4], [-0.35, 1.12, 0.6], [1.35, 1.5, 4.0], [-0.1, 1.15, 0.8]), fov: 36 }, { at: 3.4, what: 'talk', who: he, to: she }, { at: 5.45, what: 'do', who: she, to: he, on: env, dist: 1.35 }, { at: 7.4, what: 'react', who: he, to: she, size: 0.9 }, { at: 9.7, what: 'talk', who: she, to: he }, { at: 11.75, what: 'talk', who: he, to: she }], { side: 1, end: 14 }), edit = cam.cuts(camera, shots, { warm: (t) => { he.userData.update(t); she.userData.update(t); } });
  sound.room('room', { floor: 'wood' }); sound.bed('office', { gain: -14 }); sound.bed('clock', { gain: -16 }); sound.cue({ at: 6.2, what: 'paper', pos: env }); sound.cue({ at: 7.95, what: 'boom', pos: he, gain: -9 });
  return (t) => { he.userData.update(t); she.userData.update(t); he.userData.update(t); env.userData.update(t); return edit(t); };
}
