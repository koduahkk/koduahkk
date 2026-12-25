"""The sound of the finished film. Run after build_film.py; every sound hangs on a shot, so it follows the cut.
  render.mjs scenes/x.js --params '{"shot":N}' --check --cues out/cues/N.json   what the scenes themselves hear (steps, hands)
  build_sound.py        -> out/voice.wav, out/fx.wav   (then score.py make score.json, and volume.py mix)
Recordings: assets/sfx (Freesound, CC0, find_sounds.py restore) and the foley kit of the skill.
"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); P = lambda *q: os.path.join(HERE, *q); KIT = os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"); sys.path.insert(0, KIT)
from audio_kit import *  # noqa: E402,F403
import direct  # noqa: E402
FOLEY = os.path.join(KIT, "..", "assets", "foley")
SH = json.load(open(P("shots.json")))["shots"]; at = lambda n: SH[n - 1]["at"]; end = lambda n: at(n) + SH[n - 1]["dur"]; T = end(len(SH)); os.makedirs(P("out", "cues"), exist_ok=True)

# ---- the voice, at the places of the plan
d = direct.load(P("plan.json")); vo, real = direct.times(d); assert real, "a line is not recorded: direct.py voice plan.json"; V = Track(T + 0.5)
for f, t in vo: V.add(np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-af", f"atempo={direct.TEMPO}", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).copy(), t, 0)
V.write(P("out", "voice.wav"))

# ---- recordings
_c = {}
def rec(name, start=0.0, dur=None, rms=-24.0, lo=None, hi=None, fin=0.02, fout=0.2, room=0.0, rate=1.0):
    """a piece of a recording, levelled; looped with a soft seam when it is too short; room: how much it rings in the vault"""
    if name not in _c:
        f = next((q for q in (P("assets", "sfx", name + ".mp3"), os.path.join(FOLEY, name + ".mp3")) if os.path.exists(q)), None)
        if not f and name == "plastic_bag": f = os.path.join(FOLEY, "cloth.mp3"); MISSING.add(name)          # stand-in until it can be fetched
        if not f: MISSING.add(name); return np.zeros((10, 2), np.float32)
        _c[name] = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)
    x = _c[name]
    if rate != 1: q = np.arange(0, len(x) - 1, rate); x = np.stack([np.interp(q, np.arange(len(x)), x[:, k]) for k in (0, 1)], 1).astype(np.float32)
    if dur and start + dur > len(x) / SR: start = start % max(0.05, len(x) / SR - dur)          # asked for more than there is: from an earlier place
    x = x[int(start * SR): int((start + (dur or 1e4)) * SR)].copy()
    if dur:
        n = int(dur * SR); f = min(int(0.8 * SR), len(x) // 3)
        while len(x) < n and f > 10: k = np.linspace(0, 1, f)[:, None]; x = np.concatenate([x[:-f], x[-f:] * np.sqrt(1 - k) + x[:f] * np.sqrt(k), x[f:]])
        x = x[:n]
    if lo: x = filt(x, "highpass", lo)
    if hi: x = filt(x, "lowpass", hi)
    m = np.sqrt((x ** 2).mean(1)); e = np.sqrt((m[m > m.max() * 0.08] ** 2).mean() + 1e-12); x = fade((x * (10 ** (rms / 20) / e)).astype(np.float32), fin, fout)
    if room: r = reverb(np.concatenate([x, np.zeros((int(1.4 * SR), 2), np.float32)]), 1.5, 1.0, 3600); x = np.pad(x, ((0, len(r) - len(x)), (0, 0))) + r * room
    return np.clip(x, -0.95, 0.95).astype(np.float32)
MISSING = set(); fx = Track(T + 0.5)
def put(n, t, x, g=0.0, p=0.0): fx.add(pan(x, p) if p else x, max(0, at(n) + t), g)                 # shot, second in the shot, sound
def bed(a, b, name, rms, x=0.15, **o):                                                                       # from the start of shot a to the end of shot b
    L = end(b) - at(a) + 2 * x; y = name(L) if callable(name) else rec(name, o.pop("start", 3), L, rms, **o); fx.add(fade(stereo(y) if y.ndim == 1 else y, 2 * x, 2 * x), max(0, at(a) - x), rms if callable(name) else 0)
VAULT = lambda L: filt(room_tone(L), "lowpass", 380) * 1.2
HUM = lambda L: (0.010 * np.sin(2 * np.pi * 100 * t_axis(L)) + 0.005 * np.sin(2 * np.pi * 200 * t_axis(L)) + 0.002 * np.sin(2 * np.pi * 300 * t_axis(L))).astype(np.float32)
beep = lambda f=1450, L=0.12, g=0.10: fade((np.sin(2 * np.pi * f * t_axis(L)) * g).astype(np.float32), 0.004, 0.03)

# ---- places
bed(1, 8, VAULT, -18); bed(29, 30, VAULT, -18); bed(33, 36, VAULT, -19); bed(38, 39, VAULT, -19); bed(41, 57, VAULT, -19); bed(64, 70, VAULT, -18); bed(71, 77, HUM, 0); bed(80, 82, VAULT, -19); bed(87, 87, VAULT, -19)
bed(117, 117, VAULT, -19); bed(137, 137, VAULT, -19); bed(145, 146, VAULT, -19); bed(153, 154, VAULT, -19); bed(156, 156, VAULT, -19); bed(166, 167, VAULT, -18)
for a, b in ((11, 11), (14, 16), (19, 20), (26, 26), (58, 58), (86, 86)): bed(a, b, "city", -39); bed(a, b, "murmur", -40)
for a, b in ((13, 13), (17, 18), (21, 24), (28, 28), (110, 116), (119, 122), (132, 134), (147, 148), (152, 152), (157, 157), (159, 159)): bed(a, b, "office", -44)
for a, b in ((25, 25), (27, 27), (31, 32), (124, 129)): bed(a, b, "murmur", -44, hi=2500); bed(a, b, "office", -46)
bed(59, 59, "murmur", -44, hi=1800); bed(60, 60, "city", -46, hi=900); bed(61, 61, "clock", -40); bed(69, 69, "clock", -40); bed(62, 63, "crickets", -46); bed(63, 63, "breeze", -40)
bed(83, 83, "crickets", -46); bed(84, 85, "dawnbirds", -42); bed(88, 92, "crowd", -33, hi=3800); bed(93, 95, "murmur", -44, hi=1500)
bed(97, 97, "city", -40, hi=1600); bed(97, 103, "dawnbirds", -38); bed(98, 103, "breeze", -44); bed(107, 107, "breeze", -38); bed(107, 107, "crickets", -45); bed(108, 109, "dawnbirds", -39); bed(118, 118, "dawnbirds", -39)
bed(123, 123, "city", -45, hi=900); bed(130, 131, "office", -44); bed(135, 135, "office", -44); bed(140, 142, "murmur", -44, hi=2000); bed(143, 144, "projector", -38, start=2); bed(149, 150, VAULT, -21); bed(155, 155, VAULT, -21)
bed(151, 151, "clock", -42); bed(158, 158, "breeze", -38); bed(160, 160, "airport", -36, start=1); bed(161, 161, VAULT, -21); bed(162, 163, "dawnbirds", -42); bed(162, 163, "breeze", -42); bed(168, 169, "dawnbirds", -37); bed(168, 169, "breeze", -43)

# ---- what the scenes themselves name, and what the general kit has no sound for
big = lambda g=-22: rec("vault_close", 0, 4, g, room=0.35)
OWN = {"stamp": lambda n, t: put(n, t - 0.05, rec("stamp", 0, 0.9, -20)), "gate": lambda n, t: put(n, t - 0.4, rec("cell_door", 0, 3.2, -25, room=0.2)), "projector": lambda n, t: put(n, t, tick(0.12, 900), -8),
       "phone_pick": lambda n, t: put(n, t, rec("handset", 0, 0.6, -24) if os.path.exists(P("assets", "sfx", "handset.mp3")) else tick(0.12, 700), -4), "door_heavy": lambda n, t: put(n, t - 0.2, rec("cell_door", 0, 3.4, -28)),
       "thud": lambda n, t: put(n, t, rec("setdown", 0, 1.0, -21, hi=1600)), "thud_soft": lambda n, t: put(n, t, rec("put", 0, 0.6, -25, hi=1400)), "click": lambda n, t: put(n, t, bolt(0.5), -9),
       "alarm": lambda n, t: [put(n, t + 0.42 * k, beep(), -4) for k in range(5)], "crack": lambda n, t: crack(n, t), "switch": lambda n, t: put(n, t, rec("torch", 0.3, 0.35, -26))}
def crack(n, t, g=0.0, p=0.0, k=0): put(n, t, rec("wood", 0, 0.5, -24, lo=300, rate=1.7 + 0.15 * (k % 3), room=0.3), g, p); put(n, t + 0.015, rec("clang", 0, 1.2, -25, rate=1.15 + 0.12 * (k % 4), room=0.35), g, p); put(n, t, boom(0.7, 70), g - 13)
clink = lambda n, t, g=0.0, p=0.0, k=0: put(n, t, rec("shards", 0.6 + 1.1 * k, 0.5, -33, lo=2500, rate=1.3, room=0.25), g, p)
def paper(n, t, k=0, g=-29, L=0.8): put(n, t, rec("paper", 0.4 + 1.3 * k, L, g))
def run(n):
    f = P("out", "cues", f"{n}.json")
    if not os.path.exists(f): return None
    J = json.load(open(f)); own = [(c["what"], c["at"]) for c in J["cues"] if c["what"] in OWN]; J["cues"] = [c for c in J["cues"] if c["what"] not in OWN]; J["beds"] = []
    if J["floor"] == "stone": J["floor"] = "concrete"
    if re.match(r"vault", SH[n - 1]["src"][7:]): J["room"] = "cell"
    if re.match(r"hall", SH[n - 1]["src"][7:]): J["room"] = "hall"
    if n == 160: J["room"] = "hall"
    if len([c for c in J["cues"] if c["what"] == "step"]) > 14 * J["dur"]: J["cues"] = [c for i, c in enumerate(J["cues"]) if c["what"] != "step" or c["dist"] < 9 or i % 3 == 0]       # a street: the near ones, and some of the far ones
    g = P("out", "cues", f"{n}.fix.json"); txt = json.dumps(J); w = P("out", "cues", f"{n}.wav")
    if os.path.exists(w) and os.path.exists(g) and open(g).read() == txt: return n, w, own, bool(J["cues"])          # made before and nothing has changed
    open(g, "w").write(txt); subprocess.run([sys.executable, os.path.join(KIT, "foley.py"), "make", g, "-o", w], check=True, stdout=subprocess.DEVNULL); return n, w, own, bool(J["cues"])
with ThreadPoolExecutor(3) as ex: made = [q for q in ex.map(run, range(1, len(SH) + 1)) if q]
STREET = {11: -9, 14: -9, 15: -8, 16: -9, 19: -8, 20: -7, 26: -8, 58: -9, 86: -8}
for n, w, own, any_ in made:
    if any_: x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", w, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)[: int(SH[n - 1]["dur"] * SR)]; fx.add(fade(x, 0.01, 0.06), at(n), STREET.get(n, -2))
    for what, t in own: OWN[what](n, t)

# ---- shot by shot: things the picture shows
D = lambda n: SH[n - 1]["dur"]
# part 1
for t, k in ((0.7, 0), (2.2, 2), (3.3, 1)): clink(2, t, 0, -0.2, k)
clink(3, 0.5, 0, 0, 3); put(3, 1.35, rec("coins", 0, 1.6, -30, room=0.25)); paper(3, 2.6, 1, -31)
put(5, 0.4, rec("cloth", 1, 1.2, -31)); put(8, 0.2, big(-27)); put(10, 0.02, boom(2.6, 46), -6)
put(12, 0.0, whoosh(1.0), -14); put(18, 1.0, rec("cloth", 3, 0.7, -29)); put(21, 1.0, rec("clink", 0, 0.5, -34)); put(28, 0.3, rec("door", 0.5, 1.4, -28))
put(29, 1.4, rec("keys", 0.4, 1.0, -30, room=0.25)); put(30, 3.1, rec("keys", 2.0, 0.9, -32, room=0.25)); put(30, 4.7, rec("drawer", 0.2, 1.4, -31, room=0.3)); put(33, 0.2, big(-28))
# part 2
put(36, 0.05, boom(2.4, 44), -8); put(38, 0.5, rec("metal_creak", 0.5, 2.2, -36, hi=1800, room=0.35)); put(39, 0.5, rec("dial", 0, 1.8, -28, room=0.25)); put(39, 2.4, rec("dial", 0.6, 2.0, -28, room=0.25)); put(40, 0.8, rec("clink", 0, 0.5, -30))
put(42, 4.4, rec("vault_open", 0, 2.4, -28, room=0.3)); put(46, 2.4, rec("torch", 0.3, 0.35, -25)); put(48, 1.0, rec("keys", 0.4, 0.7, -31, room=0.2)); put(48, 1.95, bolt(0.4), -13); put(48, 3.1, rec("clink", 0, 0.5, -33, room=0.2))
crack(50, 1.2, -9); put(50, 1.6, rec("metal_things", 0.5, 1.2, -36, room=0.4)); put(57, 0.5, rec("metal_creak", 3, 1.6, -38, lo=400)); put(57, 1.6, rec("keys", 3, 0.8, -36))
put(59, 0.6, rec("drawer", 0.2, 1.4, -31, room=0.3)); put(59, 3.0, rec("keys", 0.4, 1.0, -32, room=0.25)); put(59, 5.2, rec("drawer2", 0.2, 1.6, -33, room=0.3)); put(60, 1.0, rec("door_bang", 0, 0.7, -36, hi=1200))
put(61, 1.0, creak(0.8), -20); put(62, 0.05, rec("lorry", 2, 1.5, -34, fout=0.8, hi=1500)); put(62, 0.1, boom(2.2, 46), -10)
put(64, 0.4, rec("plastic_bag", 0.5, 2.4, -25, room=0.2)); put(66, 0.4, rec("torch", 0.3, 0.3, -31)); put(67, 0.9, rec("tape", 0, 1.6, -26, room=0.25)); put(68, 0.35, rec("vault_open", 0, 2.6, -26, room=0.35)); put(68, 1.4, rec("metal_creak", 0.5, 2.0, -39, hi=1200, room=0.4)); put(69, 0.9, creak(0.7), -22)
put(70, 0.45, rec("tape", 0, 1.2, -25, room=0.25)); put(71, 1.42, HUM(1.2) * 3, 0); put(71, 1.32, rec("clink", 0, 0.4, -34, rate=1.4))
put(72, 0.5, rec("metal_things", 1, 1.4, -35, room=0.35)); put(72, 2.6, rec("drawer", 0.2, 1.3, -33, room=0.35)); put(72, 3.4, rec("cloth", 2, 1.0, -30))
for k in range(4): put(73, 0.5 + 1.1 * k, creak(0.75, f=520), -11); put(73, 0.6 + 1.1 * k, rec("scrape", 1 + k, 0.6, -35, room=0.2))
for k, t in enumerate((0.25, 0.95, 1.65)): crack(74, t, -3 - k, (-0.5, 0, 0.5)[k], k + 1); put(74, t + 0.3, rec("metal_things", 0.5 + 1.5 * k, 0.6, -35, room=0.4))
put(75, 0.05, big(-24)); clink(75, 1.3, 0, 0.3, 4)
for t, k in ((0.3, 0), (0.75, 1), (1.2, 2), (1.7, 3), (2.2, 4), (3.2, 5), (4.2, 6)): clink(76, t, 1, 0.1, k)
put(76, 4.4, rec("coins", 0, 2.0, -31, room=0.25)); [paper(77, 0.3 + 1.3 * k, k, -28) for k in range(3)]
put(78, 0.9, rec("vhs", 0.5, 2.6, -25)); put(79, 0.4, rec("setdown", 0, 0.7, -29)); put(80, 0.4, rec("setdown", 0, 0.7, -29)); [put(82, 0.6 + 1.3 * k, creak(0.7, f=1500), -17) for k in range(4)]; put(82, 5.3, rec("clink", 0, 0.5, -30, room=0.2))
put(83, 0.05, rec("lorry", 3, 2.2, -31, fout=1.2, hi=2200)); put(83, 2.4, rec("van_doors", 0.3, 1.4, -26)); put(84, 0, rec("oldcar", 1, D(84), -30, fin=0.4, fout=0.4)); put(85, 0, rec("oldcar", 2, D(85), -33, fin=0.3, fout=0.8, hi=2500))
# part 3
put(87, 0.3, rec("metal_creak", 0.5, 2.0, -37, hi=1500, room=0.4)); put(90, 1.9, rec("drawer", 0.2, 1.2, -31, room=0.3)); put(91, 0.6, rec("sniff", 0, 0.8, -34)); put(94, 1.6, rec("door", 2, 1.2, -31)); put(95, 1.0, rec("vhs", 3.5, 1.4, -31)); put(99, 0.4, rec("cloth", 3, 1.0, -34))
put(97, 0, rec("oldcar", 1, D(97), -39, fin=1, fout=1, hi=1200)); put(100, 1.7, rec("plastic_bag", 3, 1.2, -31)); put(101, 0.5, rec("plastic_bag", 0.5, 2.0, -28)); paper(102, 0.5, 2); paper(102, 2.2, 4); [paper(104, 0.35 + 0.55 * k, k, -31, 0.6) for k in range(4)]
put(107, 0, rec("oldcar", 2, 2.0, -37, fout=1.2, hi=1600)); put(107, 1.6, rec("plastic_bag", 4, 1.6, -28)); put(109, 0.6, rec("plastic_bag", 1.5, 1.8, -30)); put(110, 0.5, rec("typing", 1, 2.6, -36)); paper(111, 0.5, 1); put(111, 2.6, rec("clink", 0, 0.5, -31)); put(112, 0.5, rec("catch", 0, 0.5, -30)); put(112, 1.5, rec("clang", 0, 0.8, -36, rate=1.6))
for k in range(4): paper(113, 0.4 + 0.75 * k, k, -30, 0.6)
paper(114, 0.4, 3, -30); put(115, 0.8, rec("setdown", 0, 0.7, -31)); put(115, 3.2, rec("clink", 0, 0.5, -31)); put(116, 1.9, rec("clink", 0, 0.4, -35, rate=1.5))
for n in (116, 117, 118): put(n, 0.35 if n != 116 else 3.4, rec("shards", 1.7, 0.6, -33, lo=2500, rate=1.3, room=0.3))
paper(120, 0.6, 2, -32); put(121, 0.3, rec("door", 3.2, 1.2, -30)); put(123, 0.02, boom(2.0, 50), -12); put(124, 0.5, rec("door", 0.5, 1.4, -29, room=0.2))
# part 4
put(130, 2.4, rec("drawer2", 0.2, 1.8, -31)); paper(130, 0.7, 1, -31); put(131, 0.35, rec("zipper", 0.2, 1.3, -28)); put(131, 1.7, rec("cloth", 1, 1.0, -29)); paper(132, 0.4, 5, -30); [put(132, t, rec("shards", 0.6 + 1.1 * k, 0.5, -34, lo=2500, rate=1.3)) for k, t in enumerate((2.6, 3.1, 3.7, 4.6))]
[put(133, t, rec("setdown", 0, 0.6, -31, hi=3000)) for t in (0.5, 1.7, 2.9)]; put(134, 0.4, rec("scrape", 2, 1.5, -36)); put(136, 0.3, rec("scrape", 4, 1.7, -40)); put(137, 0.5, rec("cloth", 3, 1.0, -34)); paper(138, 0.6, 3, -33)
put(141, 0.05, boom(1.8, 52), -15); [paper(148, 0.5 + 1.5 * k, k + 1, -30) for k in range(3)]; put(152, 0.3, rec("typing", 1, D(152) - 1.2, -35)); put(145, 0.8, rec("metal_things", 1, 1.6, -36)); put(146, 1.2, rec("drawer", 0.2, 1.4, -32, room=0.3))
clink(154, 0.4, 2, -0.2, 0); clink(154, 1.7, 2, 0.2, 2); put(154, 2.6, rec("coins", 0, 1.6, -31, room=0.3)); put(155, 0.5, rec("cloth", 1, 0.9, -34)); put(164, 0.3, boom(1.4, 52), -18)
put(165, 0.7, rec("keys", 3, 1.4, -31)); clink(166, 0.8, 0, 0.2, 1); clink(166, 3.4, 0, -0.2, 5); put(167, 2.9, bolt(0.6), -10); put(167, 3.0, HUM(0.05), 0); put(168, 0.5, rec("plastic_bag", 4, 1.6, -30)); put(169, 1.0, rec("cloth", 3, 0.9, -36))
fx.write(P("out", "fx.wav")); print("out/voice.wav, out/fx.wav", round(T, 2), "s; shots with own sounds:", len(made), "; no recording:", sorted(MISSING) or "-")
