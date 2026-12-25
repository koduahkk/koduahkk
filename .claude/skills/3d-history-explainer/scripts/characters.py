#!/usr/bin/env python3
"""The film's main characters: can nobody be taken for somebody else? (guide: references/characters.md)
  characters.py check  <characters.json>            what differs between every two, from far and near; what is missing in the entries
  characters.py sheet  <characters.json> -o dir     pictures: whole, faces, outlines only, small as in a wide shot; and how alike the outlines are
Uses engine/lib/character.js, so the sheet shows exactly the people of the film."""
import argparse, json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); ENG = os.path.join(HERE, "..", "engine"); SCENE = os.path.join(ENG, "scenes_tools", "characters.js")
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sp = ap.add_subparsers(dest="c", required=True)
for c in ("check", "sheet"):
    p = sp.add_parser(c); p.add_argument("file")
    if c == "sheet": p.add_argument("-o", required=True)
a = ap.parse_args(); f = os.path.abspath(a.file); C = {k: v for k, v in json.load(open(f)).items() if k[0] != "_"}; n = len(C)
def render(name, size, params, t="1"):
    out = os.path.join(a.o if a.c == "sheet" else "/tmp", name + ".jpg"); r = subprocess.run(["node", os.path.join(ENG, "render.mjs"), SCENE, "--look", "flat", "--size", size, "--stills", t, "--params", json.dumps({"file": f, **params}), "-o", out], capture_output=True, text=True)
    if r.returncode: sys.exit(r.stderr[-1500:])
    return out.replace(".jpg", "_0.jpg"), [l.split("note: ")[1] for l in r.stderr.split("\n") if "note: " in l]
bad = []
for k, d in C.items():
    for need in ("name", "role", "head", "height"):
        if need not in d: bad.append(f"{k}: no {need}")
    if d.get("real") and not d.get("known"): bad.append(f"{k} stands for a real person: write what is known (age, height, uniform) with a source")
if n > 7: bad.append(f"{n} main characters: more than about five are hard to keep apart; let some be people of the story without a face or a name")
if a.c == "check":
    pic, notes = render("characters_check", "320x180", {})
else:
    os.makedirs(a.o, exist_ok=True); from PIL import Image, ImageDraw, ImageFont; import numpy as np
    W = max(960, 320 * n); fv = 2 * np.degrees(np.arctan((0.92 * n / 2 + 0.05) / 7.4 / (W / 860))); w0 = {"fov": round(float(fv) * 1.0, 2), "d": 7.4, "gap": 0.92, "y": 0.97, "crisp": 1}
    fc = 2 * np.degrees(np.arctan((0.55 * n / 2 + 0.03) / 7 / (W / 620)))
    jobs = {"whole": (f"{W}x860", w0), "faces": (f"{W}x620", {"close": 1, "gap": 0.55, "fov": round(float(fc), 2), "d": 7, "y": 1.6, "crisp": 1}), "dark": (f"{W}x860", {**w0, "dark": 1})}
    with ThreadPoolExecutor(2) as ex: res = dict(zip(jobs, ex.map(lambda j: render(j[0], *j[1]), jobs.items())))
    notes = res["whole"][1]; im = {k: Image.open(v[0]).convert("RGB") for k, v in res.items()}; F = lambda s: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", s)
    # outlines: every one cut out, standing on the same floor, in the same scale; share of the area that is common
    g = np.asarray(im["dark"].convert("L")) < 70; cw = W / n; cut = []
    for i in range(n):
        m = g[:, int(i * cw):int((i + 1) * cw)]; ys, xs = np.nonzero(m); cx = int(np.median(xs)); q = np.zeros((860, 400), bool); x0 = cx - 200; s = m[:, max(0, x0):x0 + 400]; q[:, max(0, -x0):max(0, -x0) + s.shape[1]] = s; cut.append(q)
    ids = list(C); pairs = sorted(((float((cut[i] & cut[j]).sum() / (cut[i] | cut[j]).sum()), ids[i], ids[j]) for i in range(n) for j in range(i)), reverse=True)
    print("outlines, share in common:", ", ".join(f"{x}/{y} {s:.2f}" for s, x, y in pairs[:4])); notes += [f"{x} and {y}: outlines {s:.2f} the same: another hat, height, build or coat" for s, x, y in pairs if s > 0.88]
    small = im["whole"].resize((W // 5, 172), Image.LANCZOS).resize((W, 860), Image.NEAREST).crop((0, 60, W, 800)); S = Image.new("RGB", (W, 1990), "#f2efe8"); d = ImageDraw.Draw(S); S.paste(im["whole"], (0, 60)); S.paste(im["faces"], (0, 920)); S.paste(im["dark"].resize((W // 2, 430), Image.LANCZOS), (0, 1540)); S.paste(small.resize((W // 2, 370), Image.NEAREST), (W // 2, 1570)); d.text((20, 1945), "Outlines only", fill="#222", font=F(26)); d.text((W // 2 + 20, 1945), "Small, as in a wide shot", fill="#222", font=F(26))
    for i, k in enumerate(ids): t = C[k].get("name", k); d.text((cw * (i + 0.5), 30), t, fill="#1a1a1a", font=F(24), anchor="mm")
    S.save(os.path.join(a.o, "cast_sheet.jpg"), quality=92); print("wrote", os.path.join(a.o, "cast_sheet.jpg"))
for q in bad + notes: print("  " + q)
print(f"{len(bad + notes)} things to look at" if bad + notes else "all can be told apart")
