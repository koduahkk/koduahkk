"""Voiceover placement, score and effects for the Bin Laden raid 3-minute remake (all synthesised with audio_kit).
Times are absolute (the 3.8 s title card included) and follow the original video's line timings.
Cuts: 0 title, 3.8 flight, 16.6 cabin, 22.6 board, 26.0 briefing room, 29.4 pass, 34.2 three steps, 47.0 compound,
53.3 wall, 63.0 drone, 73.7 city lights, 79.0 aerial, 84.4 18 minutes, 88.0 desk, 95.7 academy map, 103.0 holo route,
120.5 holo rope, 131.8 holo front, 142.8 backup map, 147.0 watching, 156.6 hex 1, 158.6 crash, 166.3 tail,
171.6 landing, 179.9 the door, end 186.5."""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
from audio_kit import *  # noqa: E402,F403

T = 186.5
TEMPO = 1.08
VO = {"A": 4.0, "B": 16.4, "C": 23.2, "D": 29.6, "E": 34.9, "F": 47.0, "G": 53.3, "H": 63.1, "I": 73.9, "J": 79.2,
      "K": 84.4, "M": 95.7, "N": 103.0, "O": 120.5, "P": 131.8, "Q": 142.8, "R": 147.0, "S": 151.6, "T": 156.9,
      "U": 166.8, "V": 172.6, "W": 180.0}

ins = sum([["-i", os.path.join(HERE, "assets", "vo", f"{k}.wav")] for k in VO], [])
mix = ";".join(f"[{i}:a]atempo={TEMPO},adelay={int(t * 1000)}|{int(t * 1000)}[v{i}]" for i, t in enumerate(VO.values()))
subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *ins, "-filter_complex",
                mix + ";" + "".join(f"[v{i}]" for i in range(len(VO))) + f"amix=inputs={len(VO)}:normalize=0,apad=whole_dur={T}",
                "-ac", "1", "-ar", "44100", os.path.join(HERE, "assets", "voiceover.wav")], check=True)

# ---- music: D minor, tense and restrained. A low drone under the title; a slow pulse under the flight; a hollow
# chord on the target; a driving pulse through the plan; strings for the watch; a riser into the crash, then silence
# for the impact and a low, unresolved chord at the door.
mu = Track(T)
mu.add(fade(pad(["D1", "A1", "D2"], 4.4, bright=0.1, attack=1.0, release=0.8), 0.01, 0.8), 0, -13)          # title drone
mu.add(pad(["D2", "A2", "F3"], 12.8, bright=0.14, attack=2.0, release=0.8), 3.8, -13)                      # the flight
mu.add(pulse("D2", 12.8, bpm=80, div=2, bright=0.2), 3.8, -17)
mu.add(strings([(0, "A3"), (6.0, "F3")], 12.8, attack=2.5, release=1.0), 3.8, -21)
mu.add(pad(["D2", "A2", "F3"], 6.0, bright=0.14, attack=0.3, release=0.6), 16.6, -14)                       # cabin
mu.add(swell(["Bb1", "F2", "D3", "A3"], 6.8), 22.6, -14)                                                     # the target
mu.add(fade(pad(["D2", "A2", "F3", "C4"], 4.8, bright=0.15, attack=0.5, release=0.8), 0.01, 0.8), 29.4, -13)
mu.add(pulse("D2", 12.8, bpm=92, div=2, bright=0.28), 34.2, -14)                                            # three steps
mu.add(pad(["D2", "A2", "F3"], 12.8, bright=0.16, attack=0.4, release=0.6), 34.2, -14)
mu.add(pad(["G1", "D2", "Bb2"], 16.0, bright=0.12, attack=1.5, release=0.8), 47.0, -13)                     # the fortress
mu.add(strings([(0, "D4"), (8.0, "C4")], 16.0, attack=2.0, release=1.0), 47.0, -21)
mu.add(fade(pad(["D2", "A2", "E3"], 10.7, bright=0.1, attack=1.0, release=0.6), 0.01, 0.6), 63.0, -14)     # going in blind
mu.add(riser(2.0, 90), 71.7, -17)
mu.add(pad(["D2", "A2", "F3"], 10.7, bright=0.16, attack=0.6, release=0.6), 73.7, -14)                      # the city
mu.add(pulse("D2", 15.9, bpm=96, div=4, bright=0.3), 84.4, -15)                                             # 18 minutes, the problem
mu.add(pad(["Bb1", "F2", "D3"], 11.3, bright=0.16, attack=0.3, release=0.5), 84.4, -13)
mu.add(swell(["G1", "D2", "Bb2", "Eb3"], 7.3), 95.7, -13)                                                    # the academy
mu.add(pulse("D2", 39.8, bpm=100, div=2, bright=0.3), 103.0, -15)                                          # the plan
mu.add(pad(["D2", "A2", "F3"], 17.5, bright=0.18, attack=1.0, release=0.5), 103.0, -14)
mu.add(pad(["F2", "C3", "A3"], 11.3, bright=0.18, attack=0.5, release=0.5), 120.5, -14)
mu.add(pad(["G2", "D3", "Bb3"], 11.0, bright=0.18, attack=0.5, release=0.6), 131.8, -14)
mu.add(fade(pad(["D2", "A2", "F3"], 4.2, bright=0.12, attack=0.2, release=0.6), 0.01, 0.6), 142.8, -14)
mu.add(strings([(0, "F4"), (4.6, "E4")], 9.6, attack=2.0, release=0.8), 147.0, -18)                       # watching
mu.add(pad(["D2", "A2", "E3"], 9.6, bright=0.12, attack=1.5, release=0.6), 147.0, -14)
mu.add(riser(3.0, 80), 153.6, -14)                                                                           # one detail
mu.add(pulse("D2", 4.6, bpm=110, div=4, bright=0.35), 158.6, -15)                                          # the hover
mu.add(swell(["D1", "A1", "F2", "C3"], 4.0, peak_at=3.0), 159.4, -14)
mu.add(fade(pad(["Bb1", "F2", "D3"], 13.6, bright=0.12, attack=2.5, release=1.5), 0.01, 1.5), 166.3, -15)  # aftermath
mu.add(fade(pad(["D2", "A2", "E3", "G3"], 6.6, bright=0.12, attack=1.0, release=2.5), 0.01, 2.5), 179.9, -13)
mu.add(strings([(0, "A4"), (3.3, "G4")], 6.6, attack=1.5, release=2.5), 179.9, -19)
mu.write(os.path.join(HERE, "assets", "music.wav"))

# ---- effects
fx = Track(T)
fx.add(boom(3.0), 0.3, -19); fx.add(whoosh(1.0, False), 3.2, -20)                                          # title hit
fx.add(heli_ext(12.8, near=[(0, 0.3), (6, 0.6), (12.8, 0.7)], seed=1), 3.8, -16); fx.add(wind(12.8, 0.4), 3.8, -26)
fx.add(heli_int(6.0), 16.6, -17)
fx.add(room_tone(3.4), 22.6, -26); fx.add(paper(0.5), 23.0, -20)
fx.add(room_tone(3.4), 26.0, -25)
fx.add(heli_ext(4.8, near=[(0, 0.2), (2.4, 1.0), (4.8, 0.3)], seed=2), 29.4, -13)                           # the pass
fx.add(whoosh(0.6, False), 34.2, -18)
for t in (37.2, 40.2, 43.2): fx.add(tick(), t, -10)                                                        # 1, 2, 3
fx.add(wind(16.0, 0.35), 47.0, -24); fx.add(crickets(16.0, voices=3), 47.0, -28)
fx.add(clicks(10.7, rate=2), 63.0, -28); fx.add(wind(10.7, 0.2), 63.0, -28)                                 # drone telemetry
fx.add(heli_int(5.3), 73.7, -19)
fx.add(heli_ext(5.4, near=[(0, 0.4), (5.4, 0.9)], seed=3), 79.0, -16)
fx.add(whoosh(0.8, False), 84.2, -18); fx.add(boom(2.0, 55), 84.4, -22)
fx.add(room_tone(7.7), 88.0, -24); fx.add(creak(1.0, rate=1.0, f=300), 90.5, -30)                          # the study
fx.add(whoosh(0.6, False), 95.7, -18); fx.add(tick(), 96.6, -12); fx.add(tick(), 98.2, -12)
fx.add(room_tone(39.8), 103.0, -27)                                                                          # planning room
for t in (106.0, 120.8, 124.3, 132.3, 138.3): fx.add(tick(0.1, 1600), t, -16)
fx.add(whoosh(0.6, False), 142.8, -18); fx.add(tick(), 143.6, -12); fx.add(tick(), 143.8, -12)
fx.add(room_tone(9.6), 147.0, -23)
fx.add(boom(1.8, 60), 156.6, -18); fx.add(tick(), 156.8, -9)                                                  # hex 1
fx.add(heli_ext(7.7, near=[(0, 0.5), (3.0, 1.0), (7.7, 1.0)], seed=4), 158.6, -13)
fx.add(boom(3.5, 42), 163.3, -9); fx.add(bolt(0.8), 163.4, -12); fx.add(bolt(0.6), 163.7, -15)              # the crash
fx.add(wind(3.0, 0.9), 163.4, -16)
fx.add(wind(5.3, 0.5), 166.3, -20); fx.add(bolt(0.5), 166.6, -18); fx.add(creak(1.4, rate=0.8, f=240), 168.2, -22)
fx.add(heli_ext(8.3, near=[(0, 0.6), (4.2, 1.0), (8.3, 0.5)], seed=5), 171.6, -14)
fx.add(footsteps(5.0, rate=1.6, surface="gravel", seed=7), 180.4, -22); fx.add(crickets(6.6, voices=2), 179.9, -28)
fx.write(os.path.join(HERE, "assets", "fx.wav"))
print("wrote voiceover.wav, music.wav, fx.wav")
