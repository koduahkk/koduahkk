// 19.4–22.2 s (OBSTACLE 1): a woman in a long coat walks a gravel path through an alpine meadow pushing a pram;
// static side-on camera, tiny push.
export const meta = { dur: 2.8, style: 'day', fov: 32, look: 'flat', shadowSize: 40,
  override: { fog: 0.0009, sky: ['#7d93b0', '#dde2e6'] } };
export async function build({ THREE, world, period, humans }) {
  const { scene, camera } = world;
  const val = period.alpine({ seed: 21, peak: 480, valley: 160, road: false });
  scene.add(val); const h = val.userData.h;
  // gravel path along x
  const path = new THREE.Mesh(new THREE.PlaneGeometry(120, 2.4), new THREE.MeshStandardMaterial({ color: 0x9c8e72, roughness: 1 }));
  path.rotation.x = -Math.PI / 2; path.position.set(0, h(0, 0) + 0.05, 0); scene.add(path);
  scene.add(period.pines({ count: 500, area: [[-260, 260], [-420, -30]], h: [10, 24], seed: 8, ground: h }));
  for (let i = 0; i < 16; i++) { const b = period.bush({ size: 0.6 + (i % 3) * 0.5, seed: i + 3, color: 0x3e5e2a }); b.position.set(-40 + i * 6, h(-40 + i * 6, -6), -5 - (i % 4) * 3); scene.add(b); }
  const bb = period.bush({ size: 2.2, seed: 9, color: 0x3a5a28 }); bb.position.set(6, h(6, -7), -8); scene.add(bb);
  const pr = period.pram(); pr.rotation.y = Math.PI; scene.add(pr);
  const w = await humans.human({ body: 'woman', outfit: 'coat', hat: 'cloche', walk: true, upper: 'push', speed: 0.8, coatColor: 0x2b2a2c });
  w.rotation.y = Math.PI / 2; scene.add(w);
  return (t, u) => {
    const x = -3.2 + t * 1.0;                         // walking +x (screen right)
    w.position.set(x, h(x, 0) + 0.05, 0.2);
    pr.position.set(x + 1.05, h(x, 0) + 0.05, 0.2);
    camera.position.set(0.2 + u * 0.3, 1.45, 6.2 - u * 0.3);
    camera.lookAt(0.0 + u * 0.3, 1.05, 0);
    world.aimKey(0, 0, 0);
    return 9;
  };
}
