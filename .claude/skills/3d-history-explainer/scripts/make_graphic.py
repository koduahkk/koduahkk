#!/usr/bin/env python3
"""Animated 2D graphics in the 3D-history-explainer house style.

Each subcommand renders an MP4 (1920x1080, H.264) by piping PIL frames to ffmpeg.

  map       dark terrain map (procedural, or --bg satellite image) + red outline drawing on
            + kicker/name label (+ marker, --fill for a translucent red region)
  hex       red hexagon callout (optionally around a photo) with a leader line
  suspects  silhouettes in red-bordered boxes, appearing one by one; one can be lit
  title     chapter card: grey kicker + huge white title on near-black
  grid      hologram blueprint grid background (for compositing 3D renders on)
  steps     numbered plan: heading + red numbered hexagons with captions lighting one by one
            (--items "LAND,ENTER,TARGET" --times 1.5,4.5,8 --heading "OPERATION X"; --only 1 = one big hex)
  chain     clue chain: pink-red flat icons joined by arrows that draw on one by one
            (--nodes "A NAME:person,PHONE:phone,CAR:car,HOUSE:house"; icons: person phone car
             house laptop doc money pin plane)

Examples
  make_graphic.py map --bg sat.jpg --kicker "CITY OF" --name ABBOTTABAD \
      --poly "0.72,0.30 0.80,0.28 0.92,0.45 0.86,0.60 0.74,0.72 0.70,0.55" --marker 0.83,0.50 -o map.mp4
  make_graphic.py hex --img face.jpg --side left -o hex.mp4
  make_graphic.py suspects --n 3 --highlight 2 -o board.mp4
  make_graphic.py title --kicker "CHAPTER 2" --name "THE COURIER" -o ch2.mp4
"""
import argparse, math, os, subprocess, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps, ImageEnhance

W, H = 1920, 1080
RED = (224, 0, 20)
GLOW = (255, 42, 58)
BG = (11, 12, 16)


FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "fonts")


def font(size):
    """House display face: bundled Oswald 700 (condensed bold caps, SIL OFL), then system fallbacks."""
    for f in [os.path.join(FONTS, "oswald-latin-700-normal.woff"), "Inter-Black.ttf", "BebasNeue-Regular.ttf"]:
        try:
            return ImageFont.truetype(f, size)
        except OSError:
            pass
    try:
        path = subprocess.run(["fc-match", "-f", "%{file}", "Inter:style=Black"],
                              capture_output=True, text=True).stdout
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.truetype("DejaVuSans-Bold.ttf", size)


def ease(t):
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def writer(out, fps):
    return subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
         "-r", str(fps), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", out],
        stdin=subprocess.PIPE)


def vignette():
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).ellipse([-W * .15, -H * .25, W * 1.15, H * 1.25], fill=255)
    return m.filter(ImageFilter.GaussianBlur(220))


def texture_bg(seed=1, base=BG, amp=14):
    """Procedural dark 'terrain/concrete' texture when no background image is given."""
    random.seed(seed)
    small = Image.new("L", (W // 16, H // 16))
    small.putdata([random.randint(0, 255) for _ in range(small.width * small.height)])
    big = small.resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(6))
    fine = Image.effect_noise((W, H), 40).filter(ImageFilter.GaussianBlur(1))
    tex = Image.blend(big, fine, 0.35)
    img = Image.new("RGB", (W, H), base)
    lift = ImageOps.colorize(tex, (0, 0, 0), (amp * 3, amp * 3, amp * 3))
    return Image.blend(img, lift, 0.5)


def hillshade(seed=1, size=(int(W * 1.08), int(H * 1.08))):
    """Procedural mountain terrain, hill-shaded and dark: stands in for a satellite map."""
    rs = np.random.RandomState(seed)
    w, h = size
    z = np.zeros((h, w))
    for o in range(7):  # fractal noise: sum of upsampled random grids
        n = 2 ** (o + 2)
        g = Image.fromarray((rs.rand(n * h // w + 2, n + 2) * 255).astype(np.uint8))
        z += np.asarray(g.resize((w, h), Image.BICUBIC), float) / 255 * 0.55 ** o
    z = np.abs(z - z.mean()) ** 1.2  # ridged
    gy, gx = np.gradient(z * 120)
    az, alt = math.radians(315), math.radians(40)
    slope = np.arctan(np.hypot(gx, gy)); aspect = np.arctan2(-gx, gy)
    shade = np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect)
    v = np.clip(shade, 0, 1) * 0.75 + (z / z.max()) * 0.25
    v = (v * 70 + 8).astype(np.uint8)
    img = Image.fromarray(v).convert("RGB")
    return img.filter(ImageFilter.GaussianBlur(0.6))


def dark_map(path):
    img = ImageOps.fit(Image.open(path).convert("RGB"), (int(W * 1.08), int(H * 1.08)))
    img = ImageOps.grayscale(img).convert("RGB")
    img = ImageEnhance.Contrast(img).enhance(1.25)
    return ImageEnhance.Brightness(img).enhance(0.28)


def push(img, t, amount=0.05):
    """Slow push-in: crop shrinking around centre."""
    s = 1 - amount * t
    w, h = img.width * s, img.height * s
    x, y = (img.width - w) / 2, (img.height - h) / 2
    return img.crop((int(x), int(y), int(x + w), int(y + h))).resize((W, H), Image.BICUBIC)


def finish(frame):
    dark = Image.new("RGB", (W, H), (0, 0, 0))
    return Image.composite(frame, dark, vignette_mask)


def glow_layer(draw_fn):
    """Draw shapes on a transparent layer, return (sharp, blurred) RGBA layers."""
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(lay))
    return lay, lay.filter(ImageFilter.GaussianBlur(14))


def partial_path(pts, frac):
    seg = [math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    total, out, acc = sum(seg), [pts[0]], 0
    for i, d in enumerate(seg):
        if acc + d <= frac * total:
            out.append(pts[i + 1]); acc += d
        else:
            r = (frac * total - acc) / d if d else 0
            out.append((pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r,
                        pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r))
            break
    return out


def smooth(pts, n=8):
    """Closed Catmull-Rom so hand-typed polygons look like organic borders."""
    out = []
    for i in range(len(pts)):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % len(pts)], pts[(i + 2) % len(pts)]
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t +
                                    (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t +
                                    (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in (0, 1)))
    return out + [out[0]]


def label(d, x, y, kicker, name, alpha, size=96):
    while size > 40 and ImageDraw.Draw(Image.new("L", (1, 1))).textlength(name, font=font(size)) > W - 200:
        size = int(size * 0.94)  # long names shrink to fit instead of running off the frame
    fk, fn = font(int(size * 0.28)), font(size)
    a = int(255 * alpha)
    half = d.textlength(name, font=fn) / 2
    x = min(max(x, half + 80), W - half - 80)  # keep the label inside the frame
    if kicker:
        d.text((x, y - size * 0.42), kicker, font=fk, fill=(190, 190, 190, a), anchor="mb")
    d.text((x + 3, y + 4), name, font=fn, fill=(0, 0, 0, int(a * .6)), anchor="mt")
    d.text((x, y), name, font=fn, fill=(255, 255, 255, a), anchor="mt")


def render(out, fps, dur, frame_fn):
    p = writer(out, fps)
    n = int(fps * dur)
    for i in range(n):
        p.stdin.write(finish(frame_fn(i / fps, i / max(1, n - 1))).tobytes())
    p.stdin.close(); p.wait()
    print("wrote", out)


# ---------------------------------------------------------------- subcommands
def cmd_map(a):
    base = dark_map(a.bg) if a.bg else hillshade(a.seed)
    poly = [tuple(map(float, p.split(","))) for p in a.poly.split()] if a.poly else \
        [(.70, .32), (.80, .26), (.93, .44), (.86, .60), (.74, .72), (.68, .54)]
    pts = smooth([(x * W, y * H) for x, y in poly])
    lx = sum(p[0] for p in pts) / len(pts)
    ly = min(p[1] for p in pts) - 150
    mk = tuple(float(v) for v in a.marker.split(",")) if a.marker else None

    def fr(t, u):
        img = push(base, u).convert("RGBA")
        frac = ease((t - 0.3) / 1.4)
        def dr(d):
            if frac > 0:
                d.line(partial_path(pts, frac), fill=GLOW + (255,), width=7, joint="curve")
        sharp, blur = glow_layer(dr)
        if a.fill:
            fa = ease((t - 1.5) / 0.6)
            if fa > 0:
                fl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
                ImageDraw.Draw(fl).polygon(pts, fill=RED + (int(110 * fa),))
                img = Image.alpha_composite(img, fl)
        img = Image.alpha_composite(Image.alpha_composite(img, blur), blur)
        img = Image.alpha_composite(img, sharp)
        txt = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(txt)
        al = ease((t - 1.2) / 0.6)
        label(d, lx, ly + 20 * (1 - al), a.kicker, a.name, al)
        if mk:
            r = 22 * ease((t - 1.6) / 0.4)
            if r > 0:
                cx, cy = mk[0] * W, mk[1] * H
                d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255, 255))
                d.ellipse([cx - r * .45, cy - r * .45, cx + r * .45, cy + r * .45], fill=RED + (255,))
        return Image.alpha_composite(img, txt).convert("RGB")
    render(a.o, a.fps, a.dur, fr)


def hexagon(cx, cy, r, rot=30):
    return [(cx + r * math.cos(math.radians(rot + 60 * k)), cy + r * math.sin(math.radians(rot + 60 * k)))
            for k in range(6)]


def cmd_hex(a):
    base = texture_bg(7, (20, 20, 22), 10)
    cx, cy, R = W * (0.40 if a.side == "left" else 0.60), H / 2, 230
    photo = None
    if a.img:
        photo = ImageOps.fit(Image.open(a.img).convert("RGB"), (2 * R, 2 * R))
        photo = ImageEnhance.Color(photo).enhance(0.6)

    def fr(t, u):
        img = push(base, u, 0.03).convert("RGBA")
        s = ease(t / 0.5)
        r = R * (0.6 + 0.4 * s)
        if photo is not None and s > 0:
            m = Image.new("L", (W, H), 0)
            ImageDraw.Draw(m).polygon(hexagon(cx, cy, r - 10), fill=int(255 * s))
            ph = Image.new("RGBA", (W, H)); ph.paste(photo.resize((int(2 * r), int(2 * r))), (int(cx - r), int(cy - r)))
            img = Image.composite(ph, img, m)
        lead = ease((t - 0.3) / 0.6)
        x0 = 0 if a.side == "left" else W
        xe = cx - r if a.side == "left" else cx + r
        def dr(d):
            if s > 0:
                d.line(hexagon(cx, cy, r) + [hexagon(cx, cy, r)[0]], fill=GLOW + (255,), width=26, joint="curve")
            if lead > 0:
                d.line([(x0, cy), (x0 + (xe - x0) * lead, cy)], fill=GLOW + (255,), width=6)
        sharp, blur = glow_layer(dr)
        img = Image.alpha_composite(Image.alpha_composite(img, blur), sharp)
        if a.name:
            d = ImageDraw.Draw(img); al = ease((t - 0.8) / 0.5)
            tx = cx + r + 60 if a.side == "left" else cx - r - 60
            d.text((tx, cy), a.name, font=font(70), fill=(255, 255, 255, int(255 * al)),
                   anchor="lm" if a.side == "left" else "rm")
        return img.convert("RGB")
    render(a.o, a.fps, a.dur, fr)


def silhouette(d, box, col):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    cx = (x0 + x1) / 2
    d.ellipse([cx - w * .17, y0 + h * .18, cx + w * .17, y0 + h * .52], fill=col)
    d.rounded_rectangle([cx - w * .38, y0 + h * .58, cx + w * .38, y1 + 40], radius=int(w * .2), fill=col)
    d.rectangle([cx - w * .09, y0 + h * .45, cx + w * .09, y0 + h * .62], fill=col)


def cmd_suspects(a):
    base = texture_bg(11, (8, 8, 10), 6)
    n, bw, bh, gap = a.n, 360, 420, 70
    x0 = (W - (n * bw + (n - 1) * gap)) / 2
    y0 = (H - bh) / 2

    def fr(t, u):
        img = push(base, u, 0.03).convert("RGBA")
        for i in range(n):
            al = ease((t - 0.25 * i) / 0.4)
            if al <= 0:
                continue
            bx = x0 + i * (bw + gap)
            box = (bx, y0, bx + bw, y0 + bh)
            card = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(card)
            lit = a.highlight == i + 1 and t > 1.4
            silhouette(d, box, (70, 70, 74, int(255 * al)) if not lit else (150, 150, 158, 255))
            m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).rectangle(box, fill=255)
            card = Image.composite(card, Image.new("RGBA", (W, H), (0, 0, 0, 0)), m)
            img = Image.alpha_composite(img, card)
            def dr(d, box=box, al=al, lit=lit):
                d.rectangle(box, outline=(GLOW if lit else RED) + (int(255 * al),), width=6 if lit else 4)
            sharp, blur = glow_layer(dr)
            img = Image.alpha_composite(img, blur) if lit else img
            img = Image.alpha_composite(img, sharp)
        return img.convert("RGB")
    render(a.o, a.fps, a.dur, fr)


def cmd_title(a):
    base = texture_bg(5, (10, 10, 12), 8)
    def fr(t, u):
        img = push(base, u, 0.04).convert("RGBA")
        txt = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        al = ease((t - 0.2) / 0.7) * (1 - ease((t - (a.dur - 0.6)) / 0.6))
        label(ImageDraw.Draw(txt), W / 2, H / 2 - 40 + 15 * (1 - al), a.kicker, a.name, al, 150)
        return Image.alpha_composite(img, txt).convert("RGB")
    render(a.o, a.fps, a.dur, fr)


def cmd_opener(a):
    """Opening title card (every video starts with one): pure black, a small grey date line above a big bold
    sans-serif title whose fill is brushed metal: white in the middle, falling to grey at both ends. Fades up,
    drifts slightly larger, a faint light sweeps across the letters, fades out. No grain, no vignette."""
    import numpy as np
    title, kick = a.name.upper(), a.kicker.upper()
    S = 2  # supersample for clean edges
    big = ImageFont.truetype(os.path.join(FONTS, "Inter-Bold.otf"), 100 * S)
    w0 = big.getbbox(title)[2]
    big = ImageFont.truetype(os.path.join(FONTS, "Inter-Bold.otf"), int(100 * S * min(1.6, 0.84 * W * S / w0)))
    small = ImageFont.truetype(os.path.join(FONTS, "Inter-Bold.otf"), int(big.size * 0.25))
    bw, bh = big.getbbox(title)[2], big.getbbox(title)[3]
    gap = int(big.size * 0.42)
    tw, th = W * S, H * S
    def layer(t):
        m = Image.new("L", (tw, th), 0); d = ImageDraw.Draw(m)
        y = th // 2 + int(big.size * 0.12)
        d.text((tw // 2, y), title, font=big, fill=255, anchor="ms")
        k = Image.new("L", (tw, th), 0); dk = ImageDraw.Draw(k)
        if kick: dk.text((tw // 2, y - bh * 0.78 - gap), kick, font=small, fill=255, anchor="ms")
        return m, k
    mask, kmask = layer(0)
    xs = (np.arange(tw) - tw / 2) / (bw / 2)
    metal = np.clip(1 - 0.42 * np.abs(xs) ** 1.6, 0.5, 1.0)          # white centre, grey ends
    tm = np.asarray(mask, np.float32) / 255; km = np.asarray(kmask, np.float32) / 255
    def fr(t, u):
        al = ease((t - 0.15) / 0.9) * (1 - ease((t - (a.dur - 0.7)) / 0.7))
        sweep = np.exp(-((xs - (-1.4 + 2.8 * ease((t - 0.4) / 2.2))) / 0.18) ** 2) * 0.35
        lum = np.clip(metal + sweep, 0, 1)[None, :] * tm * 0.96 + km * 0.72
        img = Image.fromarray((np.clip(lum, 0, 1) * 255 * al).astype(np.uint8))
        z = 1 + 0.035 * u                                             # slow push in
        zw, zh = int(tw * z), int(th * z)
        img = img.resize((zw, zh), Image.LANCZOS).crop(((zw - tw) // 2, (zh - th) // 2, (zw - tw) // 2 + tw, (zh - th) // 2 + th))
        return img.resize((W, H), Image.LANCZOS).convert("RGB")
    p = writer(a.o, a.fps); n = int(a.fps * a.dur)
    for i in range(n): p.stdin.write(fr(i / a.fps, i / max(1, n - 1)).tobytes())
    p.stdin.close(); p.wait(); print("wrote", a.o)


def cmd_rewind(a):
    """Years rolling back on black, like a film counter: --name 1974-1968. Big metallic digits, each year drops through,
    fast then slowing, with a slight vertical blur while it moves; settles on the last year. --kicker = small line above."""
    import numpy as np
    y0, y1 = [int(x) for x in a.name.split("-")]; ys = list(range(y0, y1 + (1 if y1 > y0 else -1), 1 if y1 > y0 else -1))
    f = ImageFont.truetype(os.path.join(FONTS, "Inter-Bold.otf"), 330); small = ImageFont.truetype(os.path.join(FONTS, "Inter-Bold.otf"), 44)
    step, n = 420, len(ys); strip = Image.new("L", (W, step * n), 0); d = ImageDraw.Draw(strip)
    for i, y in enumerate(ys): d.text((W // 2, step * i + step // 2), str(y), font=f, fill=255, anchor="mm")
    S0 = np.asarray(strip, np.float32) / 255; yy = np.abs(np.arange(H) - H / 2) / (H / 2)
    win = np.clip(1.25 - 2.2 * yy, 0, 1)[:, None]; xs = np.abs(np.arange(W) - W / 2) / (W / 2); metal = np.clip(1 - 0.75 * xs ** 1.6, 0.4, 1)[None, :]
    pos = lambda t: ease((t - 0.5) / (a.dur - 1.6)) * (n - 1) * step
    kick = Image.new("L", (W, H), 0); ImageDraw.Draw(kick).text((W // 2, H // 2 - 250), a.kicker.upper(), font=small, fill=255, anchor="mm"); K = np.asarray(kick, np.float32) / 255
    def fr(t, u):
        v = pos(t + 1 / 60) - pos(t - 1 / 60); acc = np.zeros((H, W), np.float32); m = 9 if abs(v) > 4 else 1
        for j in range(m):
            top = int(round(pos(t) + v * 1.3 * (j / max(1, m - 1) - 0.5) + step / 2 - H / 2)); a0, b0 = max(0, top), min(S0.shape[0], top + H)
            if b0 > a0: acc[a0 - top:b0 - top] += S0[a0:b0] / m
        al = ease(t / 0.4) * (1 - ease((t - (a.dur - 0.35)) / 0.35))
        return Image.fromarray((np.clip((acc * win * metal * 0.96 + K * 0.72) * al, 0, 1) * 255).astype(np.uint8)).convert("RGB")
    p = writer(a.o, a.fps); n2 = int(a.fps * a.dur)
    for i in range(n2): p.stdin.write(fr(i / a.fps, i / max(1, n2 - 1)).tobytes())
    p.stdin.close(); p.wait(); print("wrote", a.o)


def cmd_steps(a):
    """Numbered plan: a heading, then N red hexagons with big numbers and a caption under each, each lighting up
    at its time (--times, seconds); earlier steps dim to outline once the next one lights. --only k shows just
    hexagon k, big and centred (a chapter beat such as "1")."""
    items = [x.strip() for x in a.items.split(",")]
    n = len(items)
    times = [float(x) for x in a.times.split(",")] if a.times else [0.4 + 1.2 * i for i in range(n)]
    base = texture_bg(11, (14, 14, 18), 8)
    if a.only:
        k = a.only - 1; xs, R, cy = {k: W / 2}, 200, H / 2 - 20
    else:
        gap = min(520, (W - 360) / max(1, n - 1)); xs = {i: W / 2 + (i - (n - 1) / 2) * gap for i in range(n)}; R, cy = 150, H / 2 + 20
    def fr(t, u):
        img = push(base, u, 0.03).convert("RGBA")
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        if a.heading and not a.only:
            al = ease((t - 0.1) / 0.6)
            d.text((W / 2, 170), a.heading.upper(), font=font(84), fill=(255, 255, 255, int(255 * al)), anchor="mm")
        for i, x in xs.items():
            t0 = times[i] if not a.only else 0.2
            s = ease((t - t0) / 0.45)
            if s <= 0:
                continue
            nxt = times[i + 1] if (i + 1 < n and not a.only) else 1e9
            lit = 1 - 0.65 * ease((t - nxt) / 0.4)
            r = R * (0.7 + 0.3 * s)
            fill = tuple(int(c * lit) for c in RED) + (int(235 * s),)
            d.polygon(hexagon(x, cy, r, 90), fill=fill)
            d.text((x, cy + 4), str(i + 1), font=font(int(r * 1.05)), fill=(255, 255, 255, int(255 * s)), anchor="mm")
            if not a.only:
                d.text((x, cy + R + 70), items[i].upper(), font=font(52), fill=(255, 255, 255, int(255 * s * (0.55 + 0.45 * lit))), anchor="mm")
        sharp = lay
        blur = lay.filter(ImageFilter.GaussianBlur(18))
        img = Image.alpha_composite(Image.alpha_composite(img, blur), sharp)
        return img.convert("RGB")
    render(a.o, a.fps, a.dur, fr)


def cmd_grid(a):
    def fr(t, u):
        img = Image.new("RGB", (W, H), (6, 9, 24)); d = ImageDraw.Draw(img)
        hz, vp = H * 0.35, W / 2
        off = (t * 40) % 80
        for k in range(-30, 31):
            d.line([(vp + k * 30, hz), (vp + k * 260, H)], fill=(60, 100, 255), width=2)
        y = hz
        for k in range(40):
            yy = hz + (k * 80 + off) ** 1.35 / 12
            if yy > H: break
            d.line([(0, yy), (W, yy)], fill=(60, 100, 255), width=2)
        g = img.filter(ImageFilter.GaussianBlur(6))
        return Image.blend(img, g, 0.5)
    render(a.o, a.fps, a.dur, fr)


PINK = (232, 48, 90)


def icon(d, kind, cx, cy, s, col):
    """Flat white glyph centred at (cx,cy), size s, drawn in col."""
    k = s / 100
    R = lambda x0, y0, x1, y1, r=0, **kw: d.rounded_rectangle([cx + x0 * k, cy + y0 * k, cx + x1 * k, cy + y1 * k], radius=r * k, **kw)
    E = lambda x0, y0, x1, y1, **kw: d.ellipse([cx + x0 * k, cy + y0 * k, cx + x1 * k, cy + y1 * k], **kw)
    if kind == "person":
        E(-17, -45, 17, -11, fill=col); d.pieslice([cx - 38 * k, cy - 2 * k, cx + 38 * k, cy + 74 * k], 180, 360, fill=col)
    elif kind == "phone":
        R(-22, -42, 22, 42, 8, fill=col); R(-16, -32, 16, 26, 3, fill=PINK); E(-4, 31, 4, 39, fill=PINK)
    elif kind == "car":
        R(-44, -4, 44, 20, 6, fill=col); d.polygon([(cx - 28 * k, cy - 4 * k), (cx - 16 * k, cy - 24 * k), (cx + 18 * k, cy - 24 * k), (cx + 30 * k, cy - 4 * k)], fill=col)
        for x in (-26, 26): E(x - 11, 10, x + 11, 32, fill=col, outline=PINK, width=max(1, int(4 * k)))
    elif kind == "house":
        d.polygon([(cx - 42 * k, cy - 4 * k), (cx, cy - 40 * k), (cx + 42 * k, cy - 4 * k)], fill=col); R(-32, -6, 32, 38, 0, fill=col); R(-9, 12, 9, 38, 0, fill=PINK)
    elif kind == "laptop":
        R(-32, -32, 32, 12, 4, fill=col); R(-26, -26, 26, 6, 2, fill=PINK); R(-42, 14, 42, 22, 3, fill=col)
    elif kind == "doc":
        R(-26, -38, 26, 38, 3, fill=col)
        for y in (-22, -10, 2, 14): R(-17, y, 17, y + 5, 2, fill=PINK)
    elif kind == "money":
        R(-42, -24, 42, 24, 4, fill=col); E(-14, -14, 14, 14, fill=PINK)
    elif kind == "pin":
        d.pieslice([cx - 26 * k, cy - 46 * k, cx + 26 * k, cy + 6 * k], 180, 360, fill=col)
        d.polygon([(cx - 26 * k, cy - 20 * k), (cx + 26 * k, cy - 20 * k), (cx, cy + 40 * k)], fill=col); E(-10, -30, 10, -10, fill=PINK)
    elif kind == "plane":
        d.polygon([(cx - 44 * k, cy), (cx + 44 * k, cy - 6 * k), (cx + 44 * k, cy + 6 * k)], fill=col)
        d.polygon([(cx - 4 * k, cy - 2 * k), (cx + 14 * k, cy - 40 * k), (cx + 22 * k, cy - 2 * k)], fill=col)
        d.polygon([(cx - 4 * k, cy + 2 * k), (cx + 14 * k, cy + 40 * k), (cx + 22 * k, cy + 2 * k)], fill=col)
    else:
        d.text((cx, cy), kind[:1].upper(), font=font(int(60 * k)), fill=col, anchor="mm")


def cmd_chain(a):
    nodes = [n.split(":") for n in a.nodes.split(",")]
    n = len(nodes)
    dur = a.dur or 1.0 + 1.0 * n
    base = texture_bg(17, (14, 14, 18), 7)
    gap = min(380, (W - 300) / max(1, n - 1)) if n > 1 else 0
    xs = [W / 2 + (i - (n - 1) / 2) * gap for i in range(n)]
    cy, S = H / 2 - 30, 150

    def fr(t, u):
        img = push(base, u, 0.03).convert("RGBA")
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        for i, (label_, kind) in enumerate(nodes):
            t0 = 0.3 + i * 0.9
            al = ease((t - t0) / 0.35)
            if i > 0:  # arrow from previous node
                p = ease((t - t0 + 0.45) / 0.45)
                if p > 0:
                    x0, x1 = xs[i - 1] + S * 0.62, xs[i] - S * 0.62
                    xe = x0 + (x1 - x0) * p
                    d.line([(x0, cy), (xe, cy)], fill=PINK + (255,), width=4)
                    if p > 0.95:
                        d.polygon([(x1 + 4, cy), (x1 - 16, cy - 10), (x1 - 16, cy + 10)], fill=PINK + (255,))
            if al <= 0:
                continue
            sc = 0.85 + 0.15 * al
            last = i == n - 1 and a.highlight_last
            s2 = S * sc
            if last:
                d.rounded_rectangle([xs[i] - s2 / 2, cy - s2 / 2, xs[i] + s2 / 2, cy + s2 / 2], radius=14, outline=(255, 255, 255, int(255 * al)), width=5)
                icon(d, kind, xs[i], cy, s2 * 0.75, (90, 230, 200, int(255 * al)))
            else:
                d.rounded_rectangle([xs[i] - s2 / 2, cy - s2 / 2, xs[i] + s2 / 2, cy + s2 / 2], radius=14, fill=PINK + (int(255 * al),))
                icon(d, kind, xs[i], cy, s2 * 0.75, (20, 12, 16, int(255 * al)))
            d.text((xs[i], cy + S * 0.5 + 34), label_.upper(), font=font(34), fill=(255, 255, 255, int(255 * al)), anchor="mt")
        img = Image.alpha_composite(img, lay)
        # thin amber progress bar along the bottom, like a timeline
        ImageDraw.Draw(img).rectangle([0, H - 8, W * u, H], fill=(240, 170, 40, 255))
        return img.convert("RGB")
    render(a.o, a.fps, dur, fr)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    def common(p, dur):
        p.add_argument("-o", required=True); p.add_argument("--fps", type=int, default=30)
        p.add_argument("--dur", type=float, default=dur)
    p = sp.add_parser("map"); common(p, 5)
    p.add_argument("--bg"); p.add_argument("--poly"); p.add_argument("--marker")
    p.add_argument("--kicker", default=""); p.add_argument("--name", default="")
    p.add_argument("--fill", action="store_true"); p.add_argument("--seed", type=int, default=3)
    p = sp.add_parser("hex"); common(p, 4)
    p.add_argument("--img"); p.add_argument("--side", choices=["left", "right"], default="left")
    p.add_argument("--name", default="")
    p = sp.add_parser("suspects"); common(p, 4)
    p.add_argument("--n", type=int, default=3); p.add_argument("--highlight", type=int, default=0)
    p = sp.add_parser("title"); common(p, 3.5)
    p.add_argument("--kicker", default=""); p.add_argument("--name", required=True)
    p = sp.add_parser("opener"); common(p, 3.5)
    p.add_argument("--kicker", default=""); p.add_argument("--name", required=True)
    p = sp.add_parser("rewind"); common(p, 4)
    p.add_argument("--kicker", default=""); p.add_argument("--name", required=True, help="1974-1968")
    p = sp.add_parser("grid"); common(p, 5)
    p = sp.add_parser("steps"); common(p, 6)
    p.add_argument("--items", required=True); p.add_argument("--times", default="")
    p.add_argument("--heading", default=""); p.add_argument("--only", type=int, default=0)
    p = sp.add_parser("chain"); common(p, 0)
    p.add_argument("--nodes", required=True); p.add_argument("--highlight-last", action="store_true")
    a = ap.parse_args()
    vignette_mask = vignette()
    {"map": cmd_map, "hex": cmd_hex, "suspects": cmd_suspects, "title": cmd_title, "opener": cmd_opener, "rewind": cmd_rewind, "grid": cmd_grid, "chain": cmd_chain, "steps": cmd_steps}[a.cmd](a)
