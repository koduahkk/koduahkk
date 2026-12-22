"""Fit the pictures to the narration. Run after build_voice.py; safe to run again.

Every shot lasts lead + its spoken line + tail. The scenes keep their own clock ("scene_dur" is the length they were
drawn for), so each one gets a "warp" [[film second, scene second], ...]: a smooth curve that puts its key moments
(ANCHOR) on the words that name them. The three maps and the rewind card are redrawn with the new times.
Writes shots.json (dur, warp, vo), assets/voiceover.wav, assets/timing.json (every shot start, every word).
"""
import json, os, re, subprocess, sys

import numpy as np
from scipy.interpolate import PchipInterpolator

HERE = os.path.dirname(os.path.abspath(__file__)); A = lambda *p: os.path.join(HERE, "assets", *p)
KIT = os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts")
SR, TEMPO, FPS = 44100, 1.08, 30
LEAD, TAIL = 0.22, 0.3
LEADS = {73: 0.55, 2: 8.3, 7: 1.4, 8: 0.5, 9: 1.3, 10: 0.7, 19: 0.5, 22: 0.9, 45: 0.6, 50: 0.7, 57: 0.3, 66: 1.0, 68: 1.3, 74: 0.6, 75: 1.6,
         77: 0.5, 78: 0.9, 80: 0.6, 87: 0.7, 88: 1.0, 89: 0.8, 97: 0.6, 99: 0.8, 102: 0.8, 105: 0.6}
TAILS = {2: 0.5, 6: 0.7, 7: 0.5, 8: 0.25, 9: 0.3, 12: 0.9, 13: 0.6, 19: 0.6, 21: 0.8, 22: 1.6, 28: 0.7, 29: 1.7, 30: 1.2, 47: 1.0, 31: 0.6, 34: 0.1, 35: 0.1,
         36: 0.6, 38: 0.1, 39: 0.5, 45: 0.1, 49: 1.2, 55: 0.6, 57: 0.6, 61: 0.9, 65: 0.9, 66: 1.1, 68: 0.9, 69: 0.9, 70: 1.0, 73: 1.0,
         74: 1.0, 75: 1.8, 76: 0.8, 77: 1.8, 80: 1.4, 81: 0.6, 83: 0.6, 87: 1.0, 88: 0.8, 89: 1.6, 90: 0.6, 92: 0.1, 96: 0.8, 97: 0.8,
         98: 0.8, 99: 0.8, 100: 1.2, 101: 0.7, 102: 0.8, 105: 1.6}
SCENE0 = {80: -2.4, 47: -1.6, 30: -0.8}                      # start the scene's clock early: the tug steams in first
ANCHOR = {                               # shot: [(scene second, word in the line, which one)]
    7: [(5.9, "submarine", 1)], 11: [(1.1, "ninety-eight", 1), (4.0, "three", 1)], 
    12: [(7.0, "silent", 1)], 15: [(4.7, "sound", 1)], 16: [(4.7, "fifteen", 1)],
    18: [(4.2, "hull", 1)], 20: [(1.0, "Part", 1), (5.0, "nuclear", 1), (8.0, "machines", 1)], 21: [(0.6, "Soviets", 1), (3.1, "Americans", 1)],
    24: [(6.3, "surface", 1)], 25: [(3.2, "seven", 1)], 27: [(4.8, "how", 1)], 28: [(3.6, "floor", 1), (4.6, "They", 2), (8.2, "rope", 1)],
    29: [(3.7, "three", 1), (4.6, "Grab", 1), (6.6, "pull", 1)], 30: [(1.0, "success", 1)], 31: [(3.2, "Azorian", 1)], 32: [(1.0, "hundred", 1)],
    33: [(2.3, "six", 1)], 34: [(1.6, "middle", 1), (3.3, "floor", 1)], 40: [(3.6, "claw", 1)],
    45: [(2.1, "champagne", 1)], 46: [(1.8, "Her", 1)], 47: [(1.1, "chances", 1), (3.0, "percent", 1)], 50: [(0.95, "approves", 1), (4.2, "Moscow", 1), (5.4, "until", 1)],
    52: [(3.9, "arrives", 1)], 55: [(0.5, "cracks", 1), (2.4, "repair", 1)], 58: [(0.8, "alive", 1), (3.9, "Americans", 1)], 60: [(2.7, "A", 1)],
    64: [(5.2, "lower", 1), (10.3, "times", 1)], 65: [(3.05, "jumps", 1), (4.4, "again", 1), (5.5, "again", 2)], 68: [(4.35, "wreck", 1)],
    69: [(6.0, "close", 1)], 70: [(3.4, "leaves", 1)], 71: [(1.5, "Seals", 1)], 73: [(0.6, "One", 1), (3.0, "Three", 1), (5.6, "Six", 1)],
    74: [(2.35, "gives", 1)], 75: [(3.4, "brittle", 1), (5.6, "snap", 1)], 76: [(0.8, "breaks", 1), (2.6, "slides", 1)], 77: [(3.7, "missile", 1)],
    78: [(1.8, "About", 1)], 80: [(1.9, "three", 1), (6.3, "waves", 1)], 82: [(2.9, "inside", 1)], 95: [(0.9, "eighteenth", 1), (2.5, "Jack", 1)],
    96: [(3.5, "cancelled", 1)], 97: [(0.35, "journalist", 1), (1.75, "yes", 1), (3.95, "no", 1), (6.8, "neither", 1), (9.0, "deny", 1)], 98: [(4.0, "Glomar", 1)],
    100: [(0.5, "piece", 1), (2.1, "missile", 1)], 101: [(1.2, "coups", 1), (4.6, "failure", 1), (7.2, "blacked", 1)], 102: [(2.6, "For", 1), (7.3, "else", 1)]}
MIN = {36: 4.4, 39: 3.6, 35: 5.2, 51: 3.4, 73: 7.6, 91: 3.4, 93: 2.9, 104: 3.7, 105: 5.2, 106: 13, 71: 5.4, 62: 12}
PAUSE = {73: [("Three", 0.75), ("Six", 0.75)], 65: [("And", 0.35)], 100: [("The", 0.5)]}   # extra air before a word
MAPS = {12: "m11_silent", 16: "m15_fix", 21: "m20_know"}

sys.path.insert(0, HERE)
from build_voice import GROUPS  # noqa: E402


def load(k):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", A("vo", f"g{k:02d}.mp3"), "-af", f"atempo={TEMPO}", "-ac", "1", "-ar", str(SR),
                          "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def edges(x, a, b):
    """trim silence at both ends of x[a:b] (seconds) by loudness"""
    w = int(0.01 * SR); y = x[int(a * SR):int(b * SR)]; n = len(y) // w
    r = np.sqrt((y[: n * w].reshape(n, w) ** 2).mean(1)); on = np.nonzero(r > max(0.0035, r.max() * 0.02))[0]
    return a + max(0, on[0] - 4) * 0.01, min(b, a + (on[-1] + 12) * 0.01)


def breathe(i):
    """open the pauses asked for in PAUSE by adding silence in the gap before the word"""
    for w, sec in PAUSE.get(i, []):
        k = next(n for n, y in enumerate(words[i]) if y[0] == w); at = words[i][k][1] - 0.03; c = int(at * SR); m = int(0.01 * SR); a, b = clip[i][:c].copy(), clip[i][c:].copy()
        a[-m:] *= np.linspace(1, 0, m); b[:m] *= np.linspace(0, 1, m); clip[i] = np.concatenate([a, np.zeros(int(sec * SR), np.float32), b])
        for y in words[i][k:]: y[1] += sec; y[2] += sec


cfg = json.load(open(os.path.join(HERE, "shots.json"))); shots = cfg["shots"]
clip, words = {}, {}
for k, g in enumerate(GROUPS, 1):
    x = load(k); d = json.load(open(A("vo", f"g{k:02d}.json"))); L = len(x) / SR
    st = [d["shots"][str(i)][0] / TEMPO for i in g]; prev = [0.0]
    for j in range(1, len(g)):           # cut in the quietest 20 ms between two lines
        lo, hi = max(st[j - 1] + 0.2, st[j] - 0.45), st[j] + 0.03; w = int(0.02 * SR); s = int(lo * SR); q = [np.abs(x[s + m: s + m + w]).mean() for m in range(0, int((hi - lo) * SR), w // 2)]
        prev.append(lo + (int(np.argmin(q)) * (w // 2) + w // 2) / SR)
    prev.append(L)
    for j, i in enumerate(g):
        a, b = edges(x, prev[j], prev[j + 1]); clip[i] = x[int(a * SR): int(b * SR)]
        words[i] = [[w, s / TEMPO - a, min(e / TEMPO, b) - a] for w, s, e in d["words"] if prev[j] - 0.05 <= s / TEMPO < prev[j + 1] - 0.05]
        breathe(i)

t, times, vo, flag = 0.0, [], [], []
for i, s in enumerate(shots, 1):
    base = s.setdefault("scene_dur", s["dur"]); v = clip.get(i); lead = LEADS.get(i, LEAD) if v is not None else 0
    D = base if v is None else max(MIN.get(i, 0), lead + len(v) / SR + TAILS.get(i, TAIL) * 0.82)
    D = round(D * FPS) / FPS; s["dur"] = round(D, 4); s.pop("warp", None)
    if v is not None:
        vo.append((t + lead, v)); find = lambda w, n: [y for y in words[i] if re.sub(r"\W+$", "", y[0]) == w][n - 1][1] + lead
        P = [(0.0, SCENE0.get(i, 0.0))] + [(find(w, n), sc) for sc, w, n in ANCHOR.get(i, [])]
        r0, s0 = P[-1]; P.append((D, s0 + min(max(base - s0, (D - r0) * 0.8), (D - r0) * 1.2)))
        f = PchipInterpolator(*zip(*P)); T = np.arange(0, D + 0.25, 0.1); W = np.where(T <= D, f(np.minimum(T, D)), P[-1][1] + (T - D) * float(f.derivative()(D) or 0.5))
        s["warp"] = [[round(float(p), 3), round(float(q), 3)] for p, q in zip(T, W)]
        r = [(b[1] - a[1]) / (b[0] - a[0]) for a, b in zip(P, P[1:])]
        if min(r) < 0.6 or max(r) > 1.6 or P[-1][1] > base * 1.12: flag.append(f"{i} {s['src'][7:-3]}: {D:.1f}s speeds {[round(y, 2) for y in r]} scene ends {P[-1][1]:.1f}/{base}")
    times.append({"shot": i, "src": os.path.basename(s["src"]), "start": round(t, 3), "dur": s["dur"], "words": [[w, round(t + lead + a, 2)] for w, a, _ in words.get(i, [])]})
    t += D
x = np.zeros(int((t + 0.1) * SR), np.float32)
for a, v in vo:
    v = v.copy(); m = int(0.012 * SR); v[:m] *= np.linspace(0, 1, m); v[-m * 4:] *= np.linspace(1, 0, m * 4); k = int(a * SR); x[k:k + len(v)] += v
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", A("voiceover.wav")], input=x.tobytes(), check=True)
json.dump(times, open(A("timing.json"), "w"))
open(os.path.join(HERE, "shots.json"), "w").write("{\n" + ",\n".join(f" {json.dumps(k)}: {json.dumps(v)}" for k, v in cfg.items() if k != "shots")
                                                 + ',\n "shots": [\n' + ",\n".join("  " + json.dumps(y) for y in shots) + "\n ]\n}\n")
print("\n".join(flag)); print(f"film {int(t // 60)}:{t % 60:04.1f}, voice {sum(len(v) for v in clip.values()) / SR:.0f} s")

if "--maps" in sys.argv:                 # redraw the 2D shots on the new clock (one second longer than the shot)
    jobs = []
    for i, m in MAPS.items():
        w = shots[i - 1]["warp"]; inv = lambda q: round(float(np.interp(q, [b for _, b in w], [a for a, _ in w])), 2)
        c = json.load(open(os.path.join(HERE, "maps", m + ".json"))); c["land"] = os.path.join(HERE, "maps", c["land"]); c["dur"] = round(shots[i - 1]["dur"] + 0.3, 2)
        for key in ("routes", "labels", "crosses", "hexes", "rings", "areas"):
            for o in c.get(key, []):
                for z in ("t0", "t1", "t"):
                    if z in o: o[z] = inv(o[z])
        for z in c["camera"]: z[0] = inv(z[0])
        json.dump(c, open(A(m + ".timed.json"), "w")); jobs.append(["hud.py", "geomap", A(m + ".timed.json"), "-o", A(m + ".mp4")])
    d = shots[8]["dur"]; jobs.append(["make_graphic.py", "rewind", "--kicker", "Six years earlier", "--name", "1974-1968", "--dur", f"{d - 0.7:.2f}", "-o", A("rewind0.mp4")])
    ps = [subprocess.Popen([sys.executable, os.path.join(KIT, j[0]), *j[1:]], stdout=subprocess.DEVNULL) for j in jobs]
    assert not any(p.wait() for p in ps)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", A("rewind0.mp4"), "-vf", "tpad=start_duration=0.8:start_mode=add:color=black,tpad=stop_duration=0.5:stop_mode=clone",
                    "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", A("rewind.mp4")], check=True)
