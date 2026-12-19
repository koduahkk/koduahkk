"""Voiceover placement, score and effects for the Antwerp diamond heist 1-minute test (all synthesised with audio_kit).
Title card 0-3.5 s, then cuts (s, from the end of the title): 0 map, 8.6 open vault, 13.1 forced boxes, 23.3 ten layers, 27.4 office, 33.4 pass + key, 39.7 pen camera,
44.3 the plate, 52.1 E19 map, 54.3 roadside dump, 57.3 the bags, 61.7 suspects board, 64.5 empty boxes, 67.8 black,
end 68.8."""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
from audio_kit import *  # noqa: E402,F403

OPEN = 3.5   # title card before the story: everything below is timed from the end of it
T = 68.8 + OPEN
VO = {"A": 0.4, "B": 8.8, "C": 13.3, "D": 23.5, "E": 27.6, "F": 39.9, "G": 44.5, "H": 52.3, "I": 57.5, "J": 61.9}
TEMPO = 1.1

ins = sum([["-i", os.path.join(HERE, "assets", "vo", f"{k}.wav")] for k in VO], [])
mix = ";".join(f"[{i}:a]atempo={TEMPO},adelay={int((t + OPEN) * 1000)}|{int((t + OPEN) * 1000)}[v{i}]" for i, t in enumerate(VO.values()))
subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *ins, "-filter_complex",
                mix + ";" + "".join(f"[v{i}]" for i in range(len(VO))) + f"amix=inputs={len(VO)}:normalize=0,apad=whole_dur={T}",
                "-ac", "1", "-ar", "44100", os.path.join(HERE, "assets", "voiceover.wav")], check=True)

# ---- music: E minor, cold and patient. A low pad under the map; a hollow open chord at the vault; strings for the
# scale of the theft; a ticking pulse through the plan (office, pass, pen) that tightens for the weekend; it drops
# out on the motorway, returns low for the evidence, and ends on an unresolved chord.
class Shifted(Track):
    def add(self, x, t, gain=0.0): return super().add(x, t + OPEN, gain)
    def add_abs(self, x, t, gain=0.0): return Track.add(self, x, t, gain)


mu = Shifted(T)
mu.add_abs(fade(pad(["E1", "B1", "E2"], OPEN + 0.6, bright=0.1, attack=1.2, release=0.8), 0.01, 0.8), 0, -13)   # title drone
mu.add(fade(pad(["E2", "B2", "G3"], 8.6, bright=0.16, attack=1.5, release=0.6), 0.01, 0.6), 0, -11)
mu.add(strings([(0, "B3"), (4.5, "G3")], 8.6, attack=2.0, release=0.6), 0, -20)
mu.add(fade(pad(["E2", "B2", "E3"], 4.5, bright=0.12, attack=0.2, release=0.5), 0.01, 0.5), 8.6, -11)     # the open door
mu.add(swell(["C2", "G2", "E3", "B3"], 10.2), 13.1, -13)                                                     # the boxes
mu.add(strings([(0, "E4"), (5.0, "D4")], 10.2, attack=1.6, release=0.8), 13.1, -20)
mu.add(fade(pad(["A1", "E2", "C3"], 4.1, bright=0.2, attack=0.2, release=0.4), 0.01, 0.4), 23.3, -12)    # ten layers
mu.add(pulse("E2", 16.9, bpm=84, div=2, bright=0.22), 27.4, -14)                                             # the plan
mu.add(pad(["E2", "B2", "G3"], 12.3, bright=0.15, attack=1.0, release=0.5), 27.4, -14)
mu.add(pad(["C2", "G2", "E3"], 4.6, bright=0.15, attack=0.3, release=0.5), 39.7, -13)
mu.add(pulse("E2", 7.8, bpm=84, div=4, bright=0.3), 44.3, -13)                                                # the weekend
mu.add(pad(["D2", "A2", "F3"], 7.8, bright=0.18, attack=0.3, release=0.4), 44.3, -12)
mu.add(riser(1.6, 80), 50.5, -16)
mu.add(fade(pad(["E2", "B2"], 5.2, bright=0.1, attack=0.2, release=0.8), 0.01, 0.8), 52.1, -16)            # motorway: thin
mu.add(fade(pad(["G2", "D3", "B3"], 4.4, bright=0.2, attack=0.6, release=0.5), 0.01, 0.5), 57.3, -13)      # the evidence
mu.add(fade(pad(["E2", "B2", "G3", "D4"], 7.1, bright=0.15, attack=1.0, release=2.5), 0.01, 2.5), 61.7, -11)
mu.add(strings([(0, "B4"), (2.8, "A4")], 7.1, attack=1.0, release=2.5), 61.7, -18)
mu.write(os.path.join(HERE, "assets", "music.wav"))

# ---- effects
fx = Shifted(T)
fx.add_abs(boom(3.0), 0.3, -19); fx.add_abs(whoosh(1.0, False), OPEN - 0.6, -20)                    # title hit
fx.add(whoosh(0.7, False), 0.1, -15); fx.add(tick(), 2.2, -10)                                          # map hex
fx.add(room_tone(4.5), 8.6, -26); fx.add(creak(1.6, rate=1.2, f=380), 8.8, -22)                         # vault door
fx.add(room_tone(10.2), 13.1, -27)
for k in range(6): fx.add(bolt(0.5), 14.0 + k * 1.4, -24)                                                # boxes, forced
fx.add(whoosh(0.6), 23.3, -18)
for k in range(10): fx.add(tick(0.1, 1500 + k * 60), 23.6 + k * 0.33, -14)                               # the ten rings
fx.add(room_tone(6.0), 27.4, -26)
fx.add(paper(0.5), 33.6, -18); fx.add(bolt(0.5), 35.2, -22)                                              # card, keys
fx.add(room_tone(4.6), 39.7, -27); fx.add(clicks(1.2, rate=3), 41.5, -24)                                # pen camera
fx.add(room_tone(7.8), 44.3, -25); fx.add(footsteps(2.0, rate=1.4, surface="concrete", seed=3), 44.4, -22)
fx.add(bolt(0.5), 47.7, -16)                                                                             # the plate meets the sensor
fx.add(whoosh(0.6, False), 52.1, -18); fx.add(tick(), 54.1, -10)
fx.add(wind(3.0, 0.5), 54.3, -22); fx.add(engine(3.0, near=[(0, 0.4), (1.5, 1.0), (3.0, 0.3)], rpm=2600), 54.3, -20)
fx.add(footsteps(2.6, rate=1.8, surface="gravel", seed=5), 54.5, -19)
fx.add(birdsong(4.4, birds=2), 57.3, -26); fx.add(wind(4.4, 0.3), 57.3, -25); fx.add(paper(0.6), 58.4, -18)
fx.add(whoosh(0.6, False), 61.7, -17); fx.add(tick(), 62.0, -12)
fx.add(room_tone(3.3), 64.5, -26); fx.add(boom(3.0), 64.5, -17)
fx.write(os.path.join(HERE, "assets", "fx.wav"))
print("wrote voiceover.wav, music.wav, fx.wav")
