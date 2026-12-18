#!/usr/bin/env node
// Split a character pack (FBX / glTF / GLB / OBJ, one or many people in one file) into one clean GLB per person:
// metres, feet on y=0, centred on x/z, facing +z, textures capped at --max px. Used by scripts/import_people.py;
// the GLBs are then auto-rigged at load time by lib/people.js (no rig needed in the source).
// usage: node convert.mjs <pack.fbx> --out <dir> [--textures <dir>] [--max 1024] [--yaw 0] [--prefix p]
//        [--keep regex]  only objects whose name matches   [--weld]  geometry only (no uv/texture), vertices welded
//        into one indexed surface — for a plain base body the wardrobe will dress
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ENGINE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const src = path.resolve(args[0] || '');
if (!fs.existsSync(src)) { console.error('model not found:', src); process.exit(1); }
const out = path.resolve(opt('--out', 'people'));
const texDir = opt('--textures') ? path.resolve(opt('--textures')) + '/' : '';
fs.mkdirSync(out, { recursive: true });

const PAGE = `<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
window.convert = async (src, texDir, max, yaw, keep, weld) => {
  const ext = src.split('.').pop().toLowerCase();
  const L = ext === 'fbx' ? new FBXLoader() : ext === 'obj' ? new OBJLoader() : new GLTFLoader();
  if (texDir) L.setResourcePath(texDir);
  let root = await L.loadAsync(src); root = root.scene || root;
  root.updateWorldMatrix(true, true);
  const meshes = []; root.traverse((m) => { if (m.isMesh && (!keep || new RegExp(keep).test(m.name))) meshes.push(m); });
  // loaders hand textures back before their images arrive: wait for every image (missing files are dropped)
  const maps = meshes.flatMap((m) => [].concat(m.material)).filter((x) => x.map);
  for (let i = 0; i < 600 && maps.some((x) => !(x.map.image?.width > 0) && !x.map.image?.failed); i++) await new Promise((r) => setTimeout(r, 100));
  for (const x of maps) if (!(x.map.image?.width > 0)) { console.error('missing texture for', x.name); x.map = null; }
  // one person = one top-level object holding meshes (a pack usually has one mesh per person)
  const groups = new Map();
  for (const m of meshes) { let p = m; while (p.parent && p.parent !== root) p = p.parent; (groups.get(p) || groups.set(p, []).get(p)).push(m); }
  const res = [];
  for (const [top, ms] of [...groups].sort((a, b) => a[0].name.localeCompare(b[0].name))) {
    const g = new THREE.Group();
    for (const m of ms) {
      let geo = m.geometry.clone(); geo.applyMatrix4(m.matrixWorld);
      for (const k of Object.keys(geo.attributes)) if (!(weld ? ['position'] : ['position', 'normal', 'uv']).includes(k)) geo.deleteAttribute(k);
      if (weld) { geo.clearGroups(); geo = mergeVertices(geo, 1e-4 * (geo.boundingBox ? 1 : 1)); geo.computeVertexNormals(); }
      const mats = [].concat(m.material).map((x) => new THREE.MeshStandardMaterial({ name: x.name, map: x.map || null,
        color: x.map ? 0xffffff : x.color, roughness: 0.9, transparent: false, alphaTest: x.map && x.transparent ? 0.5 : 0, side: THREE.DoubleSide }));
      const mesh = new THREE.Mesh(geo, weld ? new THREE.MeshStandardMaterial({ name: 'skin', color: 0xd2a58a, roughness: 0.9 }) : Array.isArray(m.material) ? mats : mats[0]); mesh.name = m.name; g.add(mesh);
    }
    g.rotation.y = yaw; g.updateWorldMatrix(true, true);
    const b = new THREE.Box3().setFromObject(g), size = b.getSize(new THREE.Vector3());
    const unit = size.y > 30 ? 0.01 : size.y > 3 ? 0.1 : 1;       // cm, dm or m
    const c = b.getCenter(new THREE.Vector3());
    for (const mesh of g.children) {
      mesh.geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw));
      mesh.geometry.translate(-c.x, -b.min.y, -c.z); mesh.geometry.scale(unit, unit, unit); mesh.geometry.computeBoundingBox();
    }
    g.rotation.y = 0;
    const glb = await new GLTFExporter().parseAsync(g, { binary: true, maxTextureSize: max });
    let s = ''; const u8 = new Uint8Array(glb); for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
    res.push({ name: top.name || ms[0].name, height: +(size.y * unit).toFixed(3), mats: ms.flatMap((m) => [].concat(m.material).map((x) => x.name)), glb: btoa(s) });
  }
  return res;
};
window.ready = true;
</script>`;

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u === '/convert.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); return; }
  const f = u.startsWith('/three/') ? path.join(ENGINE, 'node_modules', u) : u.startsWith('/fs/') ? u.slice(3) : null;
  if (!f) { res.writeHead(404); res.end(); return; }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); res.end(b); });
}).listen(0);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('[page]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
await page.goto(`http://localhost:${server.address().port}/convert.html`);
await page.waitForFunction('window.ready === true');
const list = await page.evaluate(([s, t, m, y, k, w]) => window.convert(s, t, m, y, k, w),
  ['/fs' + src, texDir ? '/fs' + texDir : '', +opt('--max', 1024), +opt('--yaw', 0) * Math.PI / 180, opt('--keep', ''), args.includes('--weld')]);
const prefix = opt('--prefix', '');
const index = [];
list.forEach((p, i) => {
  const id = prefix ? `${prefix}${String(i + 1).padStart(2, '0')}` : p.name.replace(/\W+/g, '_');
  fs.writeFileSync(path.join(out, id + '.glb'), Buffer.from(p.glb, 'base64'));
  index.push({ id, source_name: p.name, height: p.height, materials: p.mats });
  console.log(`${id}.glb  ${p.name}  ${p.height} m`);
});
fs.writeFileSync(path.join(out, '_convert.json'), JSON.stringify(index, null, 1));
await browser.close(); server.close();
