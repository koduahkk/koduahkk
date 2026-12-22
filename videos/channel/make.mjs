// Pages Withheld: profile picture (800x800) and banner (2560x1440). node make.mjs <oswald-500.woff> <oswald-700.woff>
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(new URL(import.meta.url).pathname), b64 = f => fs.readFileSync(f).toString('base64');
const [f5, f7] = process.argv.slice(2);
const css = `@font-face{font-family:O;font-weight:500;src:url(data:font/woff;base64,${b64(f5)})}@font-face{font-family:O;font-weight:700;src:url(data:font/woff;base64,${b64(f7)})}*{margin:0;box-sizing:border-box}body{font-family:O;background:#05080c;overflow:hidden}svg{display:block}`;
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
// one typed page, w x h, with blacked-out lines
function page(w, h, n, stamp) {
  let o = `<rect width="${w}" height="${h}" fill="#f3efe2" stroke="#0a0a0a" stroke-width="${w * .012}"/>`; const m = w * .1, st = (h - m * 2) / n;
  for (let i = 0; i < n; i++) {
    let x = m; const y = m + i * st, end = w - m - (i % 4 == 3 ? w * .3 : rnd() * w * .1);
    while (x < end) { const l = Math.min(end - x, w * (.12 + rnd() * .35)), k = rnd() < .62;
      o += k ? `<rect x="${x}" y="${y}" width="${l}" height="${st * .68}" fill="#0b0b0c"/>` : `<rect x="${x}" y="${y + st * .26}" width="${l}" height="${st * .14}" fill="#8d8878"/>`; x += l + w * .025; } }
  if (stamp) o += `<g transform="translate(${w / 2} ${h * .55}) rotate(-12)"><rect x="${-w * .4}" y="${-w * .1}" width="${w * .8}" height="${w * .2}" fill="#f3efe2" stroke="#d3261c" stroke-width="${w * .018}"/><text text-anchor="middle" y="${w * .062}" font-size="${w * .17}" font-weight="700" fill="#d3261c" letter-spacing="${w * .006}">WITHHELD</text></g>`;
  return o; }
const avatar = `<svg width="800" height="800" viewBox="0 0 800 800"><defs><radialGradient id="g"><stop offset="0" stop-color="#1d4a5c"/><stop offset="1" stop-color="#071018"/></radialGradient></defs><rect width="800" height="800" fill="url(#g)"/>
<g transform="translate(400 400) rotate(-6) scale(1.2)"><path d="M-190 -262H112L190 -184V262H-190Z" fill="#f3efe2" stroke="#050505" stroke-width="14" stroke-linejoin="round"/><path d="M112 -262V-184H190Z" fill="#b9b39f" stroke="#050505" stroke-width="12" stroke-linejoin="round"/>
<rect x="-142" y="-206" width="200" height="58" fill="#0b0b0c"/><rect x="-142" y="-112" width="284" height="58" fill="#0b0b0c"/><rect x="-142" y="76" width="284" height="58" fill="#0b0b0c"/><rect x="-142" y="168" width="176" height="58" fill="#0b0b0c"/>
<rect x="-236" y="-26" width="472" height="78" fill="#d3261c" stroke="#050505" stroke-width="10"/></g></svg>`;
const cy = 720;
const banner = `<div style="position:relative;width:2560px;height:1440px;background:#020305"><img src="data:image/png;base64,${b64(here + '/wreck.png')}" style="position:absolute;left:1500px;top:330px;width:1280px;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 30%),linear-gradient(transparent 0,#000 15%,#000 78%,transparent 98%);-webkit-mask-composite:source-in">
<svg width="2560" height="1440" style="position:absolute;left:0;top:0"><g transform="translate(-60 470) rotate(-9)">${page(440, 600, 15)}</g><g transform="translate(70 500) rotate(5)">${page(400, 540, 13, true)}</g>
<text x="560" y="${cy + 22}" font-size="172" font-weight="700" fill="#fff" letter-spacing="2">PAGES</text><g transform="translate(1042 ${cy - 141})"><rect width="700" height="184" fill="#d3261c"/><text x="350" y="149" text-anchor="middle" font-size="156" font-weight="700" fill="#fff" letter-spacing="3">WITHHELD</text></g>
<text x="563" y="${cy + 124}" font-size="50" font-weight="500" fill="#ff5a4a" letter-spacing="1.5">TRUE STORIES THEY TRIED TO BLACK OUT</text></svg></div>`;
const b = await chromium.launch();
for (const [n, w, h, html] of [['profile', 800, 800, avatar], ['banner', 2560, 1440, banner]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } }); await p.setContent(`<style>${css}</style>${html}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.screenshot({ path: `${here}/${n}.png` }); }
await b.close();
