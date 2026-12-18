"""Voiceover placement, score and effects for the Mona Lisa 1-minute test (all synthesised with audio_kit).
Cuts (s): 3.4 map, 6.7 gallery, 13.3 lift, 18.9 stairs, 25.1 door, 30.3 street, 35.9 empty wall, 39.7 covers,
45.3 28 months, 48.9 Mona Lisa (0.6 s dissolve), end ~55.3."""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
from audio_kit import *  # noqa: E402,F403

T = 55.9
VO = {"A": 0.45, "B": 6.8, "C": 13.45, "D": 19.0, "E": 25.2, "F": 30.4, "G": 36.0, "H": 39.8, "I": 45.4}
TEMPO = 1.05

ins = sum([["-i", os.path.join(HERE, "assets", "vo", f"{k}.wav")] for k in VO], [])
mix = ";".join(f"[{i}:a]atempo={TEMPO},adelay={int(t * 1000)}|{int(t * 1000)}[v{i}]" for i, t in enumerate(VO.values()))
subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *ins, "-filter_complex",
                mix + ";" + "".join(f"[v{i}]" for i in range(len(VO))) + f"amix=inputs={len(VO)}:normalize=0,apad=whole_dur={T}",
                "-ac", "1", "-ar", "44100", os.path.join(HERE, "assets", "voiceover.wav")], check=True)

# ---- music: D minor heist. Soft pad under Paris, a light ticking pulse once he is inside, the pulse tightens on
# the stairs and the locked door, releases on the street, drops out for "nobody notices", then a slow swell to the end.
mu = Track(T)
mu.add(fade(pad(["D2", "A2", "F3"], 6.7, bright=0.2, attack=1.5, release=0.4), 0.01, 0.4), 0, -10)
mu.add(strings([(0, "A3"), (3.4, "D4")], 6.7, attack=1.5, release=0.5), 0, -17)
mu.add(pulse("D2", 12.2, bpm=96, div=2, bright=0.22), 6.7, -12)
mu.add(pad(["D2", "A2", "F3"], 6.6, bright=0.18, attack=0.6, release=0.4), 6.7, -12)
mu.add(pad(["A#1", "F2", "D3"], 5.6, bright=0.2, attack=0.3, release=0.4), 13.3, -11)
mu.add(strings([(0, "F4"), (2.8, "E4")], 5.6, attack=0.6, release=0.4), 13.3, -17)
mu.add(pulse("D2", 11.4, bpm=96, div=4, bright=0.3), 18.9, -11)
mu.add(pad(["G1", "D2", "A#2"], 11.4, bright=0.18, attack=0.3, release=0.4), 18.9, -11)
mu.add(riser(1.2, 80), 29.1, -13)
mu.add(pulse("D2", 5.6, bpm=96, div=2, bright=0.25), 30.3, -12)
mu.add(fade(pad(["F2", "C3", "A3"], 5.6, bright=0.22, attack=0.2, release=0.8), 0.01, 0.8), 30.3, -11)
mu.add(fade(pad(["D1", "A1"], 3.8, bright=0.1, attack=0.3, release=0.6), 0.01, 0.6), 35.9, -12)
mu.add(pulse("D2", 5.6, bpm=96, div=2, bright=0.28), 39.7, -12)
mu.add(pad(["D2", "A2", "F3"], 5.6, bright=0.22, attack=0.2, release=0.4), 39.7, -11)
mu.add(swell(["D2", "A2", "F3", "A3"], 10.6), 45.3, -10)
mu.add(fade(pad(["D2", "A2", "D3", "F3"], 10.6, bright=0.22, attack=1.0, release=2.5), 0.01, 2.5), 45.3, -10)
mu.add(strings([(0, "A4"), (3.6, "F4"), (6.4, "D4")], 10.6, attack=1.2, release=2.5), 45.3, -16)
mu.write(os.path.join(HERE, "assets", "music.wav"))

# ---- effects
fx = Track(T)
fx.add(birdsong(3.4, birds=2, seed=3), 0, -18); fx.add(wind(3.4, 0.4), 0, -22)
fx.add(whoosh(0.7, False), 3.1, -12); fx.add(boom(1.6, 52), 3.4, -13)          # into the map
fx.add(tick(), 5.6, -8); fx.add(boom(1.0, 70), 5.62, -17)                      # Paris hex pops
fx.add(reverb(room_tone(6.6), 2.5, 0.4), 6.7, -16)                              # big empty gallery
fx.add(reverb(footsteps(6.4, rate=1.7, surface="wood", seed=2), 2.4, 0.35), 6.8, -13)
fx.add(room_tone(5.6), 13.3, -18)
fx.add(creak(0.5, rate=3, f=700, seed=3), 15.9, -14)                           # the frame comes off its hooks
fx.add(whoosh(0.5, False), 16.1, -16)
fx.add(reverb(room_tone(6.2), 3.0, 0.45), 18.9, -16)                           # stone stairwell
fx.add(reverb(footsteps(2.6, rate=1.5, surface="stone", seed=9), 3.0, 0.5), 18.95, -15)
fx.add(reverb(paper(0.4), 2.0, 0.3), 22.0, -16)
fx.add(room_tone(5.2), 25.1, -17)
fx.add(bolt(0.5), 25.9, -12)                                                   # the locked door rattles
fx.add(footsteps(2.6, rate=1.8, surface="stone", seed=4), 25.3, -16)           # the plumber walks in
fx.add(bolt(0.6), 28.0, -10); fx.add(creak(1.3, rate=1.2, f=520, seed=5), 28.2, -10)
fx.add(wind(1.4, 0.5), 28.8, -18)
fx.add(birdsong(5.6, birds=3, seed=6), 30.3, -16); fx.add(wind(5.6, 0.5), 30.3, -20)
fx.add(footsteps(5.4, rate=1.6, surface="stone", seed=7), 30.4, -14)
fx.add(reverb(room_tone(3.8), 2.5, 0.4), 35.9, -15)
fx.add(paper(0.6), 39.6, -9); fx.add(whoosh(0.6, True), 39.5, -15)             # the front pages
fx.add(paper(0.5), 45.2, -11)
fx.add(boom(2.6, 46), 48.9, -14)
fx.write(os.path.join(HERE, "assets", "fx.wav"))
