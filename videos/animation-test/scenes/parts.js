// shelf of found parts, to choose from: params.list = [[file, regex, size, index?, yaw?], …], six a row
export const meta = { dur: 1, style: 'day', fov: 24, look: 'flat', shadowSize: 6, soft: true, place: true, blur: 0 };
export async function build({ THREE, world, place, params }) {
  const D = '/home/user/koduahkk/videos/animation-test/assets/models/', L = params.list, c = 7, rows = Math.ceil(L.length / c); place.light(world, 'overcast', { fill: 1.2 }); world.scene.add(place.box(30, 0.1, 30, 0xcfcac0, 0, -0.05, 0));
  for (let i = 0; i < L.length; i++) { const [f, r, size, index = 0, yaw = 0] = L[i]; try { const o = await place.part(D + f, new RegExp(r), { size: 0.8, index, yaw }); place.put(world.scene, o, [(i % c) - (c - 1) / 2, 0, Math.floor(i / c) * 1.25 - (rows - 1) * 0.6]); const k = o.userData.size.map((x) => x.toFixed(2)).join('x'); console.warn(i, r, k); } catch (e) { console.warn(i, String(e).slice(0, 100)); } }
  return () => { world.camera.position.set(0, 9, 9); world.camera.lookAt(0, 0.2, 0.2); return 12; };
}
