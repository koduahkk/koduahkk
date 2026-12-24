// The test scene: the four roof-fall shots of "102 Warnings" (film 8:18 to 8:40) with the new people, movement,
// clothes, faces and camera. Same words, same facts, same sound. Second 0 here = 498.267 s in the film.
import * as C from '../../102-warnings/scenes/_common.js';
export const meta = { dur: 22.1667, style: 'day', fov: 34, look: 'flat', shadowSize: 20, override: C.EVE };
const EX = -113, EZ = 66, EH = 2.7, SL = Math.atan2(1.0, 7), roofY = (x) => EH + 0.12 + (EX - 0.13 - x) * Math.tan(SL);
export async function build({ THREE, world, humans, found, motion, cam, params }) {
  const { scene, camera } = world, { V, box, lerp } = C, ss = (t, a, b) => C.smooth(t, a, b); camera.near = 0.05; camera.far = 3000; camera.updateProjectionMatrix();
  const G = await C.ground(world, { low: true, far: true, people: 5200, wide: { x: 40, z1: 66 } }); G.row.visible = false; G.factory.userData.ac.position.set(-145, 0, -15.7);
  const shed = C.shed({ w: 14, d: 26, h: EH, r: 1.0, wall: 0xd8d2c2, roof: 0xb4b9b8, doors: 0 }); shed.position.set(EX - 7.4, 0, EZ); scene.add(shed);
  const car = await C.patrol(); car.position.set(EX + 8.2, 0, EZ - 5.4); car.rotation.y = 0.5; scene.add(car);
  const cop = (o) => humans.human({ body: 'man', clothes: 'police_vest', live: true, ...o });
  const A = await cop({ seed: 78, hair: 'side', hairColor: 0x5a3b26 }), B = await cop({ seed: 79, hair: 'buzz', skinTint: 0xa89a92 }), R = await cop({ seed: 81, hair: 'cropped' }); for (const m of [A, B, R]) scene.add(m);
  const rd = C.matte(await found.model(C.M('walkie'), { height: 0.26 }), 2.6); scene.add(rd);

  // ---- the times that matter
  const SLIP1 = 13.95, GO = 14.72, FALL = 0.55, LAND = GO + FALL, TALK = 20.2;
  // the hands of the man below, and the foot in them
  const cupY = (t) => 0.52 + 0.5 * ss(t, 0.5, 1.9) + 0.4 * ss(t, 2.6, 3.9) + 0.012 * Math.sin(t * 9) * ss(t, 1, 2), cup = (t) => V(EX + 0.2, cupY(t), EZ + 0.24);
  const hipY = (t) => 1.03 + 0.62 * ss(t, 0.55, 1.9) + 0.64 * ss(t, 2.6, 4.0) + 0.012 * Math.sin(t * 7.3) - 0.1 * ss(t, 12.0, 12.35) - 0.16 * ss(t, SLIP1, SLIP1 + 0.35) - 0.12 * ss(t, 14.3, GO);
  const h0 = hipY(GO); let land = null;
  const wrist = (s) => (t) => { const z = EZ + (s === 'l' ? 0.23 : -0.23), d = s === 'l' ? 0 : 0.35, up = ss(t, 1.7 + d, 2.35 + d), out = ss(t, 3.0 + d * 0.6, 3.7 + d * 0.6), off = s === 'r' ? ss(t, SLIP1 - 0.35, SLIP1 + 0.1) : ss(t, 14.15, GO), x = lerp(lerp(EX - 0.34, EX - 0.14, up), EX - 0.36, out) + 0.3 * off, y = lerp(lerp(1.78, 1.9, ss(t, 0.5, 1.7)), 2.872, up) + (out ? (roofY(EX - 0.13 - 0.23 * out * (1 - off)) - roofY(EX - 0.13)) : 0) + 0.1 * Math.sin(Math.PI * up) * (up < 1 ? 1 : 0) - 0.05 * off; return V(x, y, z); };
  const grab = (s) => (t) => (s === 'r' ? 1 - ss(t, SLIP1 + 0.08, SLIP1 + 0.4) : 1 - ss(t, GO - 0.06, GO + 0.26));
  A.position.set(EX + 0.18, 0, EZ); let mA;
  mA = await motion.actor(A, [
    { clip: 'ladder', at: 0, from: 1.2, speed: 0.85, still: true },
    { clip: 'hold_drop', at: 4.4, blend: 0.8, still: true, warp: [[0, 0], [9.6, 2.4], [GO - 4.4, 2.75]] },
    { clip: 'hold_drop', at: GO, blend: 0.05, still: true, warp: [[0, 2.75], [FALL, 3.22], [FALL + 0.12, 3.3]] },
    { clip: 'hold_drop', at: LAND + 0.02, blend: 0.34, from: 4.5, to: 5.9 },
    { clip: 'phone', at: 16.75, blend: 0.5, from: 0.9, to: 4.3 },
  ], { turn: -Math.PI / 2, ground: (t) => (t < LAND - 0.1 ? null : 0), upright: (t) => [0.85 * (1 - ss(t, GO, LAND + 0.1)), -Math.PI / 2, -0.04 + 0.1 * ss(t, 4, 5) - 0.3 * ss(t, GO - 0.2, GO + 0.25)], hips: (t, p) => { if (t < GO) p.y = hipY(t); else if (t < LAND + 0.25) { const s = Math.min(t, LAND) - GO, y = h0 - 0.4 * s - 4.9 * s * s; p.y = lerp(Math.max(y, p.y), p.y, ss(t, LAND - 0.12, LAND + 0.1)); p.x += 0.95 * ss(t, GO, LAND + 0.1); } else p.x += 0.95; return p; },
    grip: (t) => ({ l: lerp(0.35, 0.12, ss(t, 3, 3.6)), r: t > 16.9 ? 0.75 : lerp(0.35, 0.12, ss(t, 3.2, 3.8)) }),
    hands: [...['l', 'r'].map((s) => ({ side: s, to: wrist(s), k: grab(s), pole: [0.35, -0.5, s === 'l' ? 0.8 : -0.8], palm: [-0.15, -1, 0], fingers: [-1, 0.12, 0] })),
      ...['l', 'r'].map((s) => ({ side: s, to: () => { const p = A.userData.bones.pelvis.getWorldPosition(V(0, 0, 0)), z = s === 'l' ? 0.36 : -0.36; const f = V(z, 0, -0.12).applyAxisAngle(V(0, 1, 0), yawA()); return V(p.x + f.x, 0.09, p.z + f.z); }, k: (t) => ss(t, LAND - 0.02, LAND + 0.5) * (1 - ss(t, LAND + 0.7, LAND + 1.25)), pole: () => V(s === 'l' ? 1 : -1, 0.3, -0.5).applyAxisAngle(V(0, 1, 0), yawA()).toArray(), palm: [0, -1, 0] })),
      { side: 'r', to: () => mouth(), k: (t) => ss(t, 17.3, 17.85), pole: [0, -1, 0] }],
    after: (t) => { if (t < GO + 0.02) { const f = A.userData.bones.foot_l, q = f.getWorldQuaternion(new THREE.Quaternion()); life.reach(A.userData.bones, 'l', cup(t).add(V(0, 0.1, -0.06)), q, undefined, null, 1 - ss(t, 14.0, GO + 0.02)); } } });
  const chest = (m) => V(0, 0, 1).applyQuaternion(m.userData.bones.spine_03.getWorldQuaternion(new THREE.Quaternion()).multiply(m.userData.chestRest)); function yawA() { const f = chest(A); return Math.atan2(f.x, f.z); }
  const nose = () => V(0, 0, 1).applyQuaternion(A.userData.bones.Head.getWorldQuaternion(new THREE.Quaternion()).multiply(A.userData.headRest));
  function mouth() { const b = A.userData.bones, h = b.Head.getWorldPosition(V(0, 0, 0)), f = nose().setY(0).normalize(), r = V(-f.z, 0, f.x); return h.addScaledVector(f, 0.185).addScaledVector(r, 0.075).add(V(0, -0.115, 0)); }
  B.position.set(EX + 0.3, 0, EZ + 0.66);
  await motion.actor(B, [
    { clip: 'stand_up', at: 0, warp: [[0, 0.72], [0.5, 0.8], [1.9, 1.25], [2.6, 1.3], [3.9, 1.7], [4.5, 1.9]], still: true },
    { clip: 'scared', at: GO - 0.12, blend: 0.3, from: 4.75, to: 6.6, speed: 1.15, still: true },
    { clip: 'wait', at: 16.05, blend: 0.6, from: 1.5, still: true },
  ], { turn: Math.PI, hips: (t, p) => { p.z += 0.55 * ss(t, GO, GO + 0.8); p.x += 0.35 * ss(t, 15.4, 16.6); return p; }, hands: ['l', 'r'].map((s) => ({ side: s, to: (t) => cup(t).add(V(s === 'l' ? -0.075 : 0.075, -0.05, 0.06)), k: (t) => 1 - ss(t, GO - 0.1, GO + 0.2), palm: [s === 'l' ? 0.35 : -0.35, 1, 0], fingers: [s === 'l' ? 0.75 : -0.75, 0, -0.6], pole: [s === 'l' ? -0.6 : 0.6, -0.7, 0.2] })), grip: 0.35 });
  const runX = EX + 4.0; await motion.actor(R, [{ clip: 'sprint', at: 0, still: true }], { turn: Math.PI });

  // ---- the man on the roof: a dark shape, never a face
  const S = humans.POSES.stand, him = C.ghost(await humans.human({ body: 'man', clothes: [['shirt', {}], ['trousers', {}]], hair: 'short', seed: 95 }), 0x14161b, 1), tilt = new THREE.Group(), turnG = new THREE.Group(), hx = EX - 4.1; tilt.position.set(hx, roofY(hx) + 0.13, EZ - 0.35); tilt.rotation.z = -SL; tilt.add(turnG); scene.add(tilt); him.rotation.x = Math.PI / 2; him.position.set(0, 0, -1.15); turnG.add(him);
  him.userData.setPose({ ...S, neck: [0, 0.75, -0.66], upperarm_r: [-0.35, 0.45, 0.75], lowerarm_r: [0.35, 0.95, -0.1], upperarm_l: [0.3, 0.6, 0.65], lowerarm_l: [-0.2, 0.98, -0.1], grip: 0.6 }); him.userData.update(0);
  const gun = new THREE.Group(), dk = (w, h, d, x, y, z) => { const m = C.flat(new THREE.BoxGeometry(w, h, d), 0x14161b); m.position.set(x, y, z); gun.add(m); }; dk(0.05, 0.08, 0.5, 0, 0, 0.1); dk(0.045, 0.1, 0.24, 0, -0.02, -0.22); dk(0.022, 0.022, 0.42, 0, 0.012, 0.5); dk(0.03, 0.14, 0.06, 0, -0.1, 0.12); dk(0.04, 0.045, 0.16, 0, 0.07, 0.05); gun.position.set(-0.07, 0.13, 0.86); turnG.add(gun);
  const yawH = (t) => lerp(3.05, Math.PI / 2 + 0.07, ss(t, 9.25, 10.75)), hisHead = V(hx + 0.35, roofY(hx) + 0.4, EZ - 0.35);

  // ---- faces and eyes
  const edge = V(EX - 0.2, 2.95, EZ), foot = () => cup(3), aHead = (t) => cam.headOf(A);
  A.userData.live.set({ look: [[0, V(EX - 0.3, 2.3, EZ)], [2.4, edge], [4.5, V(EX - 3, 3.3, EZ - 1.2)], [5.5, hisHead], [12.3, V(EX - 0.2, 2.6, EZ + 0.2)], [13.7, V(EX - 0.3, 2.9, EZ - 0.25)], [14.8, V(EX - 0.2, 0.6, EZ - 0.4)], [15.9, V(EX - 0.5, 3.1, EZ)], [17.5, V(EX + 6, 1.6, EZ + 2)], [18.7, V(EX - 2.5, 2.9, EZ - 2)], [20.0, V(EX + 7, 1.6, EZ + 1)]], mood: [[0, 'effort'], [4.4, 'focus'], [6.6, 'worried', 0.6], [9.65, 'shocked', 0.18], [12.0, 'afraid', 0.4], [13.8, 'effort', 0.2], [GO, 'shocked', 0.12], [LAND, 'effort', 0.06], [16.4, 'afraid', 0.4], [19.6, { browIn: 0.7, browOut: 0.3, wide: 0.45, upper: 0.3 }, 0.4]], say: [{ at: TALK, dur: 1.35, text: "He's got a long gun!", loud: 1.35 }], effort: 0.75 });
  B.userData.live.set({ look: [[0, foot], [2.2, aHead], [GO + 0.1, aHead]], mood: [[0, 'effort'], [2.3, 'focus'], [2.8, 'effort'], [9.7, 'worried'], [GO - 0.05, 'shocked', 0.12], [16.6, 'worried', 0.4]], effort: 0.6 });
  R.userData.live.set({ mood: [[0, 'effort']], effort: 0.8 });

  // ---- dust where he lands
  const tx = C.canvasTex(128, 128, (q) => { const g = q.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(214,200,168,.75)'); g.addColorStop(1, 'rgba(214,200,168,0)'); q.fillStyle = g; q.fillRect(0, 0, 128, 128); }), D = [...Array(12)].map((_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); s.userData.a = i / 12 * 6.283 + (i % 3) * 0.2; s.userData.v = 0.5 + (i * 37 % 10) / 14; scene.add(s); return s; });
  const pel = () => A.userData.bones.pelvis.getWorldPosition(V(0, 0, 0)), P0 = V(EX + 1.1, 0, EZ);

  // ---- the shots
  const { at, ots, close, cuts } = cam;
  const edit = cuts(camera, [
    { at: 0, shot: at([EX + 1.5, 0.62, EZ - 0.95], [EX + 0.2, 0.86, EZ + 0.34], [EX + 1.4, 0.95, EZ - 0.9], [EX + 0.2, 1.16, EZ + 0.34]), fov: 34, shake: 0.7 },
    { at: 1.5, shot: at([EX + 4.6, 0.75, EZ + 3.1], [EX - 0.1, 1.75, EZ + 0.1], [EX + 4.3, 0.75, EZ + 3.0], [EX - 0.1, 1.95, EZ + 0.1]), fov: 34, shake: 0.6 },
    { at: 2.85, shot: at([EX - 1.0, 3.62, EZ + 0.95], [EX - 0.1, 2.86, EZ - 0.02], [EX - 1.05, 3.55, EZ + 0.85], [EX - 0.1, 2.93, EZ]), fov: 38, shake: 0.5 },
    { at: 3.95, shot: at([EX - 1.55, 3.2, EZ + 0.42], [EX + 0.1, 3.0, EZ + 0.02], [EX - 1.4, 3.2, EZ + 0.36], [EX + 0.1, 3.02, EZ + 0.02]), fov: 32, shake: 0.35 },
    { at: 6.2, shot: ots(A, hisHead, { side: 'l', back: 0.72, out: 0.34, up: 0.13, push: 0.12, aim: 0.8, drop: 0.3 }), fov: 38, shake: 0.35 },
    { at: 8.75, shot: at([EX - 1.05, 3.24, EZ - 0.06], [EX + 0.12, 3.06, EZ], [EX - 0.95, 3.24, EZ - 0.05], [EX + 0.12, 3.06, EZ]), fov: 25, shake: 0.35 },
    { at: 10.0, shot: (t, u) => { const e = cam.headOf(A).add(V(-0.12, 0.03, 0)); return { eye: e, look: hisHead.clone().add(V(0.1, -0.12, 0.05)) }; }, fov: 24, shake: 0.6, push: 0.22 },
    { at: 11.35, shot: at([EX - 0.68, 3.08, EZ + 0.2], [EX + 0.12, 3.05, EZ + 0.02], [EX - 0.62, 3.06, EZ + 0.18], [EX + 0.12, 2.98, EZ + 0.02]), fov: 27, shake: 0.6 },
    { at: 13.45, shot: at([EX - 0.95, 3.2, EZ - 0.75], [EX - 0.12, 2.86, EZ - 0.16], [EX - 0.9, 3.16, EZ - 0.7], [EX - 0.08, 2.82, EZ - 0.1]), fov: 34, shake: 0.7 },
    { at: 14.5, shot: (t) => { const y = pel().y; return { eye: V(EX + 5.6, 0.42, EZ - 0.8), look: V(EX + 0.2, lerp(1.0, y + 0.1, 0.72), EZ + 0.3) }; }, fov: 31, shake: 0.8 },
    { at: 16.35, shot: ots(B, A, { side: 'l', back: 0.7, out: 0.42, push: 0.15 }), fov: 36, shake: 0.7 },
    { at: 17.7, shot: close(A, { dist: 1.25, angle: 0.75, up: -0.05, drop: 0.09 }), fov: 34, shake: 0.6 },
    { at: 19.95, shot: close(A, { dist: 0.85, angle: 0.4, drop: 0.05 }), fov: 32, shake: 0.7, push: 0.08 },
    { at: 21.35, shot: at([EX + 6.4, 1.25, EZ + 2.4], [EX + 0.4, 1.3, EZ]), fov: 32, shake: 0.7 },
  ], { jolts: [[LAND, 1.4]], end: 22.1667 });
  const only = params.free;   // for looking round: free: [ex, ey, ez, lx, ly, lz] relative to the edge
  if (params.probe) for (const [n, m, a, b] of [['A', A, 0, 22], ['B', B, 0, 22]]) {   // look for jerks: the biggest jumps in speed of any joint
    const J = ['pelvis', 'Head', 'hand_l', 'hand_r', 'foot_l', 'foot_r', 'lowerarm_l', 'lowerarm_r', 'calf_l', 'calf_r'], H = [], out = []; for (let i = a * 30; i < b * 30; i++) { m.userData.update(i / 30); m.updateWorldMatrix(true, true); H.push(J.map((j) => m.userData.bones[j].getWorldPosition(V(0, 0, 0)))); if (H.length > 2) { const k = H.length - 1; J.forEach((j, q) => { const d = H[k][q].clone().addScaledVector(H[k - 1][q], -2).add(H[k - 2][q]).length(); if (d > 0.05) out.push(`${(i / 30 - 1 / 30).toFixed(2)} ${j} ${d.toFixed(3)}`); }); } } out.sort((a, b) => b.split(' ')[2] - a.split(' ')[2]); console.warn(n, out.length, out.slice(0, 45).join(' | ')); }
  return (t) => {
    G.update(t); car.userData.lights(t); turnG.rotation.y = yawH(t); gun.rotation.y = 0.12 * (1 - ss(t, 10, 10.8));
    A.userData.update(t); if (t > 17.3) life.reach(A.userData.bones, 'r', mouth(), null, ['upperarm_r', 'lowerarm_r', 'hand_r'], V(0, -1, 0), ss(t, 17.3, 17.85)); B.userData.update(t); R.position.set(runX, 0, EZ + 6.2 - (t - 21.15) * 5.6); R.visible = t > 21.1; if (R.visible) R.userData.update(t);
    rd.visible = t > 17.0; if (rd.visible) { const h = A.userData.bones, p = h.middle_01_r.getWorldPosition(V(0, 0, 0)), f = nose().setY(0).normalize(); rd.position.copy(p).add(V(0, -0.1, 0)).addScaledVector(f, 0.01); rd.rotation.set(0, Math.atan2(f.x, f.z) + Math.PI, 0); }
    D.forEach((s) => { const d = t - LAND, k = d > 0 && d < 1.3 ? 1 : 0; s.visible = !!k; if (!k) return; const r = 0.15 + s.userData.v * (1 - Math.exp(-3 * d)); s.position.set(P0.x + Math.cos(s.userData.a) * r, 0.08 + 0.18 * d, P0.z + Math.sin(s.userData.a) * r); s.scale.setScalar(0.25 + 0.6 * d); s.material.opacity = 0.16 * (1 - d / 1.3); });
    const f = edit(t); if (only) { camera.position.set(EX + only[0], only[1], EZ + only[2]); camera.lookAt(EX + only[3], only[4], EZ + only[5]); if (camera.fov !== (only[6] || 40)) { camera.fov = only[6] || 40; camera.updateProjectionMatrix(); } } return f;
  };
}
import * as life from '/engine/lib/life.js';
