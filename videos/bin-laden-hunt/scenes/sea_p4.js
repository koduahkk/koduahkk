// part 4 on the water: 128 an aircraft carrier on a grey sea, far away. A type, not the exact ship; nobody and nothing is shown on deck.
import { ease } from './_film.js';
const D = 8.42;
export const meta = { dur: D, style: 'day', fov: 36, look: 'flat', soft: true, place: true, crisp: true, inkFar: 90, blur: 0.4, paper: 0.35, shadowSize: 400, rim: 0.6, override: { sky: null, grade: { tint: [0.95, 1.0, 1.05], sat: 0.38, lift: 0, gamma: 1.0, gain: 1.0, vig: 0.9, grain: 0.02 } } };
export async function build(kit) {
  const { world, outdoors, vehicles: VH, sound, graphic } = kit, { scene, camera } = world, ups = [], mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k); camera.near = 0.3; camera.far = 6000;
  const sun = { az: 120, el: 24 }, sk = outdoors.sky(world, 'overcast', { sun, cover: 0.8, haze: 0.3 }); if (sk?.isObject3D && !sk.parent) scene.add(sk); const dir = world.key.position.clone().sub(world.key.target.position).normalize(), sea = VH.sea(world, { name: 'overcast', sun: dir, haze: 0.3, ships: 1, swell: 1.0, swellDir: 60, near: 110, deep: '#2c4550' }); scene.add(sea); ups.push((t) => { sk.position.copy(camera.position); outdoors.U.uT.value = t; }); const lvl = sea.userData.level ?? 0;
  const s = await VH.get('carrier', { tint: '#99a2a8' }); scene.add(s); if (s.userData.update) ups.push(s.userData.update); s.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) m.metalness = 0; }); VH.sail(s, sea, VH.line([[-900, -580], [0, -430], [900, -280]]), { from: 880, speed: 7, no: 0 });
  sound.room?.('open'); sound.bed('waves', { gain: -8 }); const g = graphic.layer(world); g.tag('Buried at sea', { on: [0.5, 0.16], at: 3.6, side: 't', gap: 0, dot: false, key: true, size: 56 }); g.tag('Less than a day later', { on: [0.5, 0.9], at: 0.5, out: 3.4, side: 't', gap: 0, dot: false, size: 46 });
  return (t) => { for (const f of ups) f(t); const k = 0.4 * t / D + 0.6 * ease(t / D), c = mix([-40, 14, 60], [-20, 19, 48], k); camera.fov = 34; camera.position.set(c[0], c[1] + lvl, c[2]); camera.lookAt(6, 26 + lvl, -430); camera.updateProjectionMatrix(); world.aimKey?.(0, lvl, -560); g.update(t); return 600; };
}
