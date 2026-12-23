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
W = lambda i, w, n=1: [t for x, t in TM[i]["words"] if re.sub(r"^\W+|\W+$", "", x) == w][n - 1]           # when a word is said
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

WIND = lambda d: rec("wind", 3, d, -36); CRICK = lambda d: rec("crickets", 5, d, -40); BIRD = lambda d: rec("birds_morning", 2, d, -37); FLAP = lambda d: rec("flapping", 1, d, -39)
ROOM = lambda d: room_tone(d) * 0.18; HALL = lambda d: reverb(room_tone(d), 2.4, 0.5) * 0.18
CROWD = lambda d: rec("crowd", 4, d, -31); FAR = lambda d: rec("crowd", 20, d, -39, hi=1600)      # thousands of people, near and from the factory side
def radio(d, g=1.0): return filt(noise(d, "pink"), "bandpass", [500, 2800]) * (0.10 + 0.05 * np.sin(2 * np.pi * 0.7 * t_axis(d))).astype(np.float32) * g
def click_radio(t, d, g=-7): hit(t - 0.08, tick(0.05, 1500), -11); hit(t, fade(radio(d), 0.02, 0.04), g); hit(t + d, tick(0.05, 900), -13)
def beep(f=880, d=0.09, g=0.05): return fade(np.sin(2 * np.pi * f * t_axis(d)).astype(np.float32) * g, 0.005, 0.02)
def slam(t, gain=-10): hit(t, boom(2.2, 48), gain); hit(t, rec("door_bang", 0, 0.5, -20, hi=1500, fout=0.3), gain + 8)
def stamp(t, f=1100, gain=-10): hit(t, tick(0.12, f), gain)
def pap(t, k=0, g=-29, d=0.9): hit(t, rec("paper", 0.2 * (k % 5), d, g, fout=0.3))
def scratch(t, d=0.5, g=-6): hit(t, filt(noise(d), "bandpass", [1500, 5000]) * np.hanning(_n(d)).astype(np.float32) * 0.14, g)
def tele(t, n=3, g=-3): [hit(t + 0.2 * k, beep(1200, 0.07), g) for k in range(n)]
def shot(t, g=-14, far=0): hit(t, rec(("shot_far1", "shot_far2")[far % 2], 0, 2.4, g - 5, fin=0.002, fout=1.6)); hit(t, boom(1.4, 56), g)
def field(i, j=None, g=0, far=False): bed(i, j or i, FAR if far else CROWD, g); bed(i, j or i, WIND, g - 3)

hit(0.35, boom(3.2, 44), -13); hit(0.9, fade(radio(1.6, 0.7), 0.1, 0.3), -10)
# ---- the hook: a quiet evening, and one line on a radio
field(2, 3, -2, far=True); bed(2, 3, CRICK, 2); click_radio(S(2) + 2.2, 0.5); click_radio(S(2) + 3.3, 0.8); click_radio(S(3) + 0.35, 0.45); click_radio(E_(3) - 0.75, 0.4, -9)
hit(E_(3) - 0.05, boom(3.0, 40), -11); field(4, 4, -2, far=True); field(5, 5); hit(C(5, 0.9), whoosh(1.0, True), -16); stamp(C(5, 2.3), 900, -7); field(6, 6, 1); bed(6, 6, FLAP, 2)
bed(7, 7, ROOM); [hit(t, tick(0.05, 1500 - 5 * k), -17) for k, t in enumerate(C(7, 0.7 + 3.7 * n / 102) for n in range(0, 102, 2))]; slam(C(7, 7.3), -10)
field(8, 8, -3, far=True); bed(8, 8, WIND, 3); hit(S(8) + 0.2, footsteps(D(8) - 0.4, 1.7, "gravel", 5), -18); hit(E_(8) - 0.06, boom(3.4, 36), -8)
bed(9, 9, lambda d: rec("wind", 20, d, -32)); bed(9, 9, FLAP, 1); bed(10, 11, ROOM); pap(S(10) + 0.4); pap(C(10, 3.4), 2, -25); hit(C(10, 3.6), boom(2.0, 54), -15); [slam(C(11, q), -12) for q in (3.65, 4.35, 5.25)]
# ---- Part 1: the drone
bed(12, 12, BIRD, 2); bed(12, 12, WIND); bed(12, 12, lambda d: rec("truck", 20, d, -40, hi=900)); hit(S(12) + 1.6, rec("metal_creak", 0, 1.4, -36, fout=0.5))
bed(13, 17, ROOM, 1); bed(13, 14, lambda d: rec("crowd", 40, d, -46, hi=900)); [hit(C(13, q), tick(0.07, 1300), -9) for q in (0.3, 0.9, 1.5, 2.1)]; hit(C(13, 2.6), beep(220, 0.3, 0.07), 0); hit(S(14) + 0.2, rec("typing", 2, D(14) - 0.4, -34))
hit(C(15, 0.3), whoosh(0.5, True), -19); hit(C(15, 0.7), whoosh(0.5, True), -19); slam(C(15, 3.7), -11); slam(C(15, 5.3), -14); [hit(C(16, 0.8 + 0.13 * k), tick(0.05, 2100), -13) for k in range(20)]; hit(C(16, 3.4), beep(1500, 0.4, 0.05), 0)
hit(S(17) + 0.4, reverb(rec("ring", 0, 1.6, -38, lo=400, hi=2600), 0.6, 0.2)); bed(18, 18, ROOM); [hit(S(18) + 2.4 * k, rec("phone_buzz", 0.45, 1.1, -27, fout=0.1)) for k in range(2) if S(18) + 2.4 * k + 1.1 < E_(18)]; [hit(S(18) + 0.1 + 2.4 * k, rec("ring", 0, 1.4, -31, lo=400, hi=2800, fout=0.1)) for k in range(2) if 2.4 * k + 1.5 < D(18)]; hit(E_(18) - 0.8, beep(480, 0.3, 0.05), -2)
bed(19, 19, ROOM); hit(S(19) + 0.3, beep(1320, 0.12), 0); hit(S(19) + 0.45, beep(1760, 0.16), 0)
def drone(i, g=-26, hi=None, d=None): hit(S(i), rec("drone_hover", 0.6, d or D(i), g, hi=hi, fin=0.1, fout=0.1))
field(20, 20, -3, far=True); bed(20, 20, BIRD, -1); drone(20, -23); hit(C(20, 1.3), whoosh(1.6, True), -20); field(21, 21, -5, far=True); bed(21, 21, BIRD, 1); drone(21, -31); field(22, 22, -5, far=True); drone(22, -24); stamp(C(22, 1.3), 900, -8); stamp(C(22, 3.1), 800, -7)
bed(23, 24, ROOM, 1); drone(23, -39, 1500); hit(S(23) + 0.3, tick(0.1, 700), -8); hit(S(23) + 0.3, boom(2.2, 46), -14); scratch(S(24) + 0.8); hit(E_(24) - 1.4, rec("zipper", 0.4, 0.5, -36)); hit(E_(24) - 1.1, tick(0.09, 900), -8)
field(25, 25, -1); hit(C(25, 1.9), rec("plastic_bag", 3, 0.8, -33, fout=0.3)); bed(26, 26, ROOM, 1); hit(C(26, 0.95), tick(0.1, 1200), -6); [hit(C(26, 1.0) + 0.12 * k, beep(660 * 1.26 ** k, 0.14), 1) for k in range(3)]; [hit(q, beep(1050, 0.1, 0.04), 0) for q in np.arange(C(26, 1.0) + 0.9, E_(26) - 0.1, 0.8)]
field(27, 27, -5, far=True); bed(27, 27, WIND, 2); hit(S(27) + 0.05, rec("drone_fly", 2.2, 1.6, -34, fout=1.3)); hit(E_(27) - 1.5, boom(2.4, 44), -14)
# ---- Part 2: the gap
field(28, 28); hit(C(28, 2.4), whoosh(1.0, True), -15); hit(C(28, 3.2), boom(2.2, 50), -14); field(29, 29); [hit(S(29) + 0.5 + 1.05 * k, beep(980, 0.13, 0.05), -2) for k in range(int((D(29) - 0.8) / 1.05))]; field(30, 30, -4, far=True); hit(C(30, 2.4), whoosh(0.8, True), -17); slam(C(30, 3.3), -13)
field(31, 31, -3, far=True); [hit(C(31, 0.9 + 5.1 * k / 31), tick(0.05, 1300 + 18 * k), -14) for k in range(32)]; slam(C(31, 6.0), -10)
field(32, 33, -4, far=True); bed(32, 32, lambda d: rec("truck", 40, d, -33)); [hit(C(32, 3.2 + 0.45 * k), rec("door_bang", 0, 0.6, -30, hi=900, fout=0.4)) for k in range(3)]; stamp(C(33, 1.75), 700, -7); hit(C(33, 3.45), rec("camera_flash", 1.2, 0.8, -27, fin=0.002, fout=0.4)); hit(C(33, 5.3), rec("truck", 60, max(1.2, E_(33) - C(33, 5.3)), -30, fin=0.3))
bed(34, 40, lambda d: rec("wind", 30, d, -38)); bed(34, 40, BIRD, -3); hit(C(34, 2.2), tick(0.07, 1000), -9); hit(S(35) + 0.2, footsteps(D(35) - 0.4, 1.8, "gravel", 11), -17); hit(S(36) + 0.1, footsteps(1.5, 1.6, "gravel", 12), -20)
hit(S(37), rec("tractor", 8, D(37), -24, fin=0.3, fout=0.3)); hit(C(37, 3.6), rec("metal_creak", 0, 1.0, -31, fout=0.4)); hit(S(38), rec("flapping", 0.5, D(38), -29)); hit(C(38, 0.9), rec("metal_creak", 3, 2.6, -33, hi=1800, fout=0.8))
bed(39, 39, ROOM); hit(C(39, 0.4), rec("camera_flash", 1.2, 0.8, -29, fin=0.002, fout=0.4)); [hit(C(39, 1.75) + 0.16 * k, tick(0.04, 1900), -14) for k in range(6)]; hit(C(39, 2.8), beep(1320, 0.12), 0); hit(E_(40) - 1.9, boom(3.0, 38), -13); bed(41, 41, ROOM); stamp(C(41, 0.85), 1000, -8); stamp(C(41, 4.45), 800, -8); hit(C(41, 6.5), boom(2.0, 50), -14)
field(42, 42, -4, far=True); [stamp(C(42, 0.6 + 0.2 * k), 1300 - 40 * k, -13) for k in range(12)]; slam(C(42, 4.3), -11); bed(43, 43, ROOM, 1); bed(43, 43, lambda d: rec("crowd", 30, d, -45, hi=800)); hit(S(43) + 0.8, rec("metal_creak", 6, 0.6, -40, lo=500, fout=0.3)); field(44, 44, -3, far=True); hit(C(44, 0.7), whoosh(0.9, True), -17); slam(C(44, 3.9), -11)
bed(45, 47, HALL, 2); pap(S(45) + 0.5, 1, -32); hit(C(46, 1.0), rec("paper", 0.5, 1.2, -26, fout=0.4)); hit(C(46, 1.5), boom(2.8, 42), -11); hit(C(47, 0.2), whoosh(0.4, True), -20); scratch(C(47, 1.6), 0.7); hit(C(47, 3.35), rec("tape_snap", 0.9, 0.8, -26, fout=0.2)); hit(C(47, 3.35), boom(1.8, 54), -14)
field(48, 48, -2); bed(48, 48, FLAP, 1); hit(S(48) + 0.6, rec("metal_creak", 6, 0.6, -38, fout=0.2)); bed(49, 49, ROOM, 1); pap(S(49) + 0.6, 3, -31); field(50, 50, -2); stamp(C(50, 2.1), 700, -9); field(51, 51, -5, far=True); hit(S(51) + 0.3, footsteps(D(51) - 0.6, 1.8, "gravel", 14), -19); hit(E_(51) - 1.9, boom(3.0, 40), -13)
# ---- Part 3: the last hour
field(52, 52, -1); bed(53, 54, lambda d: rec("crickets", 20, d, -42)); field(53, 54, -5, far=True); stamp(C(53, 1.45), 900, -8); hit(C(54, 0.9), rec("zipper", 0.4, 0.6, -36)); field(55, 55, -4, far=True); [hit(C(55, 0.3 + 0.3 * k), beep(1600, 0.04, 0.03), -4) for k in range(4)]; hit(C(55, 1.75), beep(1900, 0.18, 0.06), 0); hit(C(55, 1.8), boom(2.2, 46), -13)
bed(56, 56, ROOM); hit(C(56, 0.55), beep(1320, 0.12), 0); hit(C(56, 0.55), rec("phone_buzz", 0.45, 0.6, -28, fout=0.1)); [hit(C(56, 3.0 + 3.2 * k / 25), tick(0.05, 2200), -13) for k in range(26)]; hit(C(56, 6.25), boom(1.8, 52), -14); field(57, 57, -4, far=True); bed(57, 57, WIND, 3)
field(58, 58, -4, far=True); click_radio(S(58) + 0.3, 0.7); click_radio(E_(58) - 0.9, 0.5, -9)
bed(59, 59, ROOM, 1); bed(59, 59, lambda d: rec("murmur", 3, d, -40, hi=2200)); bed(60, 60, ROOM, 1); bed(60, 60, lambda d: rec("murmur", 14, d, -40, hi=2200)); click_radio(S(60) + 0.25, 0.4, -10); bed(61, 63, ROOM); hit(C(61, 0.9), whoosh(0.9, True), -17); hit(C(61, 3.2), fade(radio(max(0.5, C(61, 4.2) - C(61, 3.2))), 0.03, 0.03), -8); slam(C(61, 4.3), -11)
hit(S(62) + 0.6, fade(radio(1.2, 0.4), 0.1, 0.3), -12); [hit(C(63, 1.6 + 4.6 * n / 102), tick(0.05, 1500 - 4 * n), -17) for n in range(0, 102, 2)]; [hit(C(63, 5.4 + 0.2 * k), beep(900, 0.07), -4) for k in range(8)]; slam(C(63, 7.05), -13)
[stamp(C(64, 0.7 + 0.28 * k), 900 + 40 * k, -10) for k in range(9)]; bed(64, 64, ROOM); hit(C(64, 8.5), footsteps(max(0.6, E_(64) - C(64, 8.5)), 1.9, "gravel", 15), -19); field(65, 65); slam(C(65, 1.65), -11); field(66, 66, -3); hit(C(66, 1.0), fade(pad(["D4", "A4"], 1.6, bright=0.2, attack=0.05, release=1.2), 0.01, 0.8), -20)
field(67, 68, -4, far=True); click_radio(S(67) + 0.25, 0.4, -9); hit(C(67, 1.8), whoosh(0.6, False), -17); click_radio(C(67, 6.0) - 0.2, 0.6, -10); hit(W(68, "He", 2), boom(2.8, 42), -10); field(69, 69, 2); hit(S(69) - 0.4, rec("cheer", 12, D(69) + 1.2, -23, fin=0.8, fout=1.0))
hit(S(70), rec("cheer", 20, D(70) + D(71), -41, hi=900)); field(70, 72, -4, far=True); hit(C(70, 0.9), rec("door_bang", 0, 0.5, -31, hi=900, fout=0.3)); hit(C(70, 1.7), rec("metal_creak", 1, 1.2, -30, hi=1800, fout=0.5)); hit(S(71), filt(footsteps(D(71), 2.0, "gravel", 16), "lowpass", 900), -13); hit(S(71) + 0.8, rec("metal_creak", 4, 1.0, -38, hi=1500, fout=0.4))
hit(S(72), rec("murmur", 6, D(72), -29)); stamp(C(72, 1.5), 900, -7); field(73, 73, -3, far=True); click_radio(S(73) + 0.3, 0.4); click_radio(E_(73) - 0.7, 0.35, -9)
bed(74, 75, ROOM, 1); hit(S(74) + 0.2, rec("ring", 0, 1.3, -31, lo=400, hi=2800, fout=0.1)); bed(74, 74, lambda d: rec("murmur", 20, d, -42, hi=2000)); hit(C(74, 3.6), whoosh(0.9, True), -17); [hit(C(75, 0.8 + 1.8 * k / 12), tick(0.05, 1700 + 90 * (k % 4)), -10) for k in range(12)]; [hit(q, tick(0.05, 2300), -13) for q in np.arange(C(75, 3.0), E_(75), 0.4)]
field(76, 81, -4, far=True); [hit(S(76) + 0.4 * k, engine(min(3.2, D(76) - 0.4 * k), near=[(0, 0.2), (1.6, 0.9), (3.0, 0.4)], rpm=2300, cyl=6, seed=4 + k), -15) for k in range(2)]; [hit(S(76) + q, rec("door_bang", 0, 0.5, -25, fout=0.3)) for q in (3.0, 3.35) if q < D(76) - 0.4]
hit(S(77) + 0.2, footsteps(1.6, 3.0, "gravel", 17), -16); hit(C(77, 2.2), rec("metal_creak", 5, 1.6, -31, hi=1800, fout=0.6)); hit(C(78, 2.4) - 0.1, bolt(0.6), -11); hit(C(78, 2.5), boom(2.8, 40), -8); hit(C(79, 0.7), rec("metal_creak", 6, 0.6, -29, fout=0.2)); hit(C(79, 1.36), rec("door_bang", 0, 0.8, -19, hi=1100, fout=0.5)); hit(C(79, 1.36), boom(1.4, 58), -10)
click_radio(S(80) + 0.25, 0.5, -6); click_radio(E_(80) - 0.7, 0.4, -8); bed(81, 82, ROOM); slam(S(81) + 0.35, -12); [hit(q, tick(0.05, 2300), -12) for q in np.arange(S(82) + 0.1, C(82, 4.6), 0.4)]; hit(C(82, 4.6), tick(0.1, 700), -8)
# ---- Part 4: the shots are only sound and a red line. Then the room goes quiet
[shot(C(83, q), -13, k) for k, q in enumerate((0.9, 1.7, 2.45))]; hit(C(83, 2.6), rec("gasp", 0.8, 3.2, -31, hi=3000, fin=0.2, fout=1.8)); bed(84, 84, lambda d: rec("murmur", 8, d, -30)); hit(S(84) + 0.2, reverb(footsteps(3.0, 3.4, "gravel", 18), 0.8, 0.15), -13)
[shot(C(85, 0.5 + q), -13, k) for k, q in enumerate((0, 0.36, 0.7, 1.1, 1.5))]; bed(86, 86, lambda d: rec("murmur", 12, d, -40, hi=1500)); bed(86, 86, WIND, 1); shot(C(86, 4.4), -13, 1); bed(87, 87, WIND, 1); hit(C(87, 1.0), bolt(0.6), -15); shot(C(87, 1.9), -13, 0); hit(C(87, 1.9) + 1.0, rec("wind", 40, max(1, E_(87) - C(87, 1.9) - 1), -34, fin=0.8))
[hit(C(88, 0.5 + 2.6 * k / 16), tick(0.05, 2100), -11) for k in range(17)]; hit(C(88, 3.1), boom(3.2, 38), -11)
bed(89, 90, lambda d: fade(rec("wind", 50, d, -37), 0.8, 1.2)); bed(89, 90, lambda d: fade(rec("crickets", 30, d, -43), 0.8, 1.2))
bed(91, 92, HALL, 4); hit(S(91) + 0.15, reverb(rec("gavel", 0, 1.6, -23, fout=0.4), 1.6, 0.35)); bed(91, 91, lambda d: rec("murmur", 24, d, -44, hi=1800)); stamp(C(91, 4.25), 900, -8); [hit(S(91) + q, rec("camera_flash", 1.2, 0.5, -34, fin=0.002, fout=0.3)) for q in (2.2, 3.1, 5.6)]; hit(S(92) + 0.4, reverb(rec("door_bang", 0, 1.0, -27, hi=1200, fout=0.6), 2.2, 0.5))
bed(93, 103, ROOM); pap(S(93) + 0.2, 1); slam(C(93, 3.1), -7); hit(C(94, 0.6), whoosh(0.5, True), -17); stamp(C(95, 0.55), 900, -7); slam(C(95, 5.3), -9); pap(C(96, 0.4), 2, -27); [hit(C(96, 2.6 + 0.4 * k), rec("door_bang", 0, 0.35, -30, hi=900, fout=0.2)) for k in range(3)]
bed(97, 97, lambda d: rec("wind", 60, d, -32)); bed(97, 97, CRICK, 1); hit(C(97, 4.3), boom(2.6, 44), -13); pap(C(98, 3.7), 3, -25, 1.2); hit(C(98, 4.9), boom(2.0, 50), -14); pap(S(99) + 0.2, 0); [pap(C(99, 2.7 + 0.35 * k), k, -28, 0.6) for k in range(5)]; hit(S(100) + 0.8, boom(2.6, 42), -13); [scratch(C(101, 1.0 + 0.22 * k), 0.24, -4) for k in range(11)]; pap(S(102) + 0.2, 4, -32)
hit(C(103, 1.4), rec("paper", 0.6, 0.9, -28, fout=0.4)); hit(C(103, 2.8), rec("gate_open", 0, 0.9, -33, fout=0.2)); slam(C(103, 3.75), -7); hit(C(103, 3.75), rec("door_bang", 0, 0.9, -19, fout=0.5))
field(104, 105, -1); [slam(C(104, q), -14) for q in (2.2, 4.4, 5.3, 5.8)]; hit(C(104, 5.6), rec("flapping", 0.5, max(1.2, E_(104) - C(104, 5.6)), -30)); hit(S(105), rec("truck", 40, D(105), -31, fout=1.0)); hit(C(105, 1.5), rec("door_bang", 0, 0.6, -28, hi=900, fout=0.4))
bed(106, 106, ROOM); stamp(C(106, 0.35), 900, -8); hit(C(106, 2.7), rec("camera_flash", 1.2, 0.8, -24, fin=0.002, fout=0.4)); hit(C(106, 4.7), fade(radio(1.0), 0.05, 0.2), -9); [hit(C(106, 5.2 + 1.6 * n / 34), tick(0.05, 1500 - 12 * n), -15) for n in range(34)]; slam(C(106, 6.85), -9)
hit(S(107) + 0.2, fade(radio(C(107, 8.2) - S(107) - 0.2, 0.55), 0.3, 0.02), -7); [hit(S(107) + 0.5 + 2.1 * k, tick(0.05, 1500), -13) for k in range(6) if S(107) + 0.5 + 2.1 * k < C(107, 8.0)]; hit(C(107, 8.2), tick(0.1, 800), -5); bed(107, 107, HALL, 1)

# ================================================================ music: D minor, held back. A pulse only while things move, and nothing at all
# for the first radio line, "He is behind it", the shots, and the names of the men who were hit (3, 68, 82 to 88, 90)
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
mu.add(fade(pad(LOW, 4.4, bright=0.1, attack=1.0, release=1.2), 0.01, 1.0), 0, -12); mu.add(pad(["D1", "A1", "E2"], D(2) + 0.6, bright=0.05, attack=2.0, release=0.8), S(2), -16)
mu.add(pad(LOW, D(4) + 0.6, bright=0.08, attack=0.05, release=0.9), S(4), -13); chords(5, 7, [Dm, Gm, Eo], -13, 0.14, ["A3", "Bb3", "D4", "C4"]); run(5, 7, ["D2", "G1", "E2"], 92, 2, -16, 0.26, until=C(7, 7.3)); mu.add(swell(["D1", "A1", "F2", "E3"], D(8) - 0.05, peak_at=D(8) - 0.1), S(8), -11)
chords(10, 11, [Dm, Bb], -14, 0.12, ["F3", "A3", "D4"]); run(10, 11, ["D2", "Bb1"], 80, 1, -18, 0.15)
chords(12, 16, [F, Dm, Gm, Eo, Bb], -14, 0.14, ["C4", "A3", "Bb3", "G3", "D4"]); run(13, 16, ["D2", "D2", "G1", "E2"], 84, 2, -19, 0.16); chords(17, 19, [["D1", "A1", "F2"], ["D1", "A1", "E2"], Asus], -15, 0.08)
run(20, 24, ["D2", "D2", "F2", "Bb1", "G1"], 104, 2, -15, 0.3); chords(20, 24, [Dm, Gm, F, Bb, Eo], -13, 0.17, ["D4", "F4", "G4", "E4", "D4"]); chords(25, 26, [F, ["Bb1", "F2", "D3", "F3"]], -13, 0.2); mu.add(pad(["D1", "Ab1", "F2"], D(27) + 0.4, bright=0.05, attack=0.4, release=1.4), S(27), -14)
chords(28, 31, [Dm, F, Gm, Eo], -13, 0.13, ["A3", "C4", "D4", "Bb3"]); run(30, 31, ["G1", "E2"], 84, 2, -18, 0.18, until=C(31, 6.0)); chords(32, 36, [Bb, Gm, ["D1", "A1", "Eb2"], Dm, Asus], -14, 0.12, ["F4", "D4", "Eb4", "D4", "C4"]); chords(37, 39, [F, C_, Bb], -14, 0.18, ["A3", "C4", "D4"]); mu.add(pad(["D1", "Ab1"], D(40), bright=0.04, attack=0.5, release=1.2), S(40), -14)
chords(41, 44, [Dm, Gm, Bb, Eo], -14, 0.12, ["A3", "Bb3", "D4", "C4"]); run(42, 44, ["G1", "Bb1", "E2"], 80, 1, -18, 0.15); chords(45, 47, [["D1", "A1", "Eb2"], ["D1", "A1", "F2"], Eo], -13, 0.09, ["Eb4", "D4", "Bb3"]); chords(48, 51, [Dm, Asus, Gm, Bb], -14, 0.13, ["F4", "E4", "D4", "D4"]); run(50, 51, ["D2", "D2"], 84, 2, -18, 0.17, until=E_(51) - 1.8)
chords(52, 57, [LOW, Dm, ["D1", "A1", "Eb2"], ["D1", "Ab1", "F2"], Gm, Asus], -13, 0.1, ["A3", "Bb3", "A3", "G3"]); run(52, 56, ["D2"], 72, 1, -17, 0.13)
chords(58, 63, [Dm, F, Gm, Eo, Bb, Dm], -14, 0.14, ["D4", "C4", "Bb3", "D4", "E4"]); run(58, 63, ["D2", "F2", "G1", "E2", "Bb1", "D2"], 92, 2, -17, 0.24, until=C(63, 7.0)); chords(64, 67, [Gm, ["D1", "A1", "Eb2"], ["Bb1", "F2", "D3", "A3"], Asus], -14, 0.12, ["D4", "Eb4", "F4", "E4"]); run(67, 67, ["D2"], 92, 2, -17, 0.2, until=E_(67) - 0.2)
run(69, 77, ["D2", "D2", "D2", "F2", "D2", "G1", "Bb1", "D2", "D2"], 116, 2, -15, 0.3); chords(69, 77, [["D1", "A1", "E2"], Dm, Gm, F, Dm, Gm, Eo, Dm, ["D1", "A1", "Eb2"]], -14, 0.15, ["D4", "D4", "F4", "E4", "G4", "F4", "A4"], -22)
mu.add(swell(["D1", "Eb2", "A2"], C(79, 1.36) - S(78)), S(78), -12); mu.add(strings([(0, "Ab3"), (D(78) * 0.7, "A3")], C(79, 1.36) - S(78), attack=1.5, release=0.05), S(78), -18); run(80, 82, ["D2", "D2", "D2"], 116, 2, -16, 0.28, until=C(82, 4.6)); mu.add(swell(["D1", "A1", "Eb2", "Bb2"], C(82, 4.6) - S(80)), S(80), -13)   # cut dead with the picture
mu.add(strings([(0, "D4"), (D(89) * 0.5, "A3")], D(89) + D(90) * 0.4, attack=2.5, release=3.0), S(89), -20); mu.add(pad(["D2", "A2", "D3", "F3"], D(89) + D(90) * 0.4, bright=0.1, attack=2.5, release=3.0), S(89), -15)
chords(91, 96, [Dm, LOW, Gm, Bb, Eo, Asus], -14, 0.13, ["A3", "Bb3", "D4", "C4", "Bb3"]); run(93, 96, ["G1", "Bb1", "E2", "A1"], 88, 2, -18, 0.18, until=E_(96)); mu.add(pad(["D1", "A1", "E2"], D(97) + 0.4, bright=0.05, attack=0.8, release=1.2), S(97), -15)
chords(98, 103, [Gm, Dm, ["D1", "Ab1", "F2"], Eo, Bb, ["D1", "A1", "Eb2"]], -14, 0.12, ["Bb3", "A3", "D4", "Eb4", "D4"]); run(99, 103, ["D2", "D2", "E2", "Bb1", "D2"], 80, 1, -17, 0.15, until=C(103, 3.7))
chords(104, 105, [["Bb1", "F2", "D3"], ["F1", "C2", "A2"]], -13, 0.2, ["D4", "F4", "E4"], -20); run(104, 104, ["Bb1"], 96, 2, -18, 0.24); run(106, 106, ["D2"], 100, 2, -15, 0.28, until=C(106, 6.85)); chords(106, 106, [Dm], -13, 0.18, ["F4", "A4"]); mu.add(fade(pad(["D1", "A1", "F2"], C(107, 8.2) - S(107), bright=0.09, attack=1.2, release=0.8), 0.01, 0.6), S(107), -14); mu.add(strings([(0, "D4"), ((C(107, 8.2) - S(107)) * 0.55, "A3")], C(107, 8.2) - S(107), attack=2.0, release=0.8), S(107), -21)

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
