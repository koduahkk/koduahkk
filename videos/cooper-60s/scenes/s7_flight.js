import { jet, airstair } from './_common.js';
// G1 (4.4 s): night, rain, low over the black forests of southwest Washington. The jet flies slow with its gear and
// flaps down; under the tail the rear airstair is hanging open in the slipstream. Chase camera from behind and below.
export const meta = { dur: 4.4, style: 'night', fov: 40, look: 'flat', shadowSize: 60, override: { fog: 0.0016 } };
export async function build({ THREE, world, found, fx, period, params = {} }) {
  const { scene, camera } = world;
  const g = new THREE.Group(); scene.add(g);
  const plane = await jet(THREE, found); g.add(plane);
  const stair = airstair(THREE); g.add(stair);
  // forest far below: dark ground + pines, scrolling aft (+x) under the jet
  const ground = new THREE.Group(); scene.add(ground);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: 0x141c18, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; ground.add(floor);
  const trees = period.pines({ count: 2500, area: [[-1500, 1500], [-900, 900]], h: [18, 34], seed: 5, color: 0x1c2e24 }); ground.add(trees);
  ground.position.y = -420;
  const rain = fx.rain({ count: 7000, size: [60, 40, 60], speed: 14, wind: [70, 0], len: 2.2, opacity: 0.35 }); scene.add(rain);
  // red beacon on the belly, white strobe on the tail
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2020 })); beacon.position.set(-2, 1.6, 0); beacon.userData.keepMaterial = true; g.add(beacon);
  return (t, u) => {
    stair.userData.setOpen(params.lower ? THREE.MathUtils.smoothstep(t, 0.8, 3.2) : (params.open ?? 1));
    ground.position.x = 40 * t % 3000;                     // ~ 80 m/s relative drift, slowed for the eye
    g.rotation.x = Math.sin(t * 0.7) * 0.02; g.position.y = Math.sin(t * 0.9) * 0.4 + (params.climb ?? 0) * t; g.rotation.z = params.pitch ?? 0;
    beacon.visible = (t * 1.2) % 1 < 0.25;
    const [cx, cy, cz] = params.cam ?? [34 - u * 5, 4.5 - u * 1.0, 34 - u * 3];
    camera.position.set(cx, cy, cz);
    camera.lookAt(...(params.look ?? [3, 3.2, 0]));
    rain.update(t, camera.position);
    world.aimKey(8, 0, 0);
    return 40;
  };
}
