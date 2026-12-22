"""Score, effects and final mix. Run after build_timing.py: every cue hangs on a shot or a spoken word, so it follows
the picture if the timing changes. Real recordings: assets/sfx (Freesound, CC0 / CC BY, see CREDITS.md). Music and the
sounds nobody recorded: audio_kit. Writes assets/{music,fx,soundtrack}.wav; the soundtrack is the finished mix.
"""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__)); A = lambda *p: os.path.join(HERE, "assets", *p)
sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
from audio_kit import *  # noqa: E402,F403
from audio_kit import _n  # noqa: E402

TM = {x["shot"]: x for x in json.load(open(A("timing.json")))}
SH = json.load(open(os.path.join(HERE, "shots.json")))["shots"]
S = lambda i: TM[i]["start"]; D = lambda i: TM[i]["dur"]; E_ = lambda i: S(i) + D(i); T = E_(len(TM)) + 0.05
W = lambda i, w, n=1: [t for x, t in TM[i]["words"] if re.sub(r"\W+$", "", x) == w][n - 1]           # when a word is said
C = lambda i, sc: S(i) + float(np.interp(sc, [b for _, b in SH[i - 1]["warp"]], [a for a, _ in SH[i - 1]["warp"]]))  # scene second -> film


CACHE = {}


def rec(name, start=0.0, dur=None, rms=-20.0, lo=None, hi=None, fin=0.05, fout=0.3):
    """a real recording: cut, looped with a crossfade when too short, levelled to an RMS in dB"""
    if name not in CACHE:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", A("sfx", name + ".mp3"), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
        CACHE[name] = np.frombuffer(raw, np.float32).reshape(-1, 2)
    x = CACHE[name][int(start * SR): int((start + (dur or 1e4)) * SR)].copy()
    if dur:
        n = int(dur * SR); f = min(int(0.8 * SR), len(x) // 3)
        if 0 < n - len(x) < SR * 0.05: x = np.pad(x, ((0, n - len(x)), (0, 0)))
        while len(x) < n:
            k = np.linspace(0, 1, f)[:, None]; x = np.concatenate([x[:-f], x[-f:] * (1 - k) + x[:f] * k, x[f:]])
        x = x[:n]
    if lo: x = filt(x, "highpass", lo)
    if hi: x = filt(x, "lowpass", hi)
    e = np.sqrt((x ** 2).mean() + 1e-12); x = x * (10 ** (rms / 20) / e); return np.clip(fade(x, fin, fout), -1.6, 1.6).astype(np.float32)


# ================================================================ effects
fx = Track(T)
def bed(a, b, make, gain=0.0, x=0.12):
    """an ambience from the start of shot a to the end of shot b, with short overlaps at the cuts"""
    d = E_(b) - S(a) + 2 * x; fx.add(fade(stereo(make(d)), x * 2, x * 2), max(0, S(a) - x), gain)
def hit(t, x, gain=0.0): fx.add(x, t, gain)

SEA = lambda d: rec("hull_waves", 5, d, -31); WIND = lambda d: rec("wind", 3, d, -33); DEEP = lambda d: rec("underwater", 0, d, -31)
MACH = lambda d: rec("ship_engine", 2, d, -34); STORM = lambda d: rec("storm", 4, d, -25); ROOM = lambda d: room_tone(d) * 0.18

hit(0.35, boom(3.2, 44), -13)
# hook: an empty sea for six seconds, then the machine
bed(2, 2, SEA, 3); bed(2, 2, WIND, 3); hit(S(2) + 0.7, rec("foghorn_far", 0, None, -29, fout=1.5))
pas = C(2, 6.35); hit(pas - 5.2, heli_ext(11.5, near=[(0, 0.0), (3.0, 0.12), (5.2, 1.0), (7.0, 0.45), (11.5, 0.25)], seed=3), -5)
hit(pas - 6.5, rec("heli_pass_a", 18.3, 9.5, -22, fin=2.0, fout=2.5), 1)
bed(3, 3, WIND, 1); bed(3, 4, SEA, -1); hit(S(3) - 0.1, heli_ext(D(3) + D(4) + 0.3, near=[(0, 0.45), (3, 0.8), (6, 0.45), (D(3), 0.35), (D(3) + 2.2, 0.75), (D(3) + D(4), 0.5)], seed=5), -11)
bed(5, 5, ROOM); hit(S(5) + 0.1, rec("klaxon", 0, D(5), -31, hi=2600)); hit(S(5) + 0.5, rec("door_bang", 0, None, -25)); hit(S(5) + 4.6, rec("paper", 0, None, -30)); hit(S(5), heli_ext(D(5), near=[(0, 0.12), (D(5), 0.12)], seed=6), -12)
bed(6, 6, SEA); hit(S(6), heli_ext(D(6), near=[(0, 0.2), (D(6), 0.3)], seed=7), -15)
hit(S(7) + 0.1, whoosh(1.6, False), -9); bed(7, 8, DEEP, 3); hit(C(7, 4.0), rec("sonar_echo", 0, None, -29)); hit(C(7, 5.6), boom(2.6, 40), -14)
hit(S(9) + 0.85, rec("tape_rewind", 20, 2.4, -26, fout=0.1)); hit(S(9) + 3.3, boom(2.6, 50), -14)
for k in range(6): hit(S(9) + 0.95 + k * 0.38, tick(0.1, 1500), -13)
bed(10, 10, SEA, 1); bed(10, 10, WIND, -1); hit(S(10) + 0.2, rec("sub_engine", 6, D(10), -33, hi=900)); bed(11, 11, ROOM); hit(W(11, "ninety-eight"), tick(), -10); hit(W(11, "three"), boom(1.6, 60), -19)
for k in range(3): hit(C(11, 3.65 + k * 0.35), tick(0.12, 1100), -9)
bed(12, 12, DEEP, -3); hit(W(12, "It"), rec("sonar_deep", 0, None, -30)); hit(W(12, "silent"), boom(2.6, 42), -14)
bed(13, 13, STORM, 1); hit(S(13), rec("wind", 40, D(13), -30)); hit(S(13) + 2.4, rec("horn_near", 1.3, 3.0, -34, hi=900, fout=1.6))
bed(14, 14, DEEP, 2); hit(C(14, 2.4), rec("sonar_echo", 0, None, -25)); hit(C(14, 5.2), rec("sonar_deep", 0, None, -30))
bed(15, 15, ROOM); hit(S(15), rec("tape_rewind", 4, D(15), -35)); hit(W(15, "sound"), rec("sonar_deep", 0, 3.0, -28, fout=1.5))
hit(S(16), whoosh(0.6, False), -17); [hit(C(16, q), tick(0.1, 1300), -11) for q in (0.8, 1.3, 1.7, 2.1)]; hit(C(16, 3.8), boom(1.8, 58), -16)
bed(17, 18, DEEP, 2); hit(S(17), rec("sub_engine", 20, D(17), -31, hi=700, fout=2.5)); hit(S(17) + 5.0, rec("metal_creak", 1, 3.0, -36, hi=1500, fout=1.5))
for q in (0.5, 1.5, 2.5, 3.4, 4.2, 5.0): hit(C(18, q) - 0.03, rec("camera_flash", 1.2, 1.2, -25, fin=0.002, fout=0.6)); hit(C(18, q) - 0.02, boom(0.9, 70), -21)
hit(C(18, 4.2), boom(3.0, 40), -11); bed(19, 19, ROOM)
for k in range(10): hit(S(19) + 0.1 + k * 0.37, rec("paper", 0.3 + 0.2 * (k % 5), 0.5, -33, fout=0.2))
for w in ("Part", "nuclear", "machines"): hit(W(20, w), tick(0.12, 1500), -9)
hit(W(20, "nuclear"), boom(2.0, 52), -17); hit(W(21, "Soviets"), tick(), -11); hit(W(21, "Americans"), boom(2.0, 50), -15)
bed(22, 23, DEEP, 3); hit(S(22) + 0.6, whoosh(2.6, True), -13); hit(E_(22) - 0.3, boom(3.0, 38), -12)
for k in range(11): hit(C(24, 2.1 + k * 0.24), boom(0.5, 85 + k * 5), -21)
hit(W(24, "surface"), rec("hull_waves", 8, 2.0, -27, fin=0.4, fout=0.8)); hit(C(25, 2.02), boom(1.6, 62), -12); hit(C(25, 2.82), boom(1.6, 58), -11); hit(C(25, 2.05), rec("metal_creak", 0.4, 1.6, -27, fout=0.8)); bed(26, 26, DEEP, 3); hit(S(26) + 2.0, rec("metal_creak", 3, 3.0, -33, hi=1200, fout=1.5))
bed(27, 27, ROOM, 1); [hit(C(27, 0.5 + k * 0.55), filt(noise(0.22), "bandpass", [2500, 6000]) * np.hanning(_n(0.22)).astype(np.float32) * 0.1, -9) for k in range(8)]
hit(C(28, 0.8), rec("underwater", 6, 2.8, -25, fin=0.3, fout=0.6)); hit(C(28, 3.55), boom(1.2, 64), -13); hit(C(28, 5.0), rec("chain", 4, 2.6, -31, fout=0.5)); hit(C(28, 8.15), boom(1.2, 60), -13)
hit(S(29) + 1.4, rec("chain", 8, max(1, W(29, "Grab") - S(29) - 1.6), -35, fin=0.6, fout=0.4)); hit(C(29, 5.6), rec("door_bang", 0, 1.4, -23, fout=0.8)); hit(C(29, 6.5), whoosh(1.4, True), -14)
hit(W(30, "ten"), tick(0.2, 900), -6); hit(C(31, 3.2), rec("door_bang", 0, 0.45, -17, hi=1400, fout=0.2)); hit(C(31, 3.2), boom(2.4, 46), -11); [hit(C(31, 1.0 + k * 0.13), clicks(0.12, 30, k), -8) for k in range(7)]
hit(C(32, 0.9), whoosh(0.8, True), -18); hit(C(32, 2.0), tick(0.12, 1200), -9); bed(33, 33, SEA, 1); hit(S(33), rec("ship_engine", 6, D(33), -33, hi=500))
bed(34, 35, SEA, -3); bed(34, 35, MACH, 0); hit(C(34, 3.3), rec("chain", 2, 3.2, -28, fin=0.2, fout=0.7)); hit(S(35), rec("underwater", 10, D(35), -27)); hit(C(35, 5.2), rec("door_bang", 0, 1.4, -27, hi=900)); bed(36, 36, WIND, 3); bed(36, 36, SEA, -4)
hit(S(37), rec("ship_engine", 12, D(37), -36)); [hit(S(37) + q, reverb(rec("door_bang", 0, 0.5, -29, fout=0.3), 1.8, 0.4)) for q in (1.1, 4.4, 8.3)]
bed(38, 38, SEA, 2); hit(S(38), rec("ship_engine", 20, D(38), -31, hi=900)); hit(W(38, "The"), rec("horn_near", 1.3, 3.0, -35, hi=1200, fout=1.4)); bed(39, 40, DEEP, 4); hit(S(39), rec("underwater", 14, D(39), -23)); hit(C(40, 0.7), rec("metal_creak", 0, 2.6, -31, hi=1600, fout=1)); hit(C(40, 3.6), rec("chain", 5, 3.0, -31, hi=1800, fout=0.8))
bed(41, 41, SEA, -1); bed(41, 41, WIND, -2); hit(S(41), rec("applause", 14, D(41), -44, hi=2200)); bed(42, 42, ROOM); hit(S(42), filt(clicks(D(42), 24, 9), "bandpass", [900, 4000]), -7)
hit(S(43), engine(D(43), near=[(0, 0.35), (2.6, 1), (D(43), 0.55)], rpm=1700, cyl=12, seed=4), -9); bed(43, 43, SEA, 1); bed(44, 44, DEEP, 4); hit(S(44), rec("ship_engine", 30, D(44), -31, hi=600))
bed(45, 45, WIND, -4); hit(C(45, 2.1), filt(noise(0.5), "highpass", 2500) * np.exp(-np.linspace(0, 9, _n(0.5))).astype(np.float32) * 0.5, -12); hit(C(45, 2.1) + 0.1, rec("applause", 0, 6.0, -24, fin=0.15, fout=2.5))
for q in (-0.25, 0.7, 1.6): hit(max(S(46), C(46, max(0, q)) + 0.25), rec("paper", 0.5, 0.7, -25, fout=0.3)); hit(max(S(46), C(46, max(0, q)) + 0.3), boom(0.6, 80), -19)
[hit(C(47, 1.15 + k * 0.2), tick(0.12, 900 + 70 * k), -10) for k in range(9)]
bed(48, 48, crickets, -27); bed(48, 48, ROOM); hit(S(48) + 0.5, footsteps(4.6, 1.5, "earth"), -13); hit(S(48) + 2.6, rec("metal_creak", 5, 1.8, -31, fout=0.7)); hit(S(49) + 0.3, rec("paper", 0, 3.0, -28)); hit(W(49, "missing"), boom(2.4, 45), -14)
bed(50, 50, ROOM, 1); hit(W(50, "approves"), rec("door_bang", 0, 0.4, -18, hi=1500, fout=0.2)); hit(S(51), jet(D(51), False, near=[(0, 0.3), (1.8, 0.9), (D(51), 0.5)]), -13)
bed(52, 52, SEA, 2); hit(S(52), rec("ship_engine", 4, D(52), -31, hi=600)); hit(W(52, "arrives"), rec("sonar_deep", 0, 2.6, -28, fout=1.2)); bed(53, 53, WIND, 3); hit(S(53) + 0.6, rec("foghorn_far", 0, None, -29, fout=1.5)); bed(54, 54, STORM, 5)
bed(55, 55, MACH, 2); hit(C(55, 0.35), rec("metal_creak", 0, 2.2, -21, fout=0.8)); hit(C(55, 2.4), fade(filt(noise(E_(55) - C(55, 2.4)), "bandpass", [1800, 8000]) * (0.6 + 0.4 * (rng.random(_n(E_(55) - C(55, 2.4))) > 0.4)).astype(np.float32) * 0.12, 0.02, 0.1), -9)
bed(56, 56, SEA, 2); hit(S(56), rec("ship_engine", 9, D(56), -31, hi=600)); hit(S(56) + 0.4, rec("horn_near", 1.3, 3.4, -30, hi=1500, fout=1.5)); hit(S(56) + 1.0, heli_ext(D(56) + D(57) - 1.0, near=[(0, 0.1), (3, 0.5), (D(56) - 1, 0.5), (D(56) + 1.4, 1.0), (D(56) + D(57) - 1, 0.7)], seed=8), -10)
for q in (0.72, 2.02, 3.32, 4.62):
    if C(57, q) < E_(57) - 0.1: hit(C(57, q) - 0.03, rec("camera_flash", 1.2, 0.7, -22, fin=0.002, fout=0.4))
def radio(d, g=1.0): return filt(noise(d, "pink"), "bandpass", [500, 2800]) * (0.10 + 0.05 * np.sin(2 * np.pi * 0.7 * t_axis(d))).astype(np.float32) * g + (np.sin(2 * np.pi * (1100 + 260 * np.sin(2 * np.pi * 0.31 * t_axis(d))) * t_axis(d)) * 0.006 * g).astype(np.float32)
bed(58, 59, ROOM); hit(C(58, 0.8), fade(radio(E_(59) - C(58, 0.8)), 0.03, 0.1), -4); hit(C(58, 0.8), tick(0.08, 1000), -8); hit(S(59) + 0.2, tick(0.08, 700), -10); bed(60, 61, SEA, 1); bed(60, 61, WIND, -2); [hit(q, tick(0.25, 1250), -13) for q in (S(60) + 0.4, S(60) + 1.4, W(60, "A"), W(60, "A") + 1.1)]
hit(S(61), fade(radio(1.0, 0.7), 0.02, 0.05), -8); hit(W(61, "That") - 0.4, rec("horn_near", 1.3, 3.6, -31, hi=1000, fout=2))
bed(62, 62, SEA, 3); hit(S(62), engine(D(62), near=[(0, 0.9), (5, 0.75), (D(62), 0.45)], rpm=520, cyl=6, seed=6), -9); hit(S(62) + 1.0, rec("horn_near", 1.3, 2.4, -29, fout=1)); bed(63, 63, DEEP, 4); hit(S(63), rec("chain", 6, D(63), -32, hi=1500))
bed(64, 64, MACH, 4); hit(W(64, "Lift"), rec("chain", 1, 1.0, -25)); hit(W(64, "turn"), rec("metal_creak", 4, 0.9, -25)); hit(W(64, "lock"), rec("door_bang", 0, 0.7, -18, fout=0.4)); hit(W(64, "lower"), rec("chain", 9, E_(64) - W(64, "lower"), -30, fout=0.8))
bed(65, 65, ROOM, 1); [hit(S(65) + 0.6 + k * 1.9, rec("sonar_deep", 0, 1.8, -31, fout=1.0)) for k in range(4)]; [hit(q, rec("sonar_echo", 0, 2.4, g, fout=1.2)) for q, g in ((W(65, "jumps"), -25), (W(65, "again"), -23), (W(65, "again", 2), -21))]
bed(66, 66, DEEP, 4); hit(W(66, "submarine"), boom(3.2, 40), -9); bed(67, 67, MACH, 2); hit(S(67), footsteps(D(67), 3.4, "earth", 8), -14); bed(68, 70, DEEP, 4); hit(C(68, 4.35), boom(2.8, 44), -7); hit(C(68, 4.35), rec("metal_creak", 1, 2.4, -25, hi=1500, fout=1))
hit(W(69, "push"), rec("metal_creak", 2, 4.5, -25, hi=1100, fout=1)); hit(C(69, 6.0), rec("door_bang", 0, 2.2, -21, hi=900, fout=1.2)); hit(C(69, 6.0), boom(2.6, 48), -11)
hit(S(70) + 0.8, rec("metal_creak", 3, 4.5, -28, hi=900, fout=1)); hit(W(70, "leaves"), boom(3.4, 38), -8); hit(W(70, "leaves"), rec("underwater", 4, 2.8, -20, hi=1200, fin=0.2, fout=1.2))
bed(71, 71, MACH, 6); hit(W(71, "Pumps"), rec("klaxon", 0, 2.6, -29, hi=2200)); hit(W(71, "Seals"), fade(filt(noise(E_(71) - W(71, "Seals")), "bandpass", [1500, 7000]) * 0.09, 0.05, 0.1), 0); bed(72, 72, MACH, 3); [hit(S(72) + q, rec("door_bang", 0, 0.8, -26, fout=0.4)) for q in (0.9, 3.0, 5.1)]; hit(S(72), rec("chain", 3, D(72), -34))
bed(73, 74, DEEP, 4); [hit(W(73, w), rec("sonar_deep", 0, 2.2, -29, fout=1.2)) for w in ("One", "Three", "Six")]; hit(S(74) + 0.3, rec("metal_creak", 1, 3.2, -21, hi=1600, fin=0.3, fout=0.3))
for q in (2.35, 2.9): hit(C(74, q), bolt(0.6), -1); hit(C(74, q), rec("door_bang", 0, 2.4, -14, fin=0.002, fout=1.6)); hit(C(74, q), boom(3.0, 42), -4)
for q in (5.6, 6.1): hit(C(75, q), boom(1.8, 54), -10); hit(C(75, q), rec("door_bang", 0, 1.2, -23, fin=0.002, fout=0.7))
hit(W(75, "brittle"), tick(0.2, 700), -9); bed(76, 77, DEEP, 5); hit(C(76, 0.6), rec("metal_creak", 0, 5.2, -21, hi=1300, fout=1.5)); hit(C(76, 0.8), boom(3.4, 36), -7); hit(S(77), whoosh(3.0, False), -14); hit(W(77, "missile"), boom(3.0, 34), -9)
bed(78, 78, DEEP, 3); hit(W(78, "thirty-eight"), tick(0.12, 1200), -9); bed(79, 79, DEEP, 4); hit(S(79) + 0.2, rec("chain", 7, D(79), -36, hi=1300)); hit(W(79, "And"), engine(4.2, near=[(0, 0.2), (4.2, 0.2)], rpm=520, seed=7), -8)
bed(80, 80, SEA, 3); hit(S(80), engine(D(80), near=[(0, 0.35), (C(80, 6) - S(80), 1), (D(80), 0.35)], rpm=540, seed=8), -11)
for q in (1.9, 4.1, 6.3): hit(C(80, q) - 0.05, rec("horn_near", 1.35, 1.9, -20, fin=0.06, fout=0.7))
bed(81, 81, DEEP, 5); hit(S(81) + 0.4, engine(D(81) - 0.4, near=[(0, 0.2), (D(81) - 0.4, 0.02)], rpm=540, seed=8), -14); bed(82, 82, SEA, 0); bed(82, 82, MACH, 1); hit(C(82, 3.2), rec("chain", 2, 2.2, -28)); hit(C(82, 4.7), rec("door_bang", 0, 1.6, -21, hi=900))
bed(83, 83, ROOM, 1); hit(S(83), fade(filt(noise(D(83), "pink"), "bandpass", [400, 3000]) * 0.03, 0.05, 0.1), 0)
def geiger(d, r): return norm(stereo(filt(np.where(np.random.default_rng(4).random(_n(d)) < r / SR, 1.0, 0.0).astype(np.float32), "bandpass", [1200, 6000]), 0.2), 0.35)
bed(84, 85, lambda d: reverb(room_tone(d), 2.0, 0.5) * 0.2, 2); hit(S(84), geiger(D(84), 9), -13); hit(W(84, "traces"), geiger(E_(84) - W(84, "traces"), 34), -11); hit(S(85), geiger(D(85), 14), -15); hit(S(84) + 0.9, reverb(rec("metal_creak", 6, 2.0, -31, fout=0.8), 2.2, 0.5)); hit(W(85, "nuclear"), boom(2.4, 44), -14)
bed(86, 86, ROOM); [hit(C(86, 0.5 + k * 0.21), filt(noise(0.12), "bandpass", [1500, 5000]) * np.hanning(_n(0.12)).astype(np.float32) * 0.14, -6) for k in range(12) if C(86, 0.5 + k * 0.21) < E_(86) - 0.1]
bed(87, 87, lambda d: reverb(room_tone(d), 2.5, 0.6) * 0.14); bed(88, 90, SEA, 2); bed(88, 90, WIND, 2); hit(C(89, 0.3), rec("chain", 10, 3.4, -35, fout=1)); hit(C(89, 5.0), rec("hull_waves", 30, 1.8, -23, fin=0.05, fout=1.0)); hit(S(90), filt(clicks(D(90), 22, 11), "bandpass", [900, 4000]), -8)
hit(S(91) + 0.2, whoosh(1.4, True), -16); hit(W(91, "back"), tick(), -10); bed(92, 92, ROOM, 1); hit(S(92) + 0.4, rec("paper", 0, 3.0, -31)); hit(S(92) + 1.0, footsteps(3.0, 1.0, "earth", 4), -16)
hit(S(93), rec("typewriter", 1, D(93), -24, fin=0.02, fout=0.1)); hit(S(93), rec("typewriter", 9, D(93), -31, fin=0.02, fout=0.1)); bed(94, 94, ROOM, 1)
[hit(S(94) + 0.05 + q, fade((np.sin(2 * np.pi * 440 * t_axis(0.7)) + np.sin(2 * np.pi * 480 * t_axis(0.7))).astype(np.float32) * 0.03, 0.01, 0.02), -4) for q in (0.0, 5.0)]
bed(95, 95, ROOM); hit(C(95, 0.9), tick(0.2, 700), -5); hit(C(95, 0.9) + 0.1, fade(radio(E_(95) - C(95, 0.9) - 0.1, 0.5), 0.3, 0.1), -9)
bed(96, 96, SEA, 2); hit(S(96), rec("ship_engine", 14, D(96), -31, hi=600)); hit(C(96, 3.6), boom(2.4, 46), -9); hit(C(96, 3.6), rec("door_bang", 0, 0.5, -19, hi=1500, fout=0.3))
bed(97, 97, ROOM, 1)
for a, b, n in ((0.3, 0.9, 9), (1.7, 2.1, 3), (3.9, 4.2, 2), (6.7, 8.5, 22), (8.9, 9.7, 8)):
    for k in range(n): hit(C(97, a + (b - a) * k / n), rec("typewriter", 1.0 + (k * 0.37) % 6, 0.12, -19, fin=0.003, fout=0.05))
for w in ("yes", "no"): hit(W(97, w) + 0.55, filt(noise(0.2), "bandpass", [1500, 5000]) * np.hanning(_n(0.2)).astype(np.float32) * 0.2, -6)
bed(98, 98, ROOM)
for k in range(22):
    if C(98, k * 0.21 - 0.38) if k > 1 else True: hit(C(98, max(0, k * 0.21 - 0.38)), rec("paper", 0.3 + 0.17 * (k % 7), 0.4, -31, fout=0.2))
hit(C(98, 4.3), boom(2.6, 46), -9); bed(99, 99, lambda d: reverb(room_tone(d), 2.5, 0.6) * 0.18); hit(W(100, "piece"), tick(), -10); hit(W(100, "missile"), boom(2.8, 38), -12); hit(W(100, "missile"), rec("metal_creak", 1, 2.0, -32, hi=1200, fout=1))
bed(101, 101, ROOM, 1); hit(C(101, 1.35), boom(1.6, 58), -13); hit(C(101, 4.75), boom(1.6, 52), -13); [hit(C(101, 7.4 + k * 0.32), rec("paper", 0.4 + 0.2 * (k % 5), 0.3, -34, fout=0.15)) for k in range(12)]
bed(102, 102, lambda d: rec("wind", 60, d, -36, hi=1500)); bed(102, 102, ROOM); [hit(S(102) + 0.3 + k, tick(0.05, 2300), -23) for k in range(int(D(102)))]
hit(S(103), jet(D(103), False, near=[(0, 0.3), (3, 0.8), (D(103), 0.6)]), -14); bed(103, 103, WIND, 2); bed(104, 104, ROOM, 1); hit(C(104, 0.5), filt(noise(1.2), "bandpass", [300, 1800]) * np.hanning(_n(1.2)).astype(np.float32) * 0.07, 0); bed(105, 105, ROOM); hit(S(105), filt(clicks(D(105), 26, 12), "bandpass", [900, 4000]), -7); hit(S(105), rec("wind", 20, D(105), -38, lo=400, hi=2500))
bed(106, 106, lambda d: fade(rec("wind", 10, d, -31), 0.3, 2.2), 1); bed(106, 106, lambda d: fade(rec("hull_waves", 40, d, -34), 0.3, 2.2), 2)

# ================================================================ music: D minor. A chord a shot, a pulse when the plan is moving,
# nothing at all in the places where the story holds its breath
mu = Track(T)
def chords(a, b, prog, gain=-13, bright=0.14, line=None, lg=-21):
    for k, i in enumerate(range(a, b + 1)):
        d = D(i) + 0.9; mu.add(pad(prog[k % len(prog)], d, bright=bright, attack=min(0.9, d / 3), release=0.9), S(i), gain)
    if line: d = E_(b) - S(a); n = len(line); mu.add(strings([(d * k / n, x) for k, x in enumerate(line)], d, attack=min(2.5, d / 3), release=min(1.5, d / 4)), S(a), lg)
def run(a, b, notes, bpm=88, div=2, gain=-16, bright=0.25, until=None):
    for k, i in enumerate(range(a, b + 1)): mu.add(fade(pulse(notes[k % len(notes)], D(i) if until is None or i < b else until - S(i), bpm=bpm, div=div, bright=bright), 0.02, 0.1), S(i), gain)
def rise(t, d=2.4, gain=-15, f=95): mu.add(riser(d, f), t - d, gain)
Dm, Bb, Gm, F, C_, Am, Asus = ["D2", "A2", "F3"], ["Bb1", "F2", "D3"], ["G1", "D2", "Bb2"], ["F1", "C2", "A2"], ["C2", "G2", "E3"], ["A1", "E2", "C3"], ["A1", "E2", "D3"]

mu.add(fade(pad(["D1", "A1", "D2"], 4.4, bright=0.1, attack=1.0, release=1.2), 0.01, 1.0), 0, -12)
rise(pas, 2.6, -17); mu.add(pad(["D1", "A1", "D2"], E_(2) - pas + 0.6, bright=0.2, attack=0.05, release=0.7), pas, -11); chords(3, 6, [Dm, Bb, Gm, Asus], line=["A3", "F3", "G3", "E3"]); run(3, 6, ["D2", "Bb1", "G1", "A1"], 92, 2, -15)
mu.add(swell(["D1", "A1", "F2", "E3"], D(7) + D(8) - 0.35, peak_at=D(7) + D(8) - 0.42), S(7), -11)        # cut dead with the picture
chords(10, 11, [Dm, F], line=["A3", "C4"]); mu.add(fade(pad(Bb, W(12, "It") - S(12), bright=0.12, attack=0.5, release=0.3), 0.01, 0.4), S(12), -14); mu.add(pad(["D1", "D2"], E_(12) - W(12, "In"), bright=0.05, attack=1.5, release=0.8), W(12, "In"), -15)
chords(13, 13, [Gm]); run(14, 16, ["D2", "F2", "Bb1"], 84, 2, -18, 0.18); chords(14, 16, [Dm, F, Bb], line=["A3", "C4", "D4"]); chords(17, 17, [["D1", "A1", "E2"]], -12); rise(C(18, 4.2), 2.8, -15); mu.add(pad(["Bb1", "F2", "D3", "A3"], E_(19) - C(18, 4.2) + 0.5, bright=0.18, attack=0.05, release=1.0), C(18, 4.2), -13)
run(20, 21, ["D2", "Bb1"], 88, 2, -17); chords(20, 21, [Dm, Bb], line=["F4", "E4"]); mu.add(swell(["D1", "A1", "F2"], D(22), peak_at=D(22) - 0.3), S(22), -13)
chords(23, 26, [["D1", "A1", "F2"], ["Bb1", "F2", "D3"], Gm, Asus], -13, 0.1, ["D4", "C4", "Bb3", "A3"]); run(27, 30, ["D2", "D2", "F2", "A1"], 92, 2, -16); chords(27, 30, [Dm, Gm, F, Asus]); rise(C(31, 3.2), 2.4, -15); chords(31, 31, [Bb], -12, 0.2)
run(32, 37, ["D2", "Bb1", "F2", "C2", "A1", "D2"], 96, 2, -16, 0.3); chords(32, 36, [Dm, Bb, F, C_, Asus], -13, 0.18, ["A3", "D4", "C4", "E4", "E4"]); chords(37, 37, [Dm], -12, 0.22)
run(38, 40, ["G1", "Bb1", "D2"], 88, 2, -17, 0.22); chords(38, 40, [Gm, Bb, Dm], line=["Bb3", "D4", "F4"]); chords(41, 41, [Asus], -14); run(42, 46, ["F2", "Bb1", "C2", "F2", "D2"], 104, 2, -17, 0.35); chords(42, 46, [F, Bb, C_, F, Bb], -14, 0.24)
run(47, 47, ["D2"], 96, 2, -16); chords(47, 47, [Bb], -13, 0.2, ["D4", "F4"]); run(48, 48, ["D2"], 72, 1, -14, 0.12); chords(48, 49, [["D2", "Ab2", "F3"], ["D2", "A2", "Eb3"]], -14, 0.1, ["Ab3", "A3"])
chords(50, 52, [Dm, F, Bb], line=["A3", "C4", "D4"]); run(50, 52, ["D2", "F2", "Bb1"], 80, 2, -18, 0.18); chords(53, 55, [Gm, ["G1", "D2", "Ab2"], Asus], -14, 0.12); rise(S(56), 2.2, -15)
run(56, 57, ["D2", "D2"], 100, 2, -14, 0.3); chords(56, 57, [Dm, Bb], -13); mu.add(strings([(0, "E4"), (S(60) - S(58), "F4"), (S(61) - S(58), "D4")], E_(61) - S(58), attack=2, release=2.5), S(58), -19); chords(58, 61, [["D1", "A1", "E2"], ["D1", "A1", "F2"], ["Bb1", "F2"], ["D2", "A2", "F3"]], -15, 0.08)
run(62, 65, ["D2", "G1", "D2", "A1"], 100, 2, -15, 0.3, until=W(65, "Then")); chords(62, 64, [Dm, Gm, Dm], -13, 0.16, ["F4", "G4", "A4"]); mu.add(swell(["D2", "A2", "E3", "Bb3"], W(66, "submarine") - W(65, "Then")), W(65, "Then"), -14)
chords(66, 69, [["D1", "A1", "F2", "D3"], Bb, Gm, Asus], -12, 0.16, ["D4", "D4", "F4", "E4"]); run(67, 69, ["Bb1", "G1", "A1"], 88, 2, -17, 0.22); rise(W(70, "leaves"), 3.2, -14); mu.add(pad(["D2", "A2", "F3", "D4"], E_(70) - W(70, "leaves") + 0.6, bright=0.26, attack=0.05, release=0.8), W(70, "leaves"), -11)
run(71, 73, ["G1", "Bb1", "F2"], 96, 2, -16, 0.28); chords(71, 73, [Gm, Bb, F], -13, 0.24, ["D4", "F4", "A4"]); mu.add(strings([(0, "A4")], C(74, 2.35) - S(74), attack=0.5, release=0.05), S(74), -17)   # then nothing but the steel
mu.add(pad(["D1", "Ab1"], E_(75) - S(75) - 1.0, bright=0.04, attack=2.5, release=1.0), S(75) + 1.0, -14); chords(76, 77, [["D1", "A1", "Eb2"], ["Bb0", "F1", "D2"]], -11, 0.12); mu.add(strings([(0, "Eb4"), (D(76), "D4")], D(76) + D(77), attack=1.0, release=2.5), S(76), -19)
chords(78, 81, [["D1", "A1", "F2"], Gm, Dm, Bb], -14, 0.12); run(79, 80, ["D2", "D2"], 84, 2, -17, 0.2, until=C(80, 1.6)); mu.add(strings([(0, "F4"), (D(79), "E4")], C(80, 6.4) - S(79), attack=2, release=2), S(79), -20); chords(82, 83, [F, C_], -13, 0.2); chords(84, 86, [["D2", "Ab2", "F3"], Gm, Asus], -14, 0.1)
chords(88, 90, [["D2", "A2", "D3", "F3"], ["Bb1", "F2", "D3"], ["G1", "D2", "Bb2", "G3"]], -12, 0.2, ["D4", "A4", "G4", "F4", "D4", "D4"], -19)
run(91, 96, ["D2", "D2", "F2", "Bb1", "G1", "A1"], 100, 2, -16, 0.28); chords(91, 96, [Dm, Dm, F, Bb, Gm, Asus], -14, 0.17); run(97, 97, ["D2"], 76, 1, -15, 0.2); chords(97, 98, [["D2", "A2", "E3"], Bb], -15, 0.12)
chords(100, 101, [["D1", "A1", "F2"], ["D2", "A2", "E3"]], -14, 0.12); mu.add(strings([(0, "A3"), (5, "C4"), (10, "B3")], D(101), attack=2, release=2), S(101), -21)
chords(102, 105, [["G1", "D2", "Bb2"], ["Bb1", "F2", "D3"], ["F1", "C2", "A2", "F3"], ["D2", "A2", "D3", "F3"]], -13, 0.17, ["Bb3", "D4", "F4", "E4", "D4"], -20)

# ================================================================ mix: voice on top, music and effects step back while it speaks
def load(p):
    return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-af", "highpass=70,acompressor=threshold=-21dB:ratio=2.5:attack=8:release=160,equalizer=f=3200:t=q:w=1:g=1.5", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32)
vo = load(A("voiceover.wav")); n = len(fx.a); vo = np.pad(vo, (0, max(0, n - len(vo))))[:n]
h = 441; L = n // h; r = np.sqrt((vo[: L * h].reshape(L, h) ** 2).mean(1)); act = r > 0.006; vo = vo * (10 ** (-19 / 20) / np.sqrt((vo[: L * h].reshape(L, h)[act] ** 2).mean()))
g = np.zeros(L); k = 0.0
hold = np.convolve(act.astype(float), np.ones(30), "same") > 0
for i in range(L): k += ((1.0 if hold[min(L - 1, i + 8)] else 0.0) - k) * (0.10 if hold[min(L - 1, i + 8)] else 0.022); g[i] = k
g = np.interp(np.arange(n), np.arange(L) * h, g).astype(np.float32)[:, None]
music = mu.a * 10 ** (-g * 6 / 20) * 10 ** (1.5 / 20); eff = fx.a * 10 ** (-g * 5 / 20)
mu.write(A("music.wav")); fx.write(A("fx.wav"))
mix = music + eff + np.stack([vo, vo], 1); m = np.abs(mix); lim = np.where(m > 0.7, 0.7 + 0.28 * np.tanh((m - 0.7) / 0.28), m) * np.sign(mix)   # gentle ceiling
raw = lim.astype(np.float32).tobytes(); F_ = ["-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-"]
j = subprocess.run(["ffmpeg", "-hide_banner", *F_, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], input=raw, capture_output=True).stderr.decode(); j = json.loads(j[j.rindex("{"):])
gain = -14 - float(j["input_i"]); print({k: j[k] for k in ("input_i", "input_tp", "input_lra")}, f"gain {gain:.1f} dB")
subprocess.run(["ffmpeg", "-v", "error", "-y", *F_, "-af", f"volume={gain:.2f}dB,aresample=192000,alimiter=limit=0.80:attack=2:release=60:level=false,aresample=48000", "-c:a", "pcm_s16le", A("soundtrack.wav")], input=raw, check=True)
def db(x, a, b): return 20 * np.log10(np.sqrt((x[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
print("shot  voice music   fx"); print(" ".join(f"{i}:{db(vo, S(i), E_(i)):.0f}/{db(music, S(i), E_(i)):.0f}/{db(eff, S(i), E_(i)):.0f}" for i in TM))
