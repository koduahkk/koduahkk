#!/usr/bin/env python3
"""Fast 2D shot compositor: layered cut-outs with parallax, in the comic look. No WebGL, no 3D models.
About 8x faster than an engine scene (0.08 s/frame on 4 cores). Use it for shots that read well flat: side-on passes, establishing
wides, props on a table, crowds, title cards with cut-outs. Use engine scenes where the camera must
travel in depth (orbits, fly-throughs, push-ins round objects).

Sprites come from scripts/find_assets.py (or any transparent PNG). A shot is a JSON spec:

{ "dur": 4.5, "fps": 30, "seed": 3,
  "camera": [[0, 0, 0, 1.0], [4.5, 600, 0, 1.08]],      # [t, x, y, zoom]: world px at depth 1, eased
  "layers": [
    {"type": "sky", "colors": ["#7f98b8", "#dfe4e8"]},
    {"type": "ridge", "depth": 0.08, "y": 560, "amp": 260, "color": "#8b97a8", "snow": "#eef2f5", "snow_frac": 0.3, "seed": 1},
    {"type": "birds", "depth": 0.2, "keys": [[0, 500, 260], [4.5, 900, 230]], "count": 4, "size": 14, "flap": 9},
    {"type": "ridge", "depth": 0.3, "y": 700, "amp": 120, "color": "#47603c", "rough": 0.6},
    {"type": "scatter", "src": "assets/2d/pine.png", "depth": 0.5, "count": 60, "x": [-800, 3200],
     "y": [640, 720], "h": [120, 220], "seed": 2},
    {"type": "ground", "depth": 1, "y": 760, "color": "#55613f"},
    {"type": "band", "depth": 1, "y": 820, "h": 90, "color": "#6b6f73", "dash": "#d9d6c8"},
    {"type": "sprite", "src": "assets/2d/limo.png", "depth": 1, "h": 210, "keys": [[0, -400, 860], [4.5, 1900, 860]],
     "bob": 3, "shadow": true, "flip": false, "t0": 0, "t1": 4.5},
    {"type": "sprite", "frames": ["assets/2d/woman_00.png", "...", "assets/2d/woman_07.png"], "frame_fps": 4.8,
     "depth": 1, "h": 330, "keys": [[0, 300, 900], [4.5, 700, 900]]},   # walk cycle from bake_sprite.py --frames
    {"type": "scatter", "src": "assets/2d/bush.png", "depth": 1.6, "count": 8, "x": [-600, 3000], "y": [1080, 1130],
     "h": [220, 340], "seed": 5},
    {"type": "text", "text": "BERCHTESGADEN, 1944", "x": 90, "y": 900, "size": 54, "t0": 0.5}
  ],
  "look": {"paper": 0.10, "vignette": 0.35, "poster": 0, "shake": 0}
}
Positions are bottom-centre anchors in world px (1920x1080 frame at zoom 1). depth 0 = fixed to the frame,
1 = moves with the camera, >1 = foreground that slides past faster. Paths are relative to the spec file.

usage: collage.py spec.json -o out.mp4 [--still 2.0 -o f.png] [--jobs 4] [--size 1920x1080]
"""
import json, math, os, random, subprocess, sys
from functools import lru_cache
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "..", "assets", "fonts", "oswald-latin-700-normal.woff")
INK = (17, 17, 22, 255)
S = {}  # per-process state: spec, root, size


def hexrgb(h, a=255):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


def smooth(u):
    return u * u * (3 - 2 * u)


def keyed(keys, t, ease=True):
    """keys [[t, v1, v2, ...], ...] -> values at t (smoothstep between keys)."""
    if t <= keys[0][0]:
        return keys[0][1:]
    for a, b in zip(keys, keys[1:]):
        if t <= b[0]:
            u = (t - a[0]) / max(1e-9, b[0] - a[0])
            u = smooth(u) if ease else u
            return [x + (y - x) * u for x, y in zip(a[1:], b[1:])]
    return keys[-1][1:]


@lru_cache(maxsize=64)
def sprite_src(path):
    return Image.open(path).convert("RGBA")


@lru_cache(maxsize=64)
def _mip(path, h):
    im = sprite_src(path)
    while im.height > 3 * h:
        im = im.resize((max(1, im.width // 2), max(1, im.height // 2)), Image.BILINEAR)
    return im


def q(h):
    """Quantise sprite sizes to ~1.5 % steps: zooming cameras then re-use cached resizes."""
    return max(2, round(1.015 ** round(math.log(max(h, 2), 1.015))))


@lru_cache(maxsize=1024)
def sprite(path, h, flip):
    im = sprite_src(path)
    h = max(2, int(h))
    if im.height > 3 * h:  # big source: go via a cached half-size mip so the resize stays cheap
        im = _mip(path, h)
    w = max(2, round(im.width * h / im.height))
    im = im.resize((w, h), Image.LANCZOS)
    return im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im


def ridge_poly(L, W, H, seed):
    """Mountain/hill silhouette across a wide world span, as a list of (x, y) in world px."""
    rnd = random.Random(seed)
    span = L.get("span", [-1500, 4500])
    amp, base, rough = L.get("amp", 200), L.get("y", 600), L.get("rough", 0.45)
    ph = [rnd.uniform(0, 6.28) for _ in range(6)]
    fr = [rnd.uniform(0.6, 1.4) for _ in range(6)]
    pts = []
    for x in range(int(span[0]), int(span[1]) + 1, 12):
        v = 0
        for o in range(5):
            f = (0.0016 * 2 ** o) * fr[o]
            w = math.sin(x * f + ph[o])
            # alpine: ridged waves (sharp crests); hills: soft sines
            v += (rough ** o) * ((1 - abs(w)) ** 1.3 if L.get("peaks", True) else 0.5 + 0.5 * w)
        pts.append((x, base - amp * v / (1.6 if L.get("peaks", True) else 1.4)))
    return pts


def static_layer(L, W, H, idx):
    """Pre-render wide strips (ridges, ground, bands) once; per frame they are just pasted with an offset."""
    span = L.get("span", [-1500, 4500])
    ox = -span[0]
    w = span[1] - span[0]
    im = Image.new("RGBA", (w, H * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    t = L["type"]
    if t == "ridge":
        pts = [(x + ox, y) for x, y in ridge_poly(L, W, H, L.get("seed", idx))]
        d.polygon(pts + [(w, H * 2), (0, H * 2)], fill=hexrgb(L["color"]))
        if L.get("snow"):
            top = min(y for _, y in pts)  # snow on the top `snow_frac` of the range's height
            sl = top + (L.get("y", 600) - top) * L.get("snow_frac", 0.3)
            snow = Image.new("RGBA", im.size, (0, 0, 0, 0))
            ImageDraw.Draw(snow).polygon(pts + [(w, H * 2), (0, H * 2)], fill=hexrgb(L["snow"]))
            mask = Image.new("L", im.size, 0)
            md = ImageDraw.Draw(mask)
            rnd = random.Random(L.get("seed", idx) + 9)
            md.polygon([(0, 0), (w, 0)] + [(x, sl + 30 * math.sin(x * 0.02) + rnd.uniform(-14, 14))
                                           for x in range(w, -1, -24)], fill=255)
            im.paste(snow, (0, 0), ImageChops.multiply(mask, snow.getchannel("A")))
        d.line(pts, fill=INK, width=L.get("ink", 4), joint="curve")
    elif t == "ground":
        d.rectangle([0, L["y"], w, H * 2], fill=hexrgb(L["color"]))
        if L.get("ink", 3):
            d.line([(0, L["y"]), (w, L["y"])], fill=INK, width=L.get("ink", 3))
    elif t == "band":
        y0, y1 = L["y"], L["y"] + L["h"]
        d.rectangle([0, y0, w, y1], fill=hexrgb(L["color"]))
        d.line([(0, y0), (w, y0)], fill=INK, width=3)
        d.line([(0, y1), (w, y1)], fill=INK, width=3)
        if L.get("dash"):
            ym = (y0 + y1) // 2
            for x in range(0, w, 160):
                d.rectangle([x, ym - 4, x + 80, ym + 4], fill=hexrgb(L["dash"]))
    return im, ox


def scatter_items(L, idx):
    rnd = random.Random(L.get("seed", idx))
    srcs = L.get("srcs") or [L["src"]]
    items = [(rnd.uniform(*L["x"]), rnd.uniform(*L["y"]), rnd.uniform(*L["h"]), rnd.choice(srcs),
              L.get("flip_random", True) and rnd.random() < 0.5) for _ in range(L["count"])]
    return sorted(items, key=lambda i: i[1])  # far (higher on screen) first


def init(spec_path, W, H):
    spec = json.load(open(spec_path))
    root = os.path.dirname(os.path.abspath(spec_path))
    S.update(spec=spec, root=root, W=W, H=H, statics={}, scat={})
    for i, L in enumerate(spec["layers"]):
        for k in ("src",):
            if k in L:
                L[k] = os.path.join(root, L[k])
        for k in ("srcs", "frames"):
            if k in L:
                L[k] = [os.path.join(root, s) for s in L[k]]
        if L["type"] in ("ridge", "ground", "band"):
            S["statics"][i] = static_layer(L, W, H, i)
        if L["type"] == "scatter":
            S["scat"][i] = scatter_items(L, i)
    look = spec.get("look", {})
    # paper grain + vignette, computed once
    rnd = random.Random(7)
    noise = Image.effect_noise((W // 4, H // 4), 40).resize((W, H), Image.BICUBIC).convert("L")
    S["paper"] = noise.point(lambda v: 255 - int((255 - v) * look.get("paper", 0.1)))
    vig = Image.radial_gradient("L").resize((W, H))
    vig = vig.point(lambda v: 255 - int(max(0, v - 90) * look.get("vignette", 0.35) * 1.6))
    S["tex"] = Image.merge("RGB", [ImageChops.multiply(S["paper"], vig)] * 3)  # paper x vignette, once


def frame(t):
    spec, W, H = S["spec"], S["W"], S["H"]
    cx, cy, zoom = keyed(spec.get("camera", [[0, 0, 0, 1]]), t)
    look = spec.get("look", {})
    if look.get("shake"):
        cx += look["shake"] * (math.sin(t * 37) + 0.5 * math.sin(t * 61))
        cy += look["shake"] * 0.6 * math.sin(t * 43)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 255))

    def to_screen(x, y, depth):
        z = 1 + (zoom - 1) * min(depth, 2)
        return W / 2 + (x - W / 2 - cx * depth) * z, H / 2 + (y - H / 2 - cy * depth) * z, z

    for i, L in enumerate(spec["layers"]):
        if not (L.get("t0", -1) <= t <= L.get("t1", 1e9)):
            continue
        fade = 1.0
        if "t0" in L and L.get("fadein", 0):
            fade = min(1, (t - L["t0"]) / L["fadein"])
        typ, depth = L["type"], L.get("depth", 1)
        if typ == "sky":
            if "sky" not in S:
                a, b = hexrgb(L["colors"][0]), hexrgb(L["colors"][1])
                g = Image.linear_gradient("L").resize((W, H))
                S["sky"] = Image.composite(Image.new("RGBA", (W, H), b), Image.new("RGBA", (W, H), a), g)
            img.paste(S["sky"])
        elif typ in ("ridge", "ground", "band"):
            strip, ox = S["statics"][i]
            x0, y0, z = to_screen(-ox, 0, depth)
            if abs(z - 1) > 1e-3:  # zoomed: crop the visible window first, then scale only that
                l, tp = max(0, -x0 / z), max(0, -y0 / z)
                r, b = min(strip.width, l + W / z + 2), min(strip.height, tp + H / z + 2)
                if r > l and b > tp:
                    li, ti = int(l), int(tp)  # crop (cheap) before resize: resize premultiplies its whole input
                    win = strip.crop((li, ti, int(r) + 1, int(b) + 1)).resize((round((int(r) + 1 - li) * z), round((int(b) + 1 - ti) * z)), Image.BILINEAR)
                    l, tp = li, ti
                    _paste(img, win, x0 + l * z, y0 + tp * z)
            else:
                _paste(img, strip, x0, y0)
        elif typ == "scatter":
            for (x, y, h, src, fl) in S["scat"][i]:
                sx, sy, z = to_screen(x, y, depth)
                hh = h * z
                if sx < -hh * 2 or sx > W + hh * 2:
                    continue
                sp = sprite(src, q(hh), fl)
                _paste(img, sp, sx - sp.width / 2, sy - sp.height)
        elif typ == "sprite":
            x, y = keyed(L["keys"], t, L.get("ease", False))[:2] if "keys" in L else (L["x"], L["y"])
            if L.get("bob"):
                y -= L["bob"] * abs(math.sin(t * L.get("bob_hz", 9) + i))
            sx, sy, z = to_screen(x, y, depth)
            src = L["frames"][int(t * L.get("frame_fps", 8)) % len(L["frames"])] if "frames" in L else L["src"]
            sp = sprite(src, q(L["h"] * z), L.get("flip", False))
            if L.get("rot"):
                sp = sp.rotate(L["rot"], expand=True, resample=Image.BICUBIC)
            if L.get("shadow"):
                sh = Image.new("RGBA", (sp.width, max(4, sp.height // 9)), (0, 0, 0, 0))
                ImageDraw.Draw(sh).ellipse([0, 0, sh.width - 1, sh.height - 1], fill=(0, 0, 0, 90))
                _paste(img, sh, sx - sh.width / 2, sy - sh.height * 0.6)
            if fade < 1:
                sp = sp.copy(); sp.putalpha(sp.getchannel("A").point(lambda v: int(v * fade)))
            _paste(img, sp, sx - sp.width / 2, sy - sp.height)
        elif typ == "birds":  # flapping "v" strokes, drawn not sprites: crisp at any size
            d = ImageDraw.Draw(img)
            rnd = random.Random(L.get("seed", 3))
            for k in range(L.get("count", 4)):
                ox, oy = rnd.uniform(-90, 90), rnd.uniform(-40, 40)
                x, y = keyed(L["keys"], t, False)
                sx, sy, z = to_screen(x + ox, y + oy + 6 * math.sin(t * 2 + k), depth)
                s_ = L.get("size", 14) * z * rnd.uniform(0.8, 1.2)
                f = math.sin(t * L.get("flap", 9) + k * 1.7)
                d.line([(sx - s_, sy - s_ * 0.5 * f), (sx, sy + s_ * 0.15), (sx + s_, sy - s_ * 0.5 * f)],
                       fill=hexrgb(L.get("color", "#26262c")), width=max(2, round(s_ / 5)), joint="curve")
        elif typ == "text":
            d = ImageDraw.Draw(img)
            f = ImageFont.truetype(FONT, L.get("size", 54))
            a = int(255 * fade)
            d.text((L["x"] + 3, L["y"] + 3), L["text"], font=f, fill=(0, 0, 0, a // 2))
            d.text((L["x"], L["y"]), L["text"], font=f, fill=hexrgb(L.get("color", "#ffffff"), a))
    rgb = img.convert("RGB")
    if look.get("poster"):
        from PIL import ImageOps
        rgb = ImageOps.posterize(rgb, look["poster"])
    rgb = ImageChops.multiply(rgb, S["tex"])
    return rgb


def _paste(img, sp, x, y):
    x, y = round(x), round(y)
    W, H = img.size
    l, t = max(0, -x), max(0, -y)
    r, b = min(sp.width, W - x), min(sp.height, H - y)
    if r > l and b > t:
        img.alpha_composite(sp, (x + l, y + t), (l, t, r, b))


def _work(args):
    return frame(args).tobytes()


def main(a):
    if not a or a[0] in ("-h", "--help"):
        print(__doc__); return
    opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    spec_path = a[0]
    W, H = map(int, opt("--size", "1920x1080").split("x"))
    out = opt("-o", spec_path.replace(".json", ".mp4"))
    spec = json.load(open(spec_path))
    fps = int(opt("--fps", spec.get("fps", 30)))
    if opt("--still") is not None:
        init(spec_path, W, H)
        frame(float(opt("--still"))).save(out); print("wrote", out); return
    n = round(float(opt("--dur", spec["dur"])) * fps)
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                           "-r", str(fps), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "17",
                           "-preset", "medium", out], stdin=subprocess.PIPE)
    import time
    t0 = time.time()
    with Pool(int(opt("--jobs", os.cpu_count() or 4)), initializer=init, initargs=(spec_path, W, H)) as pool:
        for i, buf in enumerate(pool.imap(_work, [k / fps for k in range(n)], chunksize=4)):
            ff.stdin.write(buf)
    ff.stdin.close(); ff.wait()
    print(f"wrote {out} ({n} frames, {time.time() - t0:.1f} s)")


if __name__ == "__main__":
    main(sys.argv[1:])
