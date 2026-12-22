#!/usr/bin/env python3
"""Review sheets for a video before anything is rendered: stills AND motion.

usage: review.py shots.json [--part N] [--shots 3,5] [--frames 6] [--jobs 3] [-o reviews/part1]
Writes <o>_stills.jpg (one numbered frame per shot, with its HUD, the frame chosen by "at") and <o>_motion.jpg (one row
of evenly spaced frames per shot, first to last), so movement is judged, not guessed. Also checks every shot and prints
what looks wrong: near-black or blown-out frames, an image that hardly changes (dead shot), and page errors.
Shots: 3D scenes (.js) are rendered at 480x270 (strip) and 960x540 (still); video/image sources are sampled.
Optional per shot: "at": seconds for the still, "say": narration shown under it, "dark_ok"/"still_ok"/"bright_ok": true.
"""
import argparse, json, os, subprocess, sys, tempfile, glob
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from hud import overlay_png, F  # noqa: E402
ENG = os.path.join(HERE, "..", "engine", "render.mjs")

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("shots"); ap.add_argument("--part", type=int); ap.add_argument("--shots", dest="only"); ap.add_argument("--frames", type=int, default=6)
ap.add_argument("--jobs", type=int, default=3); ap.add_argument("-o", default=None); ap.add_argument("--cols", type=int, default=3)
a = ap.parse_args()
spec = json.load(open(a.shots)); root = os.path.dirname(os.path.abspath(a.shots)); tmp = tempfile.mkdtemp(prefix="review_")
out = os.path.join(root, a.o or f"reviews/part{a.part or 0}"); os.makedirs(os.path.dirname(out), exist_ok=True)
pick = {int(x) for x in a.only.split(",")} if a.only else None
shots = [(i, s) for i, s in enumerate(spec["shots"], 1) if (a.part is None or s.get("part") == a.part) and (pick is None or i in pick)]


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True); return [l for l in (r.stdout + r.stderr).splitlines() if "GL Driver" not in l and "wrote" not in l] + ([f"exit {r.returncode}"] if r.returncode else [])


def job(item):
    i, s = item; src = os.path.join(root, s["src"]); d = s["dur"]; n = a.frames; at = s.get("at", d * 0.55); log = []; still = f"{tmp}/s{i}.jpg"
    if src.endswith(".js"):
        base = ["node", ENG, src, "--look", s.get("look", spec.get("look", "none")), "--params", json.dumps(s.get("params", {}))]
        if s.get("warp"):  # the shot runs on the narration's clock: "at" is a scene second, find its film second
            base += ["--warp", json.dumps(s["warp"])]; at = min((abs(q - at), p) for p, q in s["warp"])[1]
        log += run(base + ["--still", str(at), "-o", still, "--size", "960x540"])
        log += run(base + ["--dur", str(d), "--fps", f"{n / d:.5f}", "-o", f"{tmp}/m{i}.mp4", "--size", "480x270"])
        run(["ffmpeg", "-v", "error", "-y", "-i", f"{tmp}/m{i}.mp4", f"{tmp}/f{i}_%d.png"])
    else:
        run(["ffmpeg", "-v", "error", "-y", "-ss", str(at), "-i", src, "-frames:v", "1", "-vf", "scale=960:540", still])
        for k in range(n): run(["ffmpeg", "-v", "error", "-y", "-ss", f"{d * (k + .5) / n:.3f}", "-i", src, "-frames:v", "1", "-vf", "scale=480:270", f"{tmp}/f{i}_{k + 1}.png"])
    fr = [Image.open(p).convert("RGB") for p in sorted(glob.glob(f"{tmp}/f{i}_*.png"), key=lambda p: int(p.rsplit("_", 1)[1][:-4]))[:n]]
    if s.get("hud") and os.path.exists(still):
        im = Image.open(still).convert("RGBA"); im.alpha_composite(Image.open(overlay_png(s["hud"], f"{tmp}/h{i}.png", (960, 540), root))); im.convert("RGB").save(still, quality=92)
    bad = [l for l in log if "rror" in l or l.startswith("exit")]
    if len(fr) < n: bad.append(f"only {len(fr)} of {n} frames")
    g = [np.asarray(f.convert("L"), float) for f in fr]
    if g:
        m = [x.mean() for x in g]; hot = max((x > 246).mean() for x in g); mv = [np.abs(p - q).mean() for p, q in zip(g, g[1:])]
        if np.median(m) < 9 and not s.get("dark_ok"): bad.append(f"very dark (mean {np.median(m):.0f})")
        if hot > 0.22 and not s.get("bright_ok"): bad.append(f"blown out ({hot:.0%} white)")
        if mv and max(mv) < 1.2 and not s.get("still_ok"): bad.append("hardly moves")
    return i, s, still, fr, bad


with ThreadPoolExecutor(a.jobs) as ex: res = list(ex.map(job, shots))
name = lambda s: os.path.splitext(os.path.basename(s["src"]))[0]
C, w, h, cap = a.cols, 640, 360, 74; sheet = Image.new("RGB", (C * (w + 12) + 12, -(-len(res) // C) * (h + cap + 12) + 12), (24, 25, 28)); d = ImageDraw.Draw(sheet)
def wrap(txt, font, W, lines=2):
    o, cur = [], ""
    for x in txt.split():
        if d.textlength(cur + " " + x, font=font) > W: o.append(cur); cur = x
        else: cur = (cur + " " + x).strip()
    o.append(cur); return "\n".join(o[:lines]) + ("…" if len(o) > lines else "")
for k, (i, s, still, fr, bad) in enumerate(res):
    x, y = 12 + k % C * (w + 12), 12 + k // C * (h + cap + 12)
    if os.path.exists(still): sheet.paste(Image.open(still).convert("RGB").resize((w, h), Image.LANCZOS), (x, y))
    d.rectangle([x, y, x + 46, y + 40], fill=(190, 24, 30)); d.text((x + 23, y + 20), str(i), font=F(26), fill="white", anchor="mm")
    d.multiline_text((x + 2, y + h + 6), wrap(s.get("say", name(s)), F(21, "oswald500"), w - 6), font=F(21, "oswald500"), fill=(225, 225, 225), spacing=4)
sheet.save(out + "_stills.jpg", quality=88)
n, w, h = a.frames, 320, 180; st = Image.new("RGB", (120 + n * (w + 4), len(res) * (h + 6)), (24, 25, 28)); d = ImageDraw.Draw(st)
for k, (i, s, still, fr, bad) in enumerate(res):
    y = k * (h + 6); d.text((60, y + 60), str(i), font=F(54), fill="white", anchor="mm"); d.text((60, y + 118), f"{s['dur']} s", font=F(24, "oswald500"), fill=(180, 180, 180), anchor="mm")
    for j, f in enumerate(fr): st.paste(f.resize((w, h), Image.LANCZOS), (120 + j * (w + 4), y))
st.save(out + "_motion.jpg", quality=86)
for i, s, _, _, bad in res:
    if bad: print(f"shot {i} {name(s)}: " + "; ".join(bad)[:400])
print(f"{len(res)} shots, {sum(s['dur'] for _, s, *_ in res):.1f} s, {sum(bool(b) for *_, b in res)} flagged -> {out}_stills.jpg, {out}_motion.jpg")
