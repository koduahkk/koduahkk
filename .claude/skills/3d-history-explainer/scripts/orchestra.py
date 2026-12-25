#!/usr/bin/env python3
"""A recorded orchestra that plays what score.py writes. Samples: VSCO 2 Community Edition (Versilian Studios, CC0).

  orchestra.py kit          fetches the instruments (once per session, about 5 minutes; they stay out of git), tunes and levels them
  orchestra.py list         instruments, their notes, how well they are in tune
In code: note(inst, midi, dur, dyn, curve) -> stereo; Hall().add(sound, t, inst); Hall.mix()
"""
import json, os, re, subprocess, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy import signal
HERE = os.path.dirname(os.path.abspath(__file__)); KIT = os.path.join(HERE, "..", "assets", "orchestra"); SR = 44100
BASE = "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/6dd651d55dde97fd4028699be9d4481f26917891/"
# name: (sfz, how it sounds: long goes on as long as wanted, short rings by itself; place left -1 … 1 right; how far back 0 … 1; level dB)
INST = {
    "violins": ("ViolinEnsSusVib", "long", -0.5, 0.35, 0), "violas": ("ViolaEnsSusVib", "long", 0.18, 0.4, 0), "celli": ("CelloEnsSusVib", "long", 0.48, 0.35, 1), "basses": ("ContrabassSusVB", "long", 0.6, 0.45, 1),
    "violins_trem": ("ViolinEnsTrem", "long", -0.5, 0.4, -2), "violas_trem": ("ViolaEnsTrem", "long", 0.18, 0.4, -2), "celli_trem": ("CelloEnsTrem", "long", 0.48, 0.4, -1), "basses_trem": ("ContrabassTrem", "long", 0.6, 0.45, -1),
    "violins_short": ("ViolinEnsSpic", "short", -0.5, 0.3, -1), "violas_short": ("ViolaEnsSpic", "short", 0.18, 0.3, -1), "celli_short": ("CelloEnsSpic", "short", 0.48, 0.3, 0), "basses_short": ("ContrabassSpic", "short", 0.6, 0.35, 0),
    "violins_pizz": ("ViolinEnsPizz", "short", -0.5, 0.3, -2), "violas_pizz": ("ViolaEnsPizz", "short", 0.18, 0.3, -1), "celli_pizz": ("CelloEnsPizz", "short", 0.48, 0.3, 0), "basses_pizz": ("ContrabassPizz", "short", 0.6, 0.35, 0),
    "violin": ("SViolinVib", "long", -0.25, 0.3, 1), "flute": ("FluteSusVib", "long", -0.12, 0.5, 0), "oboe": ("OboeSusVib", "long", 0.1, 0.5, 0), "clarinet": ("ClarinetSus", "long", -0.18, 0.5, 0), "bassoon": ("BassoonSus", "long", 0.2, 0.5, 0),
    "clarinet_short": ("ClarinetStac", "short", -0.18, 0.5, 0), "bassoon_short": ("BassoonStac", "short", 0.2, 0.5, 0),
    "horn": ("FHornSus", "long", -0.35, 0.65, 0), "horn_short": ("FHornStac", "short", -0.35, 0.65, 0), "trombone": ("TromboneSus", "long", 0.35, 0.65, 0), "trombone_short": ("TromboneStac", "short", 0.35, 0.65, 0), "tuba": ("TubaSus", "long", 0.45, 0.65, 0), "trumpet": ("TrumpetSus", "long", 0.12, 0.65, -1), "trumpet_short": ("TrumpetStac", "short", 0.12, 0.65, -1), "trumpet_mute": ("TrumpetHarmonMuteSus", "long", 0.12, 0.55, -3),
    "harp": ("Harp", "short", -0.6, 0.4, 0), "piano": ("VSUpright1", "short", -0.1, 0.25, 1), "glock": ("Glockenspiel", "short", -0.3, 0.6, -5), "marimba": ("Marimba", "short", 0.3, 0.5, -2), "bells": ("TubularBells", "short", 0.3, 0.8, -3),
    "timpani": ("Timpani", "short", 0.15, 0.75, 1), "timpani_roll": ("TimpaniRolls", "long", 0.15, 0.75, -2), "drums": ("GM-StylePerc", "drum", 0.0, 0.7, 0)}
DRUMS = {"bass_drum": 36, "snare": 38, "snare_roll": 39, "tap": 37, "scrape": 42, "gong": 46, "swell_short": 47, "swell": 48, "swell_long": 50, "crash": 49, "cymbal": 51, "triangle": 79, "anvil": 67, "bow": 102, "log": 77}
DLEVEL = {"bass_drum": 2, "snare": -9, "snare_roll": -12, "tap": -12, "scrape": -14, "gong": -5, "swell_short": -9, "swell": -8, "swell_long": -8, "crash": -9, "cymbal": -11, "triangle": -18, "anvil": -12, "bow": -16, "log": -8}


def get(path):
    for k in range(5):
        try: return urllib.request.urlopen(urllib.request.Request(BASE + urllib.parse.quote(path), headers={"User-Agent": "history-explainer-orchestra/1.0"}), timeout=60).read()
        except Exception as e:
            if k == 4: raise SystemExit(f"orchestra: {path}: {e}")


def parse(text):
    """sfz -> [{sample, lo, hi, key, vlo, vhi, rr}]; its volume is not used, every sample is levelled here"""
    path, out, grp = "", [], 0
    for sec, body in re.findall(r"<(\w+)>([^<]*)", text):
        kv = dict(re.findall(r"(\w+)=([^\n\r]*?)(?=\s+\w+=|\s*[\n\r]|\s*$)", body))
        if sec == "control": path = kv.get("default_path", "").strip().replace("\\", "/")
        elif sec == "group": grp += 1
        elif sec == "region" and "sample" in kv: out.append(dict(sample=path + kv["sample"].strip().replace("\\", "/"), lo=int(kv["lokey"]), hi=int(kv["hikey"]), key=int(kv["pitch_keycenter"]), vlo=int(kv["lovel"]), vhi=int(kv["hivel"]), rr=grp))
    return out


def wav(raw):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", "-", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], input=raw, capture_output=True, check=True).stdout; return np.frombuffer(r, np.float32).reshape(-1, 2).copy()


def pitch(x, key):
    """how many cents the recording is off its note, by the strength of its partials; None if unclear"""
    m = x.mean(1); a = int(0.12 * SR); m = m[a:a + int(1.6 * SR)]
    if len(m) < 0.25 * SR: return None
    n = 1 << 18; X = np.abs(np.fft.rfft(m * np.hanning(len(m)), n)); f = np.fft.rfftfreq(n, 1 / SR); best = []
    c = np.arange(-90, 91, 2.0); f0 = 440 * 2 ** ((key - 69) / 12)
    for q in c:
        h = f0 * 2 ** (q / 1200) * np.arange(1, 9); h = h[h < 6000]; best.append((np.interp(h, f, X) ** 0.6 / np.arange(1, len(h) + 1) ** 0.3).sum())
    best = np.array(best); i = int(best.argmax()); return None if best[i] < 1.35 * np.median(best) or i in (0, len(c) - 1) else float(c[i])


def drum_pitch(x, key):
    """a kettledrum: only its strongest tone near the note counts, the others are no partials"""
    m = x.mean(1)[int(0.08 * SR):int(1.4 * SR)]; n = 1 << 18; X = np.abs(np.fft.rfft(m * np.hanning(len(m)), n)); f = np.fft.rfftfreq(n, 1 / SR); f0 = 440 * 2 ** ((key - 69) / 12); w = (f > f0 * 2 ** (-1.2 / 12)) & (f < f0 * 2 ** (2 / 12)); return float(1200 * np.log2(f[w][X[w].argmax()] / f0))


def kit():
    os.makedirs(KIT, exist_ok=True); idx = {}
    def one(name):
        sfz, kind, *_ = INST[name]; f = os.path.join(KIT, name + ".npz"); jf = os.path.join(KIT, name + ".json")
        if os.path.exists(f) and os.path.exists(jf): return name, 0
        R = parse(get(sfz + ".sfz").decode("latin1")); R = [r for r in R if r["rr"] <= 3 or kind == "drum"]
        if kind == "drum": R = [r for r in R if r["key"] in DRUMS.values()]
        with ThreadPoolExecutor(6) as ex: X = list(ex.map(lambda r: wav(get(r["sample"])), R))
        A = {}
        for i, (r, x) in enumerate(zip(R, X)):
            e = np.abs(x).max(1); pk = e.max(); s = max(0, int(np.argmax(e > pk * (0.02 if kind == "long" else 0.05))) - int(0.004 * SR)); x = x[s:]; e = e[s:]
            w = int(0.05 * SR); q = np.sqrt(np.convolve((x ** 2).mean(1)[::8], np.ones(w // 8) / (w // 8), "same")); live = np.nonzero(q > q.max() * (0.004 if kind != "long" else 0.02))[0]; x = x[: min(len(x), (live[-1] + 1) * 8 + w)][: int((14 if kind != "long" else 11) * SR)]; q = q[: len(x) // 8]
            if kind == "long": st = np.nonzero(q > np.percentile(q, 80) * 0.5)[0]; r["a"], r["b"] = int(st[0] * 8), int(st[-1] * 8); lev = np.sqrt((x[r["a"]:max(r["b"], r["a"] + 4000)] ** 2).mean())
            else: lev = q.max()
            r["gain"] = float(0.1 / (lev + 1e-6)); r["cents"] = None if kind == "drum" else drum_pitch(x, r["key"]) if name.startswith("timpani") else pitch(x, r["key"]); p = np.abs(x).max() + 1e-6; r["peak"] = float(p); A[f"s{i}"] = np.clip(x / p * 32000, -32767, 32767).astype("<i2"); r["n"] = len(x)
        C = [r["cents"] for r in R if r["cents"] is not None]; med = float(np.median(C)) if C else 0.0
        for r in R:                                     # one wild reading is a wrong reading: then the instrument's own middle counts
            if name == "glock": r["key"], r["lo"], r["hi"] = r["key"] + 12, r["lo"] + 12, r["hi"] + 12      # sounds an octave above its name
            if kind != "drum" and not name.startswith("timpani") and (r["cents"] is None or abs(r["cents"] - med) > 45): r["cents"], r["guess"] = med, True
        np.savez(f, **A); json.dump(R, open(jf, "w")); return name, len(R)
    for nm in INST: n = one(nm); print(f"{n[0]}: {n[1] or 'here already'}", flush=True)
    open(os.path.join(KIT, "CREDITS.md"), "w").write("Versilian Studios Chamber Orchestra 2: Community Edition (Sam Gossner, Simon Dalzell, Elan Hickler), CC0 1.0, https://github.com/sgossner/VSCO-2-CE\n")


_L = {}
def load(name):
    if name not in _L:
        f = os.path.join(KIT, name)
        if not os.path.exists(f + ".json"): sys.exit(f"orchestra: {name} is missing, run: python3 {os.path.relpath(__file__)} kit")
        _L[name] = (json.load(open(f + ".json")), np.load(f + ".npz"), {})
    return _L[name]


def sample(name, i):
    R, Z, C = load(name)
    if i not in C:
        C[i] = Z[f"s{i}"].astype(np.float32) / 32000 * R[i]["peak"] * R[i]["gain"]
        if INST[name][1] == "long":                       # the bow gets tired in the recording: even it out, so that a long note does not pump
            x = C[i]; h = 256; w = max(3, int((0.3 if "trem" in name or "roll" in name else 0.22) * SR / h)); q = (x[: len(x) // h * h] ** 2).mean(1).reshape(-1, h).mean(1); q = np.sqrt(np.convolve(np.pad(q, w, "edge"), np.hanning(w) / np.hanning(w).sum(), "same")[w:-w]); u, v = R[i]["a"] // h, max(R[i]["b"] // h, R[i]["a"] // h + 2); mid = np.median(q[u:v]); g = np.clip(mid / (q + 1e-6), 0.4, 3.5); g[:u] = np.minimum(g[:u], 1.5); g[v:] = g[min(v, len(g)) - 1]; C[i] = (x * np.interp(np.arange(len(x)), np.arange(len(g)) * h + h / 2, g)[:, None]).astype(np.float32)
        e = np.sqrt(np.convolve((C[i][: SR // 2] ** 2).mean(1), np.ones(150) / 150, "same")); R[i]["on"] = int(np.argmax(e > e.max() * 0.5)) if INST[name][1] != "long" else 0      # where the ear says: now
    return C[i], R[i]


def reach(name): R = load(name)[0]; return min(r["lo"] for r in R), max(r["hi"] for r in R)


_rr = {}
def pick(name, midi, vel):
    R = load(name)[0]; d = lambda r: 0 if r["lo"] <= midi <= r["hi"] else min(abs(midi - r["lo"]), abs(midi - r["hi"])); m = min(d(r) for r in R); I = [i for i, r in enumerate(R) if d(r) == m]
    v = [i for i in I if R[i]["vlo"] <= vel <= R[i]["vhi"]] or sorted(I, key=lambda i: min(abs(R[i]["vlo"] - vel), abs(R[i]["vhi"] - vel)))[:1]; k = (name, midi); _rr[k] = _rr.get(k, -1) + 1; return v[_rr[k] % len(v)]


def shift(x, ratio):
    if abs(ratio - 1) < 1e-4: return x
    n = int(len(x) / ratio) - 2; return np.stack([np.interp(np.arange(n) * ratio, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1).astype(np.float32)


def longer(x, a, b, n):
    """goes on as long as wanted: the steady middle again and again, with soft overlaps, never the same piece twice in a row"""
    if len(x[:b]) >= n: return x[:n]
    f = int(min(0.45 * SR, (b - a) * 0.3)); a2 = a + int((b - a) * 0.22); out = x[:b].copy(); k = np.linspace(0, 1, f)[:, None]; i = 0
    while len(out) < n:
        s = a2 + int((b - a2 - 2 * f) * (0.0, 0.31, 0.14, 0.42)[i % 4]); i += 1; seg = x[s:b]
        if len(seg) <= f + 200: seg = x[a:b]
        out = np.concatenate([out[:-f], out[-f:] * np.cos(k * np.pi / 2) + seg[:f] * np.sin(k * np.pi / 2), seg[f:]])
    return out[:n]


def loud(dyn): return 10 ** ((-27 + 27 * np.clip(dyn, 0, 1.1)) / 20)        # 0 barely there … 1 as strong as it goes


def note(name, midi, dur, dyn=0.5, curve=None, attack=None, release=None):
    """one note. dyn 0 … 1; curve: [(share of the note 0 … 1, times dyn), ...] swells and fades"""
    kind = INST[name][1]; note.on = 0.0
    if kind == "long":
        rel = 0.38 if release is None else release; n = int((dur + rel) * SR); peak = dyn * max([v for _, v in curve]) if curve else dyn; out = 0; t = np.arange(n) / SR
        D = dyn * (np.interp(t / max(dur, 0.01), *zip(*curve)) if curve else np.ones(n)); lay = [(35, 1)] if peak < 0.42 else [(100, 1)] if (curve is None and dyn > 0.7) else [(35, 0), (100, 1)]
        for vel, which in lay:
            i = pick(name, midi, vel); x, r = sample(name, i); q = 2 ** ((midi - r["key"] - r["cents"] / 100) / 12); y = shift(x, q); y = longer(y, int(r["a"] / q), min(len(y), int(r["b"] / q)), n); w = 1 if len(lay) == 1 else np.sqrt(np.clip((D - 0.3) / 0.45, 0, 1)) if which else np.sqrt(1 - np.clip((D - 0.3) / 0.45, 0, 1)); out = out + (y * w[:, None] if np.ndim(w) else y)
        at = attack if attack is not None else 0.09 if dyn > 0.6 else 0.22; e = np.minimum(np.clip(t / max(at, 0.004), 0, 1), np.clip((dur + rel - t) / rel, 0, 1)); return (out * (np.sin(e * np.pi / 2) * loud(D))[:, None]).astype(np.float32)
    i = pick(name, midi, int(np.clip(dyn, 0, 1) * 127)); x, r = sample(name, i); note.on = r["on"] / SR; y = shift(x, 2 ** ((midi - r["key"] - (r["cents"] or 0) / 100) / 12)) if kind != "drum" else x; y = y * loud(dyn)
    if dur: rel = 0.25 if release is None else release; n = int((dur + rel) * SR); y = y[:n].copy(); m = min(len(y), int(rel * SR)); y[-m:] *= np.linspace(1, 0, m)[:, None] ** 1.5
    return y.astype(np.float32)


def drum(what, dyn=0.7, dur=None): return note("drums", DRUMS[what], dur, dyn) * 10 ** (DLEVEL[what] / 20)
def drum_len(what): R = load("drums")[0]; return max(r["n"] for r in R if r["key"] == DRUMS[what]) / SR
def swell_to(length, dyn=0.7):
    """a cymbal that grows for `length` seconds and is loudest at the very end"""
    x = drum("swell" if length < 3 else "swell_long", dyn); e = np.convolve(np.abs(x).max(1)[::32], np.ones(40) / 40, "same"); p = int(e.argmax()) * 32; s = max(0, p - int(length * SR)); y = x[s:p].copy(); n = len(y); return y * np.linspace(0, 1, n)[:, None] ** 1.2, n / SR


class Hall:
    """everybody sits in one room: left and right, near and far, one echo"""
    def __init__(self, dur, size=2.3, tone=5200, seed=4):
        self.n = int((dur + 3) * SR); self.dry = np.zeros((self.n, 2), np.float32); self.wet = np.zeros((self.n, 2), np.float32); rg = np.random.default_rng(seed); m = int(size * SR); t = np.arange(m) / SR; ir = np.zeros((m, 2), np.float32)
        for lo, hi, T in ((60, 250, size * 0.9), (250, 1000, size), (1000, 3000, size * 0.8), (3000, 9000, size * 0.45)): b = signal.butter(2, [lo, hi], "bandpass", fs=SR, output="sos"); ir += (signal.sosfilt(b, rg.standard_normal((m, 2)), axis=0) * np.exp(-t * 6.9 / T)[:, None] * (1 if hi < tone else 0.6)).astype(np.float32)
        ir *= np.clip(t / 0.03, 0, 1)[:, None] ** 0.5; ir /= np.sqrt((ir ** 2).sum(0)); self.ir = np.pad(ir * 0.8, ((int(0.022 * SR), 0), (0, 0)))
        for k in range(9): a = 0.007 + 0.05 * rg.random(); self.ir[int(a * SR), rg.integers(2)] += 0.28 * (1 - a * 9)
    def add(self, x, t, name="piano", gain=0.0):
        _, _, p, far, lev = INST[name]; g = 10 ** ((gain + lev) / 20); i = int(round(t * SR))
        if i < 0: x = x[-i:]; i = 0
        x = x[: max(0, self.n - i)]
        if not len(x): return
        a = (p * 0.75 + 1) * np.pi / 4; m = x.mean(1); w = 0.55; L = (x[:, 0] * w + m * (1 - w)) * np.cos(a) * 1.41; R = (x[:, 1] * w + m * (1 - w)) * np.sin(a) * 1.41; y = np.stack([L, R], 1) * g
        self.dry[i:i + len(y)] += y * (1 - 0.5 * far); self.wet[i:i + len(y)] += y * (0.18 + 0.5 * far)
    def mix(self):
        w = np.stack([signal.oaconvolve(self.wet[:, c], self.ir[:, c])[: self.n] for c in (0, 1)], 1); y = self.dry + w; return signal.sosfilt(signal.butter(2, 28, "highpass", fs=SR, output="sos"), y, axis=0).astype(np.float32)


if __name__ == "__main__":
    c = sys.argv[1] if len(sys.argv) > 1 else ""
    if c == "kit": kit()
    elif c == "list":
        for nm in INST:
            R = load(nm)[0]; C = [r["cents"] for r in R if r["cents"] is not None and not r.get("guess")]; print(f"{nm:15s} notes {min(r['lo'] for r in R)}-{max(r['hi'] for r in R)}  {len(R)} recordings" + (f"  off by {min(C):+.0f} … {max(C):+.0f} cents before tuning, {sum(bool(r.get('guess')) for r in R)} unclear" if C else ""))
    else: print(__doc__)
