#!/usr/bin/env python3
"""Synthesised sound for the house style, no samples or AI needed (ffmpeg only).

  sound.py drone -o assets/music.mp3 --dur 120 [--root 55] [--mood tense|dark|hopeful]
      low evolving drone bed with a slow pulse; sits under the voiceover at -20 dB
  sound.py hit   -o assets/hit.wav      deep sub impact for reveals
  sound.py whoosh -o assets/whoosh.wav  soft air swish for graphic draw-ons and cuts
  sound.py rotor -o assets/rotor.wav --dur 6   distant helicopter thump (ambience under S2)
  sound.py sfx shots.json  -o out/sfx.wav     place cues listed in shots.json ("sfx": [["hit", 0.2], ...]
                                               = sound, seconds into the shot) on one track
"""
import argparse, json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
MOODS = {  # chord as ratios over root
    "tense": [1, 1.0595, 1.5, 2],      # root, minor 2nd, fifth, octave
    "dark": [1, 1.1892, 1.5, 2],       # minor
    "hopeful": [1, 1.2599, 1.5, 2.5],  # major + 10th
}


def ff(args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def drone(a):
    f0, ratios = a.root, MOODS[a.mood]
    voices = []
    for i, r in enumerate(ratios):
        f = f0 * r
        # each voice: sine + detuned sine, slow tremolo at different rates so it breathes
        voices.append(f"sine=f={f:.3f}:d={a.dur}[s{i}a];sine=f={f * 1.003:.3f}:d={a.dur}[s{i}b];"
                      f"[s{i}a][s{i}b]amix=2,apulsator=hz={0.05 + i * 0.031:.3f}:amount=0.6,volume={0.5 / (i + 1):.3f}[v{i}]")
    n = len(ratios)
    pulse = (f"sine=f={f0 / 2:.3f}:d={a.dur},volume=0.9,"
             f"apulsator=hz={a.bpm / 60:.4f}:amount=0.9:width=0.3[pl]")
    air = f"anoisesrc=c=brown:d={a.dur}:a=0.12,lowpass=f=400,highpass=f=40[air]"
    mix = "".join(f"[v{i}]" for i in range(n)) + f"[pl][air]amix=inputs={n + 2}:normalize=0," \
          f"lowpass=f=2200,aecho=0.6:0.5:120|340:0.3|0.2,afade=t=in:d=4,afade=t=out:st={a.dur - 5}:d=5," \
          f"loudnorm=I=-20[out]"
    ff(["-filter_complex", ";".join(voices + [pulse, air, mix]), "-map", "[out]", "-ac", "2", "-ar", "44100", a.o])


def hit(a):
    ff(["-filter_complex",
        "sine=f=48:d=2.5,volume=1.0[s];anoisesrc=c=pink:d=0.25:a=0.6,lowpass=f=900[n];"
        "[s][n]amix=2:normalize=0,afade=t=out:st=0.05:d=2.4:curve=exp,"
        "aecho=0.8:0.6:180:0.25,loudnorm=I=-12[o]", "-map", "[o]", "-ac", "2", a.o])


def whoosh(a):
    ff(["-filter_complex",
        "anoisesrc=c=pink:d=1.2:a=0.8,highpass=f=300,lowpass=f=4000,"
        "afade=t=in:d=0.55:curve=qsin,afade=t=out:st=0.55:d=0.65:curve=qsin,"
        "aphaser=type=t:speed=1.2,loudnorm=I=-18[o]", "-map", "[o]", "-ac", "2", a.o])


def rotor(a):
    ff(["-filter_complex",
        f"anoisesrc=c=brown:d={a.dur}:a=0.9,lowpass=f=260,apulsator=hz=5.2:amount=1:width=0.25,"
        f"afade=t=in:d=1,afade=t=out:st={a.dur - 1}:d=1,loudnorm=I=-24[o]", "-map", "[o]", "-ac", "2", a.o])


def sfx(a):
    """Lay per-shot cues (shot.sfx = [[name, offset_s], ...]) on one track matching the cut."""
    cfg = json.load(open(a.shots))
    root = os.path.dirname(os.path.abspath(a.shots))
    cache = os.path.join(root, "out", "sfx_cache"); os.makedirs(cache, exist_ok=True)
    gens = {"hit": hit, "whoosh": whoosh, "rotor": rotor}
    t, cues = 0.0, []
    for s in cfg["shots"]:
        for name, off in s.get("sfx", []):
            p = os.path.join(cache, f"{name}.wav")
            if name in gens and not os.path.exists(p):
                gens[name](argparse.Namespace(o=p, dur=float(s["dur"])))
            cues.append((p if name in gens else os.path.join(root, name), t + float(off)))
        t += float(s["dur"])
    if not cues:
        print("no sfx cues in", a.shots); return
    ins, fc = [], []
    for i, (p, at) in enumerate(cues):
        ins += ["-i", p]; ms = int(at * 1000)
        fc.append(f"[{i}:a]adelay={ms}|{ms}[c{i}]")
    fc.append("".join(f"[c{i}]" for i in range(len(cues))) + f"amix=inputs={len(cues)}:normalize=0,apad=whole_dur={t}[o]")
    ff([*ins, "-filter_complex", ";".join(fc), "-map", "[o]", "-t", f"{t}", a.o])
    print("wrote", a.o)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("drone"); p.add_argument("-o", required=True); p.add_argument("--dur", type=float, default=120)
    p.add_argument("--root", type=float, default=55); p.add_argument("--mood", choices=MOODS, default="tense")
    p.add_argument("--bpm", type=float, default=60)
    for n in ("hit", "whoosh"):
        q = sp.add_parser(n); q.add_argument("-o", required=True); q.add_argument("--dur", type=float, default=2)
    q = sp.add_parser("rotor"); q.add_argument("-o", required=True); q.add_argument("--dur", type=float, default=6)
    q = sp.add_parser("sfx"); q.add_argument("shots"); q.add_argument("-o", required=True)
    a = ap.parse_args()
    {"drone": drone, "hit": hit, "whoosh": whoosh, "rotor": rotor, "sfx": sfx}[a.cmd](a)
