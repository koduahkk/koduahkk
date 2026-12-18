"""Voiceover placement, score and effects for the Hitler opening remake (first 60 s) (all synthesised with audio_kit).
Cuts (s): 9.2 roadside (whip), 13.87 map, 19.45 pram (after red flash), 22.25 fly-over, 23.7 sniper, 26.5 map pull-back, end 31.4."""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
from audio_kit import *  # noqa: E402,F403

T = 62.2
VO = {"A": 0.35, "B": 5.65, "C": 9.3, "D": 13.95, "F": 20.3, "G": 22.45, "H": 27.75, "I": 31.55, "J": 37.1, "K": 40.75, "L": 45.7, "M": 50.0, "N": 57.0}
TEMPO = 1.05  # a touch quicker than the raw take, to sit as continuously as the reference narration

ins = sum([["-i", os.path.join(HERE, "assets", "vo", f"{k}.wav")] for k in VO], [])
mix = ";".join(f"[{i}:a]atempo={TEMPO},adelay={int(t * 1000)}|{int(t * 1000)}[v{i}]" for i, t in enumerate(VO.values()))
subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *ins, "-filter_complex",
                mix + ";" + "".join(f"[v{i}]" for i in range(len(VO))) + f"amix=inputs={len(VO)}:normalize=0,apad=whole_dur={T}",
                "-ac", "1", "-ar", "44100", os.path.join(HERE, "assets", "voiceover.wav")], check=True)

# ---- music: F minor. Quiet strings over the valley, a low pulse joins on the map, everything drops on the red flash,
# then a tense ostinato under the obstacle, a swell into the pull-back.
mu = Track(T)
mu.add(fade(pad(["F2", "C3", "G#3"], 13.9, bright=0.18, attack=2.5, release=0.4), 0.01, 0.4), 0, -9)
mu.add(strings([(0, "C4"), (4.6, "C#4"), (9.2, "C4")], 13.9, attack=2.0, release=0.4), 0, -15)
mu.add(pulse("F2", 5.6, bpm=100, div=2, bright=0.25), 13.87, -9)
mu.add(pad(["F2", "C3", "F3", "G#3"], 5.6, bright=0.22, attack=0.2, release=0.2), 13.87, -10)
mu.add(riser(1.3, 87), 18.15, -9)
mu.add(pulse("F2", 7.05, bpm=100, div=4, bright=0.32), 19.45, -8)
mu.add(pad(["C#2", "G#2", "F3"], 7.05, bright=0.2, attack=0.15, release=0.4), 19.45, -10)
mu.add(strings([(0, "F4"), (3.0, "E4")], 7.05, attack=0.6, release=0.4), 19.45, -16)
mu.add(swell(["F2", "C3", "G#3", "C4"], 4.9), 26.5, -8)
mu.add(fade(pad(["F2", "C3", "G#3"], 4.9, bright=0.2, attack=0.5, release=1.6), 0.01, 1.6), 26.5, -10)
# 31.4-62.2: the other plots. A steady low pulse and dark pad carry the run of ideas; it thins out in the garage,
# then a final swell over the distance chart.
mu.add(pulse("F2", 18.4, bpm=100, div=2, bright=0.26), 31.4, -10)
mu.add(pad(["F2", "C3", "G#3"], 9.0, bright=0.18, attack=1.2, release=0.5), 31.4, -11)
mu.add(pad(["C#2", "G#2", "F3"], 9.4, bright=0.2, attack=0.4, release=0.5), 40.4, -11)
mu.add(strings([(0, "C4"), (3.0, "C#4"), (6.0, "C4")], 9.4, attack=0.8, release=0.5), 40.4, -16)
mu.add(riser(1.4, 82), 48.4, -11)
mu.add(fade(pad(["F1", "C2", "G#2"], 7.0, bright=0.12, attack=0.3, release=1.0), 0.01, 1.0), 49.8, -9)
mu.add(swell(["F2", "C3", "G#3", "C4"], 5.4), 56.8, -9)
mu.add(fade(pad(["F2", "C3", "F3", "G#3"], 5.4, bright=0.2, attack=0.6, release=1.6), 0.01, 1.6), 56.8, -10)
mu.write(os.path.join(HERE, "assets", "music.wav"))

# ---- effects
fx = Track(T)
fx.add(wind(13.9, 0.7), 0, -16)
fx.add(birdsong(13.9, birds=3, seed=4), 0, -15)
# motorcade (shot 1): lead open car passes ~2.7 s, the limousine runs alongside 4–8 s, the rest further back
fx.add(pan(engine(6.0, [(0, 0.05), (2.7, 1.0), (6, 0.1)], rpm=1700, wet=1.0, seed=1), 0.5), 0.0, -9)
fx.add(engine(9.2, [(0, 0.0), (3.0, 0.4), (4.4, 0.95), (8.0, 0.95), (9.2, 0.6)], rpm=1400, cyl=8, wet=1.0, seed=2), 0.0, -8)
fx.add(engine(9.2, [(0, 0.0), (6, 0.25), (9.2, 0.4)], rpm=1300, cyl=4, wet=0.6, seed=3), 0.0, -14)
fx.add(whoosh(0.5, True), 9.0, -9)   # whip pan
# roadside (shot 2): limo 1.5, open car 2.8, truck 4.0 pass the camera from left to right
for tp, rpm, cyl, seed, g in ((1.5, 1400, 8, 4, -7), (2.8, 1700, 6, 5, -8), (4.0, 1100, 6, 6, -6)):
    d = 4.67
    fx.add(pan(engine(d, [(0, 0.0), (tp - 0.5, 0.75), (tp, 1.0), (min(d, tp + 1.0), 0.15), (d, 0.0)], rpm=rpm, cyl=cyl, wet=1.0, seed=seed), 0.3), 9.2, g)
fx.add(wind(4.67, 0.6), 9.2, -18)
# map (shot 3)
fx.add(boom(2.0, 52), 13.87, -12); fx.add(whoosh(0.8, False), 13.6, -12)
fx.add(tick(), 15.77, -6); fx.add(boom(1.2, 70), 15.8, -16)   # target hex pops
fx.add(boom(3.0, 40), 19.3, -6)                                  # red flash impact
# pram (shot 4): gravel steps + a squeaky pram + birds
fx.add(footsteps(2.8, rate=1.9), 19.45, -12); fx.add(creak(2.8, rate=1.9), 19.45, -18); fx.add(birdsong(2.8, 2, 9), 19.45, -17)
fx.add(whoosh(1.0, True), 21.95, -8)                             # fly-over
fx.add(wind(1.45, 1.2), 22.25, -14)
# sniper (shot 6): forest air, birds, the bolt worked
fx.add(birdsong(2.8, 2, 11, 0.4), 23.7, -18); fx.add(filt(noise(2.8, "pink"), "lowpass", 800) * 0.05, 23.7, -14)
fx.add(bolt(), 24.6, -9)
# map pull-back (shot 7)
fx.add(whoosh(1.4, False), 26.4, -11); fx.add(tick(), 30.65, -6); fx.add(boom(1.5, 60), 30.67, -12)
# watcher (31.4): wind in the grass, the convoy far below
fx.add(wind(3.8, 0.7), 31.4, -16); fx.add(birdsong(3.8, 2, 13, 0.5), 31.4, -19)
fx.add(engine(3.8, [(0, 0.3), (2.0, 0.5), (3.8, 0.35)], rpm=1400, cyl=8, wet=1.0, seed=7), 31.4, -18)
# map 3
fx.add(whoosh(0.7, False), 35.0, -12); fx.add(tick(), 35.75, -6); fx.add(boom(1.2, 66), 35.77, -15)
# mine (37.0): the limousine rolls in above, low rumble; the ring pulses
fx.add(engine(3.4, [(0, 0.2), (1.5, 0.8), (3.4, 1.0)], rpm=1300, cyl=8, wet=1.0, seed=8), 37.0, -9)
fx.add(boom(3.0, 38), 37.6, -14); fx.add(tick(), 37.6, -8)
# parade square (40.4): crowd murmur from filtered noise
fx.add(filt(noise(2.6, "pink"), "bandpass", [300, 1400]) * 0.08, 40.4, -12); fx.add(whoosh(0.6, True), 40.2, -12)
# map 4 (43.0)
fx.add(whoosh(0.8, False), 42.8, -12); fx.add(tick(), 44.0, -6); fx.add(tick(), 44.5, -7); fx.add(boom(1.5, 60), 44.02, -14)
# van (45.6): room tone, the convoy outside, the bolt
fx.add(room_tone(4.2), 45.6, -16)
fx.add(pan(engine(4.2, [(0, 0.2), (1.5, 0.9), (3.0, 0.9), (4.2, 0.3)], rpm=1450, cyl=8, wet=1.0, seed=9), -0.2), 45.6, -10)
fx.add(bolt(), 46.4, -9)
# armour (49.8): x-ray switch
fx.add(whoosh(0.6, True), 49.6, -11); fx.add(clicks(0.5), 50.9, -10); fx.add(riser(0.5, 90), 50.6, -14)
# garage (52.2): lamps clunk on row by row, then the headlights
fx.add(room_tone(4.6), 52.2, -14)
for i in range(3):
    fx.add(boom(0.6, 90), 52.6 + i * 0.5, -12); fx.add(tick(), 52.6 + i * 0.5, -10)
fx.add(boom(1.2, 70), 54.6, -9)
# distance chart (56.8)
fx.add(whoosh(1.2, False), 56.6, -11); fx.add(tick(), 60.9, -6); fx.add(boom(1.4, 60), 60.92, -12)
fx.write(os.path.join(HERE, "assets", "fx.wav"))
