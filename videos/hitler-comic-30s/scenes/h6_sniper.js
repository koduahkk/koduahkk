// 23.7–26.5 s (OBSTACLE 1): a marksman in a flat cap hides in the forest behind a berry bush, scoped rifle up;
// camera low behind foreground leaves (shallow focus), slow push.
export const meta = { dur: 2.8, style: 'day', fov: 30, look: 'flat', shadowSize: 30,
  override: { fog: 0.006, sky: ['#6f8296', '#c9d2da'], hemi: [0xd8e2ee, 0x4a5a3c, 2.1] } };
export async function build({ THREE, world, period, humans }) {
  const { scene, camera } = world;
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: 0x4a5a36, roughness: 1 }));
  gnd.rotation.x = -Math.PI / 2; gnd.receiveShadow = true; scene.add(gnd);
  scene.add(period.pines({ count: 260, area: [[-60, 60], [-90, 10]], h: [14, 26], seed: 5, avoid: (x, z) => Math.abs(x) < 7 && z > -12 }));
  // undergrowth: small young pines fill the gaps between trunks so the sky does not read as a white band
  scene.add(period.pines({ count: 420, area: [[-60, 60], [-90, -6]], h: [3, 8], seed: 11, avoid: (x, z) => Math.abs(x) < 5 && z > -9 }));
  const s = await humans.human({ body: 'man', outfit: 'coat', hat: 'flatcap', pose: 'aim', rifle: 'bolt', coatColor: 0x2a2b2d, hatColor: 0x3d3a35 });
  s.position.set(0.35, -0.12, -1.0); s.rotation.y = -1.25; scene.add(s);   // half crouched behind the bush
  const front = period.bush({ size: 0.95, seed: 4, color: 0x3f6a26, berries: 30 }); front.position.set(0.5, 0, 0.3); scene.add(front);
  const near = period.bush({ size: 0.9, seed: 7, color: 0x4a7a2c, berries: 18 }); near.position.set(-1.2, 0, 3.8); scene.add(near);
  const side = period.bush({ size: 1.1, seed: 8, color: 0x3a6024, berries: 14 }); side.position.set(2.0, 0, 1.8); scene.add(side);
  return (t, u) => {
    camera.position.set(-0.7 + u * 0.15, 1.3, 3.6 - u * 0.35);
    camera.lookAt(0.0, 1.3, -1.0);
    world.aimKey(0, 0, 0);
    return camera.position.distanceTo(new THREE.Vector3(0, 1.2, -1.2));
  };
}
