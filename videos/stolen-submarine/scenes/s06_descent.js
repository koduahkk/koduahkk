// Straight down, three miles in eight seconds: hull, blue, black, and at the bottom the broken submarine.
import * as C from './_common.js';
export const meta = { dur: 8.5, style: 'deep', fov: 48, look: 'flat', shadowSize: 120, override: { fog: 0.01 } };
export async function build({ THREE, world, sea, fx }) {
  const { scene, camera } = world, { V, smooth, lerp } = C, DEEP = 700;
  const ship = await C.explorer({ crates: false, detail: false }); scene.add(ship); const w = await C.wreck(); w.position.set(0, -DEEP, 0); scene.add(w);
  const bed = sea.seabed({ size: 420, area: 90, flat: [0, 0, 40, 14], color: 0x4c5a56 }); bed.position.y = -DEEP; scene.add(bed);
  const top = new THREE.Mesh(new THREE.CircleGeometry(900, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xa8dbe2 })); top.userData.keepMaterial = true; top.position.y = 0.2; scene.add(top);
  const sn = sea.snow({ count: 3200, area: [50, 60, 50], size: 0.2, color: 0xe4f6fa, opacity: 0.9 }); scene.add(sn);
  // depth marks the camera falls past, and shafts of daylight that die out in the first mile
  const marks = [1, 2].map((n) => { const m = fx.textPlane(n + (n > 1 ? ' MILES' : ' MILE'), { color: '#ffffff', height: 5 }); m.material.fog = false; m.position.set(26, -DEEP * n / 3, 30); scene.add(m); const r = new THREE.Mesh(new THREE.TorusGeometry(46, 0.16, 8, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xbfe9f2, transparent: true, opacity: 0.55, fog: false })); r.userData.keepMaterial = true; r.position.set(26, -DEEP * n / 3 - 4, 30); scene.add(r); return m; });
  const R = C.rnd(3), shafts = [...Array(12)].map(() => { const g = new THREE.PlaneGeometry(3 + R() * 6, 260), al = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xd8fbff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); al.userData.keepMaterial = true; al.position.set(-50 + R() * 90, -120, -60 + R() * 80); al.rotation.set(0.12, 0.7, 0.16); scene.add(al); return al; });
  const l1 = sea.lamp({ intensity: 5200, length: 60, angle: 0.55, beam: 0.05, shadow: true }), l2 = sea.lamp({ intensity: 2600, length: 60, angle: 0.5, beam: 0.04 }); scene.add(l1, l2);
  const cs = [[0, 0x5fb0c0], [0.12, 0x2c7690], [0.32, 0x0c3a54], [0.55, 0x05182a], [1, 0x03101c]].map(([k, c]) => [k, new THREE.Color(c)]), col = new THREE.Color(); scene.background = col; scene.fog.color = col;
  C.counter(world, () => ['3', 'MILES DOWN'], { a: 6.4 });
  return (t) => {
    const u = smooth(t, 0.7, 6.3), d = Math.pow(u, 1.15); let i = 0; while (i < cs.length - 2 && d > cs[i + 1][0]) i++; col.copy(cs[i][1]).lerp(cs[i + 1][1], C.clamp((d - cs[i][0]) / (cs[i + 1][0] - cs[i][0]), 0, 1));
    scene.fog.density = lerp(0.006, 0.0085, d); const y = lerp(-24, -DEEP + 15, d), e = smooth(t, 4.6, 7);
    camera.position.set(lerp(52, -44, e) , y, lerp(60, 46, e)); sn.userData.centre.copy(camera.position);
    const look = V(lerp(0, -6, e), lerp(-2, y - 60, smooth(t, 0.6, 2.2)), 0); if (e > 0) look.lerp(V(-4, -DEEP + 6, 0), e); camera.lookAt(look);
    marks.forEach((m, i) => { m.quaternion.copy(camera.quaternion); m.material.opacity = smooth(t, 1.4, 1.8); }); shafts.forEach((s) => (s.material.opacity = 0.11 * (1 - smooth(-y, 60, 230)))); ship.position.y = 0; ship.visible = y > -300; top.visible = y > -300; const on = smooth(t, 5.2, 6.6); l1.userData.light.intensity = 900 * on; l2.userData.light.intensity = 420 * on; l1.children[2].visible = l2.children[2].visible = false;
    l1.userData.aim(V(-46, -DEEP + 34, 34), V(-4, -DEEP + 4, 0)); l2.userData.aim(V(40, -DEEP + 30, 30), V(8, -DEEP + 4, 0));
    return 50;
  };
}
