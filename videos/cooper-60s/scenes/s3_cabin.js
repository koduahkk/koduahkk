import { cabin, seatRow } from './_common.js';
// C (6.2 s): inside the 727, grey afternoon light. The man in the dark suit sits in the last row, aisle seat;
// a flight attendant stands in the aisle as he holds out a folded note. Seen from behind and above his shoulder.
export const meta = { dur: 6.1, style: 'indoor', fov: 42, look: 'flat', shadowSize: 10, override: { fog: 0.03 } };
export async function build({ THREE, world, humans, found }) {
  const { scene, camera } = world;
  const c = await cabin(THREE, found, { rows: 9, pitch: 0.86, aft: 0 }); scene.add(c);
  for (const z of c.userData.rows) for (const sx of [-1, 1]) {
    const r = await seatRow(THREE, found, sx); r.position.z = z; scene.add(r);
  }
  const sit = humans.POSES.sit;
  // seated, left hand held out into the aisle with the note
  const sitNote = { ...sit, neck: [0.25, 1, 0.12], upperarm_l: [0.55, -0.45, 0.6], lowerarm_l: [0.3, 0.3, 1], hand_l: [0.2, 0.2, 1], grip: 0.5 };
  const stand = humans.POSES.stand;
  const take = { ...stand, neck: [0, 0.85, 0.5], spine: [0, 1, 0.12], upperarm_r: [-0.05, -0.85, 0.45], lowerarm_r: [0.05, -0.2, 1], hand_r: [0.05, -0.2, 1] };
  const man = await humans.human({ body: 'man', clothes: 'suit', colours: { jacket: 0x23252b, trousers: 0x23252b }, pose: 'sit', hairColor: 0x1c1712, seed: 3 });
  man.rotation.y = Math.PI; man.position.set(0.42, 0.02, -0.2); scene.add(man);
  const fa = await humans.human({ body: 'woman2', clothes: 'dress', colours: { shirt: 0x3b5470, skirt: 0x3b5470 }, pose: 'stand', hairColor: 0x4a3222, seed: 5 });
  fa.rotation.y = 1.15; fa.position.set(-0.08, 0, -0.62); scene.add(fa);
  const note = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.15), new THREE.MeshBasicMaterial({ color: 0xf4f1e8, side: THREE.DoubleSide }));
  note.userData.keepMaterial = true; scene.add(note);
  const hisTip = man.userData.bones.middle_01_l, herTip = fa.userData.bones.middle_01_r;
  return (t, u) => {
    const k = THREE.MathUtils.smoothstep(t, 1.0, 2.0);
    man.userData.setPose(humans.mixPose(sit, sitNote, k));
    fa.userData.setPose(humans.mixPose(stand, take, THREE.MathUtils.smoothstep(t, 1.4, 2.6)));
    man.userData.update(t); fa.userData.update(t);
    man.updateWorldMatrix(true, true);
    note.visible = t > 1.2;
    note.position.copy((t < 2.5 ? hisTip : herTip).getWorldPosition(new THREE.Vector3())); note.position.y += 0.03;
    note.rotation.set(-0.3, -0.9, 0.2);
    camera.position.set(-0.75 + u * 0.1, 1.55, 1.5 - u * 0.3);
    camera.lookAt(0.3, 0.85, -0.9);
    world.aimKey(0, 1, -2);
    return 3;
  };
}
