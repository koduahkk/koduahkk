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
ALT = {"notes": "money", "intercom": "squelch", "pencil": "marker", "ice": "clink", "chute": "flapping"}     # until the right one is there
_c = {}
def rec(name, start=0.0, dur=None, rms=-24.0, lo=None, hi=None, fin=0.02, fout=0.2, room=0.0, rate=1.0):
    """a piece of a recording, levelled; looped with a soft seam when it is too short; room: how much it rings"""
    if name not in _c:
        f = next((q for q in (P("assets", "sfx", name + ".mp3"), os.path.join(FOLEY, name + ".mp3")) if os.path.exists(q)), None)
        if not f and name == "cabin": MISSING.add(name); y = jet(90, True); _c[name] = (stereo(y) if y.ndim == 1 else y).astype(np.float32); return rec(name, start, dur, rms, lo, hi, fin, fout, room, rate)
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

# ---- places
CAB = lambda n: SH[n - 1]["src"].startswith(("scenes/cabin", "scenes/night"))
def cabin(a, b, g=-37, hi=None, start=5): bed(a, b, "cabin", g, start=start, hi=hi)                       # the hum of the airliner, from the inside
def rain(a, b, g=-37, hi=None): bed(a, b, "rain", g, hi=hi)
def fly(n, g=-33, hi=5000, start=10, a=0.6, b=0.6): put(n, -0.1, rec("jet_over", start, D(n) + 0.3, g, hi=hi, fin=a, fout=b))  # the jet from the outside
cabin(1, 3, -35, start=2); bed(1, 3, "wind", -50, hi=500); fly(4, -31, 3500, 45); bed(4, 4, "wind", -40); cabin(5, 9, -34, start=20); bed(5, 9, "wind", -47, hi=600)
bed(11, 11, "airport", -42, hi=2500); bed(11, 11, "wind", -43); bed(12, 13, "crowd", -42, hi=3000); bed(12, 13, "airport", -44); bed(14, 14, ROOM, -18); bed(14, 14, "crowd", -52, hi=900); bed(15, 15, "wind", -41); bed(15, 15, "airport", -46, hi=1500)
cabin(16, 17, -40); bed(16, 16, "murmur", -47, hi=1600); cabin(18, 20, -36, start=30); cabin(21, 24, -39, 1400, 40); bed(25, 26, ROOM, -17); cabin(27, 29, -38, start=60); bed(27, 27, "murmur", -49, hi=1500); cabin(30, 33, -40, 1500, 75); bed(30, 30, "murmur", -51, hi=1000)
fly(34, -40, 700, 40, 1.2, 1.0); bed(34, 34, "waves", -45); bed(35, 35, ROOM, -17); cabin(36, 36, -38, start=90); bed(36, 36, "murmur", -46, hi=1800); fly(37, -38, 1200, 50); bed(37, 37, "wind", -42); fly(38, -39, 1000, 58); bed(38, 38, "wind", -43)
for n in (39, 40, 41, 45): bed(n, n, ROOM, -18)
bed(42, 42, ROOM, -17); bed(43, 44, HUM, -10); bed(43, 44, ROOM, -17); bed(46, 46, ROOM, -17); cabin(47, 53, -39, 1800, 20)
rain(54, 54, -34); fly(54, -36, 2500, 62, 1.0, 1.0); cabin(55, 55, -46, 700); rain(55, 55, -45, 1200); rain(56, 59, -34); bed(56, 59, "wind", -47); rain(60, 60, -47, 1000); rain(61, 61, -35); [rain(n, n, -47, 1000) for n in (62, 63, 64)]; bed(65, 65, ROOM, -18); bed(66, 67, HUM, -10); bed(66, 67, ROOM, -18); cabin(68, 68, -40, 1200); rain(68, 68, -44, 1800)
fly(69, -33, 3500, 40); bed(69, 69, "wind", -40); bed(70, 71, HUM, -10); bed(72, 72, ROOM, -17); rain(73, 73, -40); fly(74, -36, 2500, 55); bed(74, 74, "wind", -40); cabin(75, 77, -35, start=100); bed(76, 77, "wind", -47, hi=600); cabin(78, 78, -39, 900); cabin(79, 79, -35, start=110); bed(79, 79, "wind", -29); cabin(80, 80, -38, 1300); fly(81, -31, 5000, 42); bed(81, 81, "wind", -33); fly(82, -37, 1500, 60, 0.8, 1.6); bed(82, 82, "wind", -37)
cabin(83, 84, -38, 1200, 40); bed(83, 84, "wind", -49, hi=700); rain(85, 85, -37); rain(86, 87, -48, 900); bed(86, 87, "wind", -43, hi=900); bed(86, 87, ROOM, -17); rain(88, 88, -39, 3000); rain(89, 89, -37); bed(90, 90, ROOM, -17); rain(90, 90, -50, 900)
for n in (91, 93, 94, 101, 108, 109, 112, 113, 119, 122, 123, 124, 125, 126, 134, 135, 136, 137, 141, 142, 144, 146, 147, 148, 150, 151, 154, 155, 157, 158, 160, 161, 166): bed(n, n, ROOM, -18)
cabin(92, 92, -36); bed(92, 92, "wind", -46, hi=600); bed(95, 95, "wind", -27); bed(95, 95, "flapping", -34); rain(95, 95, -44); bed(96, 96, "wind", -33); bed(97, 97, "wind", -28); bed(97, 97, "flapping", -34); fly(98, -35, 3000, 48); bed(98, 98, "wind", -38); bed(99, 99, ROOM, -18); fly(100, -33, 4500, 40); bed(100, 100, "wind", -37); bed(102, 102, ROOM, -18)
bed(103, 103, "breeze", -40); bed(103, 103, "birds_morning", -50); bed(104, 104, "waves", -38); bed(104, 104, HUM, -10); fly(105, -31, 6000, 50); bed(105, 105, "wind", -40); bed(106, 106, "breeze", -40); bed(107, 107, "murmur", -41, hi=2600); bed(107, 107, "tvhum", -46); bed(110, 110, "wind", -42, hi=1200); bed(110, 110, "crickets", -51); bed(110, 110, "flapping", -45)
fly(111, -31, 3500, 44); bed(111, 111, "wind", -33); bed(114, 114, "wind", -41); cabin(115, 115, -37); bed(116, 116, "wind", -26); bed(116, 116, "flapping", -34); bed(117, 117, "breeze", -40); bed(117, 117, "birds_morning", -45); bed(118, 118, ROOM, -14); bed(120, 120, ROOM, -17); bed(121, 121, "breeze", -41); bed(121, 121, "dawnbirds", -45); bed(127, 127, HUM, -10); bed(127, 127, ROOM, -17)
def shore(a, b, g=-38, birds=None): bed(a, b, "waves", g, hi=4500); bed(a, b, "breeze", -45); birds and bed(a, b, birds, -48)
shore(128, 128, -40); shore(129, 133, -39, "birds_morning"); shore(138, 139, -36); bed(138, 138, "wind", -45, hi=900); bed(140, 140, ROOM, -18); bed(143, 143, "waves", -36); shore(145, 145, -39, "dawnbirds"); shore(149, 149, -38); bed(149, 149, "wind", -43)
bed(152, 153, HUM, -4); bed(152, 153, ROOM, -15); bed(156, 156, ROOM, -13); bed(156, 156, HUM, -8); bed(159, 159, HUM, -4); bed(159, 159, ROOM, -15); cabin(162, 165, -42, 1200, 60); cabin(167, 167, -40, 1500, 80); fly(168, -38, 1200, 55, 0.8, 1.4); bed(168, 168, "wind", -35); rain(169, 171, -36); bed(169, 170, "wind", -47); put(171, 1.2, rec("wind", 30, D(171) - 1.0, -32, hi=2500, fin=2.2, fout=0.8))

# ---- what the scenes name themselves
OWN = {}
def paper(n, t, k=0, g=-29, L=0.8): put(n, t, rec("paper", 0.35 * k, L, g))
def run(n):
    f = P("out", "cues", f"{n}.json")
    if not os.path.exists(f): return None
    J = json.load(open(f)); own = [(c["what"], c["at"]) for c in J["cues"] if c["what"] in OWN]; J["beds"] = []
    J["cues"] = [c for c in J["cues"] if c["what"] not in OWN and not (c["what"] == "step" and n in (95, 97, 111, 114, 116, 168))]          # feet that hang in the air make no steps
    if CAB(n): J["floor"] = "wood"                                                                            # carpet over a hollow floor: soft and dull
    g = P("out", "cues", f"{n}.fix.json"); txt = json.dumps(J); w = P("out", "cues", f"{n}.wav")
    if os.path.exists(w) and os.path.exists(g) and open(g).read() == txt: return n, w, own, bool(J["cues"])          # made before and nothing has changed
    open(g, "w").write(txt); subprocess.run([sys.executable, os.path.join(KIT, "foley.py"), "make", g, "-o", w], check=True, stdout=subprocess.DEVNULL); return n, w, own, bool(J["cues"])
with ThreadPoolExecutor(3) as ex: made = [q for q in ex.map(run, range(1, len(SH) + 1)) if q]
SOFT = {12: -8, 27: -10, 55: -10, 56: -3, 61: -9, 103: -9, 152: -2}
for n, w, own, any_ in made:
    if any_: x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", w, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)[: int(SH[n - 1]["dur"] * SR)]; fx.add(fade(x, 0.01, 0.06), at(n), SOFT.get(n, -2))
    for what, t in own: OWN[what](n, t)

# ---- shot by shot: things the picture shows
def steps(n, times, g=-24, floor="step_concrete", room=0.2, p=0.0):
    for k, t in enumerate(times): put(n, t, rec(floor, 0.5 + 1.03 * k, 0.32, g, room=room), 0, p)
ding = lambda n, t, g=-30: put(n, t, rec("chime", 0, 1.6, g, hi=5000))
smoke = lambda n, t, g=-38: put(n, t, rec("sigh", 0, 1.3, g, hi=3500))
low = lambda n, t, g=-12, L=2.2, f=43: put(n, t, boom(L, f), g)
click = lambda n, t, k=0, g=-30: put(n, t, rec("camera_flash", 0, 0.7, g, rate=1 + 0.06 * k))
wood = lambda n, t, g=-32, r=1.0: put(n, t, rec("setdown", 0, 0.6, g, rate=r))
cloth = lambda n, t, g=-35, k=1, L=1.0: put(n, t, rec("cloth", k, L, g))
crank = lambda n, t, g=-33, L=1.6: put(n, t, rec("metal_creak", 0.5, L, g))
# part 1
low(10, 0.15, -6, 3.6, 38); low(1, 0.1, -10, 2.8); cloth(1, 1.6, -40); low(2, 1.5, -13); crank(3, 2.6, -43); low(5, 2.5, -9, 3.0, 40); crank(5, 2.6, -36, 2.4); put(6, 2.4, rec("breath", 0.5, 2.2, -41)); wood(7, 3.9, -38, 0.8); put(7, 2.0, rec("clink", 0, 0.3, -42, rate=0.8)); put(8, 0.5, rec("zipper", 0, 0.9, -40, hi=2600)); cloth(8, 0.7, -31, 2, 1.4); low(9, 0.4, -10, 3.2, 40)
fly(11, -38, 2200, 50, 0.4, 1.0); ding(12, 0.4, -40); cloth(13, 2.6, -40); put(14, 0.5, rec("notes", 1, 0.9, -32)); [paper(14, t, k, -32, 0.6) for k, t in enumerate((1.4, 3.1))]; put(14, 4.2, rec("stamp", 0, 0.8, -31)); fly(15, -44, 1200, 46, 1.5, 1.5); ding(16, 0.4, -36); cloth(16, 1.6, -40)
put(17, 0.35, rec("ice", 5.2, 1.0, -34)); put(17, 1.5, rec("lighter", 0, 1.5, -31)); smoke(17, 2.6, -42); put(18, 0, rec("takeoff", 9, D(18), -36, hi=900, fin=1.0, fout=1.6)); paper(18, 2.6, 1, -34, 0.6); paper(18, 4.3, 2, -35, 0.6); cloth(20, 0.9, -36); put(20, 1.5, rec("put", 0, 0.5, -35)); put(20, 2.2, rec("drawer", 0, 0.5, -44, hi=2200)); cloth(21, 0.6, -36, 2); low(21, 1.7, -13)
[put(22, t, rec("ice", 5.2 + 5.25 * k, 0.7, -38)) for k, t in enumerate((0.8, 3.4))]; low(22, 4.4, -7, 3.0, 40); [put(23, t, rec("clang", 0, 0.25, -40, rate=2.0)) for t in (0.3, 0.45)]; crank(23, 0.6, -40, 1.0); low(23, 2.2, -9, 3.4, 40); put(23, 2.0, rec("tvhum", 1, 4.6, -47, fin=1.2, fout=1)); [put(24, 1.0 + 0.8 * k, rec("pencil", 0.3 + 0.7 * k, 0.7, -33)) for k in range(5)]
[wood(25, 0.25 + 0.5 * k, -31, 0.7 + 0.05 * k) for k in range(4)]; low(26, 0.2, -11); wood(26, 0.5, -36, 0.7); cloth(27, 0.4, -38, 2); cloth(28, 1.0, -36, 3, 1.4); crank(28, 1.6, -45, 0.8); low(28, 5.0, -15); put(29, 0.4, rec("clang", 0, 0.25, -42, rate=2.0)); low(29, 0.8, -10); put(29, 3.0, rec("gasp_f", 0, 0.9, -46, hi=2500)); put(31, 1.0, rec("breath", 0.5, 2.4, -42)); put(32, 1.2, rec("sigh_f", 0, 1.5, -40)); smoke(33, 1.9, -40)
# part 2
low(34, 0.6, -12); [put(35, 0.5 * k, tick(0.06, 2000), -10) for k in range(int(D(35) * 2))]; ding(36, 0.3, -31); put(36, 1.0, rec("squelch", 0, 0.5, -42)); low(38, 5.2, -11); [put(39, 0.35 + 0.42 * k, rec("put", 0, 0.35, -34, rate=0.9 + 0.05 * (k % 4))) for k in range(12)]; put(39, 3.4, rec("notes", 5.2, 2.2, -36))
[click(40, 0.5 + 0.8 * k, k, -29) for k in range(5)]; put(40, 0.2, rec("projector", 2, 4.4, -43, fin=0.4, fout=0.5)); put(41, 1.3, rec("marker", 0.4, 0.9, -28)); wood(42, 0.8, -34, 0.7); cloth(42, 2.2, -36); low(43, 0.1, -10); low(44, 0.9, -10); cloth(45, 0.6, -33, 2, 1.4); put(45, 1.8, rec("shards", 0, 0.3, -46, rate=1.6)); put(45, 1.9, rec("tape_snap", 0, 0.5, -35)); low(46, 0.4, -7, 2.6, 41)
put(47, 0.7, rec("lighter", 0, 1.4, -30)); smoke(47, 3.8, -38); put(47, 4.6, rec("lighter_close", 1.0, 0.9, -36)); put(48, 0, rec("fire", 1, D(48), -53)); cloth(49, 1.0, -40); smoke(50, 4.2, -42); smoke(51, 0.4, -36); low(52, 4.6, -11); smoke(52, 0.6, -38); low(53, 2.6, -10); cloth(53, 3.0, -36, 2)
put(54, 1.2, rec("takeoff", 12, 5.5, -37, hi=1600, fin=1.5, fout=1.8)); cloth(55, 0.4, -37); low(57, 0.6, -13); put(57, 1.2, rec("breath", 2, 2.4, -41)); cloth(59, 0.5, -34, 3); put(60, 0.8, rec("notes", 2, 1.3, -29)); cloth(60, 0.2, -34); put(60, 2.4, rec("money", 0, 1.0, -34)); bed(61, 61, "murmur", -48, hi=2000)
wood(62, 1.4, -33, 0.6); cloth(62, 1.0, -34, 2, 1.6); paper(62, 3.4, 1, -34); cloth(63, 0.8, -40); low(64, 1.6, -13); cloth(64, 2.0, -40); paper(65, 0.2, 2, -31); put(65, 1.0, rec("marker", 0.4, 1.8, -32)); [put(66, t, whoosh(0.7), -24) for t in (0.3, 1.3)]; put(66, 2.5, rec("steelslam", 0, 0.9, -36)); [put(67, t, rec("clang", 0, 0.2, -36, rate=1.8)) for t in (1.7, 2.4, 3.0)]; crank(67, 1.6, -42)
low(68, 3.0, -13); [put(68, t, tick(0.08, 1400), -14) for t in (0.8, 1.9, 3.7)]; put(70, 0.3, whoosh(1.2), -22); crank(71, 0.6, -31, 2.2); put(71, 2.7, rec("clang", 0, 1.0, -34, rate=0.7)); low(71, 2.7, -11); put(72, 0.9, rec("clang", 0, 0.25, -30, rate=1.6)); low(72, 1.0, -10); put(73, -0.2, rec("takeoff", 8, D(73) + 0.4, -27, fin=1.0, fout=1.4)); [put(74, t, rec("jet_f15", s, 3.4, -36, hi=3000, fin=0.8, fout=1.0), 0, p) for t, s, p in ((0.2, 3, -0.4), (0.9, 12, 0.4))]
low(76, 0.5, -11); cloth(76, 3.6, -31, 2, 1.4); [cloth(77, t, -33, k + 1) for k, t in enumerate((0.4, 2.0, 3.6))]; put(77, 1.4, rec("tape_out", 0, 1.0, -38, hi=2500)); ding(78, 0.45, -27); low(78, 0.45, -8, 2.8, 40); low(79, 0.1, -8, 2.6, 41); [paper(79, 0.4 + 0.5 * k, k, -36, 0.4) for k in range(4)]; put(80, 0.2, rec("intercom", 6, 1.0, -33, hi=3400)); put(80, 5.6, rec("squelch", 0, 0.5, -36)); put(80, 4.2, rec("intercom", 12, 0.9, -37, hi=3000))
put(81, 1.6, rec("steelslam", 0, 1.8, -23)); low(81, 1.6, -4, 3.2, 38); crank(81, 1.8, -28, 2.2); low(82, 2.4, -12, 3.0, 38); low(83, 3.2, -14); [put(84, t, rec("intercom", 6 + 2 * k, 0.7, -36, hi=3000)) for k, t in enumerate((0.3, 2.3, 4.3))]; put(85, 0, rec("scrape", 0, 3.6, -29, fin=0.2, fout=1.0)); put(85, 0.1, rec("metal_creak", 0.5, 4, -27, fin=0.3, fout=1.4)); put(85, 0, rec("takeoff", 10, D(85), -33, hi=2600, fin=0.4, fout=2.5)); put(85, 0.1, rec("weld", 1, 3.2, -38, fout=1))
crank(86, 0.1, -36, 1.0); crank(87, 1.8, -40, 2.0); low(87, 4.6, -7, 3.2, 39); put(88, 0.9, rec("sigh_f", 0, 1.6, -39)); put(88, 3.0, rec("sniff", 0, 0.7, -41)); put(89, 0, rec("oldcar", 1, D(89), -38, hi=2500, fin=0.6, fout=1.4)); low(90, 0.7, -10)
# part 3
click(91, 0.5, 0, -30); paper(91, 1.6, 1, -34); cloth(92, 0.9, -33, 2, 1.2); put(92, 2.1, rec("put", 0, 0.4, -37)); paper(93, 0.9, 1, -29); paper(93, 2.2, 2, -32); put(94, 0.5, rec("put", 0, 0.4, -34)); low(94, 3.6, -12); low(95, 0.1, -8, 3.2, 38); low(96, 5.0, -13); [put(98, t, rec("jet_f15", s, 5, -35, hi=3500, fin=1.0, fout=1.4), 0, p) for t, s, p in ((0.0, 3, -0.4), (0.8, 13, 0.4))]; paper(99, 0.2, 2, -32)
crank(100, 0.8, -31, 2.0); put(100, 3.4, rec("steelslam", 0, 1.8, -26)); low(100, 3.4, -7, 2.6, 40); [put(101, 0.1 + 0.33 * k, rec("pencil", 0.2 + 0.2 * (k % 6), 0.33, -36, fin=0.02, fout=0.04)) for k in range(20)]; low(101, 1.6, -13); low(101, 4.7, -9); put(102, 0.5, rec("marker", 0.4, 2.4, -31)); low(102, 3.6, -12); [put(103, t, rec("dog_far", s, 1.6, -44)) for t, s in ((1.2, 4), (5.0, 40))]
put(104, 0.3, rec("splash", 0, 1.8, -32, rate=0.8)); put(104, 0.8, rec("hull_waves", 2, 2.0, -36)); click(105, 2.2, 0, -36); click(105, 2.8, 1, -36); click(105, 3.4, 2, -36); low(105, 0.4, -9, 3.0, 40); low(106, 4.4, -12); [put(107, t, rec("clink", 0, 0.4, -38)) for t in (0.7, 3.1)]; [put(108, 0.3 + 0.13 * k, rec("typing", 0.3 + 0.17 * k, 0.13, -29, fin=0.004, fout=0.03)) for k in range(12)]; put(108, 3.6, rec("typing", 1, 1.6, -31)); put(108, 5.3, creak(0.4), -24)
put(109, 1.0, rec("marker", 0.4, 0.9, -28)); paper(109, 2.6, 1, -31); crank(110, 1.4, -45, 2.0); low(110, 1.8, -12); put(111, 0.6, whoosh(1.4), -18); [put(112, 0.5 + 0.17 * k, rec("put", 0, 0.25, -34, rate=1.3 + 0.04 * (k % 4))) for k in range(15)]; [put(113, 0.4 + 0.2 * k, rec("put", 0, 0.25, -37, rate=0.8)) for k in range(10)]; put(114, 0.0, rec("chute", 1, 4.0, -33, fout=1)); cloth(115, 0.5, -31, 2, 1.6); put(115, 2.1, rec("cuffs", 0, 0.6, -38)); [paper(116, 3.4 + 0.25 * k, k, -34, 0.4) for k in range(10)]; put(116, 3.2, rec("tape_snap", 0, 0.6, -31))
cloth(117, 0.4, -36); put(118, 0.15, rec("cell_door", 0, 2.2, -27, room=0.35)); low(118, 0.3, -11); paper(119, 0.3, 1, -29); put(119, 2.8, rec("stamp", 0, 0.8, -27)); paper(120, 0.8, 2, -36); steps(121, [0.3 + 0.55 * k for k in range(12)], -38, "step_gravel", 0.05); low(122, 1.6, -10); [paper(123, 0.3 + 0.55 * k, k, -30, 0.6) for k in range(12)]; paper(124, 0.2, 2, -28); low(124, 0.7, -14); paper(125, 1.3, 1, -31, 0.6); paper(125, 2.8, 3, -31, 0.6); put(125, 0.5, rec("setdown", 0, 0.5, -38))
[paper(126, 0.5 + 0.75 * k, k, -28, 0.5) for k in range(6)]; low(126, 5.0, -11); low(127, 0.3, -9, 3.0, 40); put(129, 1.0, rec("scrape", 1, 1.6, -42, hi=2500))
# part 4
put(130, 0.4, rec("oldcar", 2, 3.6, -48, hi=700, fin=1, fout=1)); wood(131, 0.9, -39); put(131, 2.0, rec("wood", 0, 0.5, -40)); [put(132, 0.3 + 0.85 * k, rec("scrape", 0.5 + 0.6 * k, 0.8, -37, hi=2600, fin=0.15, fout=0.25)) for k in range(4)]; low(133, 0.5, -8, 2.4, 41); put(133, 0.2, rec("scrape", 1, 0.6, -36, hi=3000)); wood(134, 0.3, -38); click(134, 1.6, 1, -31); paper(135, 0.2, 1, -34); put(136, 1.1, rec("stamp", 0, 0.8, -25)); low(136, 1.15, -8)
low(137, 0.4, -14); low(137, 5.4, -11); low(138, 0.4, -13, 3.0, 38); put(139, 0.55, rec("glass", 0.2, 1.0, -26)); put(139, 0.6, rec("shards", 0, 1.4, -31)); low(139, 1.25, -6, 2.0, 41); put(140, 1.2, rec("marker", 0.4, 1.2, -32)); put(140, 2.3, rec("put", 0, 0.3, -30)); put(141, 1.0, rec("tape_out", 0, 0.5, -42)); put(142, 4.4, rec("marker", 0.4, 0.7, -29)); [put(143, t, rec("splash", 0, 0.8, -46, hi=2500)) for t in (1.0, 3.2)]; put(144, 2.4, rec("clang", 0, 0.2, -40, rate=2)); low(144, 4.6, -14)
[paper(146, t, k, -30, 0.5) for k, t in enumerate((0.2, 0.9))]; low(146, 1.5, -9); low(147, 1.4, -12, 3.0, 40); [paper(148, 0.5 + 0.95 * k, k, -36, 0.5) for k in range(5)]; low(149, 0.8, -14, 3.0, 38); [put(150, t, rec("plastic_bag", 0.3 + 0.6 * k, 1.0, -34)) for k, t in enumerate((0.2, 1.8, 4.3))]; wood(151, 1.6, -44, 1.6); [put(152, 0.25 + 0.55 * k, rec("neon", 0, 0.5, -36, room=0.3)) for k in range(4)]; low(153, 2.4, -8, 3.0, 39); put(154, 0.35, rec("neon", 0, 0.5, -34)); low(154, 0.5, -13); low(155, 3.0, -11)
[put(156, 4.4 * k + a, rec("weld", 1 + 2 * k, 2.6, -33, fin=0.05, fout=0.15), 0, p) for k in range(3) for a, p in ((0.0, 0.1), (2.1, 0.3)) if 4.4 * k + a < 8]; [put(156, t, rec("clang", 0, 0.9, -39, rate=0.8 + 0.1 * k, room=0.4)) for k, t in enumerate((1.4, 5.0, 7.9))]; paper(157, 1.3, 2, -33); [cloth(158, 0.3 + 1.3 * k, -40, k + 1, 0.7) for k in range(3)]; low(158, 4.4, -13); [put(159, 2.4 + 0.42 * k, rec("clang", 0, 0.25, -36 + k, rate=1.5, room=0.5)) for k in range(5)]; put(159, 5.5, rec("clang", 0, 0.3, -27, rate=1.3, room=0.5)); low(159, 5.5, -6, 1.4, 42)
[paper(160, 0.2 + 0.32 * k, k, -34, 0.4) for k in range(18)]; put(161, 2.65, rec("stamp", 0, 0.9, -24)); low(161, 2.7, -6, 2.8, 40); smoke(162, 2.0, -45); put(163, 0.8, rec("ice", 5.2, 1.0, -36)); put(163, 3.4, rec("ice", 8, 0.8, -40)); low(164, 1.8, -14); put(165, 1.0, rec("breath", 0.5, 2.2, -42)); low(166, 3.6, -9, 2.4, 40); low(168, 0.4, -10, 3.4, 38); low(169, 3.4, -13); steps(170, [0.2 + 0.52 * k for k in range(7)], -31, "step_wet", 0.05); cloth(170, 0.3, -35, 3)
crank(171, 1.5, -38, 1.0); put(171, 2.7, rec("steelslam", 0, 1.8, -25)); low(171, 2.75, -5, 2.8, 40)
fx.write(P("out", "fx.wav")); print("out/voice.wav, out/fx.wav", round(T, 2), "s; shots with own sounds:", len(made), "; no recording:", sorted(MISSING) or "-")
