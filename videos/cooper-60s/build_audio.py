"""Voiceover placement, score and effects for the D. B. Cooper 1-minute test (all synthesised with audio_kit).
Cuts (s): 6.7 counter, 15.1 cabin, 21.2 case, 25.9 money, 31.4 tarmac, 35.8 take-off, 40.4 stairs lowering,
44.6 the jump, 48.9 route map, 52.9 riverbank (0.6 s dissolve), 60.4 forest (0.6 s dissolve), 65.4 black, end 66.4."""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
from audio_kit import *  # noqa: E402,F403

T = 66.4
VO = {"A": 0.35, "B": 7.0, "C": 15.35, "D": 21.45, "E": 26.1, "F": 31.65, "G": 40.65, "H": 49.15, "I": 53.15, "J": 60.65}
TEMPO = 1.1

ins = sum([["-i", os.path.join(HERE, "assets", "vo", f"{k}.wav")] for k in VO], [])
mix = ";".join(f"[{i}:a]atempo={TEMPO},adelay={int(t * 1000)}|{int(t * 1000)}[v{i}]" for i, t in enumerate(VO.values()))
subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *ins, "-filter_complex",
                mix + ";" + "".join(f"[v{i}]" for i in range(len(VO))) + f"amix=inputs={len(VO)}:normalize=0,apad=whole_dur={T}",
                "-ac", "1", "-ar", "44100", os.path.join(HERE, "assets", "voiceover.wav")], check=True)

# ---- music: E minor, slow and cold. A low pad under the map and the airport; a soft pulse once the note is passed,
# tightening through the bomb and the demands; a held suspense chord on the tarmac; the pulse returns for the flight,
# stops dead for the jump; a sparse low chord for the riverbank and a slow, unresolved swell to the end.
mu = Track(T)
mu.add(fade(pad(["E2", "B2", "G3"], 15.1, bright=0.18, attack=1.5, release=0.6), 0.01, 0.6), 0, -11)
mu.add(strings([(0, "B3"), (6.7, "G3"), (11, "A3")], 15.1, attack=1.8, release=0.6), 0, -18)
mu.add(pulse("E2", 16.3, bpm=88, div=2, bright=0.22), 15.1, -12)
mu.add(pad(["C2", "G2", "E3"], 6.1, bright=0.18, attack=0.6, release=0.4), 15.1, -12)
mu.add(pad(["A1", "E2", "C3"], 4.7, bright=0.2, attack=0.2, release=0.4), 21.2, -11)
mu.add(pulse("E2", 5.5, bpm=88, div=4, bright=0.3), 25.9, -12)
mu.add(pad(["E2", "B2", "G3"], 5.5, bright=0.2, attack=0.2, release=0.4), 25.9, -12)
mu.add(fade(pad(["D#2", "A2", "F#3"], 9.0, bright=0.16, attack=0.5, release=0.6), 0.01, 0.6), 31.4, -12)   # suspense on the tarmac
mu.add(pulse("E2", 8.6, bpm=88, div=4, bright=0.32), 36.0, -12)
mu.add(strings([(0, "E4"), (4.4, "F#4")], 8.6, attack=1.0, release=0.4), 36.0, -17)
mu.add(riser(3.5, 70), 41.0, -13)
mu.add(fade(pad(["E1", "B1"], 4.4, bright=0.1, attack=0.2, release=1.0), 0.01, 1.0), 44.6, -12)          # the jump: everything drops away
mu.add(pad(["C2", "G2", "E3"], 4.0, bright=0.18, attack=0.3, release=0.4), 48.9, -12)
mu.add(fade(pad(["A1", "E2", "C3", "E3"], 7.5, bright=0.16, attack=1.0, release=1.0), 0.01, 1.0), 52.9, -12)
mu.add(swell(["E2", "B2", "G3", "B3"], 6.0), 60.4, -11)
mu.add(fade(pad(["E2", "B2", "D3", "G3"], 6.0, bright=0.2, attack=1.0, release=2.5), 0.01, 2.5), 60.4, -11)
mu.add(strings([(0, "B4"), (2.8, "A4")], 6.0, attack=1.2, release=2.5), 60.4, -17)
mu.write(os.path.join(HERE, "assets", "music.wav"))

# ---- effects
fx = Track(T)
fx.add(wind(6.7, 0.5), 0, -22); fx.add(rain(6.7, 0.5, seed=1), 0, -24)
fx.add(whoosh(0.7, False), 0.2, -14); fx.add(tick(), 2.6, -9); fx.add(boom(1.0, 70), 2.62, -18)        # Portland hex
fx.add(reverb(room_tone(8.4), 2.2, 0.35), 6.7, -16)                                                     # terminal hall
fx.add(rain(8.4, 0.8, surface="glass", seed=2), 6.7, -24)
fx.add(reverb(footsteps(2.0, rate=1.6, surface="stone", seed=3), 2.0, 0.3), 7.0, -19)
fx.add(paper(0.5), 11.5, -15)                                                                           # the ticket
fx.add(jet(6.1, inside=True), 15.1, -16)                                                                # cabin
fx.add(paper(0.4), 16.3, -11); fx.add(paper(0.3), 17.6, -14)                                           # the note
fx.add(jet(4.7, inside=True), 21.2, -20)
fx.add(bolt(0.4), 21.35, -13)                                                                           # case latches
fx.add(creak(0.6, rate=2.0, f=500, seed=4), 21.5, -16)
fx.add(room_tone(5.5), 25.9, -18)
for k in range(12): fx.add(paper(0.18), 26.1 + k * 0.17, -20)                                          # bundles landing
for k in range(4): fx.add(boom(0.5, 90), 28.5 + k * 0.45, -20)                                         # packs thud
fx.add(rain(4.4, 1.2, surface="metal", seed=3), 31.4, -17); fx.add(jet(4.4, inside=False, near=[(0, 0.35), (4.4, 0.35)]), 31.4, -22)
fx.add(reverb(footsteps(4.2, rate=1.6, surface="stone", seed=8), 1.5, 0.2), 31.5, -20)
fx.add(jet(4.6, inside=False, near=[(0, 0.4), (1.8, 1.0), (4.6, 0.7)]), 35.8, -11)                    # take-off roar
fx.add(rain(4.6, 1.0, seed=4), 35.8, -22)
fx.add(jet(4.2, inside=False, near=[(0, 0.7), (4.2, 0.8)]), 40.4, -15); fx.add(wind(4.2, 1.0), 40.4, -14)
fx.add(creak(1.6, rate=0.8, f=260, seed=6), 41.3, -13)                                                  # the stair lowers
fx.add(wind(4.3, 1.4), 44.6, -9); fx.add(rain(4.3, 1.2, surface="metal", seed=5), 44.6, -18)          # roaring slipstream
fx.add(footsteps(2.6, rate=1.4, surface="stone", seed=11), 44.7, -16)
fx.add(whoosh(1.2, False), 47.4, -10)                                                                   # he is gone
fx.add(whoosh(0.6, True), 48.6, -16); fx.add(tick(), 49.85, -9); fx.add(tick(), 52.1, -9)               # map hexes
fx.add(wind(7.5, 0.4), 52.9, -20); fx.add(birdsong(7.5, birds=1, seed=6, density=0.2), 52.9, -26)     # the riverbank
fx.add(paper(0.4), 54.0, -18)
fx.add(rain(6.0, 1.0, seed=6), 60.4, -18); fx.add(wind(6.0, 0.6), 60.4, -20)
fx.add(jet(4.5, inside=False, near=[(0, 0.25), (4.5, 0.0)]), 60.4, -24)                               # far away, going
fx.write(os.path.join(HERE, "assets", "fx.wav"))
