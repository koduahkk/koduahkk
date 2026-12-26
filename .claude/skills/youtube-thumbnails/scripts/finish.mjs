// From a picture of stage.py to a finished thumbnail: words BEHIND the subject, glow, colour, marks. Used from a film's thumbs.mjs:
//   import { thumbs } from '<skill>/scripts/finish.mjs'
//   await thumbs(OUTDIR, { '1-trail': { pic: 'out/trail.png', mask: 'out/trail_mask.png', words: [...], marks: [...], look: {...} } })
// Everything is measured on a 1280 x 720 sheet and written at 1920 x 1080, under 2 MB.
//   words: { t, x, y (middle of the words), size, font: 'inter'|'jost'|'archivo', color, glow (px), behind: true, track (em), rot, tilt3d, redact: 'part to black out' }
//   marks: { ring: [x, y, r], color } | { arrow: [x1, y1, x2, y2], bend, color, w } | { bar: [x, y, w, h] }
//   look:  { bright, contrast, sat, bloom (0-1), vignette (0-1), dark: [[x, y, radius, strength]] (calms a corner), light: [[x, y, r, colour, strength]], crop: [x, y, zoom] }
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(new URL(import.meta.url).pathname), b64 = f => fs.readFileSync(f).toString('base64'), font = f => `url(data:font/${f.endsWith('otf') ? 'otf' : 'woff2'};base64,${b64(`${here}/../assets/fonts/${f}`)})`;
const CSS = `@font-face{font-family:inter;src:${font('Inter-Bold.otf')}}@font-face{font-family:jost;src:${font('jost-latin-700-normal.woff2')}}@font-face{font-family:archivo;src:${font('archivo-black-latin-400-normal.woff2')}}
*{margin:0;box-sizing:border-box}body{width:1280px;height:720px;overflow:hidden;background:#000;position:relative}.f{position:absolute;inset:0;width:1280px;height:720px}.w{position:absolute;white-space:nowrap;line-height:1;font-variant-ligatures:none}`;
const png = f => `data:image/png;base64,${b64(f)}`;

function word(w) {
  const c = w.color || '#fff', g = w.glow ?? 18, sh = g ? `text-shadow:0 0 ${g * .4}px ${c}88,0 0 ${g}px ${c}66,0 0 ${g * 2.6}px ${c}44;` : '';
  const t = w.redact ? w.t.replace(w.redact, `<span style="background:#000;color:#000;text-shadow:none;box-shadow:0 0 0 2px #000;padding:0 .08em">${w.redact}</span>`) : w.t;
  return `<div class="w" style="left:${w.x}px;top:${w.y}px;transform:translate(-50%,-50%) ${w.tilt3d ? `perspective(900px) rotateY(${w.tilt3d}deg)` : ''} rotate(${w.rot || 0}deg);font:${w.size}px ${w.font || 'inter'};letter-spacing:${w.track ?? -.02}em;color:${c};${sh}">${t}</div>`;
}
function mark(m) {
  const c = m.color || '#ff2a1f', glow = `filter:drop-shadow(0 0 10px ${c}aa)`;
  if (m.ring) { const [x, y, r] = m.ring; return `<svg class="f" style="${glow}" viewBox="0 0 1280 720"><path d="M ${x - r * .92} ${y - r * .3} C ${x - r * .7} ${y - r * 1.15}, ${x + r * .75} ${y - r * 1.2}, ${x + r} ${y - r * .1} C ${x + r * 1.1} ${y + r * .9}, ${x - r * .55} ${y + r * 1.25}, ${x - r * .96} ${y + r * .25} C ${x - r * 1.12} ${y - r * .35}, ${x - r * .5} ${y - r * 1.02}, ${x + r * .1} ${y - r * 1.08}" fill="none" stroke="${c}" stroke-width="${m.w || 9}" stroke-linecap="round"/></svg>`; }
  if (m.arrow) {
    const [x1, y1, x2, y2] = m.arrow, k = m.bend ?? .3, mx = (x1 + x2) / 2 - (y2 - y1) * k, my = (y1 + y2) / 2 + (x2 - x1) * k, a = Math.atan2(y2 - my, x2 - mx), h = m.head || 44, p = s => `${x2 - h * Math.cos(a + s)} ${y2 - h * Math.sin(a + s)}`;
    return `<svg class="f" style="${glow}" viewBox="0 0 1280 720"><path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2} M ${p(.55)} L ${x2} ${y2} L ${p(-.55)}" fill="none" stroke="${c}" stroke-width="${m.w || 15}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  if (m.bar) { const [x, y, w, h] = m.bar; return `<div class="f" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;inset:auto;background:#000;transform:rotate(${m.rot || 0}deg)"></div>`; }
  return '';
}
function page(d, T) {
  const L = T.look || {}, z = L.crop || [640, 360, 1], P = png(path.resolve(d, T.pic)), K = T.mask && fs.existsSync(path.resolve(d, T.mask)) ? png(path.resolve(d, T.mask)) : null, move = `transform-origin:${z[0]}px ${z[1]}px;transform:scale(${z[2]}) translate(${(640 - z[0]) / z[2] * (z[2] > 1 ? 1 : 0)}px,${(360 - z[1]) / z[2] * (z[2] > 1 ? 1 : 0)}px);`;
  const tone = `filter:brightness(${L.bright ?? 1.05}) contrast(${L.contrast ?? 1.12}) saturate(${L.sat ?? 1.12});`, W = T.words || [], pic = x => `<img class="f" style="${move}${tone}${x}" src="${P}">`;
  return `<style>${CSS}</style>${pic('')}${(L.dark || []).map(([x, y, r, s]) => `<div class="f" style="background:radial-gradient(circle ${r}px at ${x}px ${y}px,rgba(0,0,0,${s}),transparent)"></div>`).join('')}
  ${W.filter(w => w.behind).map(word).join('')}${K && W.some(w => w.behind) ? `<div class="f" style="${move}-webkit-mask:url(${K}) 0 0/1280px 720px"><img class="f" style="${tone}" src="${P}"></div>` : ''}
  ${(L.light || []).map(([x, y, r, c, s]) => `<div class="f" style="mix-blend-mode:screen;opacity:${s};background:radial-gradient(circle ${r}px at ${x}px ${y}px,${c},transparent)"></div>`).join('')}
  ${L.bloom ? `<img class="f" style="${move}mix-blend-mode:screen;opacity:${L.bloom};filter:brightness(.9) contrast(2.2) saturate(1.8) blur(16px)" src="${P}">` : ''}
  <div class="f" style="background:radial-gradient(ellipse 78% 82% at 50% 50%,transparent 55%,rgba(0,0,0,${L.vignette ?? .55}))"></div>${W.filter(w => !w.behind).map(word).join('')}${(T.marks || []).map(mark).join('')}`;
}
export async function thumbs(out, T, d = out) {
  fs.mkdirSync(out, { recursive: true }); const br = await chromium.launch(), only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
  for (const [n, t] of Object.entries(T)) {
    if (only && !only.some(o => n.includes(o))) continue;
    const p = await br.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 }); await p.setContent(page(d, t)); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
    let q = 94; do { await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: q }); q -= 6; } while (fs.statSync(`${out}/${n}.jpg`).size > 1.95e6 && q > 50);
    fs.writeFileSync(`${out}/${n}.json`, JSON.stringify({ words: (t.words || []).map(w => w.t), title: t.title || '' })); await p.close(); console.log('wrote', `${out}/${n}.jpg`);
  }
  await br.close();
}
