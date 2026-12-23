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

WIND = lambda d: rec("wind", 3, d, -33); CRICK = lambda d: rec("crickets", 5, d, -37); DOGS = lambda d: rec("dog_far", 4, d, -35); SEA = lambda d: rec("hull_waves", 5, d, -31)
ROOM = lambda d: room_tone(d) * 0.18; HALL = lambda d: reverb(room_tone(d), 2.4, 0.5) * 0.18; HOVER = lambda d: rec("heli_hover", 6, d, -27); CABIN = lambda d: rec("heli_int", 6, d, -27); FIRE = lambda d: rec("fire", 5, d, -33)
def heli(i, a=0.0, b=None, near=((0, 1),), gain=-10, seed=1, j=None):
    """rotor blades made in code, from second a of shot i to the end of shot j"""
    d = E_(j or i) - S(i) - a if b is None else b; hit(S(i) + a, fade(heli_ext(d, near=list(near), seed=seed), 0.15, 0.2), gain)
def radio(d, g=1.0): return filt(noise(d, "pink"), "bandpass", [500, 2800]) * (0.10 + 0.05 * np.sin(2 * np.pi * 0.7 * t_axis(d))).astype(np.float32) * g
def beep(f=880, d=0.09, g=0.05): return fade(np.sin(2 * np.pi * f * t_axis(d)).astype(np.float32) * g, 0.005, 0.02)
def slam(t, gain=-10): hit(t, boom(2.2, 48), gain); hit(t, rec("door_bang", 0, 0.5, -20, hi=1500, fout=0.3), gain + 8)
def stamp(t, f=1100, gain=-10): hit(t, tick(0.12, f), gain)
def night(i, j=None, g=0): bed(i, j or i, CRICK, g); bed(i, j or i, WIND, g - 7)
def nvg(d): t = t_axis(d); return (np.sin(2 * np.pi * 118 * t) * 0.012 + np.sin(2 * np.pi * 3900 * t) * 0.0016).astype(np.float32)
def rubble(t, d=2.2, g=-22): hit(t, rec("collapse", 0, None, g, fout=0.8))

hit(0.35, boom(3.2, 44), -13); hit(0.5, heli_ext(3.2, near=[(0, 0.05), (3.2, 0.12)], seed=2), -14)
# ---- the hook: a sleeping town, a man typing, and something in the sky
bed(2, 2, CRICK, 4); bed(2, 2, DOGS, 3); bed(2, 2, WIND, -4); heli(2, 4.2, near=[(0, 0.0), (3.0, 0.10), (D(2) - 4.2, 0.24)], gain=-14, seed=3)
bed(3, 5, ROOM); bed(3, 5, CRICK, -9); heli(3, near=[(0, 0.2), (D(3) + 4, 0.3), (D(3) + D(4), 0.6), (D(3) + D(4) + D(5), 0.8)], gain=-15, seed=4, j=5)
hit(S(3) + 0.3, rec("typing", 2, D(3) - 0.6, -31)); hit(S(4) + 0.2, rec("typing", 6, D(4) - 0.6, -29, fout=0.5)); hit(C(5, 0.5), rec("paper", 0, 0.7, -36))
mid = S(6) + D(6) * 0.45; hit(mid - 5.0, fade(rec("heli_pass", 19.5, 9.0, -23, fin=1.0, fout=2.0), 1.0, 1.5), 1)
heli(6, near=[(0, 0.5), (D(6) * 0.45, 1.0), (D(6), 0.6)], gain=-7, seed=5); heli(7, near=[(0, 0.5), (D(7), 0.9)], gain=-9, seed=6)
bed(6, 7, WIND, 0); [hit(C(7, q), beep(1200), -4) for q in (0.95, 1.35, 1.75)]; hit(C(7, 2.3), boom(2.0, 50), -13)
bed(8, 8, CABIN, 2); heli(8, near=[(0, 0.6), (D(8), 0.6)], gain=-14, seed=7); hit(E_(8) - 0.05, boom(3.0, 38), -10)
hit(S(9) + 1.0, whoosh(max(1.0, D(9) - 1.6), False), -13); hit(E_(9) - 0.5, boom(2.6, 50), -14)
for k in range(10): hit(S(9) + 1.0 + k * (D(9) - 1.9) / 10, rec("paper", 0.3 + 0.2 * (k % 5), 0.4, -30, fout=0.2))
# ---- 2001 to 2010
bed(10, 10, lambda d: rec("wind", 40, d, -36, hi=1200)); bed(10, 10, FIRE, -5); hit(W(10, "three"), boom(3.0, 40), -15)
bed(11, 11, WIND, 5); hit(S(11) + 1.0, rec("bomb_low", 0, 4.0, -36, hi=500, fout=1.5)); bed(12, 12, WIND, 2); hit(S(12), jet(D(12), False, near=[(0, 0.4), (2, 0.8), (D(12), 0.4)]), -17)
for k, (q, g) in enumerate(((0.9, -22), (1.9, -20), (2.6, -24), (3.4, -20), (4.2, -25))): hit(S(12) + q, rec(("bomb_low", "blast")[k % 2], 0, 4.5, g, hi=900 - 100 * k, fout=2.5)); hit(S(12) + q, boom(2.6, 40 + 3 * k), g + 8)
bed(13, 13, WIND, 2); bed(13, 13, lambda d: rec("flapping", 1, d, -39)); hit(S(13) + 0.2, fade(radio(D(13) - 0.3, 0.6), 0.05, 0.1), -7); hit(S(13) + 2.0, rec("bomb_low", 0, 3.0, -36, hi=400, fout=1.5))
hit(S(14), whoosh(0.8, False), -18); [stamp(C(14, q), 1200) for q in (1.2, 1.6)]; slam(C(14, 4.4), -12); bed(15, 15, WIND, 7)
bed(16, 16, ROOM); [stamp(C(16, 0.42 * (k + 1)), 1000 + 60 * k, -11) for k in range(9) if 0.42 * (k + 1) < 6.5]; bed(17, 17, ROOM); bed(17, 17, lambda d: rec("fire", 20, d, -42))
for q in (0.72, 2.52): slam(C(17, q), -15)
bed(18, 18, lambda d: rec("market", 8, d, -31)); bed(18, 18, lambda d: rec("murmur", 3, d, -35)); hit(C(18, 3.6), rec("paper", 0.3, 0.6, -25, fout=0.3)); hit(C(18, 3.6), boom(1.8, 58), -15)
bed(19, 19, ROOM); hit(S(19) + 0.2, rec("paper", 0, 1.6, -27, fout=0.4)); hit(C(19, 3.2), filt(noise(0.5), "bandpass", [1500, 5000]) * np.hanning(_n(0.5)).astype(np.float32) * 0.14, -6)
bed(20, 20, HALL, 4); hit(S(20) + 0.1, reverb(footsteps(D(20) - 0.3, 1.7, "gravel", 5), 2.2, 0.5), -17); hit(S(20) + 3.4, reverb(rec("door_bang", 0, 1.2, -31, hi=900, fout=0.6), 2.6, 0.6)); hit(S(20), filt(noise(D(20)), "bandpass", [100, 130]) * 0.02, 0)
bed(21, 21, HALL, 2); hit(C(21, 0.9), rec("paper", 0.4, 0.9, -28, fout=0.3)); hit(C(21, 3.4), boom(1.8, 54), -17)
bed(22, 22, ROOM, 2); hit(S(22), filt(clicks(D(22), 14, 9), "bandpass", [900, 4000]), -12); [hit(C(22, 3.3) + 0.22 * k, beep(1400, 0.1), -1) for k in range(3)]; hit(C(22, 3.3), boom(2.6, 46), -11); hit(C(22, 3.35), fade(radio(E_(22) - C(22, 3.35), 0.7), 0.05, 0.1), -7)
bed(23, 23, lambda d: rec("market", 30, d, -29)); hit(S(23), engine(D(23), near=[(0, 0.3), (D(23) * 0.6, 0.6), (D(23), 0.9)], rpm=900, cyl=4, seed=4), -15); hit(C(23, 4.7), boom(2.0, 52), -15)
bed(24, 24, lambda d: rec("dirt_road", 6, d, -29)); [hit(C(24, q), beep(1300), -4) for q in (1.2, 1.42, 1.64)]; hit(S(25), whoosh(1.4, True), -16); hit(C(25, 4.0), boom(2.6, 46), -11)
bed(26, 26, lambda d: fade(rec("dirt_road", 14, d, -30), 0.1, min(2.5, d / 2))); bed(26, 26, WIND, 2); hit(W(26, "house") - 0.1, boom(3.2, 38), -11)
# ---- Part 2: the house and the Pacer
bed(27, 27, WIND, 1); hit(C(27, 0.75), clicks(0.8, 14, 3), -8); slam(C(27, 2.2), -12); bed(28, 28, WIND, 0); hit(S(28), footsteps(D(28), 1.7, "gravel", 7), -18); hit(C(28, 1.3), whoosh(0.9, True), -17); stamp(C(28, 2.2), 900, -7)
bed(29, 29, WIND, 1); [hit(C(29, 0.4 + 0.08 * k), beep(300 + 40 * k, 0.05, 0.03), -6) for k in range(5)]; [slam(C(29, q), -15) for q in (1.85, 2.02)]
bed(30, 30, FIRE, 6); bed(30, 30, WIND, -2); hit(C(30, 0.7), rec("paper", 0.2, 1.0, -27, fout=0.4)); hit(C(30, 2.4), filt(noise(1.2), "bandpass", [300, 2400]) * np.hanning(_n(1.2)).astype(np.float32) * 0.12, -4); bed(31, 31, WIND, 1); bed(31, 31, lambda d: rec("birds_morning", 2, d, -40)); stamp(C(31, 4.42), 900, -7)
bed(32, 32, lambda d: rec("march", 4, d, -26)); bed(32, 32, WIND, -3); [hit(C(32, q), beep(1100), -5) for q in (2.22, 2.44, 2.66)]
bed(33, 33, ROOM); bed(33, 33, lambda d: rec("murmur", 12, d, -43, hi=1500)); hit(C(33, 0.7), rec("paper", 0.6, 0.6, -36)); [hit(C(33, q), beep(1100), -7) for q in (2.22, 2.44, 2.66)]
bed(34, 34, WIND, 0); bed(34, 34, lambda d: rec("flapping", 0.5, d, -33)); bed(34, 34, lambda d: rec("birds_morning", 6, d, -39)); [stamp(C(34, q), 1000, -7) for q in (0.7, 2.2)]; slam(C(34, 4.3), -11)
bed(35, 35, lambda d: rec("wind", 60, d, -36)); hit(S(35), footsteps(D(35), 1.6, "gravel", 9), -19); hit(S(35), rec("heli_int", 20, D(35), -47, hi=400)); bed(36, 36, WIND, 0); bed(36, 36, lambda d: rec("birds_morning", 10, d, -39)); hit(S(36), footsteps(D(36), 1.6, "gravel", 10), -15)
bed(37, 37, lambda d: rec("wind", 70, d, -36)); hit(C(37, 2.1), whoosh(0.8, True), -18); stamp(C(37, 2.95), 900, -7); hit(W(37, "photograph"), rec("camera_flash", 1.2, 0.9, -26, fin=0.002, fout=0.5)); hit(W(37, "photograph") + 0.8, rec("camera_flash", 1.2, 0.9, -29, fin=0.002, fout=0.5))
bed(38, 38, lambda d: rec("birds_morning", 1, d, -35)); bed(38, 38, WIND, -3); hit(S(38), footsteps(max(1, C(38, 3.0) - S(38)), 1.8, "gravel", 11), -16); [hit(C(38, 3.2) + 0.3 * k, rec("door_bang", 0, 0.25, -27, fout=0.1)) for k in range(3)]; hit(C(38, 3.7), rec("gate_open", 0, 1.4, -27, fout=0.5)); hit(C(38, 6.7), rec("door_bang", 0, 1.0, -17, fout=0.6)); hit(C(38, 6.7), boom(1.8, 56), -14)
bed(39, 39, lambda d: rec("wind", 80, d, -38)); hit(C(39, 1.5), boom(3.0, 40), -13)
bed(40, 43, ROOM, 1); hit(C(40, 0.8), rec("paper", 0, 1.4, -31, fout=0.4)); [hit(C(41, 1.4 + 0.085 * k), tick(0.05, 1900 - 20 * k), -17) for k in range(32)]; stamp(C(41, 4.2), 900, -6); stamp(C(41, 5.0), 800, -6)
b = C(41, 6.6); hit(b - 0.9, whoosh(0.9, False), -14); hit(b, rec("blast", 0, 5.0, -19, fin=0.002, fout=2.5)); hit(b, boom(3.6, 36), -5); hit(b + 1.2, rec("collapse", 0, None, -29, fout=1.0))
b = C(42, 3.3); hit(S(42), filt(noise(b - S(42), "pink"), "bandpass", [120, 300]) * 0.12, -9); hit(C(42, 2.5), whoosh(max(0.4, b - C(42, 2.5)), True), -12); hit(b, rec("blast", 0, 3.5, -21, fin=0.002, fout=2.0)); hit(b, boom(2.4, 46), -11); stamp(C(42, 4.1), 800, -7)
[hit(C(43, 0.4 + 0.1 * k), tick(0.06, 1300), -11) for k in range(12)]
bed(44, 46, ROOM, 1)
for q in (0.3, 0.8, 1.6, 3.2, 4.5): hit(C(44, q), fade(filt(noise(0.6), "bandpass", [2500, 6000]) * (0.05 + 0.05 * np.sin(np.linspace(0, 18, _n(0.6)))).astype(np.float32), 0.03, 0.1), -4)
[stamp(C(44, q), 1000, -9) for q in (2.0, 3.4, 4.7)]; [hit(C(46, 0.4 + 0.09 * k), filt(noise(0.08), "bandpass", [1800, 5000]) * np.hanning(_n(0.08)).astype(np.float32) * 0.16, -5) for k in range(21)]; hit(C(46, 2.7), boom(1.6, 56), -13)
bed(47, 47, ROOM); bed(47, 47, lambda d: rec("birds_morning", 12, d, -43)); [hit(C(47, q), rec("phone_buzz", 0.45, 0.65, -25, fout=0.1)) for q in (1.25, 2.5, 3.75)]
bed(48, 48, HALL, 2); bed(48, 48, lambda d: rec("murmur", 6, d, -42, hi=1800)); hit(S(48), footsteps(max(0.8, C(48, 3.9) - S(48)), 1.9, "gravel", 12), -18); hit(C(48, 4.4), rec("camera_flash", 1.2, 0.3, -27, fin=0.002, fout=0.1)); slam(C(48, 5.4), -9)
bed(49, 49, WIND, 0); hit(S(49), rec("heli_hover", 10, D(49), -25)); hit(S(50), rec("heli_hover", 20, C(50, 4.0) - S(50), -25, fout=0.06)); bed(50, 50, WIND, 0); stamp(C(50, 0.9), 1000, -7); slam(C(50, 4.02), -8); stamp(C(50, 4.45), 800, -6)
# ---- Part 3: the raid
bed(51, 51, CRICK, 2); bed(51, 51, WIND, -2); hit(S(52), rec("heli_hover", 24, D(52), -26)); hit(C(52, 2.2), riser(max(1, E_(52) - C(52, 2.2)), 70), -20); bed(53, 53, ROOM)
hit(C(53, 0.55), filt(noise(0.5), "bandpass", [1500, 5000]) * np.hanning(_n(0.5)).astype(np.float32) * 0.14, -5); [stamp(C(53, 2.0 + 0.5 * k), 900, -8) for k in (1, 2, 3)]; slam(C(53, 4.3), -11)
bed(54, 57, ROOM, 1); hit(S(54) + 0.3, rec("murmur", 9, D(54), -42, hi=1600)); hit(C(55, 2.4), whoosh(max(0.6, C(55, 3.6) - C(55, 2.4)), False), -14); stamp(C(55, 3.65), 800, -5); hit(S(56) + 0.05, boom(2.6, 42), -11); hit(C(57, 2.3), boom(2.4, 50), -14)
bed(58, 58, CRICK, -4); heli(58, near=[(0, 0.5), (C(58, 1.5) - S(58), 0.95), (D(58), 0.6)], gain=-8, seed=8); hit(S(58), rec("heli_hover", 2, D(58), -27))
heli(59, near=[(0, 0.8), (max(0.2, C(59, 1.2) - S(59)), 0.8), (max(0.6, C(59, 2.6) - S(59)), 0.25), (D(59), 0.25)], gain=-9, seed=9); [hit(C(59, 3.0) + 0.7 * k, reverb(beep(740, 0.12, 0.05), 1.6, 0.5), -3) for k in range(4) if C(59, 3.0) + 0.7 * k < E_(59) - 0.3]
bed(60, 60, CABIN, 3); heli(60, near=[(0, 0.6), (D(60), 0.6)], gain=-14, seed=7)
for k in range(9): hit(W(60, "dog") - 0.3 + 0.31 * k, filt(noise(0.17), "bandpass", [700, 3200]) * np.hanning(_n(0.17)).astype(np.float32) * 0.2, -11)
heli(61, near=[(0, 0.2), (D(61) * 0.5, 0.9), (D(61), 0.45)], gain=-8, seed=10); hit(S(61) + D(61) * 0.5 - 4.6, fade(rec("heli_pass", 20.0, 7.6, -25), 2.0, 1.5)); bed(61, 61, WIND, 1)
heli(62, near=[(0, 0.35), (D(62), 0.35)], gain=-15, seed=11); hit(C(62, 4.4), boom(2.4, 46), -13); hit(S(62), whoosh(1.4, True), -17)
bed(63, 63, ROOM, 1); hit(S(63), rec("heli_hover", 8, D(63), -44, hi=900)); hit(S(63), fade(radio(D(63), 0.4), 0.3, 0.2), -11)
hit(S(64), rec("heli_hover", 4, D(64), -23)); heli(64, near=[(0, 0.4), (max(1, C(64, 3) - S(64)), 1), (D(64), 1)], gain=-9, seed=12); hit(C(64, 3.2), rec("zipper", 0.5, 1.2, -29)); [hit(q, beep(620, 0.16, 0.07), 0) for q in np.arange(C(64, 6.0), E_(64) - 0.2, 0.42)]
hit(S(65), rec("heli_hover", 14, C(65, 4.6) - S(65), -31, fout=0.05)); hit(C(65, 4.6), rec("heli_hover", 14, E_(65) - C(65, 4.6), -25)); hit(S(65), rec("wind", 20, C(65, 4.6) - S(65), -28)); stamp(C(65, 0.7), 1000, -8); slam(C(65, 4.62), -10); hit(C(65, 4.6), filt(noise(E_(65) - C(65, 4.6), "pink"), "lowpass", 260) * 0.35, -9)
hit(S(66), rec("heli_hover", 30, D(66), -22)); hit(S(66), riser(D(66), 60), -15); hit(S(66), rec("metal_creak", 1, 3.5, -31, hi=1500, fout=1)); [hit(q, beep(620, 0.16, 0.07), 1) for q in np.arange(S(66) + 0.2, C(67, 1.7) - 0.1, 0.36)]
b = C(67, 1.7); hit(S(67), rec("heli_hover", 34, b - S(67) + 0.1, -21, fout=0.1)); hit(b, rec("blast", 0, 3.0, -20, fin=0.002, fout=1.8, hi=2500)); hit(b, boom(3.4, 38), -4); hit(b + 0.02, rec("door_bang", 0, 2.0, -15, fout=1.0)); hit(b + 0.05, rec("metal_creak", 0, 4.5, -19, fout=1.5))
b = C(67, 3.1); hit(b, boom(3.0, 42), -7); hit(b, rec("collapse", 0, None, -20, fin=0.01, fout=1)); d = E_(67) - b; tt = t_axis(d); hit(b, fade((np.sin(2 * np.pi * (340 * tt - 28 * tt ** 2)) * np.exp(-tt * 0.5)).astype(np.float32) * 0.035, 0.1, 0.4), -4); hit(b + 0.2, rec("heli_int", 10, max(1.0, d - 0.2), -29, fin=0.2, fout=min(2.5, d / 1.6)))
night(68, 73, -3); bed(68, 68, lambda d: rec("dog_far", 10, d, -36)); [hit(C(68, 0.4 + 0.85 * k), footsteps(1.3, 3.2, "gravel", 20 + k), -15) for k in range(6) if C(68, 0.4 + 0.85 * k) < E_(68) - 1.3]; hit(S(68) + 0.6, rec("metal_creak", 5, 2.6, -31, hi=1500, fout=1))
bed(69, 69, ROOM, 1); hit(S(69), fade(radio(D(69), 0.5), 0.2, 0.2), -9); hit(C(69, 2.6), tick(0.08, 900), -8); hit(C(69, 5.0), beep(1000, 0.12, 0.06), 0); heli(69, D(69) * 0.55, near=[(0, 0.05), (D(69) * 0.45, 0.35)], gain=-16, seed=13)
b = C(70, 2.3); hit(S(70), footsteps(max(0.8, b - S(70) - 0.5), 3.0, "gravel", 30), -14); hit(b, rec("blast", 0, 4.0, -17, fin=0.002, fout=2.5)); hit(b, boom(3.2, 40), -3); hit(b + 0.15, rec("door_bang", 0, 2.0, -17, fout=1.2)); hit(b + 0.4, rec("collapse", 0.2, None, -28, fout=1))
for k, q in enumerate((1.2, 1.42, 1.62, 2.1, 2.32, 2.62)): hit(C(71, q), rec(("shot_far1", "shot_far2")[k % 2], 0, 1.6, -21 - k % 3, fin=0.002, fout=0.9))
hit(S(72), footsteps(2.4, 2.8, "gravel", 31), -16)
for k, q in enumerate((3.6, 3.85, 4.9, 5.15, 6.3, 6.55)): hit(C(72, q), rec("shot_quiet", 0, 0.9, -24, fin=0.002, fout=0.4, hi=2600)); hit(C(72, q), boom(0.8, 62), -17)
[stamp(C(73, q), 700, -8) for q in (0.7, 1.1, 1.5)]; bed(74, 74, lambda d: room_tone(d) * 0.1); hit(S(74) + 2.6, rec("metal_creak", 6, 0.7, -41, lo=600, fout=0.3))
hit(S(75), fade(nvg(D(75) + D(76)), 0.1, 0.05), 1); hit(S(75) + 0.1, reverb(rec("stairs_run", 0, 3.4, -33, hi=1500, fout=0.5), 1.2, 0.3)); hit(S(75), filt(noise(D(75) + D(76)), "bandpass", [400, 1400]) * (np.maximum(0, np.sin(2 * np.pi * 0.42 * t_axis(D(75) + D(76)))) ** 3).astype(np.float32) * 0.055, -5)
for k in range(12):
    q = S(75) + k * max(0.38, 0.78 - 0.035 * k)
    if q < C(76, 4.5): hit(q, boom(0.5, 52), -15); hit(q + 0.17, boom(0.4, 46), -19)
hit(C(76, 4.6), rec("shot_quiet", 0, 1.6, -17, fin=0.002, fout=1.0)); hit(C(76, 4.6), boom(3.0, 40), -5); hit(C(76, 4.6) + 0.25, rec("shot_quiet", 0, 1.6, -19, fin=0.002, fout=1.0))
bed(77, 78, ROOM); stamp(C(77, 3.5), 900, -8); hit(C(78, 2.0), boom(2.2, 46), -15); bed(79, 79, ROOM)
[hit(q, tick(0.05, 2300), -13) for q in np.arange(S(79) + 0.1, C(79, 3.6), 0.25)]; slam(C(79, 3.62), -7)
bed(80, 80, ROOM, 1)
for a, b in ((1.5, 3.2), (3.7, 4.5), (4.9, 5.7), (6.1, 6.9)): a, b = C(80, a), C(80, b); hit(a - 0.12, tick(0.06, 1500), -8); hit(a - 0.1, fade(radio(b - a + 0.2, 1.3), 0.02, 0.03), -5); hit(b + 0.12, tick(0.06, 900), -11)
night(81, 81, -1); bed(81, 81, WIND, 1); heli(81, near=[(0, 0.12), (D(81), 0.12)], gain=-15, seed=14); hit(W(81, "hundred"), boom(3.0, 40), -13)
# ---- Part 4: getting out, and the proof
bed(82, 82, ROOM); [hit(S(82) + 0.2 + k * 0.5, tick(0.05, 2300), -15) for k in range(int((D(82) - 0.4) / 0.5))]; slam(C(82, 4.4), -13)
bed(83, 83, ROOM); hit(S(83) + 0.2, rec("plastic_bag", 3, D(83) - 0.4, -30)); [hit(S(83) + q, rec("paper", 0.2, 1.2, -29, fout=0.3)) for q in (1.4, 4.9, 6.4)]; hit(S(83) + 3.5, rec("door_bang", 0, 0.5, -31, hi=1200, fout=0.3)); hit(S(84), fade(radio(D(84), 0.4), 0.2, 0.2), -10); bed(84, 84, ROOM); [hit(S(84) + 0.2 + k * 0.5, tick(0.05, 2300), -13) for k in range(int((D(84) - 0.3) / 0.5))]
night(85, 85, -1); bed(85, 85, lambda d: rec("murmur", 2, d, -31, hi=3000)); bed(85, 85, lambda d: rec("dog_far", 20, d, -33)); [hit(C(85, 5.2 + 0.28 * k), tick(0.07, 700), -11) for k in range(6)]
bed(86, 86, WIND, 1); hit(S(86), rec("jet_f15", 2, D(86), -29, hi=1800)); hit(S(86) + 0.3, engine(D(86) - 0.3, near=[(0, 0.2), (D(86) - 0.3, 0.8)], rpm=3600, cyl=12, seed=15), -21)
night(87, 87, -2); hit(C(87, 0.5), rec("zipper", 0, 1.6, -31)); [hit(q, beep(1500, 0.05, 0.05), -2) for q in np.arange(C(87, 2.9), C(87, 4.3) - 0.05, 0.25)]
b = C(87, 4.3); hit(b, rec("blast", 0, 5.5, -15, fin=0.002, fout=3)); hit(b, boom(4.0, 34), -1); hit(b + 0.2, rec("bomb_low", 0, 5.0, -18, fout=2)); hit(b + 0.5, rec("collapse", 0, None, -25, fout=1)); hit(b + 0.4, FIRE(max(1.0, E_(88) - b - 0.4)), 5)
heli(88, near=[(0, 0.7), (1.5, 0.9), (D(88), 0.2)], gain=-9, seed=16); bed(88, 88, WIND, 1); slam(C(88, 0.6), -13)
heli(89, near=[(0, 0.6), (C(89, 5.0) - S(89), 0.9), (D(89), 0.7)], gain=-9, seed=17); [hit(C(89, 1.2 + 0.5 * k), beep(520, 0.14, 0.06), 0) for k in range(5)]; hit(C(89, 5.4), boom(1.8, 50), -14); night(89, 92, -2)
bed(90, 90, lambda d: rec("ship_engine", 10, d, -34, hi=900)); [hit(q, tick(0.05, 2300), -14) for q in np.arange(S(90) + 0.2, C(90, 5.0), 0.3)]; stamp(C(90, 5.0), 800, -7); heli(90, near=[(0, 0.35), (D(90), 0.3)], gain=-14, seed=18)
hit(S(91) + 0.2, footsteps(max(1, C(91, 3.2) - S(91)), 1.7, "gravel", 33), -15); heli(91, near=[(0, 0.25), (D(91), 0.25)], gain=-16, seed=19); bed(91, 91, lambda d: rec("murmur", 14, d, -38, hi=2500))
hit(C(92, 1.4) - 1.6, rec("jet_f15", 6.2, min(6.0, E_(92) - C(92, 1.4) + 1.6), -17, fin=1.0, fout=0.6)); hit(C(92, 2.0), boom(2.0, 48), -13)
bed(93, 93, lambda d: rec("birds_morning", 3, d, -35)); bed(93, 93, WIND, -2); heli(93, near=[(0, 0.4), (D(93), 0.1)], gain=-15, seed=20)
bed(94, 97, HALL, 3); stamp(C(94, 2.62), 700, -10); hit(C(96, 1.6), rec("tape_out", 0, 1.6, -35, fout=0.4)); hit(S(96) + 0.6, footsteps(1.6, 1.4, "gravel", 34), -21); stamp(C(95, 2.72), 700, -7); hit(C(96, 1.7), rec("paper", 0.6, 1.2, -32, fout=0.4)); stamp(C(96, 3.45), 1000, -9); hit(C(96, 4.02), boom(2.0, 46), -15)
[(hit(C(97, q), beep(980, 0.12, 0.05), -1), hit(C(97, q) + 0.02, boom(1.4, 60), -14)) for q in (0.62, 2.2, 3.7)]; slam(C(97, 5.32), -6)
bed(98, 99, ROOM); hit(C(98, 1.4), rec("paper", 0.3, 0.9, -29, fout=0.3)); hit(C(98, 3.4), rec("tape_out", 0, 1.8, -22, fout=0.3)); hit(C(98, 3.4) + 1.7, rec("tape_snap", 0.9, 1.0, -25, fout=0.2)); hit(S(99), reverb(footsteps(2.2, 1.6, "gravel", 35), 2.2, 0.5), -21); [hit(S(99) + q, rec("camera_flash", 1.2, 0.6, -33, fin=0.002, fout=0.3)) for q in (1.5, 2.3)]
bed(100, 100, SEA, 5); bed(100, 100, WIND, 3); hit(S(100), rec("ship_engine", 14, D(100), -34, hi=500)); hit(S(101), whoosh(0.8, False), -18); [stamp(C(101, q), 1000, -9) for q in (0.92, 2.4)]; slam(C(101, 4.12), -11)
bed(102, 105, ROOM, 1); [slam(C(102, q), -12) for q in (3.02, 3.77, 4.52)]; hit(C(102, 7.0), filt(noise(0.7), "bandpass", [1500, 5000]) * np.hanning(_n(0.7)).astype(np.float32) * 0.12, -5); stamp(C(102, 8.42), 700, -9)
hit(S(103) + 0.2, rec("plastic_bag", 9, min(3.0, D(103)), -31, fout=0.6)); hit(C(103, 2.3), rec("paper", 0, 1.5, -26, fout=0.4)); hit(C(104, 1.7), rec("paper", 0.8, 0.8, -31, fout=0.3)); hit(C(104, 5.7), fade(filt(noise(max(0.5, C(104, 7.1) - C(104, 5.7))), "bandpass", [2000, 5500]) * 0.05, 0.05, 0.1), -3); slam(C(104, 7.12), -13); slam(C(105, 2.1), -6)
heli(106, near=[(0, 0.5), (C(106, 5) - S(106), 0.9), (C(106, 6.0) - S(106), 0.9), (C(106, 6.0) - S(106) + 0.6, 0.12), (D(106), 0.05)], gain=-10, seed=21); bed(106, 106, WIND, 3); hit(C(106, 6.05), reverb(rec("door_bang", 0, 1.0, -25, fout=0.5), 2.8, 0.6)); hit(C(106, 7.9), boom(3.2, 36), -9); hit(C(106, 6.2), rec("flapping", 4, max(1, E_(106) - C(106, 6.2)), -39))
bed(107, 107, WIND, 1); hit(S(107), rec("bulldozer", 3, D(107), -26)); hit(C(107, 1.4), rec("collapse", 0, None, -14, fout=0.8)); hit(C(107, 1.4), boom(3.4, 38), -6); hit(C(107, 2.4), rec("collapse", 0.3, None, -18, fout=0.8)); hit(C(107, 1.6), rec("metal_creak", 0, 3.4, -28, hi=2000, fout=1))
bed(108, 108, lambda d: fade(rec("wind", 10, d, -30), 0.4, 2.5), 1); bed(108, 108, lambda d: fade(rec("birds_morning", 0, d, -33), 1.0, 2.5), 1); bed(108, 108, lambda d: fade(rec("children", 30, d, -35, hi=5000), 4.0, 2.5), 2)

# ================================================================ music: D minor. Low and patient for the hunt, a pulse once the
# plan is moving, and nothing at all where the story holds its breath (15, 39, 66, 74, 76, 94, 108)
mu = Track(T)
def chords(a, b, prog, gain=-13, bright=0.14, line=None, lg=-21):
    for k, i in enumerate(range(a, b + 1)):
        d = D(i) + 0.9; mu.add(pad(prog[k % len(prog)], d, bright=bright, attack=min(0.9, d / 3), release=0.9), S(i), gain)
    if line: d = E_(b) - S(a); n = len(line); mu.add(strings([(d * k / n, x) for k, x in enumerate(line)], d, attack=min(2.5, d / 3), release=min(1.5, d / 4)), S(a), lg)
def run(a, b, notes, bpm=88, div=2, gain=-16, bright=0.25, until=None):
    for k, i in enumerate(range(a, b + 1)): mu.add(fade(pulse(notes[k % len(notes)], D(i) if until is None or i < b else until - S(i), bpm=bpm, div=div, bright=bright), 0.02, 0.1), S(i), gain)
def rise(t, d=2.4, gain=-15, f=95): mu.add(riser(d, f), t - d, gain)
Dm, Bb, Gm, F, C_, Am, Asus, Eo = ["D2", "A2", "F3"], ["Bb1", "F2", "D3"], ["G1", "D2", "Bb2"], ["F1", "C2", "A2"], ["C2", "G2", "E3"], ["A1", "E2", "C3"], ["A1", "E2", "D3"], ["E1", "Bb1", "G2"]
LOW = ["D1", "A1", "D2"]

mu.add(fade(pad(LOW, 4.4, bright=0.1, attack=1.0, release=1.2), 0.01, 1.0), 0, -12)
mu.add(pad(["D1", "A1", "E2"], E_(3) - S(2) - 5.0, bright=0.06, attack=3.0, release=1.0), S(2) + 5.0, -14); chords(4, 5, [LOW, ["Bb0", "F1", "D2"]], -13, 0.1, ["A3", "Bb3", "A3"], -22); run(4, 5, ["D2", "Bb1"], 84, 1, -18, 0.15)
rise(S(6), 2.4, -16); chords(6, 7, [Dm, Gm], -12, 0.2, ["D4", "F4", "G4"]); run(6, 7, ["D2", "G1"], 100, 2, -14, 0.3); mu.add(swell(["D1", "A1", "F2", "E3"], D(8) - 0.05, peak_at=D(8) - 0.1), S(8), -11)   # cut dead, then black
chords(10, 10, [Dm], -13, 0.12, ["A3", "F3", "E3"]); chords(11, 14, [Gm, Bb, Eo, Asus], -13, 0.13, ["Bb3", "D4", "C4", "A3"]); run(11, 13, ["G1", "Bb1", "E2"], 80, 1, -17, 0.15); mu.add(pad(["D1", "D2"], D(15) - 1.0, bright=0.03, attack=1.5, release=1.2), S(15) + 1.0, -16)
chords(16, 18, [Dm, F, Gm], line=["A3", "C4", "Bb3"]); run(17, 18, ["D2", "G1"], 84, 2, -18, 0.18); chords(19, 21, [["D1", "A1", "F2"], Eo, Asus], -14, 0.1, ["A3", "Bb3", "G3", "A3"]); rise(C(22, 3.3), 2.6, -16)
mu.add(pad(["Bb1", "F2", "D3", "A3"], E_(22) - C(22, 3.3) + 0.6, bright=0.2, attack=0.05, release=0.8), C(22, 3.3), -13); run(23, 26, ["D2", "D2", "F2", "Bb1"], 96, 2, -16, 0.28, until=W(26, "house")); chords(23, 26, [Dm, Dm, F, Bb], -14, 0.16, ["D4", "F4", "A4", "G4"])
chords(27, 32, [Dm, Gm, Eo, Bb, F, Asus], -13, 0.12, ["A3", "Bb3", "G3", "D4", "C4", "A3"]); run(33, 34, ["D2", "Bb1"], 80, 2, -18, 0.16); chords(33, 34, [Dm, Bb], -14, 0.12, ["F4", "E4", "D4"])
chords(35, 38, [["D1", "A1", "Eb2"], ["D1", "A1", "F2"], Gm, Eo], -13, 0.1, ["Eb4", "D4", "Bb3", "G3"]); run(35, 36, ["D2", "D2"], 60, 1, -17, 0.12)                    # one note a step: he walks
chords(40, 40, [Dm], -13, 0.14); run(40, 41, ["D2", "D2"], 84, 2, -18, 0.18, until=C(41, 6.6) - 0.3); chords(41, 43, [Gm, Bb, F], -14, 0.12, ["D4", "F4", "E4"]); chords(44, 47, [Dm, Asus, F, Bb], -13, 0.2, ["F4", "E4", "A4", "D4"]); run(44, 47, ["D2", "A1", "F2", "Bb1"], 104, 2, -16, 0.32)
chords(48, 48, [["D1", "A1", "E2"]], -14, 0.08); rise(C(48, 5.4), 2.0, -16); mu.add(pad(["D1", "Ab1", "F2"], E_(48) - C(48, 5.4) + 0.6, bright=0.2, attack=0.04, release=0.8), C(48, 5.4), -12)
run(49, 50, ["D2", "F2"], 108, 2, -15, 0.35, until=C(50, 4.0)); chords(49, 49, [Dm], -13, 0.2); mu.add(pad(["D1", "Ab1", "D2"], E_(50) - C(50, 4.0) + 0.5, bright=0.06, attack=0.6, release=1.2), C(50, 4.0), -13)
chords(51, 53, [Dm, Gm, Asus], -13, 0.12, ["A3", "Bb3", "C4"]); chords(54, 55, [Dm, Eo], -14, 0.12, ["D4", "Bb3"]); run(54, 55, ["D2", "E2"], 80, 2, -18, 0.18); mu.add(pad(["D1", "Ab1"], D(56), bright=0.05, attack=0.6, release=1.2), S(56), -13); rise(C(57, 2.3), 2.4, -15); mu.add(pad(["D2", "A2", "F3", "A3"], E_(57) - C(57, 2.3) + 0.5, bright=0.22, attack=0.05, release=0.8), C(57, 2.3), -12)
run(58, 62, ["D2", "D2", "F2", "Bb1", "D2"], 112, 2, -14, 0.33); chords(58, 62, [Dm, Gm, F, Bb, Asus], -13, 0.18, ["D4", "F4", "E4", "G4", "A4"]); chords(63, 63, [["D1", "A1", "E2"]], -14, 0.08, ["A4", "Bb4"], -23)
run(64, 65, ["D2", "D2"], 112, 2, -15, 0.3, until=C(65, 4.6)); chords(64, 64, [Gm], -14, 0.14); mu.add(swell(["D2", "Ab2", "Eb3", "A3"], E_(66) - C(65, 4.6)), C(65, 4.6), -13)
chords(68, 68, [["D1", "A1", "Eb2"]], -14, 0.06); mu.add(strings([(0, "D4"), (D(69) / 2, "A4")], D(69), attack=1.5, release=1.0), S(69), -21); chords(69, 69, [["D2", "A2", "D3"]], -14, 0.12); rise(C(70, 2.3), 2.4, -14)
run(70, 72, ["D2", "D2", "G1"], 116, 2, -14, 0.34); chords(70, 73, [Dm, ["D2", "Ab2", "F3"], Gm, Eo], -13, 0.16); mu.add(strings([(0, "Ab3"), (D(75) * 0.8, "A3")], E_(75) + C(76, 4.4) - S(76) - S(75), attack=2.5, release=0.05), S(75), -18); mu.add(swell(["D1", "Eb2", "A2"], C(76, 4.5) - S(75)), S(75), -14)
chords(77, 78, [["D1", "A1", "E2"], ["D1", "Bb1", "F2"]], -15, 0.05); run(79, 79, ["D2"], 96, 2, -17, 0.2, until=C(79, 3.6)); mu.add(pad(["D1", "A1", "F2", "D3"], E_(79) - C(79, 3.6) + 0.5, bright=0.18, attack=0.04, release=1.0), C(79, 3.6), -12)
mu.add(strings([(0, "A3"), (C(80, 3.7) - S(80), "D4"), (C(80, 6.1) - S(80), "F4")], D(80), attack=2.0, release=1.2), S(80), -20); chords(81, 81, [["D1", "A1", "Eb2"]], -13, 0.1, ["F4", "E4"]); run(82, 86, ["D2", "F2", "D2", "G1", "Bb1"], 108, 2, -16, 0.28); chords(82, 86, [Dm, F, Dm, Gm, Eo], -14, 0.14, ["A3", "C4", "D4", "D4", "E4"]); rise(C(87, 4.3), 3.0, -14)
chords(88, 88, [["Bb1", "F2", "D3", "F3"]], -12, 0.22); run(88, 89, ["Bb1", "D2"], 112, 2, -15, 0.3, until=C(89, 5.4)); chords(89, 91, [Dm, ["D1", "A1", "Eb2"], ["D1", "A1", "E2"]], -14, 0.1, ["F4", "E4", "Eb4", "D4"], -22); chords(92, 93, [Gm, ["D2", "A2", "D3", "F3"]], -13, 0.2)
chords(95, 96, [Dm, Gm], -15, 0.1, ["A3", "Bb3"]); run(97, 97, ["D2"], 88, 2, -17, 0.2, until=C(97, 5.3)); chords(97, 97, [Asus], -14, 0.12); rise(C(97, 5.3), 2.4, -16); mu.add(pad(["D2", "A2", "F3", "D4"], E_(97) - C(97, 5.3) + 0.6, bright=0.24, attack=0.05, release=1.0), C(97, 5.3), -11)
chords(98, 100, [F, ["Bb1", "F2", "D3"], ["G1", "D2", "Bb2", "G3"]], -13, 0.18, ["A3", "C4", "D4", "Bb3"]); chords(101, 104, [["D1", "A1", "F2"], Gm, Eo, Asus], -14, 0.12, ["A3", "Bb3", "D4", "C4"]); run(103, 104, ["D2", "A1"], 84, 2, -18, 0.18); mu.add(swell(["D1", "A1", "F2", "E3"], C(105, 2.05) - S(105)), S(105), -13)
chords(106, 106, [["D2", "A2", "D3", "F3"]], -13, 0.16, ["D4", "F4", "E4", "D4"], -19); mu.add(fade(pad(["Bb1", "F2", "D3"], D(107), bright=0.14, attack=0.8, release=2.5), 0.01, 2.5), S(107), -13); mu.add(strings([(0, "D4"), (D(107) * 0.6, "A3")], D(107), attack=1.0, release=2.5), S(107), -20)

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
