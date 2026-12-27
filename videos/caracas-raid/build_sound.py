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
    """a piece of a recording, levelled; looped with a soft seam when it is too short; room: how much it rings"""
    if name not in _c:
        f = next((q for q in (P("assets", "sfx", name + ".mp3"), os.path.join(FOLEY, name + ".mp3")) if os.path.exists(q)), None)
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

# ---- places
def sea(a, b, g=-39): bed(a, b, "waves", g); bed(a, b, "wind", g - 7, hi=1600)
def ship(a, b, g=-38): bed(a, b, "ship_engine", g, hi=700)
for n in (1, 31, 32, 34, 61, 66, 135, 149): sea(n, n)
sea(12, 12, -44); sea(33, 33, -37); ship(1, 1, -44); ship(2, 4, -38); ship(8, 11, -38); ship(32, 32, -41); ship(61, 62, -40); ship(143, 144, -38); ship(147, 147, -38); ship(149, 149, -42); ship(104, 105, -38)
for n in (5, 7, 14, 39, 106, 127, 128, 129, 131, 132, 133, 140, 157, 159, 160): bed(n, n, ROOM, -20)
for n in (6, 19, 26, 28, 29, 44, 45, 52, 54, 59, 69, 71, 85, 97, 102, 111, 117, 118, 119, 123, 130, 136, 141, 145, 146, 153): bed(n, n, ROOM, -22)
for n in (18, 23, 27, 137, 139, 152, 154): bed(n, n, "office", -46, hi=1800)
bed(30, 30, "clock", -40); bed(35, 35, "clock", -42); bed(58, 58, "clock", -40); bed(67, 67, "clock", -41); bed(121, 121, "clock", -42); bed(65, 65, "clock", -42)
for n in (15, 36, 48, 60, 70, 120): bed(n, n, "wind", -46, hi=1200)
bed(16, 16, "breeze", -40); bed(17, 17, "crowdwalk", -42); bed(17, 17, "breeze", -44); bed(20, 20, "crowd", -34); bed(24, 24, "breeze", -44)
bed(25, 25, "murmur", -48, hi=1000); bed(37, 37, "crowd", -36, hi=5000); bed(37, 37, "applause", -40); bed(38, 38, "tvhum", -42); bed(38, 38, "crowd", -46, lo=500, hi=2600)
bed(41, 41, "city", -38); bed(41, 41, "crowdwalk", -42); bed(42, 42, "city", -50, hi=700); bed(43, 43, "murmur", -46, hi=2200); bed(46, 46, ROOM, -22); bed(47, 47, "crickets", -46); bed(49, 49, "breeze", -42); bed(50, 50, "breeze", -42); bed(50, 50, "city", -46, hi=1500)
bed(51, 51, ROOM, -18); bed(53, 53, "wind", -40); bed(55, 56, ROOM, -19); bed(63, 63, "city", -42); bed(63, 63, "dawnbirds", -46); bed(64, 64, "murmur", -45, hi=2400)
bed(62, 62, "waves", -46); bed(68, 68, "waves", -44); bed(72, 72, "heli_int", -31); bed(74, 74, "wind", -36); bed(75, 75, "waves", -42)
bed(78, 79, "city", -47, hi=700); bed(80, 80, "crickets", -46); bed(81, 81, "city", -46, hi=800); bed(82, 84, "clock", -44); bed(82, 84, "crickets", -52)
bed(87, 88, "heli_int", -26); bed(91, 91, ROOM, -17); bed(92, 92, ROOM, -17); bed(93, 93, ROOM, -22); bed(94, 96, ROOM, -17); bed(98, 98, ROOM, -17); bed(103, 103, "clock", -44); bed(107, 107, HUM, -3); bed(138, 138, HUM, -3)
bed(108, 108, "breeze", -40); bed(110, 110, "breeze", -40); bed(110, 110, "flapping", -40); bed(109, 109, "wind", -42); bed(109, 109, "waves", -45); bed(112, 113, "murmur", -50, hi=1000); bed(114, 114, "clock", -40); bed(114, 114, "waves", -50); bed(115, 116, "breeze", -43); bed(122, 122, "murmur", -42, hi=2600)
bed(124, 124, "cheer", -33); bed(124, 124, "applause", -39); bed(125, 125, "crowdwalk", -34); bed(125, 125, "crowd", -38); bed(126, 126, "city", -48, hi=600); bed(126, 126, "clock", -44); bed(134, 134, "breeze", -43); bed(134, 134, "murmur", -45)
bed(142, 142, "murmur", -47, hi=1500); bed(156, 156, "murmur", -52, hi=900); bed(148, 148, "waves", -44); bed(150, 150, "waves", -46); bed(155, 155, "waves", -45); bed(155, 155, "city", -45); bed(158, 158, "waves", -41); bed(158, 158, "wind", -46)

# ---- helicopters, aeroplanes: near is loud and bright, far is a dull beat
def heli(n, g=-26, hi=None, name="heli_hover", start=4, a=0.35, b=0.35): put(n, 0 if a < 0.3 else -0.1, rec(name, start, D(n) + 0.2, g, hi=hi, fin=a, fout=b))
heli(12, -30, 1500); heli(68, -34, 1800); heli(73, -27); heli(75, -37, 700); heli(76, -28, 3500, start=12); heli(77, -28, 4000, start=20); heli(78, -29, 3000, start=26); heli(79, -38, 700); heli(82, -48, 260, a=2.5); heli(83, -45, 320, start=9); heli(84, -39, 420, start=15, a=0.5, b=0.1)
heli(86, -23, start=22); heli(89, -24, start=30); heli(90, -22, start=36); heli(99, -26, start=10); heli(100, -26, 5000, start=16); heli(101, -28, 4000, start=24); heli(91, -44, 300); heli(92, -43, 350, start=9); heli(94, -42, 350, start=14); heli(95, -42, 350, start=20); heli(96, -42, 350, start=26); heli(98, -44, 300, start=31)
heli(150, -32, 3500, start=2); heli(151, -28, start=12); put(74, 0.1, rec("jet_f15", 6, D(74), -27, fin=0.8, fout=1.0)); put(70, 0.8, rec("jet_f15", 12, 2.6, -36, hi=1500, fin=1.0, fout=0.8))

# ---- what the scenes name themselves
OWN = {}
def paper(n, t, k=0, g=-29, L=0.8): put(n, t, rec("paper", 0.35 * k, L, g))
def run(n):
    f = P("out", "cues", f"{n}.json")
    if not os.path.exists(f): return None
    J = json.load(open(f)); own = [(c["what"], c["at"]) for c in J["cues"] if c["what"] in OWN]; J["beds"] = []
    J["cues"] = [c for c in J["cues"] if c["what"] not in OWN and not (n in (80, 110, 111) and c["what"] in ("paper", "blast", "rubble"))]          # no paper on the count of the dead; the bomb is made below
    if n in (24, 41, 125): J["cues"] = [c for i, c in enumerate(J["cues"]) if c["what"] != "step" or c["dist"] < 8 or i % 4 == 0]
    if re.match(r"hall_p[23]", SH[n - 1]["src"][7:]): J["room"] = "cell"
    if n in (55, 56, 93): J["floor"] = "wood"
    g = P("out", "cues", f"{n}.fix.json"); txt = json.dumps(J); w = P("out", "cues", f"{n}.wav")
    if os.path.exists(w) and os.path.exists(g) and open(g).read() == txt: return n, w, own, bool(J["cues"])          # made before and nothing has changed
    open(g, "w").write(txt); subprocess.run([sys.executable, os.path.join(KIT, "foley.py"), "make", g, "-o", w], check=True, stdout=subprocess.DEVNULL); return n, w, own, bool(J["cues"])
with ThreadPoolExecutor(3) as ex: made = [q for q in ex.map(run, range(1, len(SH) + 1)) if q]
SOFT = {24: -6, 41: -9, 125: -8, 17: -4}
for n, w, own, any_ in made:
    if any_: x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", w, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)[: int(SH[n - 1]["dur"] * SR)]; fx.add(fade(x, 0.01, 0.06), at(n), SOFT.get(n, -2))
    for what, t in own: OWN[what](n, t)

# ---- shot by shot: things the picture shows
tap = lambda n, t, g=-4: put(n, t, tick(0.05, 900), g)                                                         # a thumb on glass
yes = lambda n, t, g=-6: (tap(n, t, g), put(n, t + 0.05, tick(0.12, 1500), g - 5))
def steps(n, times, g=-24, floor="step_concrete", room=0.2, p=0.0):
    for k, t in enumerate(times): put(n, t, rec(floor, 0.5 + 1.03 * k, 0.32, g, room=room), 0, p)
def bomb(n, t, g=-20, p=0.0, far=False): put(n, t, rec("bomb_low", 0, 5 if not far else 3.5, g, hi=900 if far else None, fout=1.5), 0, p); put(n, t, boom(3.0, 44), -4 if not far else -12)
def guns(n, t, g=-28, p=0.0, hi=None): put(n, t, rec("burst", 0, 1.1, g, hi=hi), 0, p)
def glass(n, t, k=0): put(n, t, rec("glass", 0.2, 0.6, -25, lo=600, rate=1.1 + 0.1 * k)); put(n, t, rec("clang", 0, 0.7, -27, rate=1.5 + 0.13 * k)); put(n, t, boom(0.5, 80), -12)
click = lambda n, t, k=0, g=-27: put(n, t, rec("camera_flash", 0, 0.7, g, rate=1 + 0.06 * k), 0, (-0.4, 0.3, 0, 0.5, -0.2)[k % 5])
# part 1
put(1, 0.3, rec("foghorn_far", 0, 3.0, -38, hi=900)); put(2, 1.0, rec("cloth", 1, 0.9, -34)); put(3, 0.4, rec("notif", 0, 1.2, -34)); [tap(3, t) for t in (1.6, 2.2, 2.9)]
for k in range(4): put(4, 0.2 + 0.62 * k, tick(0.07, 1100), -14)
[yes(9, t) for t in (0.95, 2.6, 3.4, 4.2)]; [yes(10, 0.35 + 0.17 * k, -14) for k in range(13)]; yes(11, 1.4); put(12, 0.02, boom(2.6, 44), -9)
put(14, 1.6, rec("setdown", 0, 0.7, -33)); put(18, 0.9, rec("put", 0, 0.5, -30)); put(18, 4.4, rec("stamp", 0, 0.8, -29)); paper(19, 0.3, 1, -30); [paper(21, 0.3 + 0.7 * k, k, -30, 0.6) for k in range(4)]; paper(23, 0.7, 2, -32); put(23, 2.3, rec("clink", 0, 0.4, -36))
put(25, 1.6, rec("cloth", 2, 0.8, -34)); put(25, 3.4, creak(0.6), -22); paper(26, 0.3, 3, -29); put(26, 1.2, rec("stamp", 0, 0.8, -26)); put(27, 0.6, rec("gavel", 0.2, 1.3, -33, room=0.3)); put(28, 1.2, rec("money", 0.3, 2.6, -31))
put(29, 0.8, rec("coins", 0, 1.6, -33)); put(29, 2.2, rec("coins", 1, 2.2, -31)); put(32, 1.0, rec("foghorn_far", 0, 3.6, -35, hi=1200)); put(33, 0.8, boom(2.0, 50), -16); put(34, 0.8, rec("splash", 0, 1.2, -36)); put(35, 0.05, rec("ring", 0, 1.9, -30)); put(35, 2.2, rec("setdown", 0, 0.5, -31, rate=1.3))
[click(37, 0.4 + 0.8 * k, k, -34) for k in range(4)]; put(38, 0.1, rec("vhs", 9, 0.6, -36)); put(39, 1.4, creak(0.8), -20); put(39, 3.0, rec("cloth", 3, 0.9, -35))
# part 2
for k in range(5): put(40, 0.5 + 0.7 * k, rec("wood", 0, 0.35, -36, hi=3000, rate=1.3 + 0.1 * k))
put(42, 0.8, rec("cloth", 2, 0.8, -35)); [click(43, 0.5 + 1.1 * k, k, -34) for k in range(5)]; [put(44, t, rec("put", 0, 0.4, -31, rate=1.2)) for t in (0.4, 1.4, 2.4)]; [put(45, t, rec("setdown", 0, 0.5, -33, rate=1.2)) for t in (0.4, 1.8)]
put(46, 0.2, rec("dog", 0.5, 3.8, -31, fout=0.6)); put(45, 2.6, rec("dog", 5, 1.5, -36)); [put(47, 0.2 + 0.7 * k, rec("car", 0.4, 3.2, -31 - k, fin=0.4, fout=0.9), 0, 0.4 - 0.4 * k) for k in range(2)]
for k in range(4): put(48, 0.5 + 0.8 * k, tick(0.08, 1000), -14)
put(50, 0.6, rec("gate_open", 0, 3.0, -31)); put(50, 1.6, rec("truck", 20, 2.2, -38, hi=1800)); put(51, 0.8, rec("metal_creak", 0.5, 2.2, -38, hi=1800, room=0.35)); put(52, 0.9, rec("steelslam", 0, 2.8, -29)); put(53, 1.0, rec("lorry", 2, 4.0, -40, hi=1500, fout=1)); put(54, 0.8, rec("put", 0, 0.5, -31))
steps(56, [0.1 + 0.33 * k for k in range(9)], -25, "step_wood", 0.3); steps(56, [0.22 + 0.34 * k for k in range(9)], -30, "step_wood", 0.3); put(56, 1.5, rec("door_bang", 0, 0.9, -30, room=0.2)); put(55, 1.1, rec("door_bang", 0, 0.9, -34, room=0.2)); [put(n, 0.3, rec("cloth", 1 + n % 3, 1.6, -34)) for n in (55, 56)]
put(57, 0.0, rec("weld", 1.5, D(57), -29, fin=0.1, fout=0.1)); [put(58, 0.5 + 0.9 * k, rec("marker", 0.4 + 0.8 * k, 0.6, -32)) for k in range(4)]; put(59, 0.5, rec("torch", 0.3, 0.35, -28)); put(61, 1.2, rec("foghorn_far", 0, 3.4, -38, hi=900)); put(62, 0.4, rec("cloth", 2, 1.0, -36)); tap(62, 1.6, -8); tap(62, 2.3, -8)
[click(64, 0.6 + 0.7 * k, k, -30) for k in range(8)]; [put(65, t, rec("setdown", 0, 0.6, -33)) for t in (1.0,)]; put(67, 0.1, rec("ring", 0, 1.9, -29)); put(67, 2.3, rec("setdown", 0, 0.5, -31, rate=1.3)); put(68, 0.7, rec("squelch", 0, 0.9, -31)); [put(68, t, rec("catch", 0, 0.4, -34)) for t in (1.8, 2.6, 3.5)]; put(69, 0.2, rec("squelch", 0, 0.9, -31))
# part 3: the night
put(70, 0.1, rec("squelch", 0, 0.8, -36)); put(72, 4.6, rec("squelch", 0, 0.8, -33)); put(73, 3.4, rec("heli_pass_b", 12, 4.5, -31, fin=1.2, fout=1.2)); put(78, 0.0, whoosh(1.4), -14)
for k in range(20): put(79, 0.9 + 0.17 * k, boom(0.5, 62), -18 - 0.2 * k, (-0.7 + 0.07 * k * (1 if k % 2 else -1)))
put(79, 0.7, rec("powerdown", 0.2, 3.8, -28, hi=2500)); bomb(80, 2.55, -17); put(80, 2.6, rec("blast", 0, 4, -18)); put(80, 3.2, rec("collapse", 0, 1.6, -29))
for k, (t, p) in enumerate(((1.4, -0.6), (2.6, 0.5), (4.0, 0.1))): bomb(81, t, -26, p, True); put(81, t + 0.25, rec("shards", 0.6 + 1.1 * k, 0.5, -38, lo=2500, rate=1.4))
steps(81, [0.2 + 0.36 * k for k in range(3)], -31, "step_wood"); put(82, 1.2, rec("cloth", 1, 1.0, -32)); put(83, 0.5, rec("cloth", 2, 1.3, -31)); put(83, 0.9, rec("breath", 1, 1.6, -40)); bomb(83, 3.6, -36, 0.4, True); put(84, 0.3, rec("breeze", 3, 3.4, -36)); bomb(84, 2.9, -33, -0.3, True); put(85, 0.05, boom(2.4, 42), -6)
for k in range(9): guns(86, 1.45 + 0.5 * k, -29 - (k % 3), (-0.6, 0.1, 0.5)[k % 3])
for t, k in ((1.0, 0), (1.35, 1), (1.9, 2), (2.35, 3)): glass(87, t, k)
[guns(87, 0.5 + 0.7 * k, -36, 0.3, 1600) for k in range(4)]; [put(m, t0 + 0.5 * k, fade((np.sin(2 * np.pi * 980 * t_axis(0.16)) * 0.05).astype(np.float32), 0.005, 0.04), -7) for m, t0, c in ((87, 1.6, 6), (88, 0.2, 8)) for k in range(c)]; [guns(88, 0.8 + 1.3 * k, -39, -0.4, 1300) for k in range(3)]; [guns(89, 0.9 + 1.2 * k, -38, 0.5, 1400) for k in range(3)]
steps(90, [0.15 + 0.31 * k for k in range(14)], -28, "step_gravel", 0.05, -0.3); steps(90, [0.3 + 0.33 * k for k in range(13)], -33, "step_gravel", 0.05, 0.1); [guns(90, 1.0 + 1.6 * k, -40, 0.5, 1200) for k in range(3)]
[guns(91, t, -40, p, 900) for t, p in ((0.6, -0.5), (1.7, 0.5), (3.1, -0.2))]; put(92, 0.6, rec("cloth", 1, 1.5, -33)); put(92, 1.1, rec("torch", 0.3, 0.3, -29)); put(93, 0.05, whoosh(0.9), -14); steps(94, [0.3 + 0.3 * k for k in range(8)], -33, "step_wood", 0.3); put(94, 0.4, rec("breath", 0.5, 2.2, -38)); put(95, 0.7, rec("metal_creak", 0.5, 2.2, -35, hi=1800, room=0.4))
put(96, 0.6, rec("breath", 2, 2.4, -38)); put(96, 2.6, rec("cloth", 3, 0.9, -32)); put(96, 0.4, rec("torch", 0.3, 0.3, -30)); put(97, 0.1, boom(2.6, 42), -8); put(98, 0.6, rec("metal_creak", 3, 2.4, -36, hi=1600, room=0.45)); bed(99, 99, "siren", -33, start=8); [guns(100, 0.4 + 0.7 * k, -35, -0.5, 1800) for k in range(3)]
put(101, 0.05, rec("heli_pass_c", 14, D(101), -33, fin=0.8, fout=1.0)); put(103, 0.7, rec("phone_buzz", 0.1, 1.3, -27)); put(103, 0.75, rec("notif", 0, 1.2, -36)); put(103, 2.4, rec("phone_buzz", 0.1, 1.0, -29)); click(104, 0.3, 0, -24); put(105, 3.2, rec("clink", 0, 0.4, -36, hi=2500)); put(105, 1.0, rec("breath", 3, 2.4, -40)); put(106, 1.2, creak(0.7), -22); put(107, 0.5, rec("cell_door", 0, 3.6, -28, room=0.25))
# part 4
put(108, 0.2, rec("dog_far", 40, 3.0, -42)); put(108, 1.6, rec("rubble", 1, 1.2, -40)); put(109, 0.8, rec("torch", 0.3, 0.3, -31)); [click(n, 0.4 + 0.8 * k, k, -33) for n in (112, 113) for k in range(int(D(n) / 0.9))]; put(114, 2.4, rec("setdown", 0, 0.5, -36, rate=1.2)); put(115, 0.7, rec("clang", 0, 1.2, -38, rate=0.8)); put(116, 0.5, rec("rubble", 0.5, 1.8, -36)); put(116, 5.0, rec("shards", 1.7, 0.6, -40))
[paper(117, t, k, -30) for k, t in enumerate((0.3, 1.0, 1.6))]; paper(118, 0.4, 2, -31); put(118, 3.0, rec("cuffs", 0.3, 2.2, -31)); paper(119, 0.4, 4, -31); put(119, 2.2, rec("marker", 0.4, 1.8, -32)); put(121, 0.7, rec("ring", 0, 1.9, -31)); put(121, 3.5, rec("ring", 0, 1.35, -32)); [put(122, t, rec("cloth", k, 0.7, -33)) for k, t in enumerate((1.6, 2.1, 2.6))]; put(122, 3.8, rec("gavel", 0.2, 1.3, -32, room=0.35))
[put(123, 0.2 + 0.09 * k, rec("clink", 0, 0.25, -39, rate=1.3 + 0.04 * (k % 5))) for k in range(24)]; put(126, 1.2, rec("cloth", 2, 1.2, -32)); [put(127, t, rec("setdown", 0, 0.5, -36)) for t in (0.8, 2.0)]; put(128, 0.5, rec("scrape", 1, 1.6, -30, room=0.2)); [click(129, 1.0 + 0.7 * k, k, -34) for k in range(4)]; [paper(130, 0.3 + 0.8 * k, k, -33) for k in range(3)]; paper(132, 0.8, 3, -33); put(133, 0.8, creak(0.8), -20); paper(133, 2.4, 2, -34)
put(134, 0.0, rec("gate_open", 0, 3.2, -30)); put(134, 4.0, rec("sigh_f", 0, 1.4, -38)); put(135, 0.7, rec("foghorn_far", 0, 2.8, -36, hi=1100)); [put(136, 0.4 + 0.12 * k, rec("clang", 0, 0.4, -41, rate=1.2 + 0.05 * (k % 6))) for k in range(16)]; put(137, 1.0, rec("breeze", 4, 5, -44)); put(138, 0.2, rec("steelslam", 0, 3.0, -36, hi=1500)); put(139, 0.3, rec("gavel", 0.2, 1.2, -34, room=0.35)); put(140, 0.8, creak(0.7), -21)
paper(141, 0.4, 1, -31); put(141, 3.4, rec("clink", 0, 0.4, -38, hi=2500)); steps(142, [0.4 + 0.55 * k for k in range(9)], -36, "step_concrete", 0.5, 0.4); [yes(144, 3.6 + 0.2 * k, -12) for k in range(13)]; put(145, 0.3, rec("money", 0.3, 0.9, -31)); put(145, 1.5, rec("money", 1.5, 1.4, -28)); put(145, 1.5, rec("put", 0, 0.5, -29)); paper(146, 0.4, 3, -30); put(146, 1.6, rec("typing", 1, 2.2, -36)); put(147, 1.0, rec("cloth", 1, 0.9, -35)); put(148, 0.02, boom(2.3, 44), -7)
steps(150, [0.2 + 0.55 * k for k in range(8)], -29, "step_concrete", 0.08); put(152, 0.6, rec("cloth", 2, 0.9, -34)); paper(153, 0.3, 2, -30); put(154, 1.4, rec("gavel", 0.2, 1.3, -32, room=0.4)); put(154, 4.6, rec("gasp", 0, 1.6, -38)); put(156, 0.4, rec("door", 0.5, 1.4, -34, room=0.4)); put(157, 0.9, rec("cloth", 3, 0.8, -36)); put(158, 1.4, rec("phone_buzz", 0.1, 0.9, -34)); [put(159, t, rec("setdown", 0, 0.5, -37)) for t in (1.0, 2.6)]; paper(159, 3.6, 1, -35)
put(160, 1.48, rec("torch", 0.3, 0.35, -23, room=0.3)); put(160, 1.75, rec("powerdown", 0.2, 2.2, -30, hi=1500)); put(160, 1.72, rec("door_bang", 0, 0.6, -32, hi=900, room=0.3))
fx.write(P("out", "fx.wav")); print("out/voice.wav, out/fx.wav", round(T, 2), "s; shots with own sounds:", len(made), "; no recording:", sorted(MISSING) or "-")
