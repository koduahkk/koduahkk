// characters to choose from: names in cand/. params: list [names], view 'face'|'body', turn, morph {name: value}, info
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const Q = JSON.parse(new URLSearchParams(location.search).get('params') || '{}');
export const meta = { dur: 5, style: 'day', fov: 24, look: 'flat', shadowSize: 6, soft: Q.soft !== 0, rim: 0.6 };
export async function build({ THREE, world, params }) {
  const { scene, camera } = world, L = params.list, face = params.view !== 'body', gap = params.gap ?? (face ? 0.42 : 0.9), base = '/fs' + '/home/user/koduahkk/videos/animation-test/cand/';
  for (const [i, n] of L.entries()) { let g;
    if (n.startsWith('dl_')) g = (await new GLTFLoader().loadAsync(base + n + '/scene.gltf')).scene;
    else { const man = new THREE.LoadingManager(); man.setURLModifier((u) => { if (!/\.tga$/i.test(u)) return u; const f = u.split(/[\\/]/).pop().replace(/\.tga$/i, ''); return base + n + '/' + f + (/opacity/.test(f) ? '.png' : '.jpg'); }); man.addHandler(/\.tga$/i, new THREE.TextureLoader(man));
      const done = new Promise((r) => { man.onLoad = r; }); g = await new FBXLoader(man).loadAsync(base + n + '/' + n + '_facial.fbx'); await Promise.race([done, new Promise((r) => setTimeout(r, 15000))]); }
    const bones = {}; g.updateMatrixWorld(true); g.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const ms = [].concat(o.material); if (params.info) console.warn('INFO', n, o.name, o.geometry.attributes.position.count, 'morphs', Object.keys(o.morphTargetDictionary || {}).join(' ').slice(0, 1500), ms.map((m) => m.name + ':' + m.type + ':' + !!m.map + ':' + m.transparent + ':' + m.opacity).join(' '));
      for (const m of ms) { if (/opac/i.test(m.name)) { m.transparent = false; m.alphaTest = 0.45; m.alphaMap = null; m.side = 2; m.opacity = 1; m.depthWrite = true; } if (m.map) { m.map.colorSpace = 'srgb'; m.map.anisotropy = 8; } m.color?.set(0xffffff); }
      const mo = params.morphs?.[i] || params.morph; for (const k in mo || {}) { const j = Object.keys(o.morphTargetDictionary || {}).find((q) => q.endsWith(k)); if (j) o.morphTargetInfluences[o.morphTargetDictionary[j]] = mo[k]; } } });
    if (params.info) console.warn('INFO', n, 'bones', Object.keys(bones).join(' ').slice(0, 2500));
    // one mesh per material, so that skin, clothes and hair each get their own light
    const many = []; g.traverse((o) => { if (o.isSkinnedMesh && Array.isArray(o.material)) many.push(o); });
    for (const o of many) { const G = o.geometry; o.material.forEach((m, mi) => { const ix = []; for (const r of G.groups) if (r.materialIndex === mi) for (let v = r.start; v < r.start + r.count; v++) ix.push(v); if (!ix.length) return;
      const cut = (a) => { const z = a.itemSize, A = new a.array.constructor(ix.length * z); ix.forEach((v, j) => { for (let e = 0; e < z; e++) A[j * z + e] = a.array[v * z + e]; }); return new THREE.BufferAttribute(A, z, a.normalized); };
      const N = new THREE.BufferGeometry(); for (const k in G.attributes) N.setAttribute(k, cut(G.attributes[k])); for (const k in G.morphAttributes) N.morphAttributes[k] = G.morphAttributes[k].map(cut); N.morphTargetsRelative = G.morphTargetsRelative;
      const M = new THREE.SkinnedMesh(N, m); M.name = /head/.test(m.name) ? 'head' : /opac/.test(m.name) ? 'hair' : 'cloth'; M.castShadow = M.receiveShadow = true; M.frustumCulled = false; M.position.copy(o.position); M.quaternion.copy(o.quaternion); M.scale.copy(o.scale); M.morphTargetDictionary = o.morphTargetDictionary; M.morphTargetInfluences = [...(o.morphTargetInfluences || [])]; o.parent.add(M); M.bind(o.skeleton, o.bindMatrix); }); o.parent.remove(o); }
    const b = new THREE.Box3(); g.traverse((o) => { if (o.isMesh) b.expandByObject(o, true); }); const H = b.max.y - b.min.y, k = (/Female|c659|acf5/.test(n) ? 1.68 : 1.8) / H; if (params.info) console.warn('INFO', n, 'size', H, b.min.y);
    g.scale.multiplyScalar(k); g.position.y = -b.min.y * k; const w = new THREE.Group(); w.add(g); w.position.x = (i - (L.length - 1) / 2) * gap; if (face) w.position.y = 1.72 - (/Female|c659|acf5/.test(n) ? 1.68 : 1.8); w.rotation.y = params.turns?.[i] ?? params.turn ?? 0; scene.add(w);
    // arms down from the A pose
    if (params.down !== 0) for (const [re, s] of [[/^(Bip01_L_UpperArm|upperarm_l)/i, -1], [/^(Bip01_R_UpperArm|upperarm_r)/i, 1]]) { const q = Object.keys(bones).find((x) => re.test(x)); if (!q) continue; const B = bones[q]; w.updateMatrixWorld(true); const pq = B.parent.getWorldQuaternion(new THREE.Quaternion()), ax = new THREE.Vector3(0, 0, 1).applyQuaternion(w.quaternion).applyQuaternion(pq.invert()); B.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, s * (params.down ?? 0.55))); } }
  world.aimKey?.(0, 0, 0);
  return () => { camera.fov = face ? (params.fov || 12) : 24; camera.updateProjectionMatrix(); const y = face ? 1.55 : 0.9; camera.position.set(0, y, face ? 5 : 6.5); camera.lookAt(0, y, 0); return face ? 5 : 6.5; };
}
