#!/usr/bin/env python3
"""Judge thumbnails the way they are met: tiny, among strangers, for a third of a second.

  check.py thumbs/*.jpg --title "The film's title" [--rivals DIR_OF_study.py] -o check.png

Numbers (each with the reason when it fails) and a sheet: a YouTube page on a computer and on a phone, dark and light, with the real rivals of the
niche around ours when --rivals is given. The rivals' pictures are for this look only: keep the sheet outside the repository.
The numbers catch mistakes. They do not know whether a picture is interesting: that is the job of references/method.md, step 6.
"""
import argparse, glob, json, os, random, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "fonts", "Inter-Bold.otf")


def look(f):
    im = Image.open(f).convert("RGB"); s = im.resize((320, 180), Image.LANCZOS); a = np.asarray(s, float) / 255; L = a @ [.2126, .7152, .0722]; bad = []; r = {"size": im.size, "kb": os.path.getsize(f) // 1024}
    if abs(im.width / im.height - 16 / 9) > .01 or im.width < 1280: bad.append("must be 16:9 and at least 1280 wide")
    if r["kb"] > 2048: bad.append("over 2 MB")
    # what draws the eye: far from its surroundings in light or colour, at the size of a phone
    b = np.asarray(s.filter(ImageFilter.GaussianBlur(3)), float) / 255; far = np.asarray(s.filter(ImageFilter.GaussianBlur(45)), float) / 255; S = np.abs(b - far).sum(2); S = S / (S.max() + 1e-6); hot = S > .5; r["eye"] = round(float(hot.mean()), 3); y, x = np.nonzero(hot); r["at"] = (round(float(x.mean() / 320), 2), round(float(y.mean() / 180), 2)) if len(x) else None
    # clutter: how much of the picture is full of edges
    g = np.hypot(*np.gradient(np.asarray(s.convert("L").filter(ImageFilter.GaussianBlur(1)), float))); r["clutter"] = round(float((g > 9).mean()), 3); r["quiet"] = round(float((np.asarray(s.convert("L").filter(ImageFilter.GaussianBlur(2)), float).reshape(-1) < 60).mean()), 2)
    r["range"] = round(float(np.percentile(L, 99) - np.percentile(L, 5)), 2)
    # colours that shout
    hsv = np.asarray(s.convert("HSV"), float); loud = (hsv[..., 1] > 120) & (hsv[..., 2] > 90); h = np.histogram(hsv[..., 0][loud], 12, (0, 256))[0] / loud.size if loud.any() else np.zeros(12); on = h > .012; r["loud colours"] = int((on & ~np.roll(on, 1)).sum())      # neighbours are one colour
    if r["clutter"] > .30: bad.append("too busy: take things away until one is left")
    if r["eye"] > .30: bad.append("everything shouts: darken what is not the subject")
    if r["range"] < .45: bad.append("flat: the brightest and darkest parts are too close")
    if L.mean() < .035: bad.append("too dark for a phone in daylight")
    if r["loud colours"] > 3: bad.append("more than three strong colours")
    c = S[156:, 268:]
    if c.max() > .75 and (c > .5).mean() > .25: bad.append("something important sits under the time stamp, bottom right")
    j = os.path.splitext(f)[0] + ".json"; w = json.load(open(j))["words"] if os.path.exists(j) else []; r["words"] = " / ".join(w)
    n = sum(len(re.findall(r"\S+", t)) for t in w)
    if n > 3: bad.append(f"{n} words: three at the most, better none")
    return r, bad


def same(words, title):
    k = lambda t: {x for x in re.findall(r"[a-z0-9]+", t.lower()) if len(x) > 3}; return k(words) & k(title)


def page(ours, rivals, title, out):
    R = random.Random(2); sheets = []
    for dark in (True, False):
        bg, ink, grey = ("#0f0f0f", "#f1f1f1", "#9a9a9a") if dark else ("#ffffff", "#0f0f0f", "#606060")
        for w, cols, rows in ((336, 4, 2), (168, 4, 2)):
            h = w * 9 // 16; ft = ImageFont.truetype(F, max(9, w // 24)); cw, chh = w + 14, h + 48; im = Image.new("RGB", (cols * cw + 14, rows * chh + 14), bg); d = ImageDraw.Draw(im); n = cols * rows; slots = R.sample(range(n), min(len(ours), n)); others = R.sample(rivals, min(len(rivals), n)) if rivals else []
            for k in range(n):
                f = ours[slots.index(k)] if k in slots else (others.pop() if others else None); x, y = 14 + k % cols * cw, 14 + k // cols * chh
                if not f: d.rectangle((x, y, x + w, y + h), fill="#2a2a2a" if dark else "#dddddd"); continue
                a = Image.open(f).convert("RGB")
                if a.width / a.height < 1.5: q = a.height - a.width * 9 // 16; a = a.crop((0, q // 2, a.width, a.height - q // 2))
                im.paste(a.resize((w, h), Image.LANCZOS), (x, y)); tw = d.textlength("12:36", ft); d.rounded_rectangle((x + w - tw - 12, y + h - ft.size - 10, x + w - 4, y + h - 4), 3, fill="#000000"); d.text((x + w - tw - 8, y + h - ft.size - 9), "12:36", fill="white", font=ft)
                if k in slots: d.text((x, y + h + 5), title[: 44 if w > 200 else 38], fill=ink, font=ft)
            sheets.append(im)
    W = max(sheets[0].width + sheets[1].width, sheets[2].width + sheets[3].width); im = Image.new("RGB", (W, sheets[0].height * 2), "#777"); y = 0
    for a, b in ((0, 1), (2, 3)): im.paste(sheets[a], (0, y)); im.paste(sheets[b], (sheets[a].width, y)); y += sheets[0].height
    im.save(out)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument("files", nargs="+"); p.add_argument("--title", default=""); p.add_argument("--rivals"); p.add_argument("-o", default="check.png"); a = p.parse_args(); fail = 0
    for f in a.files:
        r, bad = look(f); s = same(r["words"], a.title)
        if len(s) > 1: bad.append(f"says {', '.join(sorted(s))} again: the title already says it")
        print(f"{'ok  ' if not bad else 'LOOK'} {os.path.basename(f)}  " + "  ".join(f"{k} {v}" for k, v in r.items() if k != "size")); [print("       -", b) for b in bad]; fail += bool(bad)
    riv = [f for f in glob.glob(a.rivals + "/*.jpg") if "sheet_" not in f] if a.rivals else []; page(a.files, riv, a.title, a.o); print("sheet:", a.o); sys.exit(1 if fail else 0)
