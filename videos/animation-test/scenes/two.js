import { EXPRESSIONS } from '/engine/lib/face.js';
export const meta = { dur: 8, style: 'day', fov: 30, look: 'flat', shadowSize: 8 };
export async function build({ THREE, world, humans, cam, params }) {
  const { scene, camera } = world; world.aimKey?.(0, 0, 0);
  const a = await humans.human({ clothes: 'police_shirt', hair: 'cropped', seed: 7, live: true }), b = await humans.human({ clothes: 'dress_suit', hair: 'side', hairColor: 0x6a4a2e, seed: 3, live: true, beard: 'stubble' });
  a.position.set(-0.75, 0, 0); a.rotation.y = Math.PI / 2; b.position.set(0.75, 0, 0); b.rotation.y = -Math.PI / 2; scene.add(a, b);
  a.userData.live.set({ look: [[0, b], [4.6, new THREE.Vector3(-6, 5, 8)]], mood: [[0, 'calm'], [4.7, 'shocked']], say: [{ at: 0.4, dur: 1.6, text: 'Someone is up on the roof' }], talkHands: 1 });
  b.userData.live.set({ look: [[0, a], [5, new THREE.Vector3(-6, 5, 8)]], mood: [[0, 'focus'], [2.2, 'worried']], say: [{ at: 2.5, dur: 1.5, text: 'Where exactly do you see him?' }] });
  return cam.cuts(camera, [{ at: 0, shot: cam.ots(b, a), shake: 0.4 }, { at: 2.4, shot: cam.ots(a, b, { side: 'l' }), shake: 0.4 }, { at: 4.4, shot: cam.close(a, { angle: 0.5, dist: 1.1 }), shake: 0.6 }, { at: 6, shot: cam.at([0.4, 1.3, 4], [0, 1.1, 0], [0, 1.3, 3.6]), shake: 0.4 }], { end: 8 });
}
