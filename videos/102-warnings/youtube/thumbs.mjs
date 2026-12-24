// 1280x720 thumbnails from real photos, cropped and shaded only. node thumbs.mjs
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(new URL(import.meta.url).pathname), b = f => fs.readFileSync(f).toString('base64');
const F = here + '/../../../.claude/skills/3d-history-explainer/assets/fonts/oswald-latin-700-normal.woff';
const im = n => `data:image/jpeg;base64,${b(`${here}/art/${n}.jpg`)}`;
const css = `@font-face{font-family:O;src:url(data:font/woff;base64,${b(F)})}*{margin:0;box-sizing:border-box}body{width:1280px;height:720px;overflow:hidden;background:#000;font-family:O;position:relative}
.t{position:absolute;line-height:1.08;color:#fff;-webkit-text-stroke:14px #05080c;paint-order:stroke fill;text-transform:uppercase;white-space:nowrap}
.r{background:#d3261c;-webkit-text-stroke:0;padding:0 24px 8px}.f{position:absolute;inset:0}`;
const pic = (n, x, y, w, f = 'contrast(1.12) saturate(1.1)') => `<img style="position:absolute;left:${x}px;top:${y}px;width:${w}px;filter:${f}" src="${im(n)}">`;
// two separate photos with a white bar between them; m = where the bar crosses the middle
const split = (l, r, m = 640) => `<div class="f" style="clip-path:polygon(0 0,${m + 48}px 0,${m - 62}px 100%,0 100%)">${l}</div><div class="f" style="background:#fff;clip-path:polygon(${m + 48}px 0,${m + 62}px 0,${m - 48}px 100%,${m - 62}px 100%)"></div><div class="f" style="clip-path:polygon(${m + 62}px 0,100% 0,100% 100%,${m - 48}px 100%)">${r}</div>`;
const shade = (a = .85, h = 46) => `<div class="f" style="background:linear-gradient(0deg,rgba(0,0,0,${a}) 10%,transparent ${h}%)"></div>`;
// the seal on the lectern stays under the dark foot; the rifle never points at the other photo
const speech = (x) => pic('photo-speech', x, -100, 2000), foot = `<div class="f" style="background:linear-gradient(0deg,#000 17%,rgba(0,0,0,.5) 30%,transparent 46%)"></div>`;
const T = {
  'thumbnail-1-zero-heard': split(speech(-430), pic('photo-sniper', 490, -40, 1190), 600) + foot +
    `<div class="t" style="left:36px;top:482px;font-size:124px">102 warnings</div><div class="t r" style="left:806px;top:488px;font-size:110px;line-height:1.1">0 heard</div>`,
  'thumbnail-2-open-roof': split(pic('photo-roof', 0, -20, 790, 'contrast(1.18) saturate(1.15)'), speech(270), 690) + foot +
    `<div class="t" style="left:36px;top:480px;font-size:132px">who left it</div><div class="t r" style="left:700px;top:486px;font-size:120px;line-height:1.1">open?</div>`,
  'thumbnail-3-the-roof': pic('photo-roof', 0, -270, 1280, 'contrast(1.2) saturate(1.2)') + `<div class="f" style="background:linear-gradient(0deg,rgba(0,0,0,.72) 12%,transparent 60%)"></div>
    <div class="t" style="left:40px;top:372px;font-size:158px">102 warnings</div><div class="t r" style="left:36px;top:552px;font-size:126px;line-height:1.08">0 heard</div>`,
  'thumbnail-4-watcher': pic('photo-sniper', -190, -55, 1480) + `<div class="f" style="background:linear-gradient(270deg,rgba(0,0,0,.94) 22%,rgba(0,0,0,.75) 42%,transparent 66%)"></div>` +
    `<div class="t" style="left:700px;top:72px;font-size:260px">102</div><div class="t" style="left:706px;top:340px;font-size:118px">warnings</div><div class="t r" style="left:704px;top:494px;font-size:88px;line-height:1.1">wrong room</div>`,
};
const br = await chromium.launch(), shot = async (h, w, ht, o) => { const p = await br.newPage({ viewport: { width: w, height: ht } }); await p.setContent(h); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); await p.screenshot(o); await p.close(); };
for (const [n, h] of Object.entries(T)) await shot(`<style>${css}</style>${h}`, 1280, 720, { path: `${here}/${n}.jpg`, type: 'jpeg', quality: 92 });
const s = (u, w) => `<div style="position:relative"><img src="${u}" style="width:${w}px;display:block">${w === 246 ? '<span style="position:absolute;right:4px;bottom:4px;background:#000c;color:#fff;font-size:13px;padding:2px 4px">12:21</span>' : ''}</div>`;
const I = Object.keys(T).map(n => [n.split('-')[1], `data:image/jpeg;base64,${b(`${here}/${n}.jpg`)}`]), row = w => `<div style="display:flex;gap:12px;margin-top:10px">${I.map(([, u]) => s(u, w)).join('')}</div>`;
await shot(`<body style="margin:16px;font:20px sans-serif;background:#fff"><div style="display:grid;grid-template-columns:800px 800px;gap:14px">${I.map(([l, u]) => `<div>${l}${s(u, 800)}</div>`).join('')}</div><div style="margin-top:14px">At phone size</div>${row(246)}${row(120)}`, 1646, 1000, { path: `${here}/thumbnails-preview.png`, fullPage: true });
await br.close();
