// A local officer by the factory. mode: radio (close: the words go into the radio) | wide (behind the officer: the roofs)
import * as C from './_common.js';
export const meta = { dur: 6, style: 'day', fov: 32, look: 'flat', shadowSize: 30, override: C.EVE };
export async function build({ THREE, world, humans, found, fx, params }) {
  const { scene, camera } = world, { smooth, lerp, V } = C, mode = params.mode || 'radio'; camera.far = 3000; camera.updateProjectionMatrix();
  const G = await C.ground(world, { low: true, far: true, people: 5000, wide: { x: 52, z1: 84 } }); const m = await C.police(humans, {}); const X = -104, Z = 74; m.position.set(X, 0, Z); m.rotation.y = mode === 'radio' ? -0.5 : -2.25; scene.add(m); world.aimKey?.(X, 0, Z);
  const rd = C.matte(await found.model(C.M('walkie'), { height: 0.3 }), 2.6); scene.add(rd);
  const S = humans.POSES.stand, up = { ...S, neck: [-0.35, 1, 0.12], upperarm_r: [-0.3, -0.85, 0.42], lowerarm_r: [0.42, 0.78, 0.5], hand_r: [0.25, 1, 0.2], grip: { r: 0.75, l: 0.3 } }; const H = V(0, 0, 0), q = new THREE.Quaternion();
  const ringT = C.canvasTex(256, 256, (g) => { g.clearRect(0, 0, 256, 256); g.strokeStyle = '#ff2430'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke(); }), rings = [0, 1, 2].map(() => { const r = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringT, transparent: true, depthWrite: false })); scene.add(r); return r; });
  return (t) => { G.update(t); const k = mode === 'radio' ? smooth(t, 0.1, 0.6) : 1; m.userData.setPose(humans.mixPose(S, { ...up, neck: [-0.35 + 0.1 * Math.sin(t * 1.3), 1, 0.12] }, k)); m.userData.update(t); m.updateWorldMatrix(true, true); m.userData.bones.middle_01_r.getWorldPosition(H); const f = V(Math.sin(m.rotation.y), 0, Math.cos(m.rotation.y)); rd.position.set(H.x + f.x * 0.03, H.y - 0.12, H.z + f.z * 0.03); rd.rotation.y = m.rotation.y + Math.PI; const talk = mode === 'radio' && t > 0.9 && t < 2.6; rings.forEach((r, i) => { const p = (t * 0.9 + i / 3) % 1; r.visible = talk; r.position.set(rd.position.x, rd.position.y + 0.26, rd.position.z); r.scale.setScalar(0.12 + p * 0.75); r.material.opacity = 0.85 * (1 - p); });
    const u = smooth(t, 0, 6); if (mode === 'radio') { camera.position.set(X - lerp(1.05, 0.9, u), lerp(1.62, 1.6, u), Z + lerp(1.85, 1.65, u)); camera.lookAt(X + 0.12, 1.5, Z); return 2; }
    camera.position.set(X + lerp(2.5, 2.1, u), lerp(2.0, 1.9, u), Z + lerp(3.6, 3.3, u)); camera.lookAt(X - 9, 2.6, Z - 14); return 7; };
}
