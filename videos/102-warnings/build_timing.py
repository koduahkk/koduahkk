"""Fit the pictures to the narration. Run after build_voice.py; safe to run again.

Every shot lasts lead + its spoken line + tail. The scenes keep their own clock ("scene_dur" is the length they were
drawn for), so each one gets a "warp" [[film second, scene second], ...]: a smooth curve that puts its key moments
(ANCHOR) on the words that name them.
Writes shots.json (dur, warp, vo), assets/voiceover.wav, assets/timing.json (every shot start, every word).
"""
import json, os, re, subprocess, sys

import numpy as np
from scipy.interpolate import PchipInterpolator

HERE = os.path.dirname(os.path.abspath(__file__)); A = lambda *p: os.path.join(HERE, "assets", *p)
KIT = os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts")
SR, TEMPO, FPS = 44100, 1.08, 30
LEAD, TAIL = 0.22, 0.3
LEADS = {3: 0.9, 4: 0.7, 5: 0.5, 7: 0.4, 9: 1.6, 10: 0.7, 12: 0.7, 13: 0.5, 17: 0.4, 20: 0.7, 23: 0.4, 26: 0.6, 28: 0.9, 32: 0.5, 34: 0.9, 37: 1.1, 38: 0.8, 40: 0.7, 41: 0.5, 45: 0.9,
         52: 1.0, 54: 0.4, 58: 0.7, 63: 0.4, 65: 0.5, 67: 0.8, 69: 0.6, 70: 0.7, 73: 0.9, 74: 0.7, 76: 0.6, 78: 0.5, 79: 0.3, 83: 3.3, 84: 0.5, 86: 0.6, 88: 0.5, 89: 1.4,
         90: 0.8, 91: 1.2, 92: 0.5, 93: 0.5, 97: 1.0, 98: 0.5, 99: 0.6, 104: 0.8, 105: 0.4, 106: 0.8, 107: 1.6}
TAILS = {3: 1.2, 4: 0.8, 5: 1.0, 6: 1.3, 7: 1.3, 8: 1.6, 9: 1.2, 10: 0.6, 11: 1.3, 12: 0.8, 13: 0.9, 14: 0.8, 15: 0.9, 16: 1.1, 18: 1.4, 19: 0.8, 20: 1.0, 21: 0.7, 22: 1.1, 23: 1.0,
         26: 0.8, 27: 1.7, 28: 0.8, 29: 0.8, 31: 1.2, 32: 0.9, 33: 1.0, 34: 0.9, 36: 0.8, 38: 0.8, 39: 1.2, 40: 1.6, 41: 1.2, 42: 0.9, 44: 1.2, 46: 0.9, 47: 1.0, 48: 0.7, 49: 0.9, 50: 0.9,
         51: 1.8, 53: 0.8, 55: 1.0, 56: 1.0, 57: 0.9, 58: 0.9, 59: 0.7, 60: 0.7, 61: 1.0, 62: 0.9, 63: 1.3, 64: 0.9, 65: 0.9, 66: 1.9, 67: 1.0, 68: 1.2, 69: 1.1, 70: 0.8, 71: 0.8, 72: 0.9,
         73: 1.1, 74: 0.8, 75: 1.0, 76: 0.9, 77: 0.8, 78: 1.1, 79: 1.0, 80: 1.0, 81: 1.2, 82: 2.6, 83: 0.7, 84: 0.8, 86: 1.3, 87: 1.4, 88: 1.4, 89: 2.2, 90: 2.4, 91: 0.9, 92: 1.6, 93: 1.0,
         94: 0.9, 95: 1.5, 96: 0.8, 97: 1.4, 98: 1.2, 99: 0.9, 100: 1.2, 101: 1.1, 102: 0.7, 103: 1.5, 104: 1.0, 105: 1.5, 106: 1.3}
SCENE0 = {7: -0.5, 13: -3.5, 28: -1.5, 44: -1.5, 46: -3.0, 53: -2.0, 56: -2.4, 64: -2.4, 70: -1.5, 73: -0.8, 86: -3.0, 95: 0.2, 96: -1.5, 99: -2.0, 41: -1.5, 47: -0.5, 63: -0.4, 66: -3.0, 75: -1.5, 85: -1.7, 91: -1.5, 97: -0.6, 104: -4.6, 106: -2.6}   # start the scene's clock early
RATE1 = {83, 85}                         # the shots themselves are never slowed or hurried
STOP = {82: (4.6, 1.5), 107: (8.2, 3.0)}  # scene second that must fall this long before the end of the shot
ANCHOR = {                               # shot: [(scene second, word in the line, which one)]
    5: [(0.7, "Four", 1), (2.3, "feet", 1)], 7: [(4.4, "two", 1), (7.3, "Not", 1)], 10: [(3.4, "published", 1)], 11: [(3.6, "cable", 1), (4.3, "truck", 1), (5.2, "second", 1)],
    13: [(2.6, "doesn't", 1)], 15: [(3.7, "turned", 1), (5.3, "never", 1)], 16: [(3.4, "twenty", 1)], 17: [(4.6, "Saturday", 1)], 25: [(1.9, "new", 1)], 26: [(1.0, "life", 1)],
    28: [(2.4, "ring", 1)], 30: [(2.4, "group", 1), (3.3, "buildings", 1)], 31: [(1.3, "nearest", 1), (6.0, "yards", 1)], 32: [(2.6, "trucks", 1)],
    33: [(1.7, "no", 1), (3.4, "press", 1), (5.4, "spoil", 1)], 34: [(1.5, "not", 1)], 35: [(4.4, "saw", 1)], 37: [(3.4, "block", 1)], 38: [(0.9, "Flags", 1), (3.2, "one", 1)],
    39: [(0.4, "sent", 1), (2.8, "Looks", 1)], 41: [(0.8, "One", 1), (4.4, "supervisor", 1), (6.5, "never", 1)], 42: [(4.2, "that", 1)], 44: [(0.7, "crowd", 1), (3.8, "roof", 1)],
    46: [(0.9, "told", 1)], 47: [(1.0, "Butler", 1), (3.3, "no", 1)], 50: [(2.0, "know", 1)], 53: [(1.4, "young", 1)], 54: [(0.9, "takes", 1)], 55: [(1.7, "how", 1)],
    56: [(0.6, "He", 1), (2.6, "But", 1), (6.2, "twenty-five", 1)], 61: [(0.9, "two", 2), (3.2, "radios", 1), (4.2, "talk", 1)], 63: [(1.6, "local", 1), (5.3, "Secret", 1), (7.0, "three", 1)],
    64: [(0.6, "By", 1), (3.0, "nine", 1), (8.5, "few", 1)], 65: [(1.6, "agents", 1)], 66: [(1.0, "delayed", 1)], 67: [(1.8, "loses", 1), (6.2, "walking", 1)], 70: [(0.8, "man", 1)],
    72: [(1.4, "see", 1)], 73: [(1.0, "Someone's", 1)], 74: [(3.6, "room", 1)], 75: [(0.8, "AGR", 1), (3.0, "starts", 1)], 77: [(2.2, "pulls", 1)], 78: [(2.4, "points", 1)], 79: [(0.7, "loses", 1)],
    86: [(0.9, "looks", 1), (4.4, "fires", 1)], 87: [(1.9, "kills", 1)], 88: [(3.1, "sixteen", 1)], 89: [(2.4, "Corey", 1)], 90: [(0.9, "David", 1), (1.8, "James", 1), (6.6, "dies", 1)],
    91: [(4.2, "no", 1)], 93: [(3.0, "false", 1)], 94: [(0.6, "denies", 1)], 95: [(0.5, "Six", 1), (5.2, "Nobody", 1)], 96: [(2.0, "hand", 1)], 97: [(4.2, "clear", 1)],
    98: [(3.8, "no", 1)], 99: [(1.9, "read", 1)], 101: [(1.0, "reason", 1), (3.3, "explained", 1)], 102: [(2.0, "near", 1)], 103: [(3.5, "classified", 1)],
    104: [(1.7, "trucks", 1), (3.9, "stands", 1), (4.8, "fence", 1), (5.2, "crane", 1), (5.8, "flag", 1)], 105: [(1.2, "closed", 1)],
    106: [(0.3, "saw", 1), (2.1, "photographed", 1), (4.7, "called", 1), (6.8, "two", 1)]}
MIN = {1: 3.8, 2: 4.5, 37: 4.4, 38: 4.8, 85: 5.0, 107: 14.0}
PAUSE = {9: [("This", 0.35)], 43: [], 68: [("He", 0.35)], 73: [("Someone's", 0.3)], 90: [("But", 0.4)], 95: [("Nobody", 0.4)], 98: [("So", 0.35)], 99: [("But", 0.35)], 103: [("It", 0.45)],
         107: [("They", 0.7)]}   # extra air before a word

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


clean = lambda w: re.sub(r"^\W+|\W+$", "", w)


def breathe(i):
    """open the pauses asked for in PAUSE by adding silence in the gap before the word"""
    for w, sec in PAUSE.get(i, []):
        k = [n for n, y in enumerate(words[i]) if clean(y[0]) == w][1 if (i, w) == (68, "He") else 0]; at = words[i][k][1] - 0.03; c = int(at * SR); m = int(0.01 * SR); a, b = clip[i][:c].copy(), clip[i][c:].copy()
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
        vo.append((t + lead, v)); find = lambda w, n: ([y for y in words[i] if clean(y[0]) == w] + [None] * 9)[n - 1][1] + lead
        P = [(0.0, SCENE0.get(i, 0.0))] + [(find(w, n), sc) for sc, w, n in ANCHOR.get(i, [])]
        if i in STOP: P.append((D - STOP[i][1], STOP[i][0]))
        r0, s0 = P[-1]; P.append((D, s0 + D - r0) if i in RATE1 else (D, s0 + min(max(base - s0, (D - r0) * 0.8), (D - r0) * 1.2)))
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
