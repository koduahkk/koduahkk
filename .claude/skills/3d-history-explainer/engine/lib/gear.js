// Real gear on a person: a helmet that turns with the head, a vest that goes with the chest. The things are found models (glTF).
//   await gear.wear(man, { helmet: { file, width: 27, up: 0, forward: 0, tint }, vest: { file, height: 50, up: 0, forward: 0, grow: [x, z], tint } })
// width / height in centimetres of the man's bound pose. In a cast list: "gear": {…} on the entry or in a wardrobe ("gear": null takes it off).
// cut: 0…0.5 leaves out what stands further forward than this part of the length (goggles of a helmet that is one single mesh).
// hide: '<regex>' leaves parts of the model out; lift: brighter by this factor. turn: radians round the vertical, if the model looks another way than +z.
import * as THREE from 'three'; import * as found from './found.js'; import { hatOn } from './dress.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
async function solid(s) { // a found model as plain meshes round its own middle, any skeleton of its own thrown away
  const src = await found.model(s.file, { hide: s.hide, tint: s.tint }), G = new THREE.Group(); src.updateMatrixWorld(true);
  src.traverse((o) => { if (!o.isMesh || !o.visible) return; const g = o.geometry.clone(); if (!o.isSkinnedMesh) g.applyMatrix4(o.matrixWorld); for (const k of ['skinIndex', 'skinWeight']) g.deleteAttribute(k); const m = new THREE.Mesh(g, o.material); if (s.lift) { m.material = o.material.clone(); m.material.metalness = 0.1; m.material.color.multiplyScalar(s.lift); } m.castShadow = m.receiveShadow = true; G.add(m); });
  const b = new THREE.Box3().setFromObject(G), c = b.getCenter(V()), z = b.getSize(V()); G.children.forEach((o) => o.geometry.translate(-c.x, -c.y, -c.z)); if (s.cut) G.children.forEach((o) => { const g = o.geometry, P = g.attributes.position, I = g.index ? Array.from(g.index.array) : Array.from({ length: P.count }, (_, i) => i), K = []; for (let i = 0; i < I.length; i += 3) if (Math.min(P.getZ(I[i]), P.getZ(I[i + 1]), P.getZ(I[i + 2])) < s.cut * z.z) K.push(I[i], I[i + 1], I[i + 2]); g.setIndex(K); }); const T = new THREE.Group(); T.add(G); T.rotation.y = s.turn || 0; return [T, z]; }
export async function wear(man, spec) {
  const U = man.userData, sk = U.model.children.find((o) => o.isSkinnedMesh && o.name === 'head').skeleton, inv = (b) => sk.boneInverses[sk.bones.indexOf(U.bones[b])], at = (b) => V().setFromMatrixPosition(inv(b).clone().invert()), hang = (b, g) => { const w = new THREE.Group(); w.add(g); w.applyMatrix4(inv(b)); U.bones[b].add(w); return w; }; U.gear = {};
  if (spec.helmet) { const s = spec.helmet, seat = hatOn(man, { type: 'helmet', color: 0x444444 }); seat.visible = false; const [g, z] = await solid(s), k = (s.width || 27) / z.x, h = seat.children[0].position; g.scale.setScalar(k); g.position.set(0, h.y + (s.up || 0), h.z + (s.forward || 0)); g.rotation.x = s.tip || 0; U.gear.helmet = hang('Head', g); }
  if (spec.vest) { const s = spec.vest, [g, z] = await solid(s), k = (s.height || 50) / z.y, w = s.grow || [1, 1], p = at('spine_03'); g.scale.set(k * w[0], k, k * w[1]); g.position.set(0, p.y + (s.up || 0), p.z + (s.forward || 0)); U.gear.vest = hang('spine_03', g); }
  return man; }
