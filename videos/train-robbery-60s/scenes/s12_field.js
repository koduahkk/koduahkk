// J2 (4.0 s): most of the money is never found. Night over empty Buckinghamshire fields, the line in the
// distance; the camera drifts slowly over the wet grass. HUD: NEVER FOUND.
import { track, fields, mailbag } from './_common.js';
export const meta = { dur: 4.0, style: 'night', fov: 34, look: 'flat', shadowSize: 60, override: { fog: 0.007 } };
export async function build({ THREE, world, props }) {
  const { scene, camera } = world;
  const tr = track(THREE, { x0: -600, x1: 600 }); tr.position.z = -70; scene.add(tr);
  const f = fields(THREE, props, { seed: 31, trees: 0, avoid: 4, hedges: false }); f.position.z = -70; scene.add(f);
  f.children[0].material.color.set(0x34482f);
  // one empty mailbag left lying in the grass
  const bag = mailbag(THREE, { seed: 9, colour: 0x6a6250 }); bag.rotation.set(0.25, 0.15, Math.PI / 2 - 0.1); bag.scale.set(1.1, 1.1, 0.65); bag.position.set(1.0, -0.36, 4.2); scene.add(bag);
  const hedge = new THREE.Mesh(new THREE.BoxGeometry(400, 2.2, 1.6, 80, 2, 1), new THREE.MeshStandardMaterial({ color: 0x22341f, roughness: 1 }));
  hedge.position.set(0, 0.4, -40); scene.add(hedge);
  const rnd = props.rng(5); for (let i = 0; i < 26; i++) { const tr = props.tree({ h: 8 + rnd() * 7, seed: 200 + i, color: 0x2a4228 }); tr.position.set(-160 + rnd() * 320, -0.5, -44 - rnd() * 110); scene.add(tr); }
  return (t, u) => {
    camera.position.set(-2.5 + u * 2.0, 0.9 + u * 0.3, 9.5);
    camera.lookAt(1.5 + u * 1.0, -0.3, -12);
    world.aimKey(0, 0, -40);
    return 6;
  };
}
