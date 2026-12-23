// 1280x720 thumbnails. art/: film frames, and crash* from scenes/thumb_crash.js. node thumbs.mjs
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(new URL(import.meta.url).pathname), b = f => fs.readFileSync(f).toString('base64');
const F = here + '/../../../.claude/skills/3d-history-explainer/assets/fonts/oswald-latin-700-normal.woff';
const im = n => `data:image/jpeg;base64,${b(`${here}/art/${n}.jpg`)}`;
const css = `@font-face{font-family:O;src:url(data:font/woff;base64,${b(F)})}*{margin:0;box-sizing:border-box}body{width:1280px;height:720px;overflow:hidden;background:#000;font-family:O;position:relative}
.bg{position:absolute;inset:0;width:1280px;height:720px;filter:saturate(1.2) contrast(1.06) brightness(1.08)}
.t{position:absolute;line-height:1.08;color:#fff;-webkit-text-stroke:14px #05080c;paint-order:stroke fill;text-transform:uppercase;white-space:nowrap}
.r{background:#d3261c;-webkit-text-stroke:0;padding:0 24px 8px}`;
const line = (y, x, w, h = 26) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#0b0b0c"/>`;
let sd = 5; const rn = () => (sd = sd * 16807 % 2147483647) / 2147483647;
const tear = () => { let d = 'M-20 -20H535'; for (let y = 14; y < 740; y += 26) d += `L${516 - y * .035 + (rn() - .5) * 34} ${y}`; return d + 'L470 750H-20Z'; };
const T = {
  'thumbnail-1-is-it-him': `<img class="bg" src="${im('pacer')}"><div style="position:absolute;left:908px;top:164px;width:30px;height:32px;border-radius:50%;background:#000"></div>
<div class="t" style="left:44px;top:82px;font-size:210px;color:#0b0b0c;-webkit-text-stroke:0">is it</div><div class="t r" style="left:40px;top:340px;font-size:210px">him?</div>`,
  'thumbnail-2-capture-or-kill': `<img class="bg" style="filter:saturate(1.3) contrast(1.15) brightness(1.08)" src="${im('crash2')}">
<div style="position:absolute;inset:0;mix-blend-mode:multiply;background:linear-gradient(180deg,#fff 42%,#a5562f 66%,#3c140e 100%)"></div>
<div style="position:absolute;inset:0;mix-blend-mode:screen;background:radial-gradient(circle at 60% 40%,rgba(255,170,60,.95),rgba(255,90,15,.55) 12%,rgba(190,35,5,.25) 30%,transparent 52%)"></div>
<div class="t" style="left:40px;top:372px;font-size:158px">capture</div><div class="t r" style="left:36px;top:544px;font-size:138px;line-height:1.02">or kill!</div>`,
  'thumbnail-2a-blue-night': `<img class="bg" style="filter:saturate(1.35) contrast(1.15) brightness(1.5)" src="${im('crash-above')}">
<div style="position:absolute;inset:0;mix-blend-mode:multiply;background:linear-gradient(180deg,#8fc4ff 0%,#7db4ff 50%,#3a62c0 74%,#08164a 100%)"></div>
<div style="position:absolute;inset:0;mix-blend-mode:screen;background:radial-gradient(circle at 32% 16%,rgba(255,170,60,.95),rgba(255,90,15,.5) 11%,rgba(190,35,5,.2) 25%,transparent 42%)"></div>
<div class="t" style="left:36px;top:540px;font-size:128px">capture</div><div class="t r" style="left:548px;top:544px;font-size:116px;line-height:1.1">or kill!</div>`,
  'thumbnail-2b-squad': `<img class="bg" style="filter:saturate(1.2) contrast(1.15) brightness(1.1)" src="${im('crash-squad')}">
<div style="position:absolute;inset:0;mix-blend-mode:multiply;background:linear-gradient(180deg,#fff 30%,#6fc4bc 62%,#0a4642 100%)"></div>
<div style="position:absolute;inset:0;mix-blend-mode:screen;background:radial-gradient(circle at 57% 38%,rgba(255,190,80,.9),rgba(255,110,20,.45) 12%,rgba(160,50,5,.2) 28%,transparent 46%)"></div>
<div class="t" style="left:40px;top:372px;font-size:158px">capture</div><div class="t r" style="left:36px;top:544px;font-size:138px;line-height:1.02">or kill!</div>`,
  'thumbnail-2c-poster': `<img class="bg" style="filter:saturate(1.1) contrast(1.05)" src="${im('crash-poster')}">
<div class="t" style="left:36px;top:548px;font-size:134px;-webkit-text-stroke:0">capture</div><div class="t r" style="left:560px;top:554px;font-size:120px;line-height:1.1">or kill!</div>`,
  // real photos, cropped and shaded only: White House (Pete Souza, 1 May 2011) and CIA
  'thumbnail-4a-president': `<img style="position:absolute;left:0;top:0;width:1280px;filter:contrast(1.1) saturate(1.08)" src="${im('photo-president')}">
<div style="position:absolute;inset:0;background:linear-gradient(20deg,rgba(0,0,0,.88) 16%,rgba(0,0,0,.35) 40%,transparent 56%)"></div>
<div class="t" style="left:40px;top:392px;font-size:142px">capture</div><div class="t r" style="left:36px;top:544px;font-size:138px;line-height:1.02">or kill!</div>`,
  'thumbnail-4b-house': `<div style="position:absolute;left:0;top:0;width:700px;height:720px;overflow:hidden"><svg width="700" height="720" viewBox="327 296 330 339.4" preserveAspectRatio="xMidYMid slice"><image href="${im('photo-house')}" width="976" height="774" style="filter:contrast(1.25) brightness(.72)"/><path d="M370 350L401 336L511 512L502 517L380 473L362 461L360 440L371 408Z" fill="rgba(255,30,20,.2)" stroke="#ff2a1c" stroke-width="9" stroke-linejoin="round"/></svg></div>
<div style="position:absolute;left:590px;top:0;width:690px;height:720px;clip-path:polygon(110px 0,100% 0,100% 100%,0 100%);background:#fff"></div>
<div style="position:absolute;left:602px;top:0;width:678px;height:720px;overflow:hidden;clip-path:polygon(110px 0,100% 0,100% 100%,0 100%)"><img style="position:absolute;left:-330px;top:0;width:1160px;filter:contrast(1.1) saturate(1.08)" src="${im('photo-president')}"></div>
<div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(0,0,0,.8) 8%,transparent 36%)"></div>
<div class="t" style="left:36px;top:540px;font-size:128px">capture</div><div class="t r" style="left:548px;top:544px;font-size:116px;line-height:1.1">or kill!</div>`,
  'thumbnail-4c-room': `<img style="position:absolute;left:-60px;top:-60px;width:1400px;filter:contrast(1.1) saturate(1.1)" src="${im('photo-room')}">
<div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(0,0,0,.92) 14%,rgba(0,0,0,.3) 34%,transparent 46%)"></div>
<div class="t" style="left:36px;top:548px;font-size:128px">capture</div><div class="t r" style="left:548px;top:552px;font-size:116px;line-height:1.1">or kill!</div>`,
  // real training photos from DVIDS (US military, public domain)
  'thumbnail-4d-blackhawk': `<img style="position:absolute;left:0;top:-133px;width:1280px;filter:contrast(1.1) saturate(1.15)" src="${im('photo-blackhawk')}">
<div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(0,0,0,.55) 4%,transparent 30%)"></div>
<div class="t" style="left:36px;top:556px;font-size:122px">capture</div><div class="t r" style="left:606px;top:560px;font-size:108px;line-height:1.1">or kill!</div>`,
  'thumbnail-4e-soldier-president': `<div style="position:absolute;left:0;top:0;width:705px;height:720px;overflow:hidden"><img style="position:absolute;left:-150px;top:0;width:1080px;filter:contrast(1.15)" src="${im('photo-nightvision')}"></div>
<div style="position:absolute;left:590px;top:0;width:690px;height:720px;clip-path:polygon(110px 0,100% 0,100% 100%,0 100%);background:#fff"></div>
<div style="position:absolute;left:602px;top:0;width:678px;height:720px;overflow:hidden;clip-path:polygon(110px 0,100% 0,100% 100%,0 100%)"><img style="position:absolute;left:-330px;top:0;width:1160px;filter:contrast(1.1) saturate(1.08)" src="${im('photo-president')}"></div>
<div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(0,0,0,.8) 8%,transparent 36%)"></div>
<div class="t" style="left:36px;top:540px;font-size:128px">capture</div><div class="t r" style="left:548px;top:544px;font-size:116px;line-height:1.1">or kill!</div>`,
  'thumbnail-4f-soldier-house': `<div style="position:absolute;right:0;top:0;width:700px;height:720px;overflow:hidden"><svg width="700" height="720" viewBox="288 296 330 339.4"><image href="${im('photo-house')}" width="976" height="774" style="filter:contrast(1.25) brightness(.72)"/><path d="M370 350L401 336L511 512L502 517L380 473L362 461L360 440L371 408Z" fill="rgba(255,30,20,.2)" stroke="#ff2a1c" stroke-width="9" stroke-linejoin="round"/></svg></div>
<div style="position:absolute;left:0;top:0;width:702px;height:720px;clip-path:polygon(0 0,100% 0,592px 100%,0 100%);background:#fff"></div>
<div style="position:absolute;left:0;top:0;width:690px;height:720px;overflow:hidden;clip-path:polygon(0 0,100% 0,580px 100%,0 100%)"><img style="position:absolute;left:-150px;top:0;width:1080px;filter:contrast(1.15)" src="${im('photo-nightvision')}"></div>
<div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(0,0,0,.8) 8%,transparent 36%)"></div>
<div class="t" style="left:36px;top:540px;font-size:128px">capture</div><div class="t r" style="left:548px;top:544px;font-size:116px;line-height:1.1">or kill!</div>`,
  'thumbnail-3-redacted': `<img class="bg" style="left:150px;filter:saturate(.8) brightness(.86) contrast(1.1)" src="${im('green')}"><div style="position:absolute;left:938px;top:302px;width:52px;height:34px;border-radius:50%;background:#000"></div><div style="position:absolute;inset:0;background:radial-gradient(circle at 68% 48%,transparent 34%,rgba(0,14,4,.82) 74%)"></div>
<svg style="position:absolute;left:0;top:0;filter:drop-shadow(10px 6px 0 rgba(0,0,0,.55))" width="1280" height="720"><path d="${tear()}" fill="#f3efe2" stroke="#050505" stroke-width="8" stroke-linejoin="round"/>
<g transform="rotate(-3 240 360)">${line(52, 40, 400)}${line(100, 40, 250)}${line(612, 40, 390)}${line(660, 40, 230)}</g></svg>
<div style="position:absolute;left:36px;top:150px;transform:rotate(-3deg);transform-origin:0 50%"><div class="t" style="position:static;font-size:130px;line-height:1.14;color:#0b0b0c;-webkit-text-stroke:0">They<br>found</div><div style="width:404px;height:112px;background:#d3261c;margin-top:14px"></div></div>` };
const br = await chromium.launch(), shot = async (h, w, ht, o) => { const p = await br.newPage({ viewport: { width: w, height: ht } }); await p.setContent(h); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); await p.screenshot(o); await p.close(); };
for (const [n, h] of Object.entries(T)) await shot(`<style>${css}</style>${h}`, 1280, 720, { path: `${here}/${n}.jpg`, type: 'jpeg', quality: 92 });
// preview sheets: large, and at phone size with the length label YouTube adds
const s = (u, w) => `<div style="position:relative"><img src="${u}" style="width:${w}px;display:block">${w > 200 && w < 300 ? '<span style="position:absolute;right:4px;bottom:4px;background:#000c;color:#fff;font-size:13px;padding:2px 4px">12:09</span>' : ''}</div>`;
const sheet = async (names, out) => { const I = names.map(n => [n.split('-')[1].toUpperCase(), `data:image/jpeg;base64,${b(`${here}/${n}.jpg`)}`]); const row = w => `<div style="display:flex;gap:12px;margin-top:10px">${I.map(([, u]) => s(u, w)).join('')}</div>`;
  await shot(`<body style="margin:16px;font:20px sans-serif;background:#fff"><div style="display:grid;grid-template-columns:800px 800px;gap:14px">${I.map(([l, u]) => `<div>${l}${s(u, 800)}</div>`).join('')}</div><div style="margin-top:14px">At phone size</div>${row(246)}${row(120)}`, 1646, 1000, { path: `${here}/${out}.png`, fullPage: true }); };
const all = Object.keys(T); await sheet(all.filter(n => /-[123]-/.test(n)), 'thumbnails-preview'); await sheet(all.filter(n => n.includes('-2')), 'thumbnail-2-options');
await sheet(all.filter(n => n.includes('-4')), 'thumbnail-4-real-photos');
await br.close();
