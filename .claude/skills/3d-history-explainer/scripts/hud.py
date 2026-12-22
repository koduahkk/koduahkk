#!/usr/bin/env python3
"""HUD graphics learned from the second reference ("obstacle course" structure).

Animated clips (MP4, 1920x1080):
  route    dark grunge map; white dashed route that draws on with a yellow dot (grey trail dots),
           a big condensed distance counter on a leader line, glowing red hexagon icons that pop
           in as the dot reaches them, dashed borders with RGB fringing, fine-print caption.
  geomap   map on real lon/lat (bundled Germany outline, or any polygon) with an eased camera (pan + zoom),
           routes, labels, threat hexes, a huge faint country watermark and an optional red flash (JSON spec)
  stat     row of people icons over a dimmed top-down city; N of them turn red one by one.

Per-shot overlays (transparent PNG; assemble.py draws these from a shot's "hud" object):
  label     "OBSTACLE 3": chapter tag, top left (kicker optional, label_size default 78; the reference uses ~46)
  progress  bottom HUD: thin line, stage icons (passed white, current yellow, next grey),
            red hex threat tag at the right end
  note      fine print, top right ("*Map simplified")
  portrait  square B&W photo in a white frame with a big name across its bottom edge
  scope     black mask with circle + crosshair (sniper / binocular POV)
  readout   big number + unit, bottom right ("45 MPH")
  quote     {"who","text"}: a line of recorded speech, centred low (only words found in a source)

Examples
  hud.py route --path "0.08,0.70 0.30,0.62 0.52,0.55 0.70,0.40 0.88,0.30" \
      --stops "JALALABAD@0.08,0.70;ABBOTTABAD@0.88,0.30@left" --hexes "radar@0.50,0.55;target@0.88,0.30" \
      --dist 162 --units MI --alt-units KM --caption "*Route simplified" -o route.mp4
  hud.py stat --n 10 --red 4 --title "4 OUT OF 10" -o stat.mp4
  hud.py overlay '{"label":"OBSTACLE 2","progress":{"stages":4,"at":1.5,"threat":"THREAT 2"}}' -o hud.png
"""
import argparse, json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance, ImageOps

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_graphic as mg  # noqa: E402

W, H = 1920, 1080
FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "fonts")
RED, GLOW, YEL, GREY = (205, 8, 22), (255, 30, 45), (242, 186, 20), (190, 194, 198)
_fc = {}


def F(size, face="oswald700"):
    """Condensed display faces bundled with the skill (SIL OFL): oswald700, oswald500, bebas."""
    key = (face, int(size))
    if key not in _fc:
        path = {"oswald700": "oswald-latin-700-normal.woff", "oswald500": "oswald-latin-500-normal.woff",
                "bebas": "bebas-neue-latin-400-normal.woff"}[face]
        _fc[key] = mg.ImageFont.truetype(os.path.join(FONTS, path), int(size))
    return _fc[key]


def ease_out(t):
    t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** 3


def ease_back(t):  # small overshoot: hexes "pop"
    t = max(0.0, min(1.0, t)); c = 1.9
    return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2


# ------------------------------------------------------------------ shared drawing
def glyph(d, kind, cx, cy, s, col, bg):
    """White pictograms for hex icons. s = nominal size (px), bg = colour to cut holes with."""
    k, w = s / 100, max(2, int(s * 0.075))
    E = lambda r, **kw: d.ellipse([cx - r * k, cy - r * k, cx + r * k, cy + r * k], **kw)
    if kind in ("target", "sniper"):
        E(40, outline=col, width=w); E(20, outline=col, width=w); E(7, fill=col)
        for a in range(4):
            dx, dy = math.cos(a * math.pi / 2), math.sin(a * math.pi / 2)
            d.line([(cx + dx * 26 * k, cy + dy * 26 * k), (cx + dx * 52 * k, cy + dy * 52 * k)], fill=col, width=w)
    elif kind == "bomb":
        E(32, fill=col); d.rectangle([cx + 14 * k, cy - 38 * k, cx + 30 * k, cy - 24 * k], fill=col)
        d.line([(cx + 24 * k, cy - 38 * k), (cx + 34 * k, cy - 52 * k), (cx + 46 * k, cy - 48 * k)], fill=col, width=w)
        E(10, fill=bg); d.ellipse([cx - 22 * k, cy - 20 * k, cx - 8 * k, cy - 6 * k], fill=bg)
    elif kind == "camera":
        d.rounded_rectangle([cx - 44 * k, cy - 24 * k, cx + 44 * k, cy + 34 * k], radius=8 * k, fill=col)
        d.rectangle([cx - 16 * k, cy - 36 * k, cx + 16 * k, cy - 22 * k], fill=col)
        E(20, fill=bg); E(12, fill=col)
    elif kind == "radar":
        d.pieslice([cx - 46 * k, cy - 30 * k, cx + 46 * k, cy + 62 * k], 180, 360, fill=col)
        d.line([(cx, cy + 16 * k), (cx + 28 * k, cy - 34 * k)], fill=col, width=w)
        E(8, fill=bg); d.rectangle([cx - 30 * k, cy + 22 * k, cx + 30 * k, cy + 30 * k], fill=col)
    elif kind == "plane":
        mg.icon(d, "plane", cx, cy, s, col)
    elif kind == "train":   # front view of a locomotive: body, two windscreens, lamp, buffers on a rail
        d.rounded_rectangle([cx - 34 * k, cy - 44 * k, cx + 34 * k, cy + 30 * k], radius=14 * k, fill=col)
        d.rectangle([cx - 26 * k, cy - 32 * k, cx - 4 * k, cy - 12 * k], fill=bg); d.rectangle([cx + 4 * k, cy - 32 * k, cx + 26 * k, cy - 12 * k], fill=bg)
        E(6, fill=bg)
        for sx in (-1, 1):
            d.rectangle([cx + sx * 22 * k - 6 * k, cy + 30 * k, cx + sx * 22 * k + 6 * k, cy + 40 * k], fill=col)
        d.line([(cx - 48 * k, cy + 44 * k), (cx + 48 * k, cy + 44 * k)], fill=col, width=w)
    elif kind in ("car", "house", "person", "pin", "doc", "phone", "laptop", "money"):
        mg.PINK = bg; mg.icon(d, kind, cx, cy, s, col)
    elif kind == "heli":
        d.ellipse([cx - 30 * k, cy - 14 * k, cx + 22 * k, cy + 20 * k], fill=col)
        d.rectangle([cx + 10 * k, cy - 4 * k, cx + 52 * k, cy + 4 * k], fill=col)
        d.rectangle([cx - 50 * k, cy - 24 * k, cx + 46 * k, cy - 19 * k], fill=col)
        d.rectangle([cx - 3 * k, cy - 22 * k, cx + 3 * k, cy - 12 * k], fill=col)
        d.line([(cx - 24 * k, cy + 30 * k), (cx + 16 * k, cy + 30 * k)], fill=col, width=w)
    elif kind == "eye":
        d.chord([cx - 48 * k, cy - 34 * k, cx + 48 * k, cy + 34 * k], 200, 340, fill=col)
        d.chord([cx - 48 * k, cy - 34 * k, cx + 48 * k, cy + 34 * k], 20, 160, fill=col)
        d.rectangle([cx - 40 * k, cy - 6 * k, cx + 40 * k, cy + 6 * k], fill=col); E(18, fill=bg); E(9, fill=col)
    else:
        d.text((cx, cy), kind[:1].upper(), font=F(s * 0.7), fill=col, anchor="mm")


def hex_pts(cx, cy, r, rot=90):
    return [(cx + r * math.cos(math.radians(rot + 60 * i)), cy + r * math.sin(math.radians(rot + 60 * i))) for i in range(6)]


def hex_badge(r, kind="target", glow=1.0):
    """RGBA badge: dark-red filled hexagon, bright red rim, red glow, white glyph. Size ~ 3.2r square."""
    S = int(r * 3.4); c = S / 2; ss = 2
    lay = Image.new("RGBA", (S * ss, S * ss), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    pts = hex_pts(c * ss, c * ss, r * ss)
    d.polygon(pts, fill=(120, 4, 12, 255))
    inner = hex_pts(c * ss, c * ss, r * ss * 0.86)
    d.polygon(inner, fill=(150, 8, 18, 255))
    d.line(pts + [pts[0]], fill=(255, 40, 52, 255), width=int(r * ss * 0.09), joint="curve")
    glyph(d, kind, c * ss, c * ss, r * ss * 0.95, (255, 255, 255, 255), (150, 8, 18, 255))
    lay = lay.resize((S, S), Image.LANCZOS)
    g = Image.new("RGBA", (S, S), (0, 0, 0, 0)); ImageDraw.Draw(g).polygon(hex_pts(c, c, r * 1.02), outline=GLOW + (255,), width=int(r * 0.16))
    halo = g.filter(ImageFilter.GaussianBlur(r * 0.28))
    a = halo.getchannel("A").point(lambda v: min(255, int(v * 1.6 * glow))); halo.putalpha(a)
    return Image.alpha_composite(halo, lay)


def dashes(pts, dash=34, gap=22, phase=0.0):
    """Split a polyline into dash segments (list of point lists)."""
    out, cur, on, left = [], [pts[0]], True, dash
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b); s = 0.0
        while L - s > left:
            s += left
            p = (a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L)
            if on:
                cur.append(p); out.append(cur)
            cur = [p]; on = not on; left = dash if on else gap
        left -= L - s
        if on:
            cur.append(b)
        else:
            cur = [b]
    if on and len(cur) > 1:
        out.append(cur)
    return out


def fringe_line(img, segs, width, col=(255, 255, 255), shift=3):
    """Draw line segments with RGB chromatic-aberration fringes (red left, cyan right)."""
    m = Image.new("L", img.size, 0); d = ImageDraw.Draw(m)
    for s in segs:
        d.line(s, fill=255, width=width, joint="curve")
    for dx, c in ((-shift, (255, 40, 40)), (shift, (40, 200, 255))):
        img.paste(Image.new("RGBA", img.size, c + (255,)), (0, 0), ImageChops.offset(m, dx, 0).point(lambda v: v * 0.75))
    img.paste(Image.new("RGBA", img.size, col + (255,)), (0, 0), m)


def curve(pts, n=14):
    """Open Catmull-Rom through pts."""
    if len(pts) < 3:
        return pts
    P = [pts[0]] + pts + [pts[-1]]; out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for j in range(n):
            t = j / n
            out.append(tuple(0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
                                    + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in (0, 1)))
    return out + [pts[-1]]


def arclen(pts):
    acc = [0.0]
    for a, b in zip(pts, pts[1:]):
        acc.append(acc[-1] + math.dist(a, b))
    return acc


def at_len(pts, acc, s):
    s = max(0.0, min(acc[-1], s))
    for i in range(1, len(acc)):
        if acc[i] >= s:
            r = (s - acc[i - 1]) / max(1e-6, acc[i] - acc[i - 1])
            return (pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * r, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * r), i
    return pts[-1], len(pts) - 1


def dot(d, x, y, r, col):
    d.ellipse([x - r, y - r, x + r, y + r], fill=col + (255,))


def text_shadow(d, xy, s, font, fill=(255, 255, 255, 255), anchor="la", sh=3):
    d.text((xy[0] + sh, xy[1] + sh), s, font=font, fill=(0, 0, 0, 170), anchor=anchor)
    d.text(xy, s, font=font, fill=fill, anchor=anchor)


def grunge_map(seed=4, bg=None):
    """Near-black grungy terrain (the reference's route-map base)."""
    if bg:
        img = mg.dark_map(bg)
    else:
        img = mg.hillshade(seed)
        img = ImageEnhance.Brightness(img).enhance(0.62)
    rs = np.random.RandomState(seed + 9)
    blot = Image.fromarray((rs.rand(H // 40 + 2, W // 40 + 2) * 255).astype(np.uint8)).resize(img.size, Image.BICUBIC).filter(ImageFilter.GaussianBlur(30))
    dark = Image.new("RGB", img.size, (4, 4, 6))
    img = Image.composite(img, dark, blot.point(lambda v: 90 + v // 2))
    return img


# ------------------------------------------------------------------ route
def P(s):
    return [tuple(float(v) for v in p.split(",")) for p in s.split()]


def cmd_route(a):
    path = [(x * W, y * H) for x, y in P(a.path)]
    pts = curve(path); acc = arclen(pts); L = acc[-1]
    # "NAME@x,y" or "NAME@x,y@left|right|above" (default: under the point)
    stops = [(p_[0], *(float(v) for v in p_[1].split(",")), p_[2] if len(p_) > 2 else "below")
             for p_ in (s.split("@") for s in a.stops.split(";"))] if a.stops else []
    hexes = [(k, *(float(v) for v in xy.split(","))) for k, xy in (s.split("@") for s in a.hexes.split(";"))] if a.hexes else []
    # when does the dot reach each hex? (nearest point on the route)
    def reach(x, y):
        i = min(range(len(pts)), key=lambda j: math.dist(pts[j], (x * W, y * H)))
        return acc[i] / L
    hexes = [(k, x, y, reach(x, y)) for k, x, y in hexes]
    rs = random.Random(a.seed)
    borders = []
    for b in (a.borders.split(";") if a.borders else []):
        borders.append(curve([(x * W, y * H) for x, y in P(b)], 10))
    if not a.borders:  # a wandering border line across the map, like the reference
        y0 = rs.uniform(0.15, 0.3) * H
        raw = [(x, y0 + 120 * math.sin(x / 260 + 1.3) + rs.uniform(-40, 40)) for x in np.linspace(-60, W + 60, 16)]
        borders.append(curve(raw, 10))
    base = grunge_map(a.seed, a.bg)
    badges = {k: hex_badge(a.hex_r, k) for k, *_ in hexes}
    draw_t = a.dur * a.draw  # seconds for the route to draw on
    fps = a.fps; n = int(round(a.dur * fps))
    p = mg.writer(a.o, fps)
    for i in range(n):
        t = i / fps; u = i / max(1, n - 1)
        frame = mg.push(base, u, 0.05).convert("RGBA")
        # zoom that matches the push so overlay elements ride with the map
        z = 1 / (1 - 0.05 * u); cx, cy = W / 2, H / 2
        Z = lambda q: ((q[0] - cx) * z + cx, (q[1] - cy) * z + cy)
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
        for b in borders:
            fringe_line(ov, dashes([Z(q) for q in b], 14, 10), 3, (235, 235, 235), 2)
        k = 0.5 - 0.5 * math.cos(math.pi * min(1, t / draw_t)) if draw_t > 0 else 1  # steady travel, soft start/stop
        s = k * L
        if s > 1:
            part = pts[:at_len(pts, acc, s)[1]] + [at_len(pts, acc, s)[0]]
            fringe_line(ov, dashes([Z(q) for q in part], 34, 24), 9, (255, 255, 255), 3)
        # hexes pop when reached
        for kind, hx, hy, r in hexes:
            pk = (k - r + 0.04) / 0.08
            if pk <= 0:
                continue
            sc = ease_back(pk) * (1 + 0.025 * math.sin(t * 3))
            bd = badges[kind]; sz = max(2, int(bd.width * sc))
            bb = bd.resize((sz, sz), Image.LANCZOS)
            X, Y = Z((hx * W, hy * H))
            ov.alpha_composite(bb, (int(X - sz / 2), int(Y - sz / 2)))
        # stop names
        for name, sx, sy, where in stops:
            X, Y = Z((sx * W, sy * H))
            al = 255 if (reach(sx, sy) <= k + 0.02) else 0
            if al:  # name sits under the point, kept inside the frame
                half = d.textlength(name, font=F(74)) / 2
                if where == "left":
                    text_shadow(d, (X - 50, Y), name, F(74), anchor="rm")
                elif where == "right":
                    text_shadow(d, (X + 50, Y), name, F(74), anchor="lm")
                else:
                    text_shadow(d, (min(max(X, half + 60), W - half - 60), Y + (48 if where == "below" else -48)), name, F(74),
                                anchor="mt" if where == "below" else "mb")
        # travelling dot: yellow head, two grey trail dots
        (hx_, hy_), _ = at_len(pts, acc, s)
        for back, col, r in ((90, GREY, 15), (45, GREY, 15)):
            q, _ = at_len(pts, acc, s - back)
            if s - back > 0:
                dot(d, *Z(q), r, col)
        X, Y = Z((hx_, hy_))
        glow = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(glow).ellipse([X - 30, Y - 30, X + 30, Y + 30], fill=YEL + (140,))
        ov = Image.alpha_composite(ov, glow.filter(ImageFilter.GaussianBlur(14))); d = ImageDraw.Draw(ov)
        dot(d, X, Y, 22, YEL)
        # distance counter on a leader line
        if a.dist:
            v = a.dist * k
            # counter above the dot like the reference; move left/right, or below only if it would cover a hex,
            # a stop name or leave the frame
            avoid = [Z((hx * W, hy * H)) for _, hx, hy, _ in hexes] + [Z((sx * W + {"left": -180, "right": 180}.get(w_, 0), sy * H + {"below": 80, "above": -80}.get(w_, 0)))
                                                           for _, sx, sy, w_ in stops]
            pref = {(-1, -1): 3, (1, -1): 2, (-2, -1): 1.6, (2, -1): 1.4, (-1, 1): 1, (1, 1): 0.5, (-2, 1): 0.4, (2, 1): 0.2}
            def score(o):
                cx_, cy_ = X + o[0] * 150, Y + o[1] * 150
                if not (200 < cx_ < W - 200 and 160 < cy_ < H - 120):
                    return -1e9
                dmin = min([math.dist((cx_, cy_), q) for q in avoid] or [1e6])
                return pref[o] - (1000 - dmin if dmin < 240 else 0)
            if i == 0 or i % 15 == 0:  # re-choose twice a second at most, so the label doesn't flicker
                side = max(pref, key=score)
            sx_, sy_ = side
            big = f"{v:,.0f}{a.units}"; tx = X + sx_ * 150
            if sy_ < 0:   # line under the numbers
                ly = Y - 120
                d.line([(X, Y - 26), (X + sx_ * 40, ly), (tx + (1 if sx_ > 0 else -1) * 70, ly)], fill=(255, 255, 255, 255), width=4)
                text_shadow(d, (tx, ly - 10), big, F(76), anchor="mb")
                if a.alt_units:
                    text_shadow(d, (tx, ly - 96), f"({v * a.alt_factor:,.0f}{a.alt_units})", F(34), anchor="mb", sh=2)
            else:         # line over the numbers
                ly = Y + 110
                d.line([(X, Y + 26), (X + sx_ * 40, ly), (tx + (1 if sx_ > 0 else -1) * 70, ly)], fill=(255, 255, 255, 255), width=4)
                text_shadow(d, (tx, ly + 10), big, F(76), anchor="mt")
                if a.alt_units:
                    text_shadow(d, (tx, ly + 104), f"({v * a.alt_factor:,.0f}{a.alt_units})", F(34), anchor="mt", sh=2)
        if a.caption:
            d.text((W - 60, 40), a.caption, font=F(24, "oswald500"), fill=(225, 225, 225, 230), anchor="ra")
        frame = Image.alpha_composite(frame, ov)
        p.stdin.write(mg.finish(frame.convert("RGB")).tobytes())
    p.stdin.close(); p.wait(); print("wrote", a.o)


# ------------------------------------------------------------------ geomap (real coordinates, camera moves)
GERMANY = [(7.2, 53.3), (8.0, 53.6), (8.6, 53.9), (8.6, 54.9), (9.9, 54.8), (10.0, 54.5), (10.9, 54.0), (11.5, 54.1), (12.3, 54.4),
           (13.0, 54.5), (13.6, 54.6), (14.2, 53.9), (14.4, 53.3), (14.1, 52.85), (14.6, 52.6), (14.7, 52.1), (15.0, 51.1), (14.3, 50.9),
           (13.5, 50.6), (12.5, 50.4), (12.1, 50.3), (12.5, 49.9), (13.0, 49.5), (13.8, 48.8), (13.45, 48.57), (13.0, 48.3),
           (12.85, 48.12), (12.95, 47.95), (12.98, 47.83), (13.02, 47.78), (13.06, 47.70), (13.09, 47.63), (13.08, 47.55),
           (13.02, 47.49), (12.93, 47.52), (12.84, 47.56), (12.80, 47.63), (12.72, 47.67), (12.5, 47.67), (12.2, 47.70),
           (11.6, 47.58), (11.1, 47.40), (10.9, 47.5), (10.5, 47.55), (10.2, 47.3), (9.6, 47.55), (8.6, 47.65), (7.6, 47.6),
           (7.5, 48.0), (7.8, 48.6), (8.2, 48.97), (7.4, 49.17), (6.4, 49.5), (6.4, 50.1), (6.1, 50.6), (5.9, 51.0), (6.2, 51.4),
           (5.95, 51.8), (6.8, 52.0), (7.05, 52.4), (6.7, 52.6), (7.2, 53.2)]
SHAPES = {"germany": GERMANY}


def periodic_grunge(n=2048, seed=4):
    """Tileable dark rocky texture (1/f noise made periodic in the FFT domain, then hill-shaded)."""
    rs = np.random.RandomState(seed)
    f = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None, :] ** 2
    f[0, 0] = 1
    spec = (rs.randn(n, n) + 1j * rs.randn(n, n)) / f ** 0.95
    z = np.real(np.fft.ifft2(spec)); z = (z - z.min()) / (z.max() - z.min())
    z = np.abs(z - 0.5) * 2  # ridged
    gx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) * 60; gy = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) * 60
    sh = np.clip(0.55 + (-gx * 0.7 - gy * 0.7) / np.sqrt(1 + gx ** 2 + gy ** 2), 0, 1)
    v = sh * 0.8 + z * 0.2
    return (v * 66 + 6).astype(np.float32)


def _lerp_keys(keys, t):
    """keys: [[t, a, b, c], ...] → eased interpolation of the values at time t."""
    if t <= keys[0][0]:
        return keys[0][1:]
    for k0, k1 in zip(keys, keys[1:]):
        if t <= k1[0]:
            u = (t - k0[0]) / max(1e-6, k1[0] - k0[0]); u = 0.5 - 0.5 * math.cos(math.pi * u)
            # zoom (last value) interpolates geometrically; the centre follows the zoom's progress in width,
            # so a pull-back keeps its starting point in view instead of racing ahead of the zoom
            z = k0[-1] * (k1[-1] / k0[-1]) ** u
            uc = (z - k0[-1]) / (k1[-1] - k0[-1]) if abs(k1[-1] - k0[-1]) > 1e-6 else u
            return [a + (b - a) * uc for a, b in zip(k0[1:-1], k1[1:-1])] + [z]
    return keys[-1][1:]


def cmd_geomap(a):
    """Map on real coordinates (lon, lat) with an animated camera. Spec (JSON file):
      dur, fps, note, seed,
      camera:  [[t, lon, lat, width_km], ...]          eased; zoom is geometric
      borders: ["germany" | [[lon,lat], ...]], inside lighter, outside darker, dashed white outline with RGB fringe
      routes:  [{"pts": [[lon,lat],...], "t0", "t1", "dot": true, "trail": true}]   dashed route drawing on, yellow dot
      labels:  [{"text", "at": [lon,lat], "t0", "t1" (fade out), "size", "anchor": "lm", "dx", "dy"}]
      hexes:   [{"icon", "at": [lon,lat], "t", "r", "pin": true}]     glowing red badge pops at t
      watermark: {"text", "at": [lon,lat], "size_km", "angle", "t0"} huge faint country name
      land:    "path/to/land.json"       coastlines: [[[lon,lat],...], ...] lon may run past 180; land pale, sea dark, thin coast line
      rings:   [{"at": [lon,lat], "t0", "t1", "km": 900, "n": 3, "color": "red"}]   circles spreading from a point (a sound, a search)
      crosses: [{"at": [lon,lat], "t", "size": 40}]     red X struck at a point (lost, sunk)
      areas:   [{"pts": [[lon,lat],...], "t0", "t1"}]   red hatched search area fading in
      flash:   {"t": 5.1, "d": 0.3}  red flash + target reticle at the end (cut into the next shot)
    """
    spec = json.load(open(a.spec)); fps = spec.get("fps", 30); dur = spec["dur"]; n = int(round(dur * fps))
    tex = periodic_grunge(2048, spec.get("seed", 4)); TN = tex.shape[0]
    lat0 = spec["camera"][0][2]; kx = 111.32 * math.cos(math.radians(lat0)); ky = 110.57
    borders = [SHAPES[b] if isinstance(b, str) else [tuple(p) for p in b] for b in spec.get("borders", [])]
    routes = spec.get("routes", []); labels = spec.get("labels", []); hexes = spec.get("hexes", [])
    rpts = [curve([(x * kx, -y * ky) for x, y in r["pts"]], 10) for r in routes]  # km, y down
    racc = [arclen(p) for p in rpts]
    land = json.load(open(os.path.join(os.path.dirname(os.path.abspath(a.spec)), spec['land']))) if spec.get('land') else []
    badges = {}
    BG = 2 if land else 1    # coast maps: background computed at half size (it is soft anyway), twice as fast
    ys, xs = np.mgrid[0:H:BG, 0:W:BG].astype(np.float32)
    p = None if a.still is not None else mg.writer(a.o, fps)
    for i in ([int(a.still * fps)] if a.still is not None else range(n)):
        t = i / fps
        lon, lat, wkm = _lerp_keys(spec["camera"], t)
        sc = W / wkm  # px per km
        cxk, cyk = lon * kx, -lat * ky
        S = lambda q: ((q[0] - cxk) * sc + W / 2, (q[1] - cyk) * sc + H / 2)
        G = lambda ll: S((ll[0] * kx, -ll[1] * ky))
        # background: two octaves of the tiling texture, blended so the zoom never shows a seam
        lv = math.log2(wkm / 2); f = lv - math.floor(lv); img = np.zeros(xs.shape, np.float32)
        for j, wgt in ((0, 1 - f), (1, f)):
            P_km = 2 ** (math.floor(lv) + j)          # texture period in km
            tx = ((xs - W / 2) / sc + cxk) / P_km * TN; ty = ((ys - H / 2) / sc + cyk) / P_km * TN
            img += wgt * tex[ty.astype(np.int64) % TN, tx.astype(np.int64) % TN]
        base = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
        if BG > 1: base = base.resize((W, H), Image.BILINEAR)
        if land:
            LS = [[G(q) for q in b] for b in land]
            LS = [q for q in LS if max(x for x, _ in q) > 0 and min(x for x, _ in q) < W and max(y for _, y in q) > 0 and min(y for _, y in q) < H]
            m = Image.new("L", (W, H), 0); md = ImageDraw.Draw(m)
            for q in LS: md.polygon(q, fill=255)
            sea = Image.merge("RGB", [base.point(lambda v, k=k, o=o: int(v * k + o)) for k, o in ((.34, 6), (.5, 14), (.66, 24))])
            lnd = Image.merge("RGB", [base.point(lambda v, k=k, o=o: int(v * k + o)) for k, o in ((1.0, 62), (.98, 64), (.92, 66))])
            sh = m.filter(ImageFilter.GaussianBlur(14)); sea = Image.composite(sea.point(lambda v: int(v * .55)), sea, sh)
            base3 = Image.composite(lnd, sea, m); cd = ImageDraw.Draw(base3)
            for q in LS: cd.line(q + [q[0]], fill=(196, 206, 214), width=2)
        if borders:
            m = Image.new("L", (W, H), 0); md = ImageDraw.Draw(m)
            for b in borders:
                md.polygon([G(q) for q in b], fill=255)
            base = Image.composite(base, base.point(lambda v: int(v * 0.42)), m.filter(ImageFilter.GaussianBlur(3)))
        frame = (base3 if land else Image.merge("RGB", [base] * 3)).convert("RGBA")
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
        wm = spec.get("watermark")
        if wm and t >= wm.get("t0", 0):
            al = ease_out((t - wm.get("t0", 0)) / 0.8)
            fs = max(10, int(wm["size_km"] * sc))
            if fs < 1400:
                txt = Image.new("RGBA", (int(fs * len(wm["text"]) * 0.62), int(fs * 1.4)), (0, 0, 0, 0))
                ImageDraw.Draw(txt).text((txt.width / 2, txt.height / 2), wm["text"], font=F(fs), fill=(0, 0, 0, int(120 * al)), anchor="mm")
                txt = txt.rotate(wm.get("angle", 0), expand=True, resample=Image.BICUBIC)
                X, Y = G(wm["at"]); ov.alpha_composite(txt, (int(X - txt.width / 2), int(Y - txt.height / 2)))
        for ar in spec.get("areas", []):
            al = ease_out((t - ar["t0"]) / 0.6) * (1 - ease_out((t - ar.get("t1", 1e9)) / 0.5))
            if al <= 0.01: continue
            q = [G(p) for p in ar["pts"]]; am = Image.new("L", (W, H), 0); ImageDraw.Draw(am).polygon(q, fill=255)
            ht = Image.new("RGBA", (W, H), (190, 24, 30, int(46 * al))); hd = ImageDraw.Draw(ht); off = (t * 14) % 34
            for x in range(-H, W, 34): hd.line([(x + off, H), (x + off + H, 0)], fill=(255, 60, 60, int(120 * al)), width=4)
            ov.paste(ht, (0, 0), am); d.line(q + [q[0]], fill=(255, 70, 70, int(255 * al)), width=5)
        for rg in spec.get("rings", []):
            if not rg["t0"] <= t <= rg.get("t1", 1e9): continue
            X, Y = G(rg["at"]); N = rg.get("n", 3); col = (255, 70, 70) if rg.get("color", "red") == "red" else (150, 220, 255)
            for j in range(N):
                u = (t - rg["t0"]) / rg.get("period", 2.4) - j / N
                if u <= 0: continue
                u %= 1; R = u * rg["km"] * sc; fade = min(1, (rg.get("t1", 1e9) - t) / 0.4)
                d.ellipse([X - R, Y - R, X + R, Y + R], outline=col + (int(230 * (1 - u) * max(0, fade)),), width=6)
        for b in borders:
            pts = [G(q) for q in b] + [G(b[0])]
            fringe_line(ov, dashes(curve(pts, 6), 16, 11), 3, (240, 240, 240), 2)
        for r, pts, acc in zip(routes, rpts, racc):
            k = (t - r.get("t0", 0)) / max(1e-6, r.get("t1", 1) - r.get("t0", 0))
            k = 0.5 - 0.5 * math.cos(math.pi * min(1, max(0, k)))
            sl = k * acc[-1]
            if sl <= 0:
                continue
            q, idx = at_len(pts, acc, sl)
            seg = [S(v) for v in pts[:idx]] + [S(q)]
            fringe_line(ov, dashes(seg, 30, 22), 8, (255, 255, 255), 3)
            if r.get("dot", True):
                X, Y = S(q)
                if r.get("trail", True):
                    for back in (50, 25):
                        if sl - back / sc > 0:
                            q2, _ = at_len(pts, acc, sl - back / sc); dot(d, *S(q2), 13, GREY)
                gl = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(gl).ellipse([X - 30, Y - 30, X + 30, Y + 30], fill=YEL + (140,))
                ov = Image.alpha_composite(ov, gl.filter(ImageFilter.GaussianBlur(12))); d = ImageDraw.Draw(ov)
                dot(d, X, Y, 20, YEL)
        for lb in labels:
            if t < lb.get("t0", 0):
                continue
            al = ease_out((t - lb.get("t0", 0)) / 0.3) * (1 - ease_out((t - lb["t1"]) / 0.4) if "t1" in lb else 1)
            if al <= 0.01:
                continue
            X, Y = G(lb["at"])
            text_shadow(d, (X + lb.get("dx", 40), Y + lb.get("dy", 0)), lb["text"], F(lb.get("size", 70)),
                        (255, 255, 255, int(255 * al)), anchor=lb.get("anchor", "lm"))
        for cr in spec.get("crosses", []):
            if t < cr["t"]: continue
            X, Y = G(cr["at"]); s = cr.get("size", 40) * ease_back((t - cr["t"]) / 0.3)
            for k in (-1, 1): d.line([(X - s, Y - k * s), (X + s, Y + k * s)], fill=(10, 10, 12, 255), width=26)
            for k in (-1, 1): d.line([(X - s, Y - k * s), (X + s, Y + k * s)], fill=(255, 45, 50, 255), width=15)
        for hx in hexes:
            if t < hx["t"]:
                continue
            r0 = hx.get("r", 90) * (hx.get("zoom_ref", wkm) / wkm) ** hx.get("zoom_exp", 0.0)
            sc_pop = ease_back((t - hx["t"]) / 0.35) * (1 + 0.02 * math.sin(t * 3))
            key = (hx["icon"], int(r0 / 4))
            if key not in badges:
                badges[key] = hex_badge(max(8, key[1] * 4), hx["icon"])
            bd = badges[key]; sz = max(2, int(bd.width * sc_pop))
            X, Y = G(hx["at"]); bb = bd.resize((sz, sz), Image.LANCZOS)
            if hx.get("pin", True):  # short white tick above the hex, like the reference's route stub
                d.line([(X, Y - r0 * 1.05 * sc_pop), (X, Y - r0 * 1.35 * sc_pop)], fill=(255, 255, 255, 230), width=5)
            ov.alpha_composite(bb, (int(X - sz / 2), int(Y - sz / 2)))
        if spec.get("note"):
            d.text((W - 60, 40), spec["note"], font=F(24, "oswald500"), fill=(225, 225, 225, 230), anchor="ra")
        frame = Image.alpha_composite(frame, ov)
        fl = spec.get("flash")
        if fl and t >= fl["t"]:
            k = (t - fl["t"]) / fl.get("d", 0.3)
            red = Image.new("RGBA", (W, H), (150, 10, 20, int(255 * min(1, 0.4 + k))))
            rd = ImageDraw.Draw(red); cx, cy = W / 2, H / 2
            glyph(rd, "target", cx, cy, 150, (255, 255, 255, 230), (150, 10, 20, 255))
            frame = Image.alpha_composite(frame, red)
        if p is None: mg.finish(frame.convert("RGB")).save(a.o); return
        p.stdin.write(mg.finish(frame.convert("RGB")).tobytes())
    p.stdin.close(); p.wait(); print("wrote", a.o)


# ------------------------------------------------------------------ stat row
def person(d, cx, cy, h, col):
    k = h / 100
    d.ellipse([cx - 13 * k, cy - 50 * k, cx + 13 * k, cy - 24 * k], fill=col)
    d.rounded_rectangle([cx - 22 * k, cy - 20 * k, cx + 22 * k, cy + 18 * k], radius=10 * k, fill=col)
    d.rectangle([cx - 15 * k, cy + 10 * k, cx - 3 * k, cy + 50 * k], fill=col)
    d.rectangle([cx + 3 * k, cy + 10 * k, cx + 15 * k, cy + 50 * k], fill=col)


def city_bg(seed=2):
    """Dim top-down city blocks, a stand-in for the reference's darkened aerial city."""
    rs = random.Random(seed); img = Image.new("RGB", (int(W * 1.06), int(H * 1.06)), (16, 17, 20)); d = ImageDraw.Draw(img)
    y = -20
    while y < img.height:
        bh = rs.randint(90, 170); x = -20
        while x < img.width:
            bw = rs.randint(120, 260)
            for _ in range(rs.randint(2, 6)):
                ox, oy = rs.randint(0, bw - 40), rs.randint(0, bh - 40)
                g = rs.randint(32, 62)
                d.rectangle([x + ox, y + oy, x + ox + rs.randint(30, 80), y + oy + rs.randint(30, 70)], fill=(g, g, g + 4))
            x += bw + 26
        y += bh + 26
    return img.filter(ImageFilter.GaussianBlur(1.2))


def cmd_stat(a):
    base = ImageEnhance.Brightness(city_bg(a.seed) if not a.bg else mg.dark_map(a.bg)).enhance(0.8)
    n, red = a.n, a.red
    h = min(150, (W - 300) / n * 1.6); gap = min(h * 0.72, (W - 300) / n)
    xs = [W / 2 + (i - (n - 1) / 2) * gap for i in range(n)]
    fps = a.fps; N = int(round(a.dur * fps)); p = mg.writer(a.o, fps)
    for i in range(N):
        t = i / fps; u = i / max(1, N - 1)
        fr = mg.push(base, u, 0.04).convert("RGBA")
        ov = Image.new("RGBA", (W * 2, H * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
        for j, x in enumerate(xs):
            ap = ease_out((t - 0.15 - j * 0.05) / 0.3)
            if ap <= 0:
                continue
            on = j < red and t > 1.0 + j * a.step
            col = (RED if on else (150, 152, 156)) + (int(255 * ap),)
            person(d, x * 2, (H / 2 + 20 + 20 * (1 - ap)) * 2, h * 2, col)
        ov = ov.resize((W, H), Image.LANCZOS)
        if a.title:
            al = ease_out((t - 0.5) / 0.4)  # number up early: the narration says it while the figures fill
            if al > 0:
                ImageDraw.Draw(ov).text((W / 2, H / 2 - h * 0.95), a.title, font=F(96), fill=(255, 255, 255, int(255 * al)), anchor="mb")
        if a.caption:
            ImageDraw.Draw(ov).text((W - 60, 40), a.caption, font=F(24, "oswald500"), fill=(225, 225, 225, 230), anchor="ra")
        p.stdin.write(mg.finish(Image.alpha_composite(fr, ov).convert("RGB")).tobytes())
    p.stdin.close(); p.wait(); print("wrote", a.o)


# ------------------------------------------------------------------ per-shot overlay
def overlay_png(spec, out, size=(W, H), root="."):
    """Render a shot's HUD spec (dict) to a transparent PNG of `size`."""
    w, h = size; s = w / W
    img = Image.new("RGBA", (W * 2, H * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    S = lambda v: v * 2
    if spec.get("scope"):
        m = Image.new("L", img.size, 255); md = ImageDraw.Draw(m)
        r = S(430); cx, cy = S(W / 2), S(H / 2)
        md.ellipse([cx - r, cy - r, cx + r, cy + r], fill=0)
        m = m.filter(ImageFilter.GaussianBlur(S(6)))
        img.paste(Image.new("RGBA", img.size, (0, 0, 0, 255)), (0, 0), m)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            d.line([(cx + dx * S(30), cy + dy * S(30)), (cx + dx * r, cy + dy * r)], fill=(0, 0, 0, 255), width=S(3))
        d.line([(cx - S(18), cy), (cx + S(18), cy)], fill=(0, 0, 0, 255), width=S(2))
        d.line([(cx, cy - S(18)), (cx, cy + S(18))], fill=(0, 0, 0, 255), width=S(2))
        for k in range(1, 6):
            d.line([(cx + S(60 * k), cy - S(10)), (cx + S(60 * k), cy + S(10))], fill=(0, 0, 0, 255), width=S(2))
            d.line([(cx - S(60 * k), cy - S(10)), (cx - S(60 * k), cy + S(10))], fill=(0, 0, 0, 255), width=S(2))
    if spec.get("label"):
        y = S(60)
        if spec.get("kicker"):
            text_shadow(d, (S(70), y), spec["kicker"].upper(), F(S(30), "oswald500"), (215, 215, 215, 255), sh=S(2)); y += S(44)
        text_shadow(d, (S(70), y), spec["label"].upper(), F(S(spec.get("label_size", 78))), sh=S(3))
    if spec.get("note"):
        d.text((S(W - 60), S(40)), spec["note"], font=F(S(24), "oswald500"), fill=(225, 225, 225, 235), anchor="ra")
    pr = spec.get("progress")
    if pr:
        n, at = int(pr.get("stages", 4)), float(pr.get("at", 0))
        x0, x1, y = S(560), S(1300), S(H - 72)
        d.line([(x0, y), (x1 + S(60), y)], fill=(255, 255, 255, 220), width=S(3))
        kind = pr.get("icon", "car")
        for j in range(n):
            x = x0 + (x1 - x0) * j / max(1, n - 1)
            col = YEL if abs(j - at) < 0.5 else ((255, 255, 255) if j < at else (130, 132, 136))
            d.ellipse([x - S(30), y - S(30), x + S(30), y + S(30)], fill=(10, 10, 12, 230), outline=col + (255,), width=S(3))
            glyph(d, kind, x, y + S(2), S(46), col + (255,), (10, 10, 12, 230))
        if 0 <= at <= n - 1 and abs(at - round(at)) > 0.01:  # between stages: a yellow travelling dot
            x = x0 + (x1 - x0) * at / max(1, n - 1)
            d.ellipse([x - S(10), y - S(10), x + S(10), y + S(10)], fill=YEL + (255,))
        if pr.get("threat"):
            b = hex_badge(S(34), pr.get("threat_icon", "target"), 0.9)
            img.alpha_composite(b, (int(x1 + S(130) - b.width / 2), int(y - b.height / 2)))
            text_shadow(d, (x1 + S(190), y), pr["threat"].upper(), F(S(40)), (255, 60, 70, 255), anchor="lm", sh=S(2))
    po = spec.get("portrait")
    if po:
        side = S(po.get("size", 420)); cx = S(W * po.get("x", 0.72)); cy = S(H * po.get("y", 0.45))
        ph = ImageOps.fit(Image.open(os.path.join(root, po["img"])).convert("L"), (side, side))
        ph = ImageEnhance.Contrast(ph).enhance(1.25).convert("RGBA")
        fr = S(12)
        d.rectangle([cx - side / 2 - fr, cy - side / 2 - fr, cx + side / 2 + fr, cy + side / 2 + fr], fill=(245, 245, 245, 255))
        img.alpha_composite(ph, (int(cx - side / 2), int(cy - side / 2)))
        if po.get("name"):
            fn = F(S(po.get("name_size", 110)))
            text_shadow(d, (cx, cy + side / 2 + S(10)), po["name"].upper(), fn, anchor="ms", sh=S(4))
    qu = spec.get("quote")
    if qu:  # spoken words from a source: who, then the line, low and centred on a dark fade
        g = Image.linear_gradient("L").resize((img.width, S(360))).point(lambda v: int(v * 0.9)); img.paste((0, 0, 0, 255), (0, img.height - S(360)), g)
        text_shadow(d, (S(W / 2), S(H - 178)), qu.get("who", "").upper(), F(S(34), "oswald500"), tuple(qu.get("color", (255, 190, 90))) + (255,), anchor="ms", sh=S(2))
        text_shadow(d, (S(W / 2), S(H - 92)), "\u201c" + qu["text"] + "\u201d", F(S(qu.get("size", 68))), anchor="ms", sh=S(3))
    ro = spec.get("readout")
    if ro:
        x, y = S(W - 90), S(H - 70)
        if ro.get("shade"):  # dark fade behind the number, for busy or bright pictures
            g = Image.linear_gradient("L").resize((img.width, S(330))).point(lambda v: int(v * 0.95)); img.paste((0, 0, 0, 255), (0, img.height - S(330)), g)
        d.text((x, y), str(ro.get("unit", "")).upper(), font=F(S(40), "oswald500"), fill=(230, 230, 230, 255), anchor="rs")
        uw = d.textlength(str(ro.get("unit", "")).upper(), font=F(S(40), "oswald500"))
        text_shadow(d, (x - uw - S(16), y), str(ro["value"]), F(S(120)), anchor="rs", sh=S(3))
        if ro.get("arrows"):
            ax = x - uw - S(16) - d.textlength(str(ro["value"]), font=F(S(120))) - S(40)
            for k in range(3):
                d.polygon([(ax - S(26 * k), y - S(50)), (ax - S(26 * k) - S(18), y - S(68)), (ax - S(26 * k) - S(18), y - S(32))], fill=(255, 255, 255, 255 - 70 * k))
    img.resize((w, h), Image.LANCZOS).save(out)
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("route"); p.add_argument("-o", required=True); p.add_argument("--fps", type=int, default=30)
    p.add_argument("--dur", type=float, default=6); p.add_argument("--path", required=True)
    p.add_argument("--stops", default=""); p.add_argument("--hexes", default=""); p.add_argument("--borders", default="")
    p.add_argument("--dist", type=float, default=0); p.add_argument("--units", default="MI")
    p.add_argument("--alt-units", default=""); p.add_argument("--alt-factor", type=float, default=1.609)
    p.add_argument("--caption", default=""); p.add_argument("--bg"); p.add_argument("--seed", type=int, default=4)
    p.add_argument("--draw", type=float, default=0.8, help="fraction of the clip the route takes to draw on")
    p.add_argument("--hex-r", type=float, default=92)
    p = sp.add_parser("stat"); p.add_argument("-o", required=True); p.add_argument("--fps", type=int, default=30)
    p.add_argument("--dur", type=float, default=5); p.add_argument("--n", type=int, default=10); p.add_argument("--red", type=int, default=3)
    p.add_argument("--step", type=float, default=0.25); p.add_argument("--title", default=""); p.add_argument("--caption", default="")
    p.add_argument("--bg"); p.add_argument("--seed", type=int, default=2)
    p = sp.add_parser("geomap", help="map on real coordinates with camera moves (JSON spec)")
    p.add_argument("spec"); p.add_argument("-o", required=True); p.add_argument("--still", type=float, help="one frame at this second, to an image")
    p = sp.add_parser("overlay"); p.add_argument("spec"); p.add_argument("-o", required=True)
    a = ap.parse_args()
    mg.vignette_mask = mg.vignette()
    if a.cmd == "geomap":
        cmd_geomap(a)
    elif a.cmd == "route":
        cmd_route(a)
    elif a.cmd == "stat":
        cmd_stat(a)
    else:
        overlay_png(json.loads(a.spec), a.o)
