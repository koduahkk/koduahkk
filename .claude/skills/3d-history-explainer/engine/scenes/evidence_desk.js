// S10 — Interior evidence: dim room, desk with old computer, hard drives and papers; slow push-in.
export const meta = { dur: 6, style: 'interior', fov: 30, dof: { aperture: 0.012, maxblur: 0.012 }, shadowSize: 4 };

export function build({ THREE, world, props, fx }) {
  const { scene, camera } = world;
  scene.add(props.room({ w: 5, d: 4, h: 2.7 }));
  const desk = props.table({ w: 1.6, d: 0.75, h: 0.75, color: 0x8a8f9c }); desk.position.set(0, 0, -1.3); scene.add(desk);
  const mon = props.monitor({ on: false }); mon.position.set(-0.45, 0.78, -1.45); scene.add(mon);
  const drives = new THREE.Group(); scene.add(drives);
  for (let i = 0; i < 5; i++) { const d = props.hardDrive(); d.position.set(0.15 + (i % 2) * 0.004, 0.78 + i * 0.026, -1.2); d.rotation.y = (i % 3 - 1) * 0.1; drives.add(d); }
  const p = props.papers(10); p.position.set(0.5, 0.78, -1.25); scene.add(p);
  const lamp = props.lamp({ color: 0xffd0a0, intensity: 1.2, distance: 4 }); lamp.position.set(0.9, 1.5, -0.6); scene.add(lamp);
  const move = fx.moves.push(camera, { pos: [0.9, 1.35, 0.4], target: [0.15, 0.82, -1.2], amount: 0.35 });
  return (t, u) => move(u);
}
