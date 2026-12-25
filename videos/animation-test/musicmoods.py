"""One tune in all the moods, with its notes: python3 musicmoods.py music/moods.json out/music/moods.mp4"""
import os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
S = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"); sys.path.insert(0, S)
import score as K, score_sheet as Z
M, at = K.themes(sys.argv[1]); dst = sys.argv[2]; os.makedirs(os.path.dirname(dst), exist_ok=True); W, H, FPS = 1280, 720, 25; fn = lambda n, b=True: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans" + ("-Bold" if b else "") + ".ttf", n)
end = at[-1][0] + at[-1][1] + 2.2; P = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-i", os.path.join(M["dir"], "out", "themes.wav"), "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", dst], stdin=subprocess.PIPE)
cards = []
for n, (t0, d, name, st, inf) in enumerate(at):
    im = Image.new("RGB", (W, H), "#14161b"); g = ImageDraw.Draw(im); g.rectangle([0, 0, W, 210], fill=Z.COL[st]); g.text((70, 50), st.upper(), font=fn(58), fill="#fff"); g.text((72, 134), K.STYLES[st]["says"], font=fn(28, False), fill="#fff"); g.text((W - 70, 62), f"{n + 1} of {len(at)}", font=fn(24, False), fill="#fff", anchor="ra"); g.text((W - 70, 138), "melody: " + K.STYLES[st]["lead"], font=fn(24, False), fill="#fff", anchor="ra"); g.text((70, 648), "The same tune every time: " + M["themes"][name]["stands_for"], font=fn(22, False), fill="#9aa0ab"); cards.append(im)
for f in range(int(end * FPS)):
    t = f / FPS; n = max(i for i, a in enumerate(at) if a[0] <= t + 1e-6); t0, d, _, st, inf = at[n]; im = cards[n].copy(); g = ImageDraw.Draw(im); lo, hi = min(m for *_, m in inf["mel"]), max(m for *_, m in inf["mel"]); X = lambda u: 70 + (W - 140) * u / d
    for a, b, m in inf["mel"]: y = 580 - 290 * (m - lo) / (hi - lo); on = a <= t - t0 < b; g.rounded_rectangle([X(a) + 2, y - 15, X(b) - 4, y + 15], 10, fill="#ffd166" if on else "#8a7440" if t - t0 >= b else "#3a3f4a")
    x = X(min(d, t - t0)); g.line([x, 240, x, 620], fill="#ffffff", width=2); P.stdin.write(im.tobytes())
P.stdin.close(); P.wait(); print("wrote", dst)
