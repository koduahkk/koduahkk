#!/usr/bin/env node
// Render a scene module to MP4, frame by frame, in headless Chromium (software WebGL).
// usage: node render.mjs <scene.js> -o out.mp4 [--dur 6] [--fps 30] [--size 1920x1080]
//        [--params '{"key":1}']  (passed to the scene's build() as `params`)
//        [--look flat]  (2D illustrated look: cel shading + ink outlines)
//        [--warp '[[0,0],[4,3.1]]']  (time map: film second -> scene second, to land moments on the narration)
//        [--check]  (no pictures: finds sliding feet, hands in walls, frozen people … ; --cues out.json also writes what can be heard)
//        [--light]  (measures faces, black, burnt and colour in every shot, lib/light.js; --light 1,2.5 for own times)
//        [--preview]  (960x540, 15 fps)   [--still 2.5 -o frame.jpg]  (one frame at t=2.5 s)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ENGINE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const scene = path.resolve(args.find((a, i) => !a.startsWith('-') && !args[i - 1]?.startsWith('-')) || '');
if (!fs.existsSync(scene)) { console.error('scene not found:', scene); process.exit(1); }
const preview = args.includes('--preview');
let [W, H] = (opt('--size', preview ? '960x540' : '1920x1080')).split('x').map(Number);
const fps = +opt('--fps', preview ? 15 : 30);
const out = path.resolve(opt('-o', scene.replace(/\.m?js$/, '.mp4')));
const still = opt('--still');
const params = opt('--params', '{}');
const warp = JSON.parse(opt('--warp', 'null'));
const clock = (t) => { // piecewise-linear lookup; past the last point the last slope goes on
  if (!warp) return t;
  let i = 0; while (i < warp.length - 2 && t > warp[i + 1][0]) i++;
  const [a, b] = [warp[i], warp[i + 1]]; return a[1] + (t - a[0]) * (b[1] - a[1]) / (b[0] - a[0]);
};
const look = opt('--look', '');

const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  // the one write the page may make: a garment's fit, cached next to it (lib/garments.js)
  if (req.method === 'PUT') {
    const m = /^\/engine\/assets\/people\/garments\/([a-z0-9_]+(?:@[a-z0-9_]+)?)\.fit\.bin$/.exec(u);
    if (!m) { res.writeHead(403); res.end(); return; }
    const chunks = []; req.on('data', (c) => chunks.push(c));
    req.on('end', () => { fs.writeFileSync(path.join(ENGINE, 'assets/people/garments', m[1] + '.fit.bin'), Buffer.concat(chunks)); res.writeHead(200); res.end(); });
    return;
  }
  let f;
  if (u.startsWith('/three/')) f = path.join(ENGINE, 'node_modules', u);
  else if (u.startsWith('/engine/')) f = path.join(ENGINE, u.slice(8));
  else if (u.startsWith('/fonts/')) f = path.join(ENGINE, '..', 'assets', u);  // bundled OFL fonts
  else if (u.startsWith('/fs/')) f = u.slice(3);               // absolute path of scene & its assets
  else f = path.join(ENGINE, u);
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(b); });
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error('[page]', m.text()); });
page.on('pageerror', async (e) => { console.error('[scene error]', e.message); await browser.close(); process.exit(1); });
await page.goto(`http://localhost:${port}/engine/page.html?scene=/fs${scene}&w=${W}&h=${H}&params=${encodeURIComponent(params)}&look=${look}&inkdebug=${opt('--inkdebug', '0')}`);
await page.waitForFunction('window.ready === true', null, { timeout: 600000 });
const meta = await page.evaluate('window.meta');
const dur = +opt('--dur', meta.dur);

if (args.includes('--check')) {   // the movement check (lib/check.js)
  const N = Math.round(dur * 30); for (let i = 0; i < N; i += 30) await page.evaluate(([a, b]) => { const c = window.checker(); for (let i = a; i < b; i++) c.step(i / 30); }, [i, Math.min(N, i + 30)]);
  const r = await page.evaluate(() => window.checker().result()); for (const q of r.notes) console.log(`  ${q.from.toFixed(1)}${q.to - q.from > 0.1 ? '-' + q.to.toFixed(1) : ''} s  ${q.who}: ${q.what}${q.by ? ` (${q.by})` : ''}`); console.log(r.notes.length ? `${r.notes.length} things to look at` : `clean: ${r.people} people, ${dur} s`);
  if (opt('--cues')) { fs.writeFileSync(opt('--cues'), JSON.stringify(await page.evaluate(() => window.checker().cues()), null, 1)); console.log('wrote', opt('--cues')); }
  await browser.close(); server.close(); process.exit(0);
}

if (args.includes('--light')) {   // the light check (lib/light.js): three moments of every shot, faces and picture measured
  const shots = await page.evaluate(() => { window.renderFrame(0); return (window.world.camera.userData.shots || [{ at: 0 }]).map((q) => q.at); }), T = opt('--light')?.match(/^[\d.,]+$/) ? opt('--light').split(',').map(Number) : shots.filter((a) => a < dur).flatMap((a, i) => { const b = Math.min(dur, shots[i + 1] ?? dur); return [0.1, 0.5, 0.9].map((u) => a + (b - a) * u); }); let bad = 0;
  for (const t of T) { const r = await page.evaluate(async (t) => { window.renderFrame(t); const L = window.kit.light, S = window.world.light?.scene, m = L.measure(window.world); return { n: L.judge(m, S), m: { ...m, faces: m.faces.map((f) => [f.name, +f.v.toFixed(2), +f.skin.toFixed(2), Math.round(f.r)]) }, rep: window.world.light?.report() }; }, t); bad += r.n.length;
    console.log(`${t.toFixed(1)} s  picture ${r.m.mean.toFixed(2)}  black ${Math.round(r.m.black * 100)}%  burnt ${Math.round(r.m.white * 100)}%  colour ${r.m.sat.toFixed(2)}  faces ${r.m.faces.map((f) => `${f[0]} ${f[1]}`).join(', ') || '-'}  ${r.n.join('; ') || 'good'}`); if (args.includes('--more')) console.log('   ', JSON.stringify(r.rep), JSON.stringify(r.m.faces)); }
  console.log(bad ? `${bad} things to look at` : 'light: good'); await browser.close(); server.close(); process.exit(0);
}

const grab = async (t) => Buffer.from((await page.evaluate((t) => window.renderFrame(t), clock(t))).split(',')[1], 'base64');
if (args.includes('--stills')) {   // --stills 0.5,1,2 -o name.jpg  →  name_0.jpg, name_1.jpg … (one page load)
  let i = 0; for (const t of opt('--stills').split(',')) { const f = out.replace(/\.jpg$/, `_${i++}.jpg`); fs.writeFileSync(f, await grab(+t)); console.log('wrote', f); }
} else if (still !== undefined) {
  fs.writeFileSync(out, await grab(+still)); console.log('wrote', out);
} else {
  const n = Math.round(dur * fps);
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'medium', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const buf = await grab(i / fps);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % fps === 0) process.stderr.write(`\r${scene.split('/').pop()} ${i}/${n} frames  ${((Date.now() - t0) / 1000 / (i + 1)).toFixed(2)} s/frame `);
  }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
  console.log(`\nwrote ${out} (${n} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
await browser.close(); server.close();
