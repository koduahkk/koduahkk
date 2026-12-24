// who is who: a row of different people. params: set 'm' | 'f' | 'b', from, n, view 'face' | 'body', a (angle), soft, plain
const Q = JSON.parse(new URLSearchParams(location.search).get('params') || '{}');
export const meta = { dur: 8, style: Q.style || 'day', fov: 24, look: 'flat', shadowSize: 6, soft: !!Q.soft };
const PE = [
  { who: 'square', age: 0.5, weight: 0.3, clothes: 'dress_suit', hair: 'side', hairColor: 0x5a4632, seed: 2 }, { who: 'long', age: 0.9, weight: -0.4, clothes: 'shirt_tie', hair: 'receding', hairColor: 0x9a9a96, seed: 3 },
  { who: 'round', age: 0.55, weight: 1.2, clothes: 'shirt_trousers', hair: 'balding', beard: 'short', hairColor: 0x4a3626, seed: 4 }, { who: 'broad', age: 0.35, weight: 0.2, clothes: 'police_shirt', hair: 'buzz', hairColor: 0x1c1814, skinTint: 0x8f7c70, seed: 5 },
  { who: 'hawk', age: 0.7, clothes: 'dress_suit', hair: 'slick', beard: 'moustache', hairColor: 0x4a4844, skinTint: 0xe0d0c0, seed: 6 }, { who: 'boyish', age: 0.05, weight: -0.6, clothes: 'shirt_tie', hair: 'quiff', hairColor: 0x8a5a34, seed: 7 },
  { sex: 'f', who: 'oval', age: 0.3, clothes: 'dress_suit', hair: 'bob', hairColor: 0x3a261a, seed: 11 }, { sex: 'f', who: 'heart', age: 0.15, clothes: 'police_shirt', hair: 'ponytail', hairColor: 0x9a7444, seed: 12 },
  { sex: 'f', who: 'strong', age: 0.75, weight: 0.5, clothes: 'shirt_trousers', hair: 'bun', hairColor: 0x8a8680, seed: 13 }, { sex: 'f', who: 'soft', age: 0.35, weight: 0.3, clothes: 'dress_suit', hair: 'shoulder', hairColor: 0x1c1512, skinTint: 0x9a867a, seed: 14 }];
export async function build({ THREE, world, humans, params }) {
  const { scene, camera } = world, L = PE.slice(params.from || 0, (params.from || 0) + (params.n || 5)), M = [], face = params.view !== 'body', gap = face ? 0.42 : 0.85; world.aimKey?.(0, 0, 0);
  for (const [i, o] of L.entries()) { const m = await humans.human({ ...o, live: true }); m.position.x = (i - (L.length - 1) / 2) * gap; m.rotation.y = params.turn || 0; scene.add(m); m.userData.live.set({ weight: 0, sway: 0, mood: [[0, params.mood || 'calm']] }); M.push(m); }
  return (t) => { const y = face ? 1.58 : 0.92, d = face ? 5 : 6.5; M.forEach((m) => { m.userData.update(t); if (face) { const h = m.userData.bones.Head.getWorldPosition(new THREE.Vector3()).y; m.position.y += 1.52 - h; } }); camera.fov = face ? (params.fov || 13) : 22; camera.updateProjectionMatrix(); const Y = y + (params.dy || 0); camera.position.set(0, Y, d); camera.lookAt(0, Y, 0); return d; };
}
