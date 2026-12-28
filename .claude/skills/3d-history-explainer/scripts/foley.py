#!/usr/bin/env python3
"""Sound made with the scene: footsteps under the feet, hands on things, rooms that echo. Real recordings (Freesound, CC0).

  foley.py kit                                   fetches the recordings (once per session; they stay out of git)
  node engine/render.mjs scene.js --check --cues out/scene.cues.json      writes down what can be heard, and when
  foley.py make out/scene.cues.json -o out/scene.wav [--video out/scene.mp4 -v out/scene_sound.mp4]
  foley.py names | credits

In the scene: sound.room('street', { floor: 'wet' }), sound.bed('rain', { gain: -4 }), sound.cue({ at: 4.6, what: 'switch', pos }).
Footsteps and everything done with lib/touch.js are noted by themselves. Near is louder and brighter, far is soft and dull;
left and right follow the camera, so each cut also changes the sound.
"""
import argparse, json, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import audio_kit as K
SR, KIT = K.SR, os.path.join(HERE, "..", "assets", "foley")
# name: (freesound id, how it is used). hits: a long take cut into single sounds; bed: goes on; one: as it is
SOUNDS = {"step_wood": (164315, "hits"), "step_gravel": (750797, "hits"), "step_concrete": (244310, "hits"), "step_wet": (334457, "hits"), "cloth": (481075, "hits"), "paper": (450043, "hits"), "put": (404922, "one"), "door": (407307, "hits"),
          "rain": (470484, "bed"), "city": (723696, "bed"), "office": (203304, "bed"), "desert": (697217, "bed"), "neon": (871465, "bed"), "clock": (830193, "bed"),
          "dawnbirds": (466242, "bed"), "waves": (517945, "bed"), "breeze": (181801, "bed"), "crickets": (522299, "bed"), "jungle": (417635, "bed"), "oldcar": (505816, "bed"),
          "bicycle": (368176, "bed"), "motorbike": (163596, "bed"), "lorry": (332383, "bed"), "propplane": (403316, "bed"), "helicopter": (548340, "bed"), "steam": (591923, "bed"), "ship": (74914, "bed"), "dive": (441152, "bed"), "murmur": (634880, "bed"), "cheer": (324892, "bed"), "applause": (845594, "bed"), "market": (252696, "bed"),
          "fire": (563764, "bed"), "pour": (242754, "bed"), "blast": (235968, "one"), "splash": (212143, "one"), "bigsplash": (434978, "one"), "rubble": (336023, "one"), "glass": (336425, "one"), "shards": (883995, "hits"), "wood": (66780, "one"), "chip": (179365, "hits"), "clang": (784155, "one"),
          "gasp": (344407, "one"), "sigh": (569568, "one"), "sigh_f": (663651, "one"), "gasp_f": (509883, "one"), "sniff": (368494, "one"), "gulp": (693249, "one"), "breath": (554906, "bed"), "heart": (249716, "bed"),
          "scrape": (455673, "bed"), "effort": (419779, "hits"), "clink": (433721, "one"), "catch": (443957, "one"), "setdown": (879272, "one")}
CUT = {"oldcar": (0.8, 7.2), "bicycle": (1, 11), "motorbike": (1, 14), "propplane": (1, 13), "steam": (4, 19), "applause": (1, 11), "cheer": (3, 55), "blast": (0.385, 7.8), "rubble": (0.45, 6.7), "bigsplash": (0, 3.4), "sigh": (1.1, 2.9), "sniff": (0.45, 1.7)}                 # only this part of the take is used (the engine is switched off after it)
FLOOR = {"concrete": "step_concrete", "wood": "step_wood", "gravel": "step_gravel", "wet": "step_wet", "sand": "step_gravel", "grass": "step_gravel", "carpet": "step_wood", "metal": "step_concrete"}
SOFT = {"sand": 1600, "grass": 1300, "carpet": 650}             # floors that swallow the high sounds
ROOMS = {"street": (1.6, 0.16, 3500), "room": (0.5, 0.16, 5000), "hall": (2.6, 0.3, 4200), "cell": (0.9, 0.32, 3800), "open": (0.3, 0.02, 3000)}
SYNTH = {"tap": lambda: K.tick(0.05, 700) * 0.7, "handle": lambda: K.bolt(0.4) * 0.5, "switch": lambda: K.tick(0.1, 2300), "pick": lambda: K.tick(0.09, 900) * 0.6, "boom": lambda: K.boom(3.0), "whoosh": lambda: K.whoosh(1.0), "riser": lambda: K.riser(2.5)}
_c = {}


def load(name):
    if name not in _c:
        p = os.path.join(KIT, name + ".mp3")
        if not os.path.exists(p): sys.exit(f"foley: {name} is missing, run: python3 {os.path.relpath(__file__)} kit")
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
        _c[name] = np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
        if name in CUT: _c[name] = _c[name][int(CUT[name][0] * SR):int(CUT[name][1] * SR)]
    return _c[name]


def hits(name):
    """single sounds out of one long take: loud beginnings, at least 0.3 s apart, the odd ones left out"""
    k = name + "#"
    if k in _c: return _c[k]
    x = load(name); m = np.abs(K.filt(x.mean(1), "highpass", 120)); w = int(SR * 0.012); e = np.sqrt(np.convolve(m ** 2, np.ones(w) / w, "same"))
    long = name in ("cloth", "paper", "door"); gap, tail = (0.7, 0.8) if long else (0.3, 0.32); th = np.percentile(e, 97 if long else 95) * 0.7; out, last = [], -SR
    for i in np.flatnonzero((e[1:] > th) & (e[:-1] <= th)):
        if i - last < gap * SR: continue
        a = max(0, i - int((0.1 if long else 0.025) * SR)); s = x[a:a + int(tail * SR)].copy(); last = i
        if len(s) < tail * SR: continue
        n = int(SR * tail * 0.45); s[-n:] *= np.linspace(1, 0, n)[:, None] ** 2; f = int(SR * 0.006); s[:f] *= np.linspace(0, 1, f)[:, None]; out.append(s)
    if not out: sys.exit(f"foley: no single sounds found in {name}")
    p = np.array([np.sqrt((s ** 2).mean()) for s in out]); med = np.median(p); good = [s * (med / q) ** 0.7 for s, q in zip(out, p) if 0.45 < q / med < 2.2] or out; top = max(np.abs(s).max() for s in good)
    _c[k] = [s / top * 0.5 for s in good]; return _c[k]


def place(x, dist, pan):
    """near is loud and bright, far is soft and dull; pan with the camera"""
    x = x.copy() if x.ndim == 2 else np.stack([x, x], 1); g = min(1.6, 1.8 / max(0.9, dist)) ** 0.85; f = float(np.clip(15000 / (1 + dist / 7), 1800, 15000))
    m = K.filt(x.mean(1), "lowpass", f) if f < 14000 else x.mean(1); a = (pan + 1) * np.pi / 4
    return (np.stack([m * np.cos(a), m * np.sin(a)], 1) * 1.25 * g).astype(np.float32)


def make(a):
    J = json.load(open(a.cues)); dur = J["dur"]; n = int(dur * SR) + SR; dry, wet, bed = (np.zeros((n, 2), np.float32) for _ in range(3)); rng = np.random.default_rng(3); last = {}
    def put(bus, x, t, g=1.0):
        i = int(t * SR)
        if i < 0: x, i = x[-i:], 0
        if i >= n: return     # heard only after the shot is over
        e = min(n, i + len(x)); bus[i:e] += x[: e - i] * g
    def pick(name):
        L = hits(name); k = int(rng.integers(len(L)))
        if k == last.get(name) and len(L) > 1: k = (k + 1) % len(L)
        last[name] = k; return L[k]
    for c in J["cues"]:
        w, db = c["what"], c.get("gain", 0) or 0
        if w == "step":
            fl = c.get("floor") or J["floor"]; x = pick(FLOOR.get(fl, "step_concrete")); sp = c.get("fast", 1)
            if fl in SOFT: x = K.stereo(K.filt(x.mean(1), "lowpass", SOFT[fl])) * 1.5
            db += -5 + 6 * min(1, sp / 1.6) + 4 * min(1, max(0, sp - 2) / 3) + rng.uniform(-1.5, 1.5)
        elif w in SYNTH: x = SYNTH[w](); db += -6
        elif w in SOUNDS: x = pick(w) if SOUNDS[w][1] == "hits" else K.norm(load(w), 0.5); db += {"cloth": -1, "door": 0, "put": 0, "paper": -1}.get(w, -6)
        elif os.path.exists(os.path.join(os.path.dirname(os.path.abspath(a.cues)), w)): x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(os.path.dirname(os.path.abspath(a.cues)), w), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)
        else: print(f"  no sound called '{w}' (at {c['at']} s): left out"); continue
        d = c["dist"]
        if c.get("dull"): x = K.stereo(K.filt(np.asarray(x).reshape(len(x), -1).mean(1), "lowpass", 420)) * 1.6     # under water
        if c.get("far"): c = {**c, "at": c["at"] + d / 343}; d = 1 + d * 0.16; db += 6                                 # an explosion: heard late, and loud a long way off
        y = place(np.asarray(x, np.float32), d, c["pan"]) * 10 ** (db / 20); put(dry, y, c["at"]); put(wet, y, c["at"], min(1.6, 0.6 + d / 8))
    for b in J["beds"]:
        raw = load(b["what"]); q = np.arange(0, len(raw) - 1, b.get("rate") or 1); raw = raw if (b.get("rate") or 1) == 1 else np.stack([np.interp(q, np.arange(len(raw)), raw[:, k]) for k in (0, 1)], 1).astype(np.float32)   # rate 1.4: an engine that runs faster
        x = raw; t0, t1 = b.get("from") or 0, min(dur, b.get("to") or dur); need = int((t1 - t0) * SR); s0 = int(b.get("start", 3) * SR) % max(1, len(x) - SR); x = x[s0:]; f = int(0.8 * SR)
        while len(x) < need + f:      # looped with a soft seam
            r = raw; u = np.linspace(0, 1, f)[:, None]; x = np.concatenate([x[:-f], x[-f:] * np.sqrt(1 - u) + r[:f] * np.sqrt(u), r[f:]])
        x = x[:need].copy(); x *= 0.1 / max(1e-4, np.sqrt((x ** 2).mean())); k = min(int(0.25 * SR), need // 3); x[:k] *= np.linspace(0, 1, k)[:, None]; x[-k:] *= np.linspace(1, 0, k)[:, None]; g = np.full(need, 10 ** ((b.get("gain") or 0) / 20), np.float32)
        for t, db in b.get("curve", []): pass
        if b.get("curve"): g = 10 ** (np.interp(np.arange(need) / SR + t0, [q[0] for q in b["curve"]], [q[1] for q in b["curve"]]) / 20).astype(np.float32)
        put(bed, x * g[:, None], t0)
    size, mix, tone = ROOMS.get(J["room"], ROOMS["room"]); r = K.reverb(wet, size, 1.0, tone); r = r[:n] if len(r) >= n else np.pad(r, ((0, n - len(r)), (0, 0))); out = dry + r * mix + bed; pk = np.abs(out).max(); out = np.tanh(out / max(0.9, pk) * 1.05) * 0.9 if pk > 0.9 else out
    out = out[: int(dur * SR)]; out[-int(0.12 * SR):] *= np.linspace(1, 0, int(0.12 * SR))[:, None]; import wave
    with wave.open(a.o, "wb") as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(out, -1, 1) * 32767).astype("<i2").tobytes())
    from collections import Counter; print("wrote", a.o, f"({dur} s, {J['room']}, " + ", ".join(f"{v} {k}" for k, v in Counter(c["what"] for c in J["cues"]).items()) + ("; " if J["beds"] else "") + ", ".join(b["what"] for b in J["beds"]) + ")")
    if a.video: subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.video, "-i", a.o, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-af", "loudnorm=I=-20:TP=-2:LRA=14", "-ar", "44100", "-movflags", "+faststart", a.v or a.video.replace(".mp4", "_sound.mp4")], check=True); print("wrote", a.v or a.video.replace(".mp4", "_sound.mp4"))


ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sp = ap.add_subparsers(dest="c", required=True)
for c in ("kit", "names", "credits"): sp.add_parser(c)
p = sp.add_parser("make"); p.add_argument("cues"); p.add_argument("-o", required=True); p.add_argument("--video"); p.add_argument("-v")
a = ap.parse_args()
if a.c == "make": make(a)
elif a.c == "names": print("beds:", *[k for k, v in SOUNDS.items() if v[1] == "bed"]); print("cues: step", *[k for k, v in SOUNDS.items() if v[1] != "bed" and not k.startswith("step")], *SYNTH); print("floors:", *FLOOR); print("rooms:", *ROOMS)
elif a.c == "credits": subprocess.run([sys.executable, "-I", os.path.join(HERE, "find_sounds.py"), "credits", "--out", KIT], check=True)
else:
    import time; os.makedirs(KIT, exist_ok=True)
    for k, (i, _) in SOUNDS.items():
        if not os.path.exists(os.path.join(KIT, k + ".mp3")): subprocess.run([sys.executable, "-I", os.path.join(HERE, "find_sounds.py"), "get", str(i), "--name", k, "--out", KIT], check=True, stdout=subprocess.DEVNULL); print("fetched", k); time.sleep(1.2)
