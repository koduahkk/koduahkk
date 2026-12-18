// 22.2–23.7 s: fast low fly-over across a river meadow toward a village and the forest edge (a whoosh move).
export const meta = { dur: 1.5, style: 'day', fov: 44, look: 'flat', shadowSize: 120,
  override: { fog: 0.0009, sky: ['#7d93b0', '#dde2e6'] } };
export function build({ THREE, world, period, props }) {
  const { scene, camera } = world;
  const val = period.alpine({ seed: 31, peak: 500, valley: 140, road: false });
  scene.add(val); const h = val.userData.h;
  const river = new THREE.Mesh(new THREE.PlaneGeometry(400, 9), new THREE.MeshStandardMaterial({ color: 0x8aa0b4, roughness: 0.2, metalness: 0.2 }));
  river.rotation.x = -Math.PI / 2; river.rotation.z = 0.35; river.position.set(0, h(0, 0) + 0.15, -20); scene.add(river);
  scene.add(period.pines({ count: 900, area: [[-200, 200], [-260, 40]], h: [10, 22], seed: 12, ground: h, avoid: (x, z) => z > -60 && Math.abs(x) < 60 }));
  for (let i = 0; i < 7; i++) { // chalets: white walls, dark pitched roofs
    const g = new THREE.Group(), wm = new THREE.MeshStandardMaterial({ color: 0xe6e1d4 }), rm = new THREE.MeshStandardMaterial({ color: 0x4a3328 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 7), wm); b.position.y = 2.5; g.add(b);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 6, 3, 4, 1), rm); roof.rotation.y = Math.PI / 4; roof.scale.set(1.15, 1, 0.9); roof.position.y = 6.5; g.add(roof);
    g.position.set(-50 + i * 17, h(-50 + i * 17, -70 - (i % 3) * 12), -70 - (i % 3) * 12); g.rotation.y = i * 0.4; scene.add(g);
  }
  for (let i = 0; i < 40; i++) { const b = period.bush({ size: 0.7 + (i % 4) * 0.3, seed: i, color: 0x3e5e2a }); const x = -40 + (i * 37) % 80, z = 20 - (i * 13) % 70; b.position.set(x, h(x, z), z); scene.add(b); }
  return (t, u) => {
    const k = u * u * (3 - 2 * u);
    camera.position.set(-10 + k * 20, h(0, 30) + 4 - k * 1.5, 40 - k * 70);
    camera.lookAt(camera.position.x + 8, h(0, 0) + 2, camera.position.z - 60);
    world.aimKey(camera.position.x, 0, camera.position.z);
    return 60;
  };
}
