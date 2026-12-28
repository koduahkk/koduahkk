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
for n in (1, 7, 34, 35, 36, 39, 55): bed(n, n, "crickets", -46); bed(n, n, "breeze", -47)
for n in (2, 3, 4): bed(n, n, "crickets", -50, hi=4500); bed(n, n, ROOM, -22)
bed(5, 5, "crickets", -46); bed(11, 11, ROOM, -22); bed(12, 12, "wind", -36); bed(13, 13, "city", -42); bed(13, 13, "siren", -50, hi=900); bed(14, 14, "wind", -39); bed(15, 15, "wind", -38); bed(16, 18, "wind", -36); bed(19, 19, "wind", -48, hi=1200)
for n in (20, 21, 22, 24, 27, 44, 48, 49, 50, 56, 63, 65, 72, 74, 75, 86, 102, 103, 106, 124, 125, 126, 130, 132, 134, 135, 139): bed(n, n, ROOM, -22)
bed(22, 22, "tvhum", -46); bed(23, 23, ROOM, -17); bed(25, 26, ROOM, -17); bed(28, 28, "market", -36, hi=4000); bed(29, 29, "market", -36); bed(30, 30, "city", -42); bed(31, 31, "city", -41); bed(32, 32, "wind", -46, hi=1200); bed(33, 33, "breeze", -40); bed(33, 33, "dog_far", -46)
bed(37, 37, "fire", -36); bed(37, 37, "breeze", -44); bed(38, 38, "breeze", -41); bed(40, 40, "march", -39, hi=3500); bed(40, 40, "breeze", -43); bed(41, 41, ROOM, -20); bed(41, 41, "crickets", -52); bed(42, 43, "breeze", -41); bed(42, 43, "flapping", -44); bed(45, 47, "breeze", -41); bed(45, 47, "birds_morning", -47)
bed(51, 51, "murmur", -44, hi=2600); bed(51, 51, "children", -46); bed(52, 52, ROOM, -20); bed(53, 53, ROOM, -17); bed(54, 54, ROOM, -20); bed(54, 54, "clock", -44); bed(57, 57, "breeze", -42); bed(57, 57, "children", -45, hi=3500); bed(58, 58, "propplane", -40, hi=2500); bed(58, 58, "wind", -42); bed(59, 59, ROOM, -17)
bed(60, 60, "office", -46, hi=1800); bed(61, 61, "wind", -46, hi=1200); bed(62, 62, "clock", -43); bed(62, 62, ROOM, -20); bed(64, 64, "breeze", -42); bed(64, 64, "dawnbirds", -44); bed(66, 66, "murmur", -48, hi=1100); bed(67, 67, "breeze", -42); bed(67, 67, "dawnbirds", -47); bed(68, 69, "breeze", -42)
bed(70, 70, "crickets", -45); bed(70, 70, "breeze", -45); bed(71, 71, "wind", -41); bed(73, 73, "murmur", -52, hi=900); bed(73, 73, ROOM, -20); bed(76, 76, ROOM, -20); bed(77, 77, "clock", -43); bed(77, 77, "dawnbirds", -52); bed(82, 82, "office", -48, hi=1200); bed(82, 82, HUM, -6); bed(104, 104, HUM, -6); bed(104, 104, ROOM, -20)
bed(85, 85, "wind", -42); bed(90, 91, HUM, -4); bed(90, 91, ROOM, -20); bed(116, 116, HUM, -4); bed(116, 116, "clock", -38); bed(93, 93, "crickets", -50); bed(94, 101, ROOM, -17); bed(105, 105, "wind", -45, hi=1200)
bed(107, 108, ROOM, -19); bed(109, 110, "crickets", -46); bed(111, 111, "wind", -45); bed(112, 113, "crickets", -50); bed(115, 119, "crickets", -47); bed(117, 119, "breeze", -45); bed(120, 120, "wind", -38); bed(121, 123, ROOM, -16); bed(121, 123, "wind", -50, hi=700); bed(127, 127, ROOM, -17)
sea(128, 128, -34); bed(129, 129, "breeze", -41); bed(129, 129, "birds_morning", -47); bed(129, 129, "dog_far", -47); bed(131, 131, "murmur", -50, hi=1200); bed(131, 131, ROOM, -18); bed(133, 133, "crickets", -50, hi=4000); bed(133, 133, ROOM, -20); bed(136, 136, "wind", -43); bed(137, 137, ROOM, -17); bed(137, 137, "crickets", -54, hi=3000)
bed(138, 138, "breeze", -39); bed(138, 138, "wind", -46); bed(140, 140, "breeze", -39); bed(141, 141, "breeze", -37); bed(141, 141, "birds_morning", -44)

# ---- helicopters, aeroplanes: near is loud and bright, far is a dull beat
def heli(n, g=-26, hi=None, name="heli_hover", start=4, a=0.35, b=0.35): put(n, 0 if a < 0.3 else -0.1, rec(name, start, D(n) + 0.2, g, hi=hi, fin=a, fout=b))
heli(1, -47, 260, a=1.6); heli(2, -44, 300, start=8); heli(3, -42, 340, start=16); heli(4, -40, 380, start=22); heli(5, -37, 500, start=32); heli(6, -27, start=8); heli(7, -38, 700, start=16); heli(8, -28, name="heli_int"); heli(9, -29, name="heli_int", start=12, b=0.1)
heli(78, -27, start=2); heli(79, -28, start=12); heli(80, -29, name="heli_int", start=4); heli(81, -29, 4500, start=20); heli(83, -25, start=30); heli(84, -24, start=38); heli(85, -31, 2500, start=6); heli(87, -23, start=16, b=0.1); heli(88, -25, name="heli_int", start=20); heli(89, -31, 1800, start=26); heli(90, -50, 260); heli(92, -31, 2000, start=34)
heli(93, -40, 600, start=8); [heli(n, -46, 260, start=6 * (n - 93)) for n in (94, 95, 96, 97, 98)]; heli(107, -45, 280, start=12); heli(108, -44, 300, start=20); heli(109, -39, 700, start=28); heli(110, -40, 600, start=34); heli(113, -28, 4500, start=6, b=1.6); heli(115, -28, 5000, start=14); heli(117, -39, 900, start=24); heli(118, -38, 900, start=30); heli(119, -37, 1100, start=36); heli(120, -31, 3500, start=2)
heli(136, -32, 1600, start=10); put(111, 0.1, rec("jet_f15", 3, D(111) + 0.4, -29, fin=0.8, fout=0.8))

# ---- what the scenes name themselves
OWN = {}
def paper(n, t, k=0, g=-29, L=0.8): put(n, t, rec("paper", 0.35 * k, L, g))
def run(n):
    f = P("out", "cues", f"{n}.json")
    if not os.path.exists(f): return None
    J = json.load(open(f)); own = [(c["what"], c["at"]) for c in J["cues"] if c["what"] in OWN]; J["beds"] = []
    J["cues"] = [c for c in J["cues"] if c["what"] not in OWN and not (False)]
    if re.match(r"inside_p[34]|cells_p1", SH[n - 1]["src"][7:]) and n not in (107, 108, 133, 137): J["room"] = "cell"
    if n in (54, 60, 62, 77, 131): J["floor"] = "wood"
    g = P("out", "cues", f"{n}.fix.json"); txt = json.dumps(J); w = P("out", "cues", f"{n}.wav")
    if os.path.exists(w) and os.path.exists(g) and open(g).read() == txt: return n, w, own, bool(J["cues"])          # made before and nothing has changed
    open(g, "w").write(txt); subprocess.run([sys.executable, os.path.join(KIT, "foley.py"), "make", g, "-o", w], check=True, stdout=subprocess.DEVNULL); return n, w, own, bool(J["cues"])
with ThreadPoolExecutor(3) as ex: made = [q for q in ex.map(run, range(1, len(SH) + 1)) if q]
SOFT = {40: -9, 12: -4, 29: -6, 109: -4}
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
[put(2, 0.4 + 1.9 * k, rec("typing", 0.4 + 1.7 * k, 1.2, -36)) for k in range(3)]; put(2, 5.2, creak(0.6), -22); put(3, 1.6, rec("typing", 1, 3.4, -31)); put(4, 0.2, rec("typing", 3, 4.4, -32)); put(4, 5.2, rec("typing", 1, 1.7, -32)); yes(4, 7.3, -10); put(6, 0.4, rec("heli_pass_b", 12, 5.2, -32, fin=1.4, fout=1.2)); put(8, 0.8, rec("cloth", 1, 1.1, -31)); put(9, 3.0, rec("metal_things", 0.5, 1.4, -36))
[paper(11, 0.3 + 0.8 * k, k, -30, 0.6) for k in range(5)]; put(15, 0, rec("jet_f15", 12, 3.6, -40, hi=1400, fin=0.8, fout=0.8)); [bomb(15, t, -24 + 1.5 * k, p, k != 1) for k, (t, p) in enumerate(((0.25, -0.4), (1.1, 0.2), (2.0, 0.5)))]; put(16, 0.5, rec("squelch", 0, 0.9, -33)); put(16, 5.4, rec("squelch", 0, 0.6, -36)); bomb(16, 2.8, -38, 0.5, True)
steps(18, [0.3 + 0.62 * k for k in range(6)], -34, "step_gravel", 0.05); put(17, 0.5, boom(2.0, 46), -14); put(19, 0.4, whoosh(1.2), -22); [paper(19, 1.2 + 1.3 * k, k, -34, 0.6) for k in range(3)]; [put(20, t, rec("marker", 0.4 + 0.8 * k, 0.6, -30)) for k, t in enumerate((0.9, 2.5))]; paper(21, 3.0, 1, -29); [put(21, t, rec("marker", 0.4 + 0.8 * k, 0.6, -33)) for k, t in enumerate((4.2, 5.2))]
[put(22, 1.5 + 0.09 * k, rec("typing", 0.3 + 0.13 * k, 0.12, -31, fin=0.004, fout=0.03)) for k in range(18)]; put(23, 0.2, rec("cell_door", 0, 2.5, -30, room=0.35)); [paper(24, t, k, -31) for k, t in enumerate((0.4, 2.4, 4.0))]; put(25, 1.2, creak(0.7), -22); put(26, 1.0, rec("cloth", 2, 1.0, -34)); [paper(27, 0.6 + 1.0 * k, k + 1, -31, 0.6) for k in range(4)]
put(28, 0.1, rec("phone_buzz", 0.1, 1.2, -29)); put(28, 1.3, rec("notif", 0, 1.0, -37)); put(29, 0.2, rec("car", 0.4, 4.2, -31, fin=0.5, fout=1.0)); put(30, 0.0, rec("truck", 20, D(30), -35, hi=2600, fin=0.4, fout=0.4)); put(31, 0.1, rec("car", 2.2, 3.0, -31, fin=0.3, fout=0.9)); put(32, 0.6, rec("dirt_road", 1, 3.8, -38, fin=0.6, fout=0.8)); put(33, 0.4, rec("dirt_road", 4, 3.6, -34, fin=0.4, fout=1.2)); put(33, 3.4, boom(1.6, 48), -16)
# part 2
put(35, 3.4, rec("metal_creak", 0.5, 2.2, -41, hi=1800)); put(37, 0.8, rec("plastic_bag", 0.3, 1.8, -34)); put(39, 0.6, rec("cloth", 3, 1.0, -36)); put(41, 1.0, rec("cloth", 1, 0.8, -36)); click(41, 2.4, 0, -31); [put(42, 0.4 + 0.32 * k, tick(0.07, 1100 + 60 * k), -13) for k in range(5)]; [put(43, t, tick(0.07, 1200), -14) for t in (0.8, 2.4, 4.2)]
[put(44, 0.6 + 0.42 * k, rec("put", 0, 0.4, -33, rate=1.2 + 0.05 * (k % 3))) for k in range(7)]; [put(48, 1.0 + 0.1 * k, rec("typing", 0.3 + 0.17 * k, 0.13, -30, fin=0.004, fout=0.03)) for k in range(12)]; paper(49, 0.4, 1, -32); put(49, 1.2, rec("tape_out", 0, 1.4, -33)); [paper(50, 0.5 + 0.8 * k, k, -30, 0.6) for k in range(3)]; click(50, 1.6, 1, -28); click(50, 2.6, 2, -29)
put(51, 1.0, rec("clink", 0, 0.4, -36)); put(52, 0.9, rec("metal_things", 1, 1.0, -36)); put(52, 3.4, rec("setdown", 0, 0.7, -33)); put(53, 1.0, boom(2.4, 42), -13); put(54, 0.8, creak(0.7), -22); put(54, 2.8, rec("cloth", 2, 0.9, -34)); [put(56, 0.33 + 0.062 * k, rec("wood", 0, 0.2, -38, rate=1.1 + 0.04 * (k % 5))) for k in range(32)]; put(56, 2.4, boom(1.8, 44), -14); put(58, 2.6, whoosh(1.0), -20)
put(59, 0.4, rec("cloth", 1, 1.6, -32)); put(60, 1.4, rec("cloth", 2, 0.9, -35)); put(60, 3.4, rec("setdown", 0, 0.6, -35)); put(61, 0.9, whoosh(1.0), -20); put(62, 3.0, creak(0.8), -22); [put(63, 0.6 + 0.16 * k, rec("marker", 0.4 + 0.3 * (k % 5), 0.14, -32, fin=0.004, fout=0.03)) for k in range(21)]; put(64, 0.2, rec("oldcar", 1, 3.8, -38, hi=2200, fin=0.4, fout=1)); put(65, 0.2, rec("phone_buzz", 0.1, 1.3, -29)); put(65, 1.9, rec("phone_buzz", 0.1, 1.0, -32)); put(65, 3.6, rec("setdown", 0, 0.7, -29))
put(66, 1.35, rec("door", 0.2, 1.4, -29, room=0.15)); put(66, 3.6, creak(0.6), -24); steps(67, [0.1 + 0.32 * k for k in range(15)], -31, "step_gravel", 0.05); put(67, 3.6, rec("door_bang", 0, 0.9, -34, rate=1.1)); put(68, 0.8, rec("metal_things", 0.3, 2.0, -34)); put(69, 2.4, boom(1.8, 48), -15)
# part 3
[paper(72, 3.15 + 0.68 * k, k, -29, 0.6) for k in range(5)]; put(72, 7.0, boom(1.4, 46), -15); put(73, 0.7, creak(0.7), -22); paper(73, 2.6, 2, -35); put(73, 4.8, rec("setdown", 0, 0.5, -37)); paper(74, 0.75, 1, -28); put(75, 0.05, rec("coins", 0, 1.4, -29)); [put(75, 0.6 + 0.24 * k, tick(0.05, 2600), -20 + 0.4 * k) for k in range(16)]; paper(76, 1.7, 3, -33); put(76, 3.0, rec("sigh", 0, 1.2, -42)); put(77, 1.8, rec("cloth", 2, 0.9, -36))
put(78, 2.4, rec("heli_pass", 3, 4.0, -33, fin=1, fout=1)); put(79, 2.2, whoosh(1.4), -22); put(80, 3.9, rec("dog", 0.5, 0.8, -40)); put(80, 0.9, rec("metal_things", 0.6, 1.2, -36)); put(81, 0.6, rec("heli_pass_c", 14, 6.8, -33, fin=1.4, fout=1.6)); put(82, 2.6, creak(0.7), -23); put(82, 5.6, rec("cloth", 1, 0.9, -37)); put(83, 4.6, rec("metal_things", 0.4, 1.4, -36)); put(84, 0.8, rec("powerdown", 0.2, 3.3, -29, hi=2500)); put(84, 0.6, rec("metal_creak", 0.5, 3.0, -35))
put(86, 1.0, whoosh(1.8), -18); put(86, 5.2, rec("powerdown", 0.2, 2.6, -34, hi=1500)); put(87, 1.15, rec("collapse", 0, 1.8, -22)); put(87, 1.15, rec("clang", 0, 1.2, -23, rate=0.7)); put(87, 1.2, rec("metal_creak", 0.5, 2.0, -27)); put(87, 3.0, boom(2.4, 42), -4); put(87, 3.0, rec("bomb_low", 0, 2.4, -25, hi=1200)); put(87, 3.1, rec("rubble", 0.3, 2.0, -28)); put(88, 0.4, rec("metal_creak", 2, 2.6, -30)); [put(88, 0.3 + 0.36 * k, tick(0.12, 980), -13) for k in range(8)]
put(89, 0.8, rec("powerdown", 1, 4.5, -34, hi=1600)); put(89, 2.6, rec("rubble", 1, 1.6, -36)); put(90, 0.5, rec("squelch", 0, 0.8, -36)); put(91, 0.3, rec("squelch", 0, 0.7, -34)); steps(92, [0.1 + 0.31 * k for k in range(9)], -28, "step_gravel", 0.05, -0.2); steps(92, [0.25 + 0.33 * k for k in range(8)], -32, "step_gravel", 0.05, 0.2); bomb(92, 3.05, -18); put(92, 3.05, rec("blast", 0, 1.9, -19, fout=0.4)); put(92, 3.4, rec("clang", 0, 1.0, -29, rate=0.8))
SHOT = lambda n, t, g=-25, p=0.0, far=False: (put(n, t, rec("shot_quiet", 0, 0.9, g, hi=2200 if far else None), 0, p), put(n, t, boom(0.5, 90), -16 if not far else -24))
[SHOT(93, t, -32, 0.3, True) for t in (1.0, 1.35, 2.3, 2.55)]; put(93, 3.6, boom(2.0, 42), -12); steps(94, [0.3 + 0.5 * k for k in range(12)], -31, "step_concrete", 0.4); put(94, 1.0, rec("breath", 0.5, 2.2, -40)); put(94, 2.8, rec("cloth", 1, 1.2, -34)); put(95, 0.1, boom(2.6, 40), -9); put(95, 1.8, rec("metal_creak", 0.5, 2.2, -40, hi=1500, room=0.4)); put(96, 0.6, rec("metal_creak", 3, 1.6, -40, hi=1600, room=0.4)); put(96, 1.8, rec("gasp_f", 0, 1.0, -46, hi=2500))
steps(97, [0.2 + 0.55 * k for k in range(7)], -30, "step_concrete", 0.4); put(97, 0.5, rec("breath", 2, 2.6, -37)); put(98, 0.3, rec("breath", 1, 2.2, -37)); put(98, 1.4, rec("cloth", 3, 0.9, -38, room=0.3)); SHOT(99, 0.32, -22); SHOT(99, 0.62, -22); put(99, 0.4, boom(2.8, 40), -7); put(100, 1.0, rec("metal_creak", 1, 1.8, -44, hi=1200, room=0.4)); put(101, 1.0, rec("cloth", 2, 1.2, -36)); steps(101, [0.8, 1.5, 2.3, 4.0], -36, "step_concrete", 0.5)
[put(102, 0.8 + 0.27 * k, tick(0.06, 2200), -9) for k in range(9)]; put(103, 0.15, rec("squelch", 0, 1.0, -28)); put(103, 6.7, rec("squelch", 0, 0.7, -32)); put(104, 2.2, creak(0.6), -24); put(105, 0.9, whoosh(1.0), -22)
# part 4
[put(106, 0.8 + 0.4 * k, tick(0.06, 2200), -9) for k in range(18)]; put(107, 0.3, rec("squelch", 0, 0.8, -34)); put(107, 1.6, rec("metal_things", 0.5, 1.4, -35)); [paper(107, t, k, -33) for k, t in enumerate((3.6, 4.6, 5.4))]; [paper(108, t, k, -28, 0.7) for k, t in enumerate((0.1, 1.6, 3.0, 4.5, 5.9))]; put(108, 0.5, rec("plastic_bag", 0.2, 2.0, -31)); put(108, 3.4, rec("plastic_bag", 1.5, 2.2, -31))
put(109, 0.3, rec("door", 0.5, 1.4, -39, hi=3000)); put(109, 1.4, rec("dog_far", 40, 2.2, -38)); put(110, 0.4, rec("dog", 0.5, 0.9, -34)); [put(110, t, rec("torch", 0.3, 0.3, -36, hi=2500)) for t in (2.6, 3.0, 3.3, 3.9)]; put(111, 0.2, rec("siren", 8, 4.6, -40, hi=1800, fin=0.8, fout=0.8)); steps(111, [0.2 + 0.31 * k for k in range(16)], -37, "step_concrete", 0.1, 0.5)
[put(112, 0.6 + 0.5 * k, tick(0.05, 1800), -17) for k in range(6)]; bomb(112, 3.45, -14); put(112, 3.45, rec("blast", 0, 2.8, -15, fout=0.5)); put(112, 3.95, rec("collapse", 0, 2.2, -26)); put(112, 4.2, rec("fire", 1, 2.0, -31, fin=0.6)); put(113, 0, rec("fire", 3, D(113), -39, hi=2500)); put(113, 0.2, rec("heli_pass", 3, 5.2, -31, fin=0.8, fout=1.8))
[put(114, t, fade((np.sin(2 * np.pi * 980 * t_axis(0.16)) * 0.05).astype(np.float32), 0.005, 0.04), -3) for t in (0.95, 1.34, 1.73, 2.12)]; bed(114, 114, "heli_int", -36, hi=1800); put(115, 4.4, rec("setdown", 0, 0.9, -31, rate=0.7)); put(115, 5.0, rec("metal_things", 0.6, 1.0, -38)); [put(116, 0.4 + 0.45 * k, tick(0.06, 2000), -13) for k in range(12)]; steps(117, [0.2 + 0.58 * k for k in range(7)], -35, "step_gravel", 0.03); put(117, 2.9, rec("cloth", 1, 0.8, -37)); put(119, 0.9, rec("metal_things", 0.6, 1.2, -42))
put(120, 0.4, rec("jet_f15", 14, 2.6, -39, hi=1300, fin=0.9, fout=1.2)); put(121, 1.0, rec("flapping", 2, 3, -42)); put(122, 2.5, rec("cloth", 2, 0.8, -34)); put(123, 0.3, rec("cloth", 1, 1.4, -31, room=0.2)); put(123, 0.8, rec("metal_things", 0.6, 1.0, -36, room=0.2)); [put(124, t, rec("marker", 0.4 + 0.8 * k, 0.5, -26)) for k, t in enumerate((0.55, 1.95, 3.2))]
put(125, 0.05, rec("coins", 0, 1.2, -30)); [put(125, 2.1 * (1 - (1 - k / 22) ** 1.7), rec("clink", 0, 0.16, -38 + 0.25 * k, rate=1.5)) for k in range(4, 22)]; put(125, 2.5, boom(2.2, 44), -9); put(126, 0.4, rec("setdown", 0, 0.7, -30)); put(126, 3.4, rec("tape_out", 0, 1.4, -30)); put(126, 4.9, rec("tape_snap", 0, 0.7, -31)); put(128, 0.8, rec("foghorn_far", 0, 3.6, -35, hi=1200)); put(128, 3.6, rec("splash", 0, 1.2, -44, hi=1800))
put(130, 0.3, rec("setdown", 0, 0.8, -29)); [paper(130, t - 0.2, k, -29) for k, t in enumerate((2.6, 3.75, 4.7))]; put(131, 0.9, creak(0.8), -20); [paper(132, t, k, -29) for k, t in enumerate((0.5, 1.8, 2.6))]; put(133, 0.8, rec("sigh", 0, 1.4, -38)); put(133, 2.6, creak(0.7), -23); put(134, 2.1, rec("marker", 0.4, 1.0, -30)); paper(134, 0.2, 2, -32); paper(135, 0.15, 1, -27); put(135, 1.2, boom(1.6, 46), -14)
put(137, 0.3, rec("metal_creak", 0.5, 2.4, -36, hi=1800, room=0.4)); steps(137, [0.9, 1.6, 2.4, 3.3, 4.3], -34, "step_concrete", 0.45); put(137, 4.6, boom(2.0, 42), -12); put(138, 0.2, rec("bulldozer", 2, 3.6, -40, hi=1500, fin=0.6, fout=1.8)); put(138, 0.8, rec("rubble", 0.4, 1.8, -36)); [paper(139, 0.15 + 0.3 * k, k, -33, 0.4) for k in range(9)]; put(140, 0.5, boom(2.2, 42), -10); put(140, 1.4, rec("rubble", 2, 0.9, -40)); steps(141, [0.5 + 0.72 * k for k in range(5)], -40, "step_gravel", 0.2)
fx.write(P("out", "fx.wav")); print("out/voice.wav, out/fx.wav", round(T, 2), "s; shots with own sounds:", len(made), "; no recording:", sorted(MISSING) or "-")
