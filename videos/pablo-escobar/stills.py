"""Full-size stills of one part, two at a time:  stills.py 1 OUT_DIR [shot …]   then sheets with the spoken words:  stills.py 1 OUT_DIR sheets"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont
H = os.path.dirname(os.path.abspath(__file__)); E = os.path.join(H, "..", "..", ".claude", "skills", "3d-history-explainer"); part, out = int(sys.argv[1]), sys.argv[2]; os.makedirs(out, exist_ok=True)
src = open(os.path.join(H, "build_film.py")).read(); D = {}; exec(src[src.index("SCENES"):src.index("}\n") + 2], D); who = {n: f for f, q in D["SCENES"].items() for n in q}
AT = json.load(open(os.path.join(H, "stills.json")))   # the second that shows the shot best
S = [s for s in json.load(open(os.path.join(H, "plan.json")))["shots"] if s["part"] == part]
def one(n):
    if n not in who: subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", "2.6", "-i", os.path.join(H, "assets/opener.mp4"), "-frames:v", "1", "-q:v", "2", f"{out}/{n:03d}.jpg"]); return
    r = subprocess.run(["node", os.path.join(E, "engine", "render.mjs"), f"scenes/{who[n]}.js", "--look", "flat", "--size", "1920x1080", "--stills", str(AT[str(n)]), "--params", '{"shot":%d}' % n, "-o", f"{out}/{n:03d}.jpg"], cwd=H, capture_output=True, text=True, timeout=300)
    if os.path.exists(f"{out}/{n:03d}_0.jpg"): os.replace(f"{out}/{n:03d}_0.jpg", f"{out}/{n:03d}.jpg")
    if r.returncode: print(n, r.stdout[-300:], r.stderr[:300])
if sys.argv[3:] != ["sheets"]:
    L = [int(x) for x in sys.argv[3:]] or [s["id"] for s in S]
    with ThreadPoolExecutor(3) as e: list(e.map(one, L))
else:
    f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 26); fb = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 30); W, R, per = 960, 660, 12
    for k in range(0, len(S), per):
        q = S[k:k + per]; im = Image.new("RGB", (W * 2 + 30, R * ((len(q) + 1) // 2) + 10), "#f4f1ea"); d = ImageDraw.Draw(im)
        for i, s in enumerate(q):
            x, y = 10 + (i % 2) * (W + 10), 10 + (i // 2) * R; im.paste(Image.open(f"{out}/{s['id']:03d}.jpg").resize((W, 540), Image.LANCZOS), (x, y)); d.text((x + 6, y + 550), str(s["id"]), font=fb, fill="#b8281c"); line, yy = "", y + 552
            for w in (s["say"] or ("(title card)" if s["id"] == 10 else "(no words)")).split():
                if d.textlength(line + " " + w, font=f) > W - 100: d.text((x + 84, yy), line, font=f, fill="#1d1f22"); yy += 32; line = w
                else: line = (line + " " + w).strip()
            d.text((x + 84, yy), line, font=f, fill="#1d1f22")
        p = os.path.join(H, "out", "boards", f"part{part}_{'abcdef'[k // per]}.jpg"); im.save(p, quality=88); print(p, im.size)
