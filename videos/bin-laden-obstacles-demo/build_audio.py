"""Score + effects for the obstacles demo (all synthesised with audio_kit) and the placed voiceover.
Cuts (s): 8.8 obstacle, 15.4 studio, 19.4 x-ray, 23.0 newsreel, 29.4 stat, 33.0 scope, end 38.0."""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
from audio_kit import *  # noqa: E402,F403

T = 38.0
VO = {"A": 0.5, "B": 8.95, "C": 15.6, "D": 23.15, "E": 29.6, "F": 33.15}

# voiceover: each line at its slot (near-continuous, like the references)
ins = sum([["-i", os.path.join(HERE, "assets", "vo", f"{k}.mp3")] for k in VO], [])
mix = ";".join(f"[{i}:a]adelay={int(t * 1000)}|{int(t * 1000)}[v{i}]" for i, t in enumerate(VO.values()))
subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *ins, "-filter_complex",
                mix + ";" + "".join(f"[v{i}]" for i in range(len(VO))) + f"amix=inputs={len(VO)}:normalize=0,apad=whole_dur={T}",
                "-ac", "1", "-ar", "44100", os.path.join(HERE, "assets", "voiceover.wav")], check=True)

# music: D minor, 92 bpm. Route = tense ostinato; obstacle = it tightens; studio = cool, open; newsreel = low and
# mournful; stat = a lift; scope = drops to a held drone
mu = Track(T)
mu.add(pad(["D2", "A2"], 8.8, bright=0.15, attack=1.5, release=0.6), 0, -8)
mu.add(pulse("D2", 8.8, bpm=92, bright=0.22), 0.0, -9)
mu.add(riser(1.6, 73), 7.2, -10)
mu.add(pulse("D2", 6.6, bpm=92, div=4, bright=0.32), 8.8, -8)
mu.add(pad(["D2", "A2", "F3"], 6.6, bright=0.25, attack=0.3, release=0.4), 8.8, -9)
mu.add(strings([(0, "A4"), (3.3, "A#4")], 6.6, attack=1.0, release=0.3), 8.8, -13)
mu.add(pad(["F2", "C3", "A3", "E4"], 7.6, bright=0.3, attack=0.6, release=1.0), 15.4, -10)   # hardware: Fmaj7, cool
mu.add(strings([(0, "C5"), (4.0, "E5")], 7.6, attack=1.4, release=0.8), 15.4, -17)
mu.add(pad(["A#1", "F2", "D3"], 6.4, bright=0.06, attack=0.2, release=1.0), 23.0, -7)      # 1980: sombre
mu.add(strings([(0, "D4"), (3.2, "C#4")], 6.4, attack=1.6, release=1.0), 23.0, -14)
mu.add(swell(["D3", "F3", "A3", "D4"], 3.6), 29.4, -8)                                     # 23 SEALs: lift
mu.add(fade(pad(["D1", "D2", "A2"], 5.0, bright=0.08, attack=0.1, release=0.2), 0.01, 2.0), 33.0, -6)
mu.write(os.path.join(HERE, "assets", "music.wav"))

# effects
fx = Track(T)
fx.add(boom(2.5, 46), 0.05, -10)                                   # open on the map
for t in (2.2, 5.6):                                               # hex pops / map ticks
    fx.add(clicks(0.25, rate=30, seed=int(t * 10)), t, -16)
fx.add(whoosh(1.0, True), 7.9, -10)
for s, p, near in ((1, -0.2, [(0, 0.5), (3, 0.9), (6.6, 0.7)]), (2, 0.3, [(0, 0.3), (6.6, 0.5)])):
    fx.add(pan(heli_ext(6.6, near=near, seed=s), p), 8.8, -5)      # low, fast flight
fx.add(boom(2.0, 55), 9.0, -12)                                    # "The first obstacle"
fx.add(whoosh(0.9, False), 14.9, -11)
fx.add(room_tone(7.6), 15.4, -18)                                  # studio: quiet hall
fx.add(boom(1.5, 70), 16.0, -18)                                   # spotlight clunk-ish thud
fx.add(riser(0.8, 220), 18.7, -16); fx.add(whoosh(0.7, True), 19.1, -14)  # into x-ray
fx.add(whoosh(1.2, False), 22.5, -10)
fx.add(filt(noise(6.4, "pink"), "bp", (300, 3000)) * 0.05, 23.0, -12)  # projector-ish hiss under the newsreel
fx.add(clicks(6.4, rate=18, seed=9), 23.0, -22)                    # film sprocket clatter
fx.add(boom(3.0, 40), 26.4, -12)                                   # "ended in disaster"
fx.add(whoosh(0.8, True), 28.9, -12)
fx.add(clicks(1.6, rate=14, seed=3), 30.2, -16)                    # figures ticking red
fx.add(wind(5.0), 33.0, -14)                                       # high above the compound
fx.add(boom(2.5, 50), 33.1, -14)
fx.write(os.path.join(HERE, "assets", "fx.wav"))
print("wrote voiceover/music/fx")
