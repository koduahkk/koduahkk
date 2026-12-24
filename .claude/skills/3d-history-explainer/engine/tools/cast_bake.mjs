// Rocketbox people (MIT, Microsoft) → engine/assets/cast. node cast_bake.mjs <folder of avatars> <outdir> id=Avatar_Name[:drop,parts] …
// Every man has the same skeleton in the same rest pose, and so has every woman: any head fits any body (lib/cast.js).
// The folder holds <Avatar>/<Avatar>_facial.fbx. Afterwards cast_textures.py makes the pictures. id starts with m_ or f_.
import fs from 'node:fs'; import { readFbx, THREE } from './fbx_node.mjs';
const [src, out, ...L] = process.argv.slice(2), V = () => new THREE.Vector3(); fs.mkdirSync(out, { recursive: true });
const MOVE = { L_Clavicle: 'Spine2', R_Clavicle: 'Spine2', L_Thigh: 'Pelvis', R_Thigh: 'Pelvis' };   // hung where our clips expect them
for (const a of L) {
  const [id, rest] = a.split('='), [name, drop = ''] = rest.split(':'), g = readFbx(`${src}/${name}/${name}_facial.fbx`), sex = id[0]; g.updateMatrixWorld(true);
  const bones = [], B = {}; g.traverse((o) => { if (o.isBone) { bones.push(o); B[o.name] = o; } });
  for (const k in MOVE) B['Bip01_' + MOVE[k]].attach(B['Bip01_' + k]); g.updateMatrixWorld(true);
  const order = []; const walk = (o, p) => { const i = o.isBone ? order.push({ o, p }) - 1 : p; o.children.forEach((c) => walk(c, i)); }; walk(g, -1); const at = new Map(order.map((e, i) => [e.o.name, i])), r5 = (x) => +x.toFixed(5);
  const rig = order.map(({ o, p }) => { const m = o.matrixWorld.clone(); if (p >= 0) m.premultiply(order[p].o.matrixWorld.clone().invert()); const P = V(), Q = new THREE.Quaternion(), S = V(); m.decompose(P, Q, S); return { n: o.name, p, pos: P.toArray().map(r5), q: Q.toArray().map((x) => +x.toFixed(7)) }; });
  fs.writeFileSync(`${out}/${sex}_rig.json`, JSON.stringify(rig));
  const chunks = [], parts = []; let off = 0; const put = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), pad = (4 - (b.length % 4)) % 4, at0 = off; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad; return at0; };
  g.traverse((o) => { if (!o.isSkinnedMesh) return; const G = o.geometry, A = G.attributes, nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), lin = new THREE.Matrix3().setFromMatrix4(o.matrixWorld), map = o.skeleton.bones.map((b) => at.get(b.name));
    const keys = Object.entries(o.morphTargetDictionary || {}).map(([k, i]) => [k.split('.').pop(), i]).filter(([k]) => /^AK_/.test(k)).map(([k, i]) => [k.replace(/^AK_\d+_/, ''), G.morphAttributes.position[i]]);
    [].concat(o.material).forEach((m, mi) => { const part = m.name.split('_').slice(1).join('_'); if (drop.split(',').includes(part)) return; const seen = new Map(), src = [], idx = [];
      for (const r of (G.groups.length ? G.groups : [{ start: 0, count: A.position.count, materialIndex: 0 }])) if (r.materialIndex === mi) for (let i = r.start; i < r.start + r.count; i++) { const k = [A.position.getX(i), A.position.getY(i), A.position.getZ(i), A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i), A.uv.getX(i), A.uv.getY(i)].map((x) => x.toFixed(3)).join(); let v = seen.get(k); if (v === undefined) { v = src.length; seen.set(k, v); src.push(i); } idx.push(v); }
      const n = src.length, pos = new Int16Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), v = V();
      src.forEach((i, j) => { v.fromBufferAttribute(A.position, i).applyMatrix4(o.matrixWorld); v.toArray().forEach((x, e) => { pos[j * 3 + e] = Math.round(x * 150); }); v.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize().toArray().forEach((x, e) => { nor[j * 4 + e] = Math.round(x * 127); }); uv[j * 2] = A.uv.getX(i); uv[j * 2 + 1] = A.uv.getY(i);
        const w = [0, 1, 2, 3].map((e) => [A.skinWeight.getComponent(i, e), map[A.skinIndex.getComponent(i, e)] ?? 0]), t = w.reduce((s, q) => s + q[0], 0) || 1; let left = 255; w.sort((p, q) => q[0] - p[0]); w.forEach((q, e) => { sw[j * 4 + e] = Math.round(q[0] / t * 255); si[j * 4 + e] = q[1]; if (e) left -= sw[j * 4 + e]; }); sw[j * 4] = left; });
      const morphs = []; for (const [k, M] of keys) { const I = [], D = []; src.forEach((i, j) => { v.fromBufferAttribute(M, i).applyMatrix3(lin); if (v.length() > 0.004) { I.push(j); D.push(...v.toArray().map((x) => Math.round(x * 2000))); } }); if (I.length) morphs.push({ k, n: I.length, i: put(new Uint16Array(I)), d: put(new Int16Array(D)) }); }
      parts.push({ part, mat: m.name, n, tris: idx.length / 3, pos: put(pos), nor: put(nor), uv: put(uv), si: put(si), sw: put(sw), idx: put(new Uint16Array(idx)), morphs }); }); });
  fs.writeFileSync(`${out}/${id}.bin`, Buffer.concat(chunks)); fs.writeFileSync(`${out}/${id}.json`, JSON.stringify({ id, from: name, parts })); console.log(id, name, parts.map((p) => `${p.part}:${p.n}/${p.morphs.length}`).join(' '), (off / 1024).toFixed(0) + ' KB');
}
