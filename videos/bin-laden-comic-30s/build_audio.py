"""Score + sound effects for the comic remake, all synthesised (audio_kit). Writes assets/music.wav and assets/fx.wav.
Cut points (s): 4.40 ridge, 10.38 aerial, 16.48 cabin, 22.05 board, 23.38 approach, 25.72 room, 28.75 bank, end 32.8."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
from audio_kit import *  # noqa: E402,F403

T = 32.8
seg = lambda x, a, b, fin=0.02, fout=0.06: fade(x[: int((b - a) * SR)], fin, fout)  # noqa: E731

# ------------------------------------------------------------------ music (D minor, 96 bpm), ducked under the VO later
mu = Track(T)
mu.add(pad(["D2", "A2"], 5.6, bright=0.12, attack=1.2, release=2.0), 0, -6)            # title → night: low drone, dies away
mu.add(riser(2.0, 73), 8.38, -8)                                                          # helicopters crest the ridge
mu.add(pulse("D2", 11.67, bpm=96, bright=0.25), 10.38, -7)                                # narration starts: ostinato
mu.add(pad(["D2", "A2", "F3"], 11.67, bright=0.22, attack=1.0, release=0.3), 10.38, -9)
mu.add(strings([(0, "A4"), (2.92, "A#4"), (4.6, "A4")], 5.57, attack=1.2, release=0.2), 16.48, -10)  # cabin: high line, rub on "SEALs"
mu.add(pad(["D1", "D2"], 3.7, bright=0.06, attack=0.05, release=0.6), 22.05, -6)          # board: everything drops to a sub drone
mu.add(swell(["D3", "F3", "A3", "C4"], 2.34), 23.38, -6)                                  # build into "most wanted man on Earth"
mu.add(pad(["A#1", "F2", "D3"], 3.03, bright=0.1, attack=0.05, release=0.4), 25.72, -8)   # Washington: still, uneasy
mu.add(strings([(0, "D5")], 3.03, attack=0.8, release=0.6), 25.72, -16)
mu.add(fade(pulse("D2", 4.05, bpm=96, bright=0.3), 0.01, 1.4), 28.75, -6)                 # back in the air
mu.add(fade(pad(["D2", "A2", "F3"], 4.05, bright=0.25, attack=0.3, release=1.4), 0.01, 1.4), 28.75, -9)
mu.write(os.path.join(HERE, "assets", "music.wav"))

# ------------------------------------------------------------------ effects (not ducked)
fx = Track(T)
fx.add(boom(3.0, 44), 0.15, -6)                                                           # title impact
# night on the ridge: wind, crickets, the goat
fx.add(seg(wind(6.0), 4.40, 10.38, 0.6, 0.1), 4.40, -9)
fx.add(seg(crickets(4.6), 4.40, 9.0, 0.5, 1.2), 4.40, -15)
fx.add(bleat(1.1, 380), 5.55, -10)
fx.add(bleat(0.8, 430), 7.15, -17)
# two helicopters rise over the ridge, getting close
for s, p in ((1, -0.3), (2, 0.4)):
    fx.add(pan(heli_ext(2.98, near=[(0, 0.0), (1.4, 0.35), (2.98, 0.9)], seed=s), p), 7.40, -5)
fx.add(boom(2.0, 60), 10.38, -16)                                                         # soft hit on the first line
# aerial: far below, steady, wind at altitude
fx.add(seg(heli_ext(6.1, near=[(0, 0.45), (6.1, 0.35)], seed=3), 10.38, 16.48, 0.01, 0.03), 10.38, -5)
fx.add(seg(wind(6.1), 10.38, 16.48), 10.38, -16)
# inside the cabin
fx.add(seg(heli_int(5.57), 16.48, 22.05, 0.01, 0.02), 16.48, -4)
# the board: whoosh in, impact, paper
fx.add(whoosh(0.7, up=True), 21.40, -10)
fx.add(boom(3.0, 40), 22.05, -3)
fx.add(paper(0.5), 22.10, -16)
# approach: coming at the camera, one passes close at the end of the shot
for s, p, c in ((4, -0.35, 0.8), (5, 0.35, 1.0)):
    fx.add(pan(seg(heli_ext(2.34, near=[(0, 0.3), (2.34, c)], seed=s), 23.38, 25.72, 0.01, 0.03), p), 23.38, -5)
fx.add(whoosh(0.9, up=False), 24.95, -12)
fx.add(boom(2.5, 52), 25.72, -9)                                                          # cut to Washington
# Washington: room tone, someone typing
fx.add(seg(room_tone(3.03), 25.72, 28.75), 25.72, -14)
fx.add(seg(clicks(3.0), 25.72, 28.75), 25.85, -20)
# banking over the slope, fading out
fx.add(fade(heli_ext(4.05, near=[(0, 0.85), (4.05, 0.7)], seed=6), 0.01, 1.4), 28.75, -3)
fx.add(fade(wind(4.05), 0.01, 1.4), 28.75, -17)
fx.add(whoosh(1.0, up=True), 28.55, -13)
fx.write(os.path.join(HERE, "assets", "fx.wav"))
