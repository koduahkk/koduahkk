#!/usr/bin/env python3
"""Bake an engine object (period car, truck, pram, human, helicopter...) into a comic-look PNG sprite with a
clean transparent background, for scripts/collage.py. Use it when the icon library has nothing period-correct
(e.g. a 1930s limousine): model once, then animate it flat at 2D speed.

The object is rendered twice, on magenta and on green; the difference between the two gives an exact
alpha matte (no colour-key fringes), then the result is trimmed to its bounding box.

usage: bake_sprite.py out.png --make period.vintageCar --args '{"kind":"limo"}' [--yaw 0] [--elev 6]
                      [--size 1600] [--look flat] [--setup "obj.rotation.y=0.2"] [--t 0.5] [--ink 4]
                      [--frames 8 [--period 1.1]]
  period vehicles: yaw 0 = side view facing right, 180 = facing left, 90 = front, 30-60 = three-quarter.
  humans: yaw 90 = side view facing left, 270 = facing right, 0 = facing camera (or flip in collage.py).
  --ink N    N px ink outline round the silhouette (default 4), like find_assets.py cut-outs.
  --frames N bake an animation cycle (e.g. a walk) as out_00.png ... out_NN.png, all cropped to one box so the
             feet stay put; --period defaults to the object's own walk-cycle length. Use them in collage.py as
             a sprite's "frames" list.
  --src F    with --make found.model: a model fetched by find_models.py (args go to found.model: size, paint...)
examples:
  bake_sprite.py assets/2d/limo.png --make period.vintageCar --args '{"kind":"limo","flags":true}'
  bake_sprite.py assets/2d/barrel.png --make found.model --src assets/models/barrel/Barrel_01_1k.gltf --yaw 20
  bake_sprite.py assets/2d/woman.png --make humans.human --yaw 90 --frames 8 \\
      --args '{"body":"woman","outfit":"coat","hat":"cloche","walk":true,"upper":"push","speed":0.8}'
"""
import json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ENGINE = os.path.join(HERE, "..", "engine")
BGS = ("#ff00ff", "#00ff00")


def render(params, t, size, look, tmp, tag):
    shots, log = [], ""
    for i, bg in enumerate(BGS):
        f = os.path.join(tmp, f"{tag}_{i}.png")
        r = subprocess.run(["node", os.path.join(ENGINE, "render.mjs"), os.path.join(ENGINE, "scenes", "sprite.js"),
                            "--still", str(t), "-o", f, "--size", f"{size}x{size}", "--look", look,
                            "--params", json.dumps({**params, "bg": bg})], check=True, capture_output=True, text=True)
        log += r.stderr
        shots.append(np.asarray(Image.open(f).convert("RGB")).astype(np.float32))
    c1, c2 = shots
    b1, b2 = np.median(c1[:8, :8].reshape(-1, 3), 0), np.median(c2[:8, :8].reshape(-1, 3), 0)
    # C = a*F + (1-a)*B for both backgrounds  ->  C1 - C2 = (1-a)(B1 - B2)
    db = b1 - b2
    a = 1 - ((c1 - c2) @ db) / (db @ db)
    a = np.clip((a - 0.06) / 0.88, 0, 1)  # clean grain/halftone speckle in the background
    fg = np.where(a[..., None] > 0.02, (c1 - (1 - a[..., None]) * b1) / np.maximum(a[..., None], 0.02), 0)
    im = Image.fromarray(np.dstack([np.clip(fg, 0, 255), a * 255]).astype(np.uint8), "RGBA")
    m = re.search(r"SPRITE_CYCLE ([\d.]+)", log)
    return im, float(m.group(1)) if m else 0.0


def main(a):
    if not a or a[0] in ("-h", "--help"):
        print(__doc__); return
    opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    out = os.path.abspath(a[0])
    size, look, ink = int(opt("--size", 1600)), opt("--look", "flat"), int(opt("--ink", 4))
    params = {"make": opt("--make", "period.vintageCar"), "args": json.loads(opt("--args", "{}")),
              "yaw": float(opt("--yaw", 0)), "elev": float(opt("--elev", 6))}
    if opt("--src"):  # a found model: --make found.model --src assets/models/x/x.gltf --args '{"length":5}'
        params["src"] = os.path.abspath(opt("--src"))
    if opt("--setup"):
        params["setup"] = opt("--setup")
    if opt("--fov"):
        params["fov"] = float(opt("--fov"))
    tmp = tempfile.mkdtemp()
    n = int(opt("--frames", 1))
    t0 = float(opt("--t", 0.5))
    first, cycle = render(params, t0, size, look, tmp, "f0")
    if n == 1:
        ims = [first]
    else:
        period = float(opt("--period", cycle or 1.0))
        ts = [t0 + k * period / n for k in range(1, n)]
        with ThreadPoolExecutor(3) as ex:
            ims = [first] + [r[0] for r in ex.map(lambda kt: render(params, kt[1], size, look, tmp, f"f{kt[0]}"),
                                                   enumerate(ts, 1))]
        print(f"cycle {period:.3f} s over {n} frames -> collage frame rate {n / period:.2f} fps")
    # one crop box for all frames (feet stay anchored), then ink
    boxes = [im.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox() for im in ims]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    sys.path.insert(0, HERE)
    from find_assets import comic, log
    os.makedirs(os.path.dirname(out), exist_ok=True)
    for k, im in enumerate(ims):
        im = im.crop(box)
        if ink:
            im = comic(im, ink=ink)
        p = out if n == 1 else re.sub(r"\.png$", f"_{k:02d}.png", out)
        im.save(p)
        print("wrote", p, im.size)
    name = os.path.splitext(os.path.basename(out))[0]
    person = (params.get("args") or {}).get("person")
    if person:   # a ready-dressed person from the people library: carry its pack's licence and credit
        lib = json.load(open(os.path.join(ENGINE, "assets", "people", "index.json")))
        packs = json.load(open(os.path.join(ENGINE, "assets", "people", "packs.json")))
        pk = packs[lib[person]["pack"]]
        log(os.path.dirname(out), name, f"people:{person} ({pk['source']})", pk["licence"], pk["credit"])
    else:
        log(os.path.dirname(out), name, f"engine:{params['make']}", "own", "made in the engine (no attribution)")


if __name__ == "__main__":
    main(sys.argv[1:])
