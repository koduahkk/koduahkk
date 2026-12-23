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
LEADS = {2: 5.8, 7: 0.5, 8: 0.5, 9: 1.3, 10: 0.7, 15: 0.9, 16: 0.6, 19: 0.6, 25: 1.2, 27: 0.6, 33: 0.5, 35: 0.5, 39: 1.0, 40: 0.7, 43: 0.5, 44: 0.5,
         46: 0.5, 49: 0.4, 51: 1.1, 54: 0.6, 57: 0.6, 58: 1.0, 61: 0.5, 62: 0.9, 63: 0.7, 67: 0.95, 68: 0.8, 70: 0.5, 71: 0.5, 73: 0.6, 74: 1.0, 75: 0.6,
         77: 1.1, 78: 0.5, 79: 0.6, 80: 0.7, 82: 0.8, 85: 0.4, 88: 0.6, 89: 0.6, 90: 0.6, 92: 0.6, 93: 1.0, 94: 0.6, 98: 0.6, 99: 0.7, 100: 0.6, 101: 0.8,
         102: 0.5, 103: 0.6, 104: 0.4, 105: 0.9, 106: 0.5, 107: 1.0, 108: 1.4}
TAILS = {2: 0.6, 3: 0.8, 4: 0.6, 5: 0.7, 6: 0.6, 7: 1.2, 8: 0.5, 9: 0.3, 10: 0.6, 11: 0.5, 12: 1.2, 14: 2.2, 15: 1.8, 16: 0.7, 17: 0.7, 18: 0.6, 19: 0.8, 20: 0.7,
         21: 0.9, 22: 0.8, 23: 0.6, 24: 1.0, 25: 1.0, 26: 1.5, 27: 0.9, 28: 0.8, 29: 0.8, 30: 0.8, 31: 0.9, 32: 0.8, 33: 1.0, 34: 0.9, 35: 0.5, 36: 0.9, 37: 0.8,
         38: 0.9, 39: 1.9, 40: 0.6, 41: 1.0, 42: 0.9, 43: 1.4, 44: 0.8, 45: 0.6, 46: 1.5, 47: 0.7, 48: 1.3, 49: 1.0, 50: 1.6, 51: 0.7, 52: 0.8, 53: 1.2, 54: 0.6,
         55: 0.9, 56: 1.4, 57: 1.6, 58: 0.8, 59: 0.7, 60: 0.9, 61: 0.9, 62: 1.4, 63: 0.8, 64: 1.5, 65: 0.7, 66: 0.3, 67: 1.1, 68: 0.7, 69: 1.0, 70: 1.2, 71: 0.9,
         72: 0.8, 73: 1.1, 74: 1.7, 75: 0.6, 76: 1.2, 77: 1.1, 78: 0.8, 79: 1.7, 80: 1.3, 81: 1.2, 82: 0.7, 83: 0.6, 84: 1.2, 85: 1.0, 86: 0.7, 87: 1.5, 88: 1.0,
         89: 1.2, 90: 0.9, 91: 1.2, 92: 1.4, 93: 1.2, 94: 1.6, 95: 0.9, 96: 1.2, 97: 1.2, 98: 1.5, 99: 1.0, 100: 1.2, 101: 1.0, 102: 1.0, 103: 1.1, 104: 0.7,
         105: 1.9, 106: 1.7, 107: 1.4}
SCENE0 = {4: -3.2, 44: -1.5, 34: -1.8, 55: 0.5, 30: -1.0, 58: -0.8, 107: -0.6}            # start the scene's clock early
ANCHOR = {                               # shot: [(scene second, word in the line, which one)]
    4: [(0.5, "Helicopter", 1), (3.4, "a.m", 1), (4.6, "is", 1)], 14: [(4.4, "no", 1)], 16: [(3.6, "nothing", 1)], 17: [(0.7, "telephone", 1), (2.5, "email", 1)],
    18: [(3.6, "carries", 1)], 19: [(3.3, "Abu", 1)], 21: [(3.4, "play", 1)], 22: [(3.3, "phone", 1)], 23: [(4.7, "rhinoceros", 1)],
    25: [(4.0, "Abbottabad", 1)], 27: [(2.2, "bigger", 1)], 28: [(2.2, "eighteen", 1)], 29: [(0.5, "telephone", 1), (1.9, "internet", 1)], 30: [(2.0, "burns", 1)],
    31: [(4.4, "tall", 1)], 32: [(2.2, "Pakistan's", 1)], 33: [(2.2, "house", 1)], 34: [(0.7, "clothes", 1), (2.2, "his", 1), (4.3, "more", 1)], 37: [(2.9, "height", 1)], 38: [(6.4, "fails", 1)], 39: [(1.5, "who", 1)],
    41: [(4.2, "thirty-two", 1), (5.0, "two", 1), (6.6, "Neighbours", 1)], 42: [(2.5, "fired", 1), (4.1, "No", 1)], 44: [(2.0, "Fly", 1), (3.4, "take", 1), (4.7, "fly", 1)], 45: [(2.6, "McRaven", 1), (3.6, "doesn't", 1)],
    47: [(0.9, "team", 1)], 48: [(3.9, "stands", 1), (5.4, "bin", 1)], 50: [(0.9, "practice", 1), (4.0, "The", 1)], 53: [(0.5, "start", 1), (4.25, "September", 1)],
    55: [(2.4, "puts", 1), (3.7, "forty", 1)], 56: [(2.8, "over", 1)], 57: [(2.3, "yes", 1)], 58: [(1.5, "lift", 1)], 59: [(1.5, "quieter", 1), (4.1, "radar", 1)],
    62: [(2.2, "ninety", 1), (4.4, "them", 1)], 64: [(3.2, "men", 1), (5.0, "slows", 1), (6.6, "sink", 1)], 65: [(4.6, "solid", 1)], 67: [(1.7, "hits", 1), (3.1, "nose", 1)],
    69: [(2.6, "loses", 1), (5.0, "calls", 1)], 70: [(2.3, "blow", 1)], 76: [(1.5, "tall", 1), (4.6, "fires", 1)], 77: [(3.5, "guns", 1)], 79: [(3.6, "nine", 1)],
    80: [(1.5, "For", 1), (3.7, "Geronimo", 1), (4.9, "Geronimo", 2), (6.1, "Geronimo", 3)], 85: [(4.0, "home", 1), (5.2, "lights", 1)], 87: [(4.3, "apart", 1)], 88: [(0.6, "forty-eight", 1)],
    89: [(3.2, "So", 1), (5.4, "land", 1)], 90: [(5.0, "life", 1)], 92: [(2.0, "late", 1)], 94: [(2.6, "Is", 1)], 95: [(2.7, "tape", 1)],
    97: [(0.6, "close", 1), (2.2, "face", 1), (3.7, "DNA", 1), (5.3, "close", 2)], 98: [(3.8, "tape", 1)], 101: [(0.9, "questions", 1), (2.4, "live", 1), (4.1, "military", 1)],
    102: [(3.0, "army", 1), (3.75, "police", 1), (4.5, "spies", 1), (7.0, "rule", 1), (8.4, "helped", 1)], 103: [(2.4, "one", 1)], 104: [(1.7, "exhausted", 1), (5.4, "agreed", 1), (7.1, "move", 1)],
    105: [(2.1, "September", 1)], 106: [(6.0, "they", 2), (7.9, "empty", 1)], 107: [(1.4, "knocked", 1)]}
MIN = {3: 3.6, 5: 3.4, 7: 3.4, 12: 5.0, 13: 4.0, 15: 4.4, 24: 3.6, 25: 4.6, 62: 5.6, 86: 5.2, 108: 15}
PAUSE = {4: [("Then", 0.2)], 80: [("Geronimo,", 0.35)], 91: [("Can", 0.35), ("Sure.", 0.3), ("So", 0.35)], 94: [("Is", 0.6)], 97: [("The", 0.35)], 98: [("It", 0.5)], 106: [("If", 0.4)],
         107: [("There", 0.4)]}   # extra air before a word
MAPS = {14: "m22_ask", 25: "m24_route", 62: "m62_fly"}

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
    D = base if v is None else max(MIN.get(i, 0), lead + len(v) / SR + TAILS.get(i, TAIL) * 0.72)
    D = round(D * FPS) / FPS; s["dur"] = round(D, 4); s.pop("warp", None)
    if v is not None:
        vo.append((t + lead, v)); find = lambda w, n: [y for y in words[i] if re.sub(r"\W+$", "", y[0]) == w][n - 1][1] + lead
        P = [(0.0, SCENE0.get(i, 0.0))] + [(find(w, n), sc) for sc, w, n in ANCHOR.get(i, [])]
        r0, s0 = P[-1]; P.append((D, s0 + min(max(base - s0, (D - r0) * 0.8), (D - r0) * 1.2)))
        f = PchipInterpolator(*zip(*P)); T = np.arange(0, D + 0.25, 0.1); W = np.where(T <= D, f(np.minimum(T, D)), P[-1][1] + (T - D) * float(f.derivative()(D) or 0.5))
        s["warp"] = [[round(float(p), 3), round(float(q), 3)] for p, q in zip(T, W)]
        r = [(b[1] - a[1]) / (b[0] - a[0]) for a, b in zip(P, P[1:])]
        if min(r) < 0.5 or max(r) > 1.6 or P[-1][1] > base * 1.12: flag.append(f"{i} {s['src'][7:-3]}: {D:.1f}s speeds {[round(float(y), 2) for y in r]} scene ends {P[-1][1]:.1f}/{base}")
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
    d = shots[8]["dur"]; jobs.append(["make_graphic.py", "rewind", "--kicker", "Ten years earlier", "--name", "2011-2001", "--dur", f"{d - 0.7:.2f}", "-o", A("rewind0.mp4")])
    ps = [subprocess.Popen([sys.executable, os.path.join(KIT, j[0]), *j[1:]], stdout=subprocess.DEVNULL) for j in jobs]
    assert not any(p.wait() for p in ps)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", A("rewind0.mp4"), "-vf", "tpad=start_duration=0.8:start_mode=add:color=black,tpad=stop_duration=0.5:stop_mode=clone",
                    "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", A("rewind.mp4")], check=True)
