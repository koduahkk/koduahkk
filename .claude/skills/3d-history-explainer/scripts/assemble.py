#!/usr/bin/env python3
"""Assemble a 3D-history-explainer video from shots.json (see SKILL.md).

Per shot: scale/crop to frame, optional Ken Burns move, house grade, trim to `dur`.
Then: dissolves / dips to black, voiceover + ducked music, loudness to -14 LUFS.
Paths in shots.json are relative to the json's folder. Output: <folder>/out/final.mp4
"""
import json, os, subprocess, sys

GRADES = {
    # cool blue-violet night, crushed blacks, low saturation
    "night": "eq=contrast=1.12:brightness=-0.04:saturation=0.72:gamma=0.92,"
             "colorbalance=bs=0.10:bm=0.06:rs=-0.04:rh=-0.02,curves=all='0/0 0.12/0.04 0.85/0.88 1/0.95'",
    # warm hazy memory/day flashback
    "dusk": "eq=contrast=0.95:brightness=0.03:saturation=0.85,colorbalance=rs=0.06:rm=0.05:bh=-0.05,"
            "curves=all='0/0.06 1/1'",
    "hologram": "eq=contrast=1.2:saturation=1.15,colorbalance=bs=0.15:bm=0.12:rm=-0.08",
    "archival": "eq=contrast=1.05:saturation=0.8,colorbalance=rm=0.04:bh=-0.04",
    "none": "null",
}
FINISH = "vignette=angle=PI/4.2,noise=alls=5:allf=t"

MOVES = {  # zoompan expressions; P = shot progress 0..1
    "none": ("1.0", "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"),
    "push": ("1.0+0.06*P", "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"),
    "pull": ("1.06-0.06*P", "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"),
    "pan_l": ("1.08", "(iw-iw/zoom)*(1-P)", "ih/2-(ih/zoom/2)"),
    "pan_r": ("1.08", "(iw-iw/zoom)*P", "ih/2-(ih/zoom/2)"),
    "orbit_l": ("1.06+0.03*P", "(iw-iw/zoom)*(0.8-0.6*P)", "ih/2-(ih/zoom/2)"),
    "orbit_r": ("1.06+0.03*P", "(iw-iw/zoom)*(0.2+0.6*P)", "ih/2-(ih/zoom/2)"),
    "rise": ("1.07", "iw/2-(iw/zoom/2)", "(ih-ih/zoom)*(1-P)"),
}
IMG = (".jpg", ".jpeg", ".png", ".webp")


def run(cmd):
    print(" ".join(cmd[:6]), "...")
    subprocess.run(cmd, check=True)


def trans(s, fps):
    """Transition INTO shot s: (ffmpeg xfade name, seconds)."""
    if s.get("black"):
        return "fadeblack", float(s["black"])
    if s.get("xfade"):
        return "dissolve", float(s["xfade"])
    return "fade", 1.0 / fps  # effectively a hard cut


def render_shot(s, i, root, fps, W, H, tmp, length):
    src = os.path.join(root, s["src"])
    is_img = src.lower().endswith(IMG)
    n = int(round(length * fps))
    p = f"(on/{max(n - 1, 1)})"
    z, x, y = (e.replace("P", p) for e in MOVES[s.get("move", "none")])
    grade = s.get("grade", "night")
    vf = ",".join([
        f"scale={W*2}:{H*2}:force_original_aspect_ratio=increase,crop={W*2}:{H*2}",
        f"zoompan=z='{z}':x='{x}':y='{y}':d={n if is_img else 1}:s={W}x{H}:fps={fps}",
        GRADES[grade], FINISH if grade != "none" else "null",
        f"trim=duration={length:.3f},setpts=PTS-STARTPTS,format=yuv420p"])
    out = os.path.join(tmp, f"shot{i:03d}.mp4")
    inp = ["-loop", "1", "-framerate", str(fps), "-t", f"{length:.3f}", "-i", src] if is_img \
        else ["-stream_loop", "-1", "-t", f"{length:.3f}", "-i", src]
    run(["ffmpeg", "-v", "error", "-y", *inp, "-vf", vf, "-an", "-r", str(fps),
         "-c:v", "libx264", "-crf", "17", "-preset", "fast", out])
    return out


def main(path):
    cfg = json.load(open(path))
    root = os.path.dirname(os.path.abspath(path))
    fps, (W, H) = cfg.get("fps", 30), cfg.get("size", [1920, 1080])
    tmp = os.path.join(root, "out", "tmp"); os.makedirs(tmp, exist_ok=True)
    shots = cfg["shots"]
    tr = [trans(s, fps) for s in shots]
    # clip i = its own duration + the overlap eaten by the transition into shot i+1
    clips = [render_shot(s, i, root, fps, W, H, tmp,
                         float(s["dur"]) + (tr[i + 1][1] if i + 1 < len(shots) else 0))
             for i, s in enumerate(shots)]
    inputs, fc, prev, t = [], [], "[0:v]", 0.0
    for c in clips:
        inputs += ["-i", c]
    for i in range(1, len(clips)):
        t += float(shots[i - 1]["dur"])
        name, d = tr[i]
        fc.append(f"{prev}[{i}:v]xfade=transition={name}:duration={d:.4f}:offset={t:.4f}[v{i}]")
        prev = f"[v{i}]"
    t += float(shots[-1]["dur"])
    vlabel = prev
    n = len(clips)
    audio_in, amix = [], []
    if cfg.get("voiceover"):
        inputs += ["-i", os.path.join(root, cfg["voiceover"])]; vo = n; audio_in.append(vo)
    if cfg.get("music"):
        inputs += ["-stream_loop", "-1", "-i", os.path.join(root, cfg["music"])]; mu = n + len(audio_in)
        db = cfg.get("music_db", -20)
        if cfg.get("voiceover"):
            fc.append(f"[{vo}:a]asplit=2[vo][sc]")
            fc.append(f"[{mu}:a]volume={db}dB,atrim=0:{t:.3f}[m]")
            fc.append("[m][sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[md]")
            fc.append("[vo][md]amix=inputs=2:duration=longest:normalize=0,loudnorm=I=-14:TP=-1.5[a]")
        else:
            fc.append(f"[{mu}:a]volume={db}dB,atrim=0:{t:.3f},loudnorm=I=-14:TP=-1.5[a]")
    elif cfg.get("voiceover"):
        fc.append(f"[{vo}:a]loudnorm=I=-14:TP=-1.5[a]")
    maps = ["-map", vlabel] + (["-map", "[a]"] if cfg.get("voiceover") or cfg.get("music") else [])
    out = os.path.join(root, "out", "final.mp4")
    if len(clips) == 1:
        fc.insert(0, "[0:v]null[v0]"); maps[1] = "[v0]"
    run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(fc), *maps,
         "-t", f"{t:.3f}", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out])
    print("wrote", out, f"({t:.1f}s)")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "shots.json")
