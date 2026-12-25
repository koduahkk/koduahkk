#!/usr/bin/env python3
"""Light and colour of a whole film (single scenes: lib/light.js and render.mjs --light). Guide: references/light.md

  light.py list [mood]                         the light set-ups, what they say, where the light comes from
  light.py plan plan.json                      which light each part of the directing plan can use; places where the change is too small or too hard
  light.py film film.mp4 [-o strip.jpg]        finds the cuts, measures every shot, draws the colour strip of the film and says what is wrong
  light.py film a.jpg b.jpg … [-o strip.jpg]   the same for stills in the order of the film
"""
import argparse, json, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(HERE, '..', 'engine', 'assets')
L = {k: v for k, v in json.load(open(os.path.join(A, 'lights.json'))).items() if k != '_'}; M = json.load(open(os.path.join(A, 'moods.json')))
font = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf', s)


def fits(mood): return [k for k, v in L.items() if mood in v['moods']]


def lab(rgb):
    c = np.asarray(rgb, float) / 255; c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92) @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]]) / [.9505, 1, 1.089]
    f = np.where(c > .008856, np.cbrt(c), 7.787 * c + 16 / 116); return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def measure(im):
    a = np.asarray(im.convert('RGB').resize((160, 90)), float); g = a @ [.2126, .7152, .0722] / 255; q = lab(a).reshape(-1, 3); mx, mn = a.max(2), a.min(2)
    rng = np.random.default_rng(1); C = q[rng.choice(len(q), 5, replace=False)]                                    # the five main colours
    for _ in range(12): n = ((q[:, None] - C) ** 2).sum(2).argmin(1); C = np.array([q[n == i].mean(0) if (n == i).any() else C[i] for i in range(5)])
    px = a.reshape(-1, 3); main = sorted([(float((n == i).mean()), px[n == i].mean(0)) for i in range(5) if (n == i).any()], key=lambda c: c[1].sum())
    return dict(mean=float(g.mean()), black=float((g < .045).mean()), white=float((g > .955).mean()), sat=float(np.where(mx > 30, (mx - mn) / np.maximum(mx, 1), 0).mean()), warm=float(q[:, 2].mean()), range=float(np.percentile(g, 96) - np.percentile(g, 4)), lab=q.mean(0), main=main)


def film(files, out):
    shots = []
    if len(files) == 1 and files[0].lower().endswith(('.mp4', '.mov', '.webm')):
        r = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', files[0], '-vf', 'fps=8,scale=160:90', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout; F = np.frombuffer(r, np.uint8).reshape(-1, 90, 160, 3); d = np.abs(F[1:].astype(int) - F[:-1]).mean((1, 2, 3)); near = np.array([np.median(d[max(0, i - 6):i + 7]) for i in range(len(d))])
        cuts = [0]; [cuts.append(int(i) + 1) for i in np.flatnonzero((d > 13) & (d > near * 4)) if i + 1 - cuts[-1] >= 6]; ends = cuts[1:] + [len(F)]
        for a, b in zip(cuts, ends): shots.append((a / 8, (b - a) / 8, Image.fromarray(F[(a + b) // 2]), abs(float(F[a].mean()) - float(F[b - 1].mean())) / 255))
    else: shots = [(i, 1, Image.open(f).convert('RGB'), 0) for i, f in enumerate(files)]
    S = [dict(at=a, dur=d, im=im, drift=dr, **measure(im)) for a, d, im, dr in shots]; notes = []; name = lambda s: f"{int(s['at'] // 60)}:{s['at'] % 60:04.1f}" if len(files) == 1 else f"picture {s['at'] + 1}"
    for i, s in enumerate(S):
        n = []
        if s['mean'] < .08: n.append('very dark: phones show little')
        if s['black'] > .5: n.append(f"{s['black']:.0%} black")
        if s['white'] > .1: n.append(f"{s['white']:.0%} burnt out")
        if s['sat'] > .62: n.append('colours too strong')
        if s['range'] < .3: n.append('flat')
        if i and s['mean'] - S[i - 1]['mean'] > .4 and S[i - 1]['dur'] > .8: n.append('a hard jump from dark to bright: keep it only if it should hurt')
        notes += [f"{name(s)}  {q}" for q in n]
    run = 0
    for i in range(1, len(S)):                                                                                   # the eye needs a change now and then
        run = run + S[i]['dur'] if np.linalg.norm(S[i]['lab'] - S[i - 1]['lab']) < 9 else 0
        if run > 75: notes.append(f"{name(S[i])}  the same light and colour for {run:.0f} s: change the hour, the place or the size"); run = 0
    me = np.array([s['mean'] for s in S]); sa = np.array([s['sat'] for s in S]); wa = np.array([s['warm'] for s in S]); w = np.array([s['dur'] for s in S])
    if len(S) > 7:
        if np.ptp(np.percentile(me, [10, 90])) < .12: notes.append('film  the whole film has one brightness: let the most important part be the darkest or the brightest')
        if np.ptp(np.percentile(wa, [10, 90])) < 8: notes.append('film  the whole film is equally warm: danger colder, safety warmer')
    tot = w.sum(); W = 1800; im = Image.new('RGB', (W, 470), '#14161a'); d = ImageDraw.Draw(im); x = 0.0
    for s in S:
        x1 = x + W * s['dur'] / tot; a, b = int(x), max(int(x) + 1, int(x1)); th = s['im'].resize((178, 100)); 
        if b - a > 8: q = th.crop((max(0, 89 - (b - a) // 2), 0, min(178, 89 + (b - a) // 2 + 1), 100)).resize((b - a, 100)); im.paste(q, (a, 0))
        y = 104.0
        for share, c in reversed(s['main']): y1 = y + 196 * share; d.rectangle([a, y, b - (b - a > 6), y1], fill=tuple(int(v) for v in c)); y = y1
        d.rectangle([a, 400 - 90 * s['mean'], b - (b - a > 6), 400], fill='#d9d4c4'); wv = max(-1, min(1, s['warm'] / 35)); d.rectangle([a, min(425, 425 - 20 * wv), b - (b - a > 6), max(425, 425 - 20 * wv)], fill='#e0943c' if wv > 0 else '#5c8fd6'); x = x1
    d.text((8, 448), 'pictures · main colours · brightness · warm (up) and cold (down)', font=font(16), fill='#a9a594'); im.save(out, quality=92)
    print(f"{len(S)} shots, brightness {me.min():.2f}-{me.max():.2f}, colour {np.average(sa, weights=w):.2f}, warm {wa.min():.0f}…{wa.max():.0f}"); seen = {}; [seen.setdefault(n.split('  ', 1)[1].split('% ')[-1], []).append(n) for n in notes]; [print('  ' + (v[0] if len(v) == 1 else f"{len(v)}x {k}: " + ', '.join(q.split('  ')[0] for q in v[:12]) + (' …' if len(v) > 12 else ''))) for k, v in seen.items()]; print('wrote', out); print('colours of the film: good' if not notes else f'{len(notes)} things to look at'); return 1 if notes else 0


def plan(p):
    P = json.load(open(p)); parts = P.get('parts') or P.get('beats') or []; last = None; n = 0
    for q in parts:
        m = q.get('mood')
        if not m: continue
        if m not in M: print(f"  {q.get('name') or f"part {q.get('n', '?')}"}: no mood '{m}'"); n += 1; continue
        a = M[m]; print(f"{str(q.get('name') or f"part {q.get('n', '?')}")[:26]:26s} {m:12s} {a['light'][:52]:52s} -> {', '.join(fits(m)) or 'graphic only'}")
        if last and last[0] != m and abs(M[last[0]]['warm'] - a['warm']) < .15 and abs(M[last[0]]['bright'] - a['bright']) < .12: print(f"    from {last[0]} to {m} nobody sees a difference: make one warmer, darker or emptier"); n += 1
        last = (m,)
    print('plan: good' if not n else f'{n} things to look at'); return 1 if n else 0


if __name__ == '__main__':
    P = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); S = P.add_subparsers(dest='c', required=True); q = S.add_parser('list'); q.add_argument('mood', nargs='?'); q = S.add_parser('plan'); q.add_argument('file'); q = S.add_parser('film'); q.add_argument('files', nargs='+'); q.add_argument('-o', default='strip.jpg'); a = P.parse_args()
    if a.c == 'list':
        for k, v in L.items():
            if not a.mood or a.mood in v['moods']: print(f"{k:14s} {'room   ' if v['in'] == 'room' else 'outside'} {v['say'][:42]:42s} {v['from'][:62]:62s} face {v['face']}")
    elif a.c == 'plan': sys.exit(plan(a.file))
    else: sys.exit(film(a.files, a.o))
