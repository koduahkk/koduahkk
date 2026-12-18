// J (5.0 s): night over the endless wet fir forests of southwest Washington, rain sweeping across. The camera drifts
// low over the canopy; far off, the jet's red beacon slides away to the south and is gone.
export const meta = { dur: 5.0, style: 'night', fov: 40, look: 'flat', shadowSize: 120, override: { fog: 0.006 } };
export async function build({ THREE, world, period, fx }) {
  const { scene, camera } = world;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: 0x18221c, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // rolling ground so the canopy isn't a flat lawn
  const hill = (x, z) => 18 * Math.sin(x * 0.012) * Math.cos(z * 0.009) + 8 * Math.sin(x * 0.03 + z * 0.02);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 120, 120), new THREE.MeshStandardMaterial({ color: 0x1a261e, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; const p = ground.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, hill(p.getX(i), -p.getY(i)));
  ground.geometry.computeVertexNormals(); ground.position.y = 0.2; scene.add(ground);
  scene.add(period.pines({ count: 6000, area: [[-450, 450], [-700, 60]], h: [18, 34], seed: 9, color: 0x1f3427, ground: hill }));
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3030, fog: false })); beacon.userData.keepMaterial = true; scene.add(beacon);
  const rain = fx.rain({ count: 8000, size: [60, 40, 80], speed: 12, wind: [6, 0], len: 1.0, opacity: 0.35 }); scene.add(rain);
  return (t, u) => {
    camera.position.set(-10 + u * 14, 62 - u * 4, 40 - u * 30);
    camera.lookAt(10 + u * 8, 30, -500);
    beacon.position.set(-140 + t * 34, 150, -820 + t * 8); beacon.visible = t < 4.2 && (t * 1.1) % 1 < 0.3;
    rain.update(t, camera.position.clone().add(new THREE.Vector3(0, -5, -30)));
    world.aimKey(0, 0, -100);
    return 200;
  };
}
