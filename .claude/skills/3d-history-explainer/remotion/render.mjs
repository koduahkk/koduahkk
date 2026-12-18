#!/usr/bin/env node
// Render made-in-code objects to transparent PNG sequences (and the demo reel to MP4) with Remotion.
// usage: node render.mjs [ids...] [--out DIR] [--frames N] [--reel reel.mp4]
//   ids default to all objects; each goes to DIR/<id>/0000.png ... (RGBA), ready for collage.py sprite layers
//   (`"frames": "DIR/<id>/*.png", "frame_fps": 30`) or found.cards / textures in a 3D scene.
// Uses the machine's own headless Chrome (Remotion's browser download host is usually blocked here).
import { bundle } from '@remotion/bundler';
import { renderFrames, renderMedia, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const skip = new Set(['--out', '--frames', '--reel'].flatMap((k) => (args.includes(k) ? [args[args.indexOf(k) + 1]] : [])));
const ALL = ['limo', 'touring', 'truck', 'pram', 'mine', 'banner', 'van', 'lamp'];
const ids = args.filter((a) => !a.startsWith('--') && !skip.has(a));
const out = path.resolve(opt('--out', 'out'));
const browserExecutable = process.env.REMOTION_CHROME ||
  ['/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell']
    .find((p) => fs.existsSync(p));

const serveUrl = await bundle({ entryPoint: path.join(HERE, 'src', 'index.ts') });
for (const id of ids.length ? ids : (args.includes('--reel') ? [] : ALL)) {
  const composition = await selectComposition({ serveUrl, id, browserExecutable });
  const n = Math.min(composition.durationInFrames, Number(opt('--frames', composition.durationInFrames)));
  const dir = path.join(out, id);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  await renderFrames({ composition, serveUrl, outputDir: dir, imageFormat: 'png', browserExecutable,
    frameRange: [0, n - 1], onStart: () => {}, onFrameUpdate: () => {},
    imageSequencePattern: '[frame].[ext]' });
  console.log(`${id}: ${n} frames -> ${dir} (${composition.width}x${composition.height}, RGBA)`);
}
if (args.includes('--reel')) {
  const composition = await selectComposition({ serveUrl, id: 'reel', browserExecutable });
  await renderMedia({ composition, serveUrl, codec: 'h264', outputLocation: path.resolve(opt('--reel')), browserExecutable });
  console.log('reel ->', opt('--reel'));
}
