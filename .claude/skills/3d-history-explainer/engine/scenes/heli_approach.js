// S2 — Aerial approach: helicopters low over dark hills toward a lit town, chase camera.
export const meta = { dur: 6, style: 'night', fov: 40, dof: { aperture: 0.0008, maxblur: 0.006 }, shadowSize: 30 };

export function build({ THREE, world, props, fx }) {
  const { scene, camera } = world;
  scene.fog.density = 0.0018;
  scene.add(props.terrain({ size: 4000, height: 70, seed: 11, scale: 450, color: '#2e342e', flatRadius: 320, flatCentre: [0, -520] }));
  scene.add(props.cityLights({ count: 9000, radius: 330, centre: [0, -520], size: 2.6 }));
  scene.add(props.cityLights({ count: 600, radius: 500, centre: [0, -300], size: 1.6, color: 0xdfe6ff, seed: 5 }));
  const lead = props.helicopter({ color: 0x3a3f47 }), wing = props.helicopter({ color: 0x3a3f47 });
  scene.add(lead, wing);
  const path = (h, x0, t, delay = 0) => { // fly toward -z, gentle bank
    const z = 120 - (t - delay) * 45;
    h.position.set(x0 + Math.sin(t * 0.4) * 3, 165 + Math.sin(t * 0.7) * 1.5, z);
    h.rotation.set(0, Math.PI / 2, 0); // nose (+x) → -z
    h.rotateZ(-0.12); // nose down in forward flight
    h.rotateX(Math.sin(t * 0.5) * 0.06);
  };
  const cam = fx.moves.follow(camera, lead, { offset: [-22, 5, 10], look: [60, -10, -8] });
  return (t) => {
    path(lead, 0, t); path(wing, 22, t, 0.5);
    world.aimKey(lead.position.x, lead.position.y, lead.position.z);
    return cam(t);
  };
}
