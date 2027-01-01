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
ALT = {"handset": "setdown", "kick": "put", "shovel": "step_gravel", "tuning": "intercom", "static": "intercom"}     # until the right one is there
_c = {}
def rec(name, start=0.0, dur=None, rms=-24.0, lo=None, hi=None, fin=0.02, fout=0.2, room=0.0, rate=1.0):
    """a piece of a recording, levelled; looped with a soft seam when it is too short; room: how much it rings"""
    if name not in _c:
        f = next((q for q in (P("assets", "sfx", name + ".mp3"), os.path.join(FOLEY, name + ".mp3")) if os.path.exists(q)), None)
        if not f and name in ALT: MISSING.add(name); return rec(ALT[name], 0, min(dur or 1, 2.0), rms, lo, hi, fin, fout, room, rate)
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
HUM = lambda L: (0.010 * np.sin(2 * np.pi * 100 * t_axis(L)) + 0.005 * np.sin(2 * np.pi * 200 * t_axis(L)) + 0.002 * np.sin(2 * np.pi * 300 * t_axis(L))).astype(np.float32)
ROOM = lambda L: filt(room_tone(L), "lowpass", 420) * 1.1                      # a still room with thick walls
D = lambda n: SH[n - 1]["dur"]

# ---- places: every shot has its own air
fire_ = "fire"
def many(L, name, g, **o):
    for n in L: bed(n, n, name, g, **o)
many([1, 2, 3, 4, 6, 7, 8, 13, 15, 18, 20, 21, 22, 23, 27, 28, 42, 43, 44, 55, 58, 62, 66, 67, 68, 69, 70, 90, 91, 94, 98, 106, 107, 108, 109, 110, 115, 118, 119, 120, 125, 126, 127, 128, 130, 132, 142, 145, 146, 147, 148, 149, 162, 163, 164, 165, 166, 167, 168, 170, 172, 173, 188, 190, 192, 193], ROOM, -18)
many([14, 16, 19, 37, 39, 40, 41, 45, 46, 47, 48, 49, 50, 51, 64, 88, 116, 176, 177, 191], ROOM, -14); many([24, 63, 134, 189], HUM, -10); many([24, 63, 134, 189], ROOM, -18); many([9, 150, 151, 154, 169, 171], HUM, -6)
# 1-10 the hiding place; the town behind the curtain
bed(1, 4, "city", -52, hi=700); bed(6, 8, "city", -52, hi=700); bed(4, 4, "children", -56, hi=900); bed(5, 5, "city", -42, hi=3500); put(5, 0.0, rec("car", 2, 4.3, -33, hi=3000, fin=0.8, fout=0.8)); bed(9, 9, "static", -47, hi=3200); bed(9, 9, "city", -52, hi=600)
# 11-23 the road, the cell, the newspaper
bed(11, 13, "breeze", -43); bed(11, 12, "birds_morning", -46); put(11, 0, rec("oldcar", 1, 2.1, -32, fin=0.1, fout=0.5)); put(12, 0, rec("oldcar", 2, 2.4, -46, hi=900, fin=0.1, fout=1.6)); bed(15, 15, "city", -52, hi=800); bed(18, 18, "office", -46); bed(20, 20, "neon", -50)
# 25-42 money, light, parliament
put(25, -0.1, rec("propplane", 1, D(25) + 0.2, -29, fin=0.3, fout=0.5)); bed(25, 25, "waves", -41); bed(26, 26, "breeze", -40); bed(26, 26, "jungle", -46); bed(29, 29, "breeze", -41); bed(29, 29, "city", -48, hi=1500); bed(30, 30, "crickets", -44); bed(30, 30, "fire", -46); bed(31, 31, "breeze", -42); bed(31, 31, "children", -43); bed(32, 33, "children", -40); bed(32, 32, "crickets", -50)
many([34, 35], "murmur", -50, hi=900); bed(36, 36, "city", -41); bed(37, 37, "murmur", -50, hi=900); bed(38, 38, "city", -43); bed(39, 40, "murmur", -44, hi=2200); bed(41, 41, "murmur", -52, hi=900); many([43, 44], "office", -45)
# 46-75 the archive, the presses, lead
press = lambda n, g, r=0.62, **o: (put(n, -0.05, rec("projector", 1, D(n) + 0.1, g, hi=5200, rate=r, fin=0.1, fout=0.15, room=0.25)), put(n, -0.05, rec("lorry", 1, D(n) + 0.1, g - 6, hi=500, fin=0.1, fout=0.15)))
press(52, -28); press(75, -35, 0.4); bed(53, 53, "city", -40); bed(53, 53, "murmur", -44); bed(54, 54, "city", -44); bed(54, 54, "wind", -50, hi=600)
bed(56, 56, "city", -38); bed(57, 57, "city", -45, hi=900); bed(57, 57, "car", -45, hi=500); bed(59, 59, "city", -43); bed(60, 60, "wind", -41); bed(60, 60, "siren", -51, hi=1500); bed(61, 61, "wind", -38); bed(61, 61, "flapping", -38); bed(69, 70, "rain", -50, hi=900); bed(71, 71, "city", -43); bed(72, 72, "city", -51, hi=700); bed(73, 73, "wind", -43); bed(73, 73, "city", -52, hi=700); bed(74, 74, "wind", -41); bed(74, 74, "siren", -47, hi=1800)
# 77-94 the square, the plane, the bombs, the helicopter
bed(77, 77, "city", -42); bed(78, 78, "crowd", -38); bed(79, 79, "crowd", -32); bed(79, 79, "cheer", -35); bed(80, 80, "crowd", -33); bed(80, 80, "cheer", -32); bed(81, 81, "wind", -40); bed(82, 82, "jet_over", -38, start=10, hi=1200); bed(82, 82, "breeze", -42); bed(83, 83, "jet_over", -37, start=12, hi=2200); bed(85, 85, "airport", -42); bed(84, 84, "wind", -42)
bed(86, 86, "city", -42); bed(87, 87, "wind", -42); bed(87, 87, "siren", -44, hi=2200); bed(89, 89, "city", -42); bed(89, 89, "crickets", -52); bed(92, 92, "helicopter", -30); bed(93, 93, "helicopter", -38, hi=1800)
# 95-139 the hill
many([95, 96, 97, 99], "breeze", -42); many([95, 96, 97], "birds_morning", -46); bed(97, 97, "rain", -43, lo=400, hi=4500); bed(99, 99, "city", -52, hi=1200); bed(100, 102, "wind", -40, hi=1600); bed(102, 102, "crickets", -46); put(101, 0, rec("propplane", 3, D(101), -37, hi=1800, fin=0.8, fout=1.0)); bed(103, 103, "breeze", -43); bed(103, 103, "murmur", -47); bed(104, 105, "lorry", -36); bed(104, 104, "breeze", -43); bed(110, 110, "wind", -49, hi=700)
bed(111, 114, "wind", -42, hi=1800); put(111, 1.5, rec("lorry", 1, D(111) - 1.5, -36, hi=1800, fin=4.0, fout=0.05)); put(112, 0, rec("lorry", 2, D(112), -33, fin=0.05, fout=1.6)); bed(113, 113, "lorry", -41, hi=900); put(114, 0, rec("lorry", 1, 3.4, -41, hi=900, fin=0.05, fout=2.8)); bed(116, 116, "neon", -46); bed(118, 119, "wind", -51, hi=600); bed(120, 120, "office", -48)
bed(122, 122, "wind", -39); bed(123, 123, "fire", -33); bed(123, 123, "crickets", -45); bed(124, 124, "wind", -41); bed(124, 124, "breeze", -45); bed(129, 129, "wind", -36); bed(130, 130, "office", -47); bed(131, 131, "crickets", -43); bed(131, 131, "wind", -47, hi=700); bed(132, 132, "crickets", -54, hi=3000); bed(133, 133, "lorry", -42, hi=1200); bed(133, 133, "heli_pass_b", -45, hi=900); bed(133, 133, "crickets", -48)
bed(135, 137, "crickets", -45); bed(135, 137, "wind", -49, hi=700); bed(138, 139, "wind", -40); bed(138, 138, "march", -41, hi=2500); bed(139, 139, "dawnbirds", -48)
# 140-161 free
bed(140, 141, "city", -43, hi=2600); bed(140, 141, "crickets", -51); bed(144, 144, "fire", -28); bed(144, 144, "wind", -45, hi=900); many([146, 147], "office", -46); many([150, 169], "rain", -48, hi=1400); many([150, 169], "static", -46, hi=3000); bed(151, 151, "static", -41, hi=3600); bed(151, 151, "rain", -49, hi=1400); bed(152, 152, "rain", -36); bed(152, 152, "city", -50, hi=900); bed(153, 153, "city", -39); bed(154, 154, "static", -42, hi=3600); bed(155, 155, "city", -44, hi=2200)
bed(156, 159, "wind", -42, hi=1400); bed(157, 157, "fire", -40); bed(158, 159, "fire", -33); bed(160, 160, "jet_over", -37, start=10, hi=1800); bed(160, 160, "rain", -40); bed(161, 161, "city", -41)
# 162-175 two minutes
many([162, 163, 164, 166, 168, 170, 172], "city", -53, hi=700); bed(165, 165, "office", -47); bed(167, 167, "city", -54, hi=600); bed(174, 175, "city", -45, hi=2500); bed(174, 175, "wind", -45); bed(173, 173, "city", -48, hi=900)
# 176-194 after him
bed(178, 178, "crowd", -37, hi=3000); bed(178, 178, "crowdwalk", -39); bed(179, 179, "breeze", -41); bed(179, 179, "children", -47); bed(180, 180, "breeze", -41); bed(180, 180, "jungle", -44); bed(181, 181, "market", -39); bed(182, 182, "breeze", -41); bed(182, 182, "city", -47, hi=1500); bed(182, 182, "birds_morning", -48); bed(183, 183, "breeze", -43); bed(184, 185, "wind", -41, hi=1800); bed(187, 187, "wind", -43, hi=1500); bed(187, 187, "city", -50, hi=900); bed(191, 191, ROOM, -18)

# ---- small instruments
def tone(L, f=425, g=0.02): return fade((g * np.sin(2 * np.pi * f * t_axis(L)) + g * 0.25 * np.sin(2 * np.pi * 2 * f * t_axis(L))).astype(np.float32), 0.01, 0.02)     # the line of a telephone
def bell(L=5.0, f=220):
    t = t_axis(L); x = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * q) for r, a, q in ((0.5, .5, .5), (1, .6, .8), (1.19, .45, 1.0), (1.5, .3, 1.3), (2, .35, 1.6), (2.74, .18, 2.4), (4.1, .08, 4))); return fade((0.2 * x).astype(np.float32), 0.004, 0.5)
def wings(n, t, g=-32):                                                                                         # a flock goes up
    for k in range(26): put(n, t + 0.045 * k + 0.02 * (k % 3), rec("cloth", 0.3 * (k % 9), 0.11, g - 0.25 * k, lo=500, rate=1.5 + 0.05 * (k % 5), fin=0.01, fout=0.05), 0, -0.4 + 0.03 * k)
low = lambda n, t, g=-12, L=2.2, f=43: put(n, t, boom(L, f), g)
wood = lambda n, t, g=-32, r=1.0: put(n, t, rec("setdown", 0, 0.6, g, rate=r))
cloth = lambda n, t, g=-35, k=1, L=1.0: put(n, t, rec("cloth", k, L, g))
paper = lambda n, t, k=0, g=-29, L=0.8: put(n, t, rec("paper", 0.35 * k, L, g))
metal = lambda n, t, g=-32, r=1.0, **o: put(n, t, rec("clang", 0, 0.9, g, rate=r, **o))
camera = lambda n, t, g=-24: put(n, t, rec("camera_flash", 0, 1.2, g, room=0.25))
smoke = lambda n, t, g=-40: put(n, t, rec("sigh", 0, 1.3, g, hi=3500))
tickk = lambda n, t, g=-9: put(n, t, tick(0.07, 1500), g)

# ---- what the scenes name themselves: sound.at(second, name)
W = {"switch": lambda n, t: put(n, t, rec("torch", 0, 0.4, -29)), "paper": lambda n, t: paper(n, t, n % 7), "pen": lambda n, t: put(n, t, rec("pencil", 0.3 + 0.37 * (int(t * 10) % 9), 0.6, -34)), "click": lambda n, t: put(n, t, rec("torch", 0, 0.3, -33)),
     "alarm": lambda n, t: None, "hit": lambda n, t: low(n, t, -6, 2.6, 40), "blast": lambda n, t: (put(n, t + 1.0, rec("blast", 0, 4, -30, hi=700, fin=0.02, fout=2)), low(n, t + 1.0, -6, 3, 38)), "camera": camera, "drawer": lambda n, t: put(n, t, rec("drawer", 0, 1.4, -29)),
     "thud": lambda n, t: wood(n, t, -28, 0.7), "clock": lambda n, t: (tickk(n, t), put(n, t, rec("put", 0, 0.12, -40, rate=2.2))), "phone": lambda n, t: (put(n, t, rec("handset", 0.4, 0.8, -29)), put(n, t + 0.25, tone(1.3), -8)), "kick": lambda n, t: put(n, t, rec("kick", 0, 0.6, -26)),
     "dig": lambda n, t: put(n, t, rec("shovel", 0.2 if t < 2 else 2.4, 1.6, -29)), "dog": lambda n, t: put(n, t, rec("dog_far", 4, 2.0, -40)), "elephant": lambda n, t: put(n, t, rec("elephant", 0, 2.6, -32, hi=4200, room=0.3)), "whoosh": lambda n, t: put(n, t, whoosh(1.2), -24), "car_pass": lambda n, t: None,
     "metal": lambda n, t: metal(n, t, -35, 1.5), "barrier": lambda n, t: put(n, t, rec("gate_open", 0.4, 1.3, -31)), "run": lambda n, t: None, "rifle": lambda n, t: None, "birds": lambda n, t: wings(n, t), "key": lambda n, t: put(n, t, rec("typing", 0.3 + 0.17 * (int(t * 7) % 9), 0.16, -28, fin=0.004, fout=0.03)),
     "suitcase": lambda n, t: (put(n, t, rec("cuffs", 0, 0.4, -33)), wood(n, t + 0.5, -33, 0.9)), "door_break": lambda n, t: (put(n, t, rec("wood", 0, 1.2, -20, rate=0.8)), put(n, t, rec("door_bang", 0, 1.4, -20, room=0.3)), put(n, t + 0.1, rec("shards", 0, 1.0, -32)), low(n, t, -5, 1.6, 44)),
     "bell": lambda n, t: put(n, t, bell(), -17), "tear": lambda n, t: put(n, t, rec("tape_snap", 0, 0.7, -26, rate=0.8)), "stamp": lambda n, t: (put(n, t, rec("stamp", 0, 0.9, -24)), low(n, t + 0.03, -11)), "tone": lambda n, t: None, "rubble": lambda n, t: (put(n, t, rec("rubble", 0, 2.4, -25)), wood(n, t, -24, 0.5)),
     "explosion": lambda n, t: put(n, t, rec("blast", 0, 1.1, -31, hi=2600, fin=0.005, fout=0.7), 0, -0.3 + 0.07 * (int(t * 11) % 9)), "rumble": lambda n, t: (put(n, t, rec("collapse", 0, 4.6, -24, fin=0.3, fout=1.8)), low(n, t + 0.3, -3, 4, 36))}
def run(n):
    f = P("out", "cues", f"{n}.json")
    if not os.path.exists(f): return None
    J = json.load(open(f)); own = [(c["what"], c["at"]) for c in J["cues"] if c.get("near")]; J["beds"] = []; J["cues"] = [c for c in J["cues"] if not c.get("near")]
    if J["floor"] == "stone": J["floor"] = "concrete"
    g = P("out", "cues", f"{n}.fix.json"); txt = json.dumps(J); w = P("out", "cues", f"{n}.wav")
    if os.path.exists(w) and os.path.exists(g) and open(g).read() == txt: return n, w, own, bool(J["cues"])
    open(g, "w").write(txt); subprocess.run([sys.executable, os.path.join(KIT, "foley.py"), "make", g, "-o", w], check=True, stdout=subprocess.DEVNULL); return n, w, own, bool(J["cues"])
with ThreadPoolExecutor(3) as ex: made = [q for q in ex.map(run, range(1, len(SH) + 1)) if q]
SOFT = {16: -6, 53: -6, 79: -12, 80: -12, 138: -6, 178: -10, 181: -8, 36: -3}
for n, w, own, any_ in made:
    if any_: x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", w, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)[: int(D(n) * SR)]; fx.add(fade(x, 0.01, 0.06), at(n), SOFT.get(n, -2))
    for what, t in own:
        if what not in W: MISSING.add("?" + what); continue
        W[what](n, t)

# ---- shot by shot: things the picture shows and no scene names
def steps(n, times, g=-26, floor="step_concrete", room=0.2, p=0.0):
    for k, t in enumerate(times): put(n, t, rec(floor, 0.5 + 1.03 * k, 0.32, g, room=room), 0, p)
def ring(n, t, g=-34, hi=3000, L=1.8): put(n, t, rec("ring", 0, L, g, hi=hi))
# part 1
low(1, 0.1, -9, 3.0, 40); put(2, 2.6, rec("breath", 0.5, 2.2, -42)); cloth(3, 1.0, -41); cloth(4, 2.2, -40); low(6, 4.2, -13); steps(7, [1.1, 2.9], -43, "step_wood", 0.1); low(8, 0.9, -7, 2.0, 41); put(9, 0.2, rec("tuning", 1, 2.6, -41, hi=3400)); low(10, 0.15, -6, 3.6, 38)
cloth(13, 1.0, -36, 2); low(13, 2.4, -11); put(14, 0.6, rec("cell_door", 0, 1.8, -36, room=0.4)); put(15, 0.6, rec("keys", 0, 1.0, -33)); wood(15, 3.4, -36); low(17, 0.16, -11); put(19, 4.6, rec("cell_door", 0, 1.4, -40, hi=1800, room=0.4)); low(20, 5.0, -11); put(21, 1.0, rec("scrape", 1, 1.4, -40, hi=2500)); metal(22, 2.6, -42, 2.4); low(23, 1.3, -6, 2.8, 40); metal(23, 1.3, -40, 2.2)
[put(24, t, whoosh(1.0), -24) for t in (1.0, 3.6)]; [put(27, 0.5 + 0.9 * k, rec("notes", 0.5 + k, 0.8, -35)) for k in range(5)]; put(28, 0.4, rec("notes", 3, 1.8, -32)); [put(30, t, rec("dog_far", s, 1.8, -44)) for t, s in ((1.2, 4), (4.6, 40))]; low(32, 1.0, -9, 2.4, 42); put(32, 1.0, rec("steelslam", 0, 1.2, -34)); put(33, 0.9, rec("kick", 0, 0.5, -33))
cloth(35, 0.3, -33, 2, 1.6); cloth(35, 1.9, -36, 3); low(37, 2.6, -14); put(38, 0.8, rec("bicycle", 1, 3.0, -45, fin=0.4, fout=1)); wood(39, 4.4, -36, 0.7); cloth(40, 1.2, -36, 2, 1.4); low(40, 2.0, -9); low(41, 0.9, -11); low(42, 2.0, -10); paper(43, 1.4, 2, -33); paper(43, 4.6, 4, -34); low(44, 0.4, -14, 2, 40)
# part 2
[paper(47, 0.3 + 0.55 * k, k, -32, 0.5) for k in range(7)]; low(49, 1.5, -9, 2.6, 41); paper(50, 0.5, 3, -33); paper(51, 1.0, 5, -35); low(52, 0.1, -10); [paper(53, t, k, -38, 0.5) for k, t in enumerate((0.6, 1.7, 2.6))]; low(54, 3.4, -12); put(55, 2.2, rec("scrape", 1, 1.4, -38, hi=2500)); low(55, 3.0, -8); metal(55, 3.0, -41, 2.2)
[put(56, t, rec("car", 2 + 2 * k, 2.6, -40, hi=2400, fin=0.9, fout=0.9), 0, p) for k, (t, p) in enumerate(((0.4, -0.5), (3.0, 0.5), (5.2, -0.3)))]; put(58, 1.0, rec("zipper", 0, 0.9, -36)); put(59, -0.1, rec("motorbike", 1, D(59) + 0.15, -27, fin=3.0, fout=0.05)); low(59, 3.2, -8); low(60, 0.1, -7, 3.4, 38)
[put(63, t, whoosh(1.0), -24) for t in (0.8, 3.0)]; low(64, 1.6, -11); low(65, 3.4, -8, 2.8, 41); [low(n, 1.3, -10) for n in (66, 67, 68)]; wood(68, 0.6, -36, 0.8); smoke(70, 3.9, -42); put(71, 1.0, rec("keys", 0, 0.9, -38)); put(71, 5.0, rec("van_doors", 0, 1.0, -36)); [paper(72, t, k, -42, 0.5) for k, t in enumerate((0.7, 2.1))]; put(73, 1.0, rec("motorbike", 1, 2.4, -38, hi=1500, fin=1.2, fout=0.02)); low(73, 0.7, -11)
put(74, 0.1, rec("shards", 0, 2.2, -32)); put(74, 0.3, rec("rubble", 0, 2.6, -38, hi=2500)); low(76, 0.4, -9, 2.6, 41); cloth(77, 2.0, -42); put(81, 0.3, rec("wood", 0, 0.5, -38)); put(81, 1.1, creak(0.8), -26); low(81, 0.05, -5, 3.0, 37)
put(84, 0.0, rec("jet_over", 30, 4.35, -35, hi=2600, fin=0.3, fout=0.03)); low(84, 4.4, -12, 3.4, 36); low(85, 0.9, -14); put(86, 0, rec("truck", 2, 3.9, -33, hi=2500, fin=0.2, fout=0.2)); put(86, 4.1, rec("steam", 0, 1.0, -40)); put(86, 5.2, rec("van_doors", 0, 1.0, -37)); put(87, 0.0, rec("rubble", 1.5, 3.2, -35, hi=3000, fout=1.5)); put(87, 0.2, rec("shards", 0, 1.8, -34)); low(87, 0.0, -6, 3.6, 36)
low(90, 0.55, -10); paper(90, 1.9, 2, -32); low(91, 2.8, -10); [put(94, 0.4 + 0.7 * k, rec("marker", 0.4, 0.6, -34)) for k in range(3)]; put(94, 1.6, whoosh(1.0), -25)
# part 3
low(96, 1.6, -14); put(98, 0.8, rec("children", 3, 1.6, -50, hi=1500)); metal(99, 1.0, -41, 1.8); low(99, 4.0, -13); low(100, 1.4, -11, 3.0, 38); put(102, 1.4, rec("metal_creak", 0.5, 1.8, -42)); put(103, 3.4, rec("murmur", 5, 1.6, -44)); put(104, 0.0, rec("dirt_road", 2, D(104), -40)); [put(107, 0.5 + 0.8 * k, rec("notes", 1 + k, 0.7, -33)) for k in range(4)]; put(108, 0.5, rec("torch", 0, 0.4, -32)); [cloth(108, t, -37, k + 1) for k, t in enumerate((1.6, 3.9))]; put(109, 0.8, rec("notes", 4, 1.0, -36)); low(109, 1.0, -12); smoke(110, 1.2, -42)
put(112, 0.15, rec("van_doors", 0, 1.1, -32)); low(113, 3.35, -6, 2.6, 40); low(114, 2.9, -13, 3.0, 37); [paper(115, 0.4 + 1.1 * k, k, -34, 0.6) for k in range(4)]; put(116, 2.6, rec("cell_door", 0, 1.3, -38, hi=1600, room=0.4)); low(117, 0.5, -6, 2.8, 39); low(119, 2.4, -12); put(120, 0, rec("clock", 1, D(120), -45)); low(121, 0.5, -10); low(122, 1.8, -12); low(125, 2.6, -11); [put(125, 0.4 + 0.7 * k, rec("scrape", 0.5 + 0.5 * k, 0.6, -38, fin=0.1, fout=0.2)) for k in range(4)]; low(127, 1.2, -9); put(128, 0.6, rec("clink", 0, 0.5, -34)); low(129, 2.9, -13)
put(131, 0.2, rec("gate_open", 0.4, 2.0, -38)); put(132, 1.8, rec("cell_door", 0, 1.4, -34, room=0.3)); low(132, 1.9, -9); low(133, 2.0, -13, 3.0, 38); low(135, 4.8, -12); low(136, 1.0, -7, 2.0, 42); put(137, 0.2, rec("breath", 2, 2.0, -41)); cloth(137, 1.0, -35, 3); low(139, 1.2, -9, 2.8, 39); metal(139, 0.5, -44, 1.7)
# part 4
[put(140, t, rec("dog_far", s, 1.8, -42)) for t, s in ((2.0, 40),)]; low(141, 4.8, -13, 3.0, 38); [low(142, 1.0 + 1.5 * k, -13) for k in range(4)]; low(143, 0.5, -7, 2.8, 40); put(144, 0.9, rec("glass", 0.2, 1.0, -34)); put(144, 2.6, rec("rubble", 1, 1.8, -38, hi=2500)); low(144, 0.1, -9, 3.0, 38); low(145, 2.6, -11); paper(146, 1.5, 2, -37); low(147, 2.5, -14)
[put(150, t, rec("tuning", s, 1.2, -38, hi=3400)) for t, s in ((0.8, 2), (4.1, 8))]; put(151, 0.6, rec("tuning", 11, 2.0, -35, hi=3600)); put(154, 0.3, rec("squelch", 0, 0.5, -32)); [put(154, 1.0 + 0.9 * k, rec("intercom", 6 + 2 * k, 0.8, -35, hi=3000)) for k in range(4)]; low(153, 3.0, -14); steps(155, [0.5 + 0.8 * k for k in range(7)], -41); put(156, 2.4, rec("sniff", 0, 0.7, -44)); put(157, 0.5, rec("lighter", 0, 1.2, -33)); paper(158, 1.2, 3, -34); low(158, 2.0, -13); low(161, 3.2, -12); put(160, 0.2, rec("chime", 0, 1.4, -44, hi=4000))
low(162, 0.3, -10, 3.0, 39); low(164, 0.4, -9, 3.0, 40); ring(165, 0.1, -37, 3200, 1.4); put(165, 4.2, rec("handset", 0.4, 0.5, -37)); put(166, 0.3, rec("handset", 8, 0.7, -33)); ring(167, -0.1, -36, 2600, 1.2); put(167, 1.3, rec("handset", 0.4, 0.6, -35)); paper(167, 2.8, 2, -35); put(168, 2.0, rec("breath", 0.5, 2.2, -42)); put(169, 3.4, rec("tuning", 2, 2.0, -37, hi=3400)); low(170, 0.5, -6, 2.2, 40)
put(171, 0.0, rec("static", 4, 1.05, -33, hi=3800, fin=0.02, fout=0.02)); put(171, 1.0, tone(D(171) - 1.0, 620, 0.016), -2); low(171, 1.0, -6, 3.0, 38); [put(172, 0.9 + 0.65 * k, tone(0.33), -7) for k in range(7)]; put(172, 0.1, rec("wood", 0, 0.4, -36)); put(173, 0.9, rec("stairs_run", 1, 0.9, -33, fin=0.05)); [put(174, 0.25 + 0.34 * k, rec("chip", 0.0, 0.3, -35 - 0.3 * k, rate=0.9 + 0.07 * (k % 4)), 0, -0.2) for k in range(18)]; put(174, 0.4, rec("breath", 2, 3.0, -39))
[put(175, t, rec("shot_far1", 0, 1.8, g, hi=2200)) for t, g in ((0.35, -30), (0.72, -32))]; low(175, 0.4, -7, 3.0, 37); [low(n, t, -12) for n, t in ((176, 1.0), (177, 3.4))]; put(178, 0.6, bell(4.5, 196), -20); put(178, 3.1, bell(2.2, 196), -22); put(180, 3.0, rec("elephant", 0, 2.4, -41, hi=1800, room=0.5)); cloth(181, 0.8, -40); put(182, 1.6, rec("foghorn_far", 0, 2.0, -50, hi=900))
low(184, 0.5, -13, 3.4, 37); low(186, 0.5, -5, 3.4, 37); cloth(187, 2.6, -41); [low(188, t, -14) for t in (0.4, 1.7, 3.0)]; low(189, 1.0, -8); put(190, 4.9, rec("flash_charge", 0, 1.0, -46)); put(192, 5.0, rec("steelslam", 0, 1.6, -34, hi=2500)); low(192, 5.0, -8, 2.6, 40); paper(193, 0.5, 2, -33); low(193, 2.0, -12)
put(194, 0.35, rec("handset", 8, 0.9, -15)); put(194, 0.37, rec("clink", 0, 0.5, -38, rate=0.7, room=0.3))
fx.write(P("out", "fx.wav")); print("out/voice.wav, out/fx.wav", round(T, 2), "s; shots with own sounds:", len(made), "; no recording:", sorted(MISSING) or "-")
