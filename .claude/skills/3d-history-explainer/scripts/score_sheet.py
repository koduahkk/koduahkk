"""The picture of a score: shots, tension, how loud the music is, themes, blows, voice. Called by score.py sheet"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import score as K
COL = {"dread": "#5b4a66", "lonely": "#4a6a86", "pulse": "#a8562c", "chase": "#b8392e", "puzzle": "#4f7f74", "wry": "#a98a2f", "wonder": "#4d78a8", "sorrow": "#6a6f7c", "warm": "#9a7650", "hope": "#5f8a52", "triumph": "#b08a28", "march": "#6b7040"}
TCOL = ["#ffd166", "#7fd1c7", "#f2a07b", "#b9a3e3", "#a5d46a"]


def draw(p):
    M, F = K.loaded(p); f = os.path.join(M["dir"], "out", "music.wav"); N, info = K.compose(M, F)
    if not os.path.exists(f): K.make(p)
    import wave; w = wave.open(f); x = np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, 2).astype(np.float32) / 32768; W, G, H = 2000, 60, 1060; T = F["end"]; X = lambda t: G + (W - 2 * G) * t / T
    im = Image.new("RGB", (W, H), "#14161b"); g = ImageDraw.Draw(im); FD = os.path.join(HERE, "..", "assets", "fonts"); fn = lambda n, b=False: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans" + ("-Bold" if b else "") + ".ttf", n)
    g.text((G, 26), "MUSIC   " + F.get("title", ""), font=fn(26, True), fill="#f4efe6"); cover = sum(i["b"] - i["a"] for i in info) / T; g.text((W - G, 32), f"{int(T // 60)}:{int(T % 60):02d}   music {cover:.0%} of the time   {len(N)} notes", font=fn(17), fill="#9aa0ab", anchor="ra")
    y = 92; S = F["shots"]                                                                 # shots with tension
    for s in S:
        a, b = X(s["at"]), X(s["at"] + s["dur"]); g.rectangle([a + 1, y, b - 1, y + 150], fill="#22252d" if not s.get("quiet") else "#0c0d10", outline="#30343e"); g.text((a + 7, y + 6), str(s["id"]), font=fn(15, True), fill="#c9ced8"); q = s.get("feel", ""); g.text((a + 7, y + 128), q if g.textlength(q, fn(13)) < b - a - 10 else q[:3], font=fn(13), fill="#9aa0ab")
        if s.get("quiet"): g.text(((a + b) / 2, y + 66), "silence", font=fn(15, True), fill="#8d93a0", anchor="mm")
    pt = sum([[(X(s["at"]) + 4, y + 125 - 10 * s["tension"]), (X(s["at"] + s["dur"]) - 4, y + 125 - 10 * s["tension"])] for s in S], []); g.line(pt, fill="#ffffff", width=3); g.text((G, y - 22), "shots, feeling, tension", font=fn(14), fill="#787f8c")
    y = 284; g.text((G, y - 22), "pieces of music", font=fn(14), fill="#787f8c")
    for i in info:
        a, b = X(i["a"]), X(i["b"]); g.rounded_rectangle([a + 1, y, b - 1, y + 74], 8, fill=COL.get(i["style"], "#555")); g.text((a + 12, y + 8), f"{i['n']}  {i['style']}", font=fn(20, True), fill="#fff"); s = f"{i['tempo'][0][2]:.0f} bpm, ends: {i['end']}"; g.text((a + 12, y + 40), s if g.textlength(s, fn(14)) < b - a - 16 else f"{i['tempo'][0][2]:.0f} bpm", font=fn(14), fill="#ffffffcc")
    y = 396; g.text((G, y - 22), "the themes: every time they are heard", font=fn(14), fill="#787f8c"); names = list(M["themes"]); allp = [m for i in info for *_, m in i["mel"]] or [60]; lo, hi = min(allp) - 1, max(allp) + 1; g.rectangle([G, y, W - G, y + 200], fill="#1a1d24")
    for i in info:
        for t in i["beats"]: g.line([X(t), y, X(t), y + 200], fill="#23272f")
        for s in i["said"]:
            c = TCOL[names.index(s["name"]) % len(TCOL)]
            for a, b, m in i["mel"]:
                if s["a"] - 0.01 <= a < s["b"]: v = y + 184 - 158 * (m - lo) / (hi - lo); g.rounded_rectangle([X(a) + 1, v - 5, max(X(a) + 4, X(b) - 2), v + 5], 4, fill=c)
            g.text((X(s["a"]) + 4, y + 6), s["name"], font=fn(15, True), fill=c)
        for h in i["hits"]: g.line([X(h), 92, X(h), y + 200], fill="#ff5a4a", width=3)
    y = 630; g.text((G, y - 22), "loudness: music (yellow), voice (grey)", font=fn(14), fill="#787f8c"); g.rectangle([G, y, W - G, y + 190], fill="#1a1d24"); n = W - 2 * G
    def curve(z): e = np.array([np.sqrt((q ** 2).mean() + 1e-12) for q in np.array_split(z, n)]); return np.clip((20 * np.log10(e) + 60) / 50, 0, 1)
    v = curve(F["voice_wave"][: int(T * K.SR)]); m = curve(x[: int(T * K.SR)].mean(1))
    for k in range(n): g.line([G + k, y + 188 - 180 * v[k], G + k, y + 188], fill="#4a505c")
    g.line([(G + k, y + 188 - 180 * m[k]) for k in range(n)], fill="#ffd166", width=3)
    y = 846
    for i in info: g.text((G, y), f"{i['n']}  {i['a']:.0f}-{i['b']:.0f} s", font=fn(17, True), fill="#f4efe6"); g.text((G + 170, y), (i["why"] or "no reason given")[:130], font=fn(17), fill="#c9ced8"); y += 27
    for k, (nm, t) in enumerate(M["themes"].items()): g.text((G, y + 8 + 25 * k), nm, font=fn(17, True), fill=TCOL[k % 5]); g.text((G + 170, y + 8 + 25 * k), t.get("stands_for", ""), font=fn(17), fill="#c9ced8")
    if y + 8 + 25 * len(M["themes"]) > H - 20: pass
    f = os.path.join(M["dir"], "out", "score.jpg"); im.crop((0, 0, W, min(H, y + 30 + 25 * len(M["themes"])))).save(f, quality=93); print("wrote", f)
