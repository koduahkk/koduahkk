"""Voiceover placement, score and effects for the Great Train Robbery 1-minute test (all synthesised with audio_kit).
Cuts (s): 5.4 night train, 10.9 signal (cab), 16.0 glove, 23.2 men waiting, 26.2 the split, 33.0 human chain,
39.7 money, 46.4 farm, 49.4 board game, 52.6 fingerprint, 57.3 suspects, 60.3 field, 64.0 black, end 65.0."""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
from audio_kit import *  # noqa: E402,F403

T = 65.0
VO = {"A": 0.4, "B": 11.0, "C": 16.2, "D": 23.4, "E": 26.4, "F": 33.2, "G": 39.9, "H": 46.6, "I": 52.8, "J": 57.5}
TEMPO = 1.1

ins = sum([["-i", os.path.join(HERE, "assets", "vo", f"{k}.wav")] for k in VO], [])
mix = ";".join(f"[{i}:a]atempo={TEMPO},adelay={int(t * 1000)}|{int(t * 1000)}[v{i}]" for i, t in enumerate(VO.values()))
subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *ins, "-filter_complex",
                mix + ";" + "".join(f"[v{i}]" for i in range(len(VO))) + f"amix=inputs={len(VO)}:normalize=0,apad=whole_dur={T}",
                "-ac", "1", "-ar", "44100", os.path.join(HERE, "assets", "voiceover.wav")], check=True)

# ---- music: D minor, nocturnal. A low pad and a soft train-rhythm pulse under the map and the night run; the pulse
# stops with the brakes; a held, uneasy chord for the trick and the waiting men; the pulse returns tighter for the
# robbery (split, chain); a brief lift for the money; warmer, sparse chords at the farm; a cold unresolved end.
mu = Track(T)
mu.add(fade(pad(["D2", "A2", "F3"], 10.9, bright=0.18, attack=1.5, release=0.6), 0.01, 0.6), 0, -11)
mu.add(pulse("D2", 10.6, bpm=92, div=2, bright=0.2), 0.4, -13)
mu.add(strings([(0, "A3"), (5.4, "F3")], 10.9, attack=1.8, release=0.6), 0, -19)
mu.add(fade(pad(["C#2", "G2", "E3"], 12.3, bright=0.15, attack=0.4, release=0.8), 0.01, 0.8), 10.9, -12)      # red light: uneasy
mu.add(strings([(0, "E4"), (6.0, "F4")], 12.3, attack=1.5, release=0.8), 10.9, -20)
mu.add(riser(2.8, 65), 20.6, -15)
mu.add(pad(["D2", "A2", "D3"], 3.0, bright=0.2, attack=0.1, release=0.3), 23.2, -11)                           # the men
mu.add(pulse("D2", 13.5, bpm=92, div=4, bright=0.3), 26.2, -12)                                                # the robbery
mu.add(pad(["Bb1", "F2", "D3"], 6.8, bright=0.18, attack=0.3, release=0.3), 26.2, -12)
mu.add(pad(["G1", "D2", "Bb2"], 6.7, bright=0.2, attack=0.3, release=0.4), 33.0, -12)
mu.add(swell(["D2", "A2", "F3", "A3"], 6.7), 39.7, -12)                                                         # the money
mu.add(fade(pad(["F2", "C3", "A3"], 6.2, bright=0.22, attack=0.8, release=0.6), 0.01, 0.6), 46.4, -13)         # the farm
mu.add(strings([(0, "C4"), (3.0, "D4")], 6.2, attack=1.0, release=0.6), 46.4, -20)
mu.add(fade(pad(["D2", "A2", "E3"], 4.7, bright=0.15, attack=0.3, release=0.4), 0.01, 0.4), 52.6, -12)
mu.add(fade(pad(["D2", "A2", "F3", "C4"], 7.7, bright=0.16, attack=1.2, release=2.5), 0.01, 2.5), 57.3, -11)
mu.add(strings([(0, "A4"), (3.0, "G4")], 7.7, attack=1.2, release=2.5), 57.3, -18)
mu.write(os.path.join(HERE, "assets", "music.wav"))

# ---- effects
fx = Track(T)
fx.add(whoosh(0.7, False), 0.1, -15); fx.add(tick(), 0.4, -10); fx.add(tick(), 3.0, -10)                    # map hexes
fx.add(train(5.6, near=[(0, 0.15), (5.4, 0.2)]), 0, -24)                                                       # distant train under the map
fx.add(wind(5.5, 0.4), 5.4, -24)
fx.add(train(5.5, near=[(0, 0.5), (2.5, 1.0), (5.5, 0.8)]), 5.4, -12)                                          # the train passes
fx.add(diesel(5.5, rpm=700, near=[(0, 0.4), (2.2, 1.0), (5.5, 0.5)]), 5.4, -17)
fx.add(train(5.1, speed=[(0, 1), (4.6, 0.05), (5.1, 0)], near=[(0, 0.7), (5.1, 0.7)]), 10.9, -16)           # cab: braking
fx.add(brakes(4.4), 11.2, -15)
fx.add(diesel(12.4, rpm=420, near=[(0, 0.3), (12.4, 0.3)]), 15.4, -24)                                         # idling, far
fx.add(wind(7.2, 0.6), 16.0, -21); fx.add(crickets(10.2, voices=3), 16.0, -30)
fx.add(bolt(0.4), 20.3, -18)                                                                                    # battery clip
fx.add(footsteps(2.4, rate=1.2, surface="gravel", seed=4), 23.4, -20)
fx.add(train(4.0, near=[(0, 0.05), (4.0, 0.2)], seed=7), 22.8, -22)                                             # the train coming
fx.add(diesel(6.8, rpm=520, near=[(0, 0.5), (6.8, 0.3)]), 26.2, -16)                                            # engine pulls away
fx.add(train(6.6, speed=[(0, 0), (1.2, 0), (6.6, 0.35)], near=[(0, 0.6), (6.6, 0.4)], car=20.0, v=10, seed=9), 26.3, -15)
fx.add(bolt(0.6), 27.0, -14)                                                                                    # uncoupling
fx.add(wind(6.7, 0.5), 33.0, -22)
for k in range(11):                                                                                              # bags hand to hand
    fx.add(paper(0.25), 33.6 + k * 0.55, -17); fx.add(boom(0.35, 110), 33.7 + k * 0.55, -26)
fx.add(footsteps(6.0, rate=1.0, surface="gravel", seed=12), 33.2, -24)
fx.add(room_tone(6.7), 39.7, -20)
for k in range(16): fx.add(paper(0.16), 39.95 + k * 0.17, -19)                                                  # bundles land
fx.add(wind(3.0, 0.5), 46.4, -20); fx.add(crickets(3.0, voices=4), 46.4, -26)
fx.add(engine(2.8, near=[(0, 0.4), (2.8, 0.0)], rpm=900, cyl=4), 46.4, -24)                                     # Land Rover off
fx.add(room_tone(3.2), 49.4, -18); fx.add(creak(0.4, rate=2.5, f=400), 49.5, -22)
for k, tt in enumerate([49.7, 49.85, 50.05, 50.3]): fx.add(tick(0.06, 2400 - k * 200), tt, -14)               # dice
fx.add(room_tone(4.7), 52.6, -20); fx.add(whoosh(0.6, True), 53.7, -18); fx.add(tick(), 54.3, -9)               # the ring
fx.add(boom(1.6, 55), 57.3, -16)                                                                                  # sentence
fx.add(wind(4.7, 0.5), 60.3, -18); fx.add(crickets(4.7, voices=2), 60.3, -30)
fx.write(os.path.join(HERE, "assets", "fx.wav"))
