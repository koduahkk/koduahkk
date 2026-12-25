#!/usr/bin/env python3
"""Assemble a 3D-history-explainer video from shots.json (see SKILL.md).

Per shot: scale/crop to frame, optional Ken Burns move, house grade, trim to `dur`.
Then: dissolves / dips to black, voiceover + ducked music + sfx cues, loudness to -14 LUFS.
Paths in shots.json are relative to the json's folder. Output: <folder>/out/final.mp4

A shot whose src is a scene module (.js) is rendered by engine/render.mjs first (in parallel,
cached until the scene file or shot length changes). Its "params" object is passed to the scene.
A top-level "look": "flat" (or per shot) renders the 3D scenes in the comic look.

A shot whose src ends in .collage.json is a 2D cut-out shot, rendered by scripts/collage.py (cached the same way).
A shot's "hud" object draws an overlay with scripts/hud.py (obstacle tag, progress HUD, note, portrait, scope,
readout). Grades include "newsreel" and "colorised" for period flashbacks rendered in the engine.

usage: assemble.py shots.json [--preview] [--jobs N]
  --preview  960x540 @ 15 fps, fast look at the whole cut (out/preview.mp4)
  --draft    640x360 @ 5 fps, a rough moving storyboard to judge voice, sound and timing (out/draft.mp4)

A top-level "soundtrack" is a finished mix: it replaces voiceover, music and sfx and is used unchanged.
A top-level "score" is music from score.py: already set under the voice, so it is neither levelled nor ducked again.
"""
import json, os, re, subprocess, sys, hashlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hud import overlay_png  # noqa: E402
from concurrent.futures import ThreadPoolExecutor

ENGINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "engine")

GRADES = {
    # cool blue-violet night, crushed blacks, low saturation
    "night": "eq=contrast=1.12:brightness=-0.04:saturation=0.72:gamma=0.92,"
             "colorbalance=bs=0.10:bm=0.06:rs=-0.04:rh=-0.02,curves=all='0/0 0.12/0.04 0.85/0.88 1/0.95'",
    # warm hazy memory/day flashback
    "dusk": "eq=contrast=0.95:brightness=0.03:saturation=0.85,colorbalance=rs=0.06:rm=0.05:bh=-0.05,"
            "curves=all='0/0.06 1/1'",
    "hologram": "eq=contrast=1.2:saturation=1.15,colorbalance=bs=0.15:bm=0.12:rm=-0.08",
    "archival": "eq=contrast=1.05:saturation=0.8,colorbalance=rm=0.04:bh=-0.04",
    # fake 1940s newsreel on our own renders (we never use real archive footage without rights):
    # black & white, hard contrast, exposure flicker, gate weave, heavy grain, deep vignette
    "newsreel": "hue=s=0,eq=contrast=1.32:gamma=0.92:brightness='-0.03+0.03*sin(n*2.3)*sin(n*0.77)':eval=frame,"
                "crop=w=iw-16:h=ih-16:x='8+3*sin(n*1.3)+1.5*sin(n*4.7)':y='8+2.5*sin(n*1.9)+1*sin(n*6.1)',"
                "scale=iw+16:ih+16,noise=alls=26:allf=t+u,vignette=angle=PI/3.3",
    # hand-tinted colourised archive: low saturation, warm, same weave and grain
    "colorised": "eq=contrast=1.18:saturation=0.42:gamma=0.95:brightness='-0.02+0.02*sin(n*2.3)*sin(n*0.77)':eval=frame,"
                 "colorbalance=rs=0.06:rm=0.07:bh=-0.08,"
                 "crop=w=iw-12:h=ih-12:x='6+2*sin(n*1.3)':y='6+2*sin(n*1.9)',scale=iw+12:ih+12,noise=alls=18:allf=t+u,vignette=angle=PI/3.6",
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


def fit_image(src, s, W, H, tmp, i):
    """Portrait or square pictures (paintings, posters, covers, portraits) would lose their top and bottom to a
    cover-crop: frame them whole, centred, over a blurred and darkened copy of themselves.
    "fit": "auto" (default: when narrower than 1.3:1) | "contain" (always) | "fill" (always crop to the frame)."""
    from PIL import Image, ImageFilter, ImageEnhance
    mode = s.get("fit", "auto")
    if mode == "fill":
        return src
    im = Image.open(src).convert("RGB")
    if mode == "auto" and im.width / im.height >= 1.3:
        return src
    W2, H2 = W * 2, H * 2
    k = max(W2 / im.width, H2 / im.height)
    bg = im.resize((int(im.width * k) + 1, int(im.height * k) + 1)).crop((0, 0, W2, H2))
    bg = ImageEnhance.Brightness(bg.filter(ImageFilter.GaussianBlur(60))).enhance(0.32)
    h = int(H2 * s.get("fit_height", 0.92)); w = int(im.width * h / im.height)
    if w > W2 * 0.94:
        w = int(W2 * 0.94); h = int(im.height * w / im.width)
    bg.paste(im.resize((w, h), Image.LANCZOS), ((W2 - w) // 2, (H2 - h) // 2))
    out = os.path.join(tmp, f"fit{i:03d}.png")
    bg.save(out)
    return out


def render_shot(s, i, root, fps, W, H, tmp, length):
    src = os.path.join(root, s["src"])
    is_img = src.lower().endswith(IMG)
    if is_img:
        src = fit_image(src, s, W, H, tmp, i)
    n = int(round(length * fps))
    p = f"(on/{max(n - 1, 1)})"
    z, x, y = (e.replace("P", p) for e in MOVES[s.get("move", "none")])
    grade = s.get("grade", "night")
    vf = ",".join([
        f"fps={fps}" if not is_img else "null",  # normalise frame rate first: zoompan emits 1 frame per input frame
        f"scale={W*2}:{H*2}:force_original_aspect_ratio=increase,crop={W*2}:{H*2}",
        f"zoompan=z='{z}':x='{x}':y='{y}':d={n if is_img else 1}:s={W}x{H}:fps={fps}",
        GRADES[grade], FINISH if grade != "none" else "null",
        f"trim=duration={length:.3f},setpts=PTS-STARTPTS,format=yuv420p"])
    out = os.path.join(tmp, f"shot{i:03d}.mp4")
    inp = ["-loop", "1", "-framerate", str(fps), "-t", f"{length:.3f}", "-i", src] if is_img \
        else ["-stream_loop", "-1", "-t", f"{length:.3f}", "-i", src]
    if s.get("hud"):  # HUD overlay (label / progress / note / portrait / scope / readout), fades in after 0.15 s
        png = overlay_png(s["hud"], os.path.join(tmp, f"hud{i:03d}.png"), (W, H), root)
        inp += ["-loop", "1", "-framerate", str(fps), "-t", f"{length:.3f}", "-i", png]
        fin = 0 if s["hud"].get("scope") else 0.15
        fc = (f"[0:v]{vf}[b];[1:v]format=rgba,fade=in:st={fin}:d=0.25:alpha=1[h];"
              f"[b][h]overlay=format=auto:shortest=1,format=yuv420p[o]")
        vargs = ["-filter_complex", fc, "-map", "[o]"]
    else:
        vargs = ["-vf", vf]
    run(["ffmpeg", "-v", "error", "-y", *inp, *vargs, "-an", "-r", str(fps),
         "-c:v", "libx264", "-crf", "17", "-preset", "fast", out])
    got = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out],
                               capture_output=True, text=True).stdout or 0)
    if abs(got - length) > 1.5 / fps:
        sys.exit(f"shot {i} ({s['src']}): rendered {got:.2f}s, expected {length:.2f}s")
    return out


def scene_code(path, seen=None):
    """source of a scene module plus, recursively, the ./ files it imports"""
    seen = {} if seen is None else seen
    path = os.path.normpath(path)
    if path not in seen and os.path.exists(path):
        seen[path] = open(path).read()
        for m in re.findall(r"""(?:from|import)\s*\(?\s*['"](\.{1,2}/[^'"]+)['"]""", seen[path]):
            scene_code(os.path.join(os.path.dirname(path), m), seen)
    return "".join(seen[k] for k in sorted(seen))


def render_scenes(shots, tr, root, fps, W, H, tmp, jobs, look=""):
    """Render every .js shot to an mp4 and point the shot at it."""
    todo, flat2d = [], []
    for i, s in enumerate(shots):
        if s["src"].endswith(".collage.json"):  # 2D cut-out shot: scripts/collage.py (fast, uses every core)
            spec = os.path.join(root, s["src"])
            length = float(s["dur"]) + (tr[i + 1][1] if i + 1 < len(shots) else 0)
            sp = json.load(open(spec))
            files = sorted({os.path.join(os.path.dirname(spec), f) for L in sp["layers"]
                            for f in ([L["src"]] if "src" in L else []) + L.get("srcs", []) + L.get("frames", [])})
            stamp = "".join(f"{f}{os.path.getmtime(f)}" for f in files if os.path.exists(f))
            code = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "collage.py")).read()
            key = hashlib.sha1(f"{open(spec).read()}{stamp}{code}{length}{fps}{W}{H}".encode()).hexdigest()[:10]
            out = os.path.join(tmp, f"collage{i:03d}_{key}.mp4")
            s["src"] = os.path.relpath(out, root)
            s.setdefault("grade", "none")
            if not os.path.exists(out):
                flat2d.append([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "collage.py"),
                               spec, "-o", out, "--dur", f"{length:.3f}", "--fps", str(fps), "--size", f"{W}x{H}"])
            continue
        if not s["src"].endswith((".js", ".mjs")):
            continue
        scene = os.path.join(root, s["src"])
        length = float(s["dur"]) + (tr[i + 1][1] if i + 1 < len(shots) else 0)
        params = json.dumps(s.get("params", {}), sort_keys=True)
        shot_look = s.get("look", look)  # "" = 3D (default), "flat" = comic look
        engine = "".join(open(os.path.join(ENGINE, "lib", f)).read() for f in sorted(os.listdir(os.path.join(ENGINE, "lib"))))
        sib = scene_code(scene)  # the scene and every local file it imports, so editing a shared helper re-renders its users
        key = hashlib.sha1(f"{sib}{engine}{length}{fps}{W}{H}{params}{shot_look}{json.dumps(s.get('warp', ''))}".encode()).hexdigest()[:10]
        out = os.path.join(tmp, f"scene{i:03d}_{key}.mp4")
        s["src"] = os.path.relpath(out, root)
        s.setdefault("grade", "none")  # already graded in-engine
        if not os.path.exists(out):
            todo.append(["node", os.path.join(ENGINE, "render.mjs"), scene, "-o", out, "--dur", f"{length:.3f}",
                         "--fps", str(fps), "--size", f"{W}x{H}", "--params", params]
                        + (["--look", shot_look] if shot_look else []) + (["--warp", json.dumps(s["warp"])] if s.get("warp") else []))
    def go(cmd):
        print("render", os.path.basename(cmd[2]), "->", os.path.basename(cmd[4]))
        out = cmd[4]; part = out[:-4] + ".part.mp4"  # finished files only: an interrupted render is never taken for a cached one
        subprocess.run(cmd[:4] + [part] + cmd[5:], check=True, stderr=subprocess.DEVNULL)
        os.replace(part, out)
    with ThreadPoolExecutor(jobs) as ex:
        list(ex.map(go, todo))
    for cmd in flat2d:
        print("collage", os.path.basename(cmd[2]), "->", os.path.basename(cmd[4]))
        subprocess.run(cmd, check=True)


def main(path, preview=False, jobs=2, draft=False):
    cfg = json.load(open(path))
    root = os.path.dirname(os.path.abspath(path))
    fps, (W, H) = cfg.get("fps", 30), cfg.get("size", [1920, 1080])
    if preview:
        fps, W, H = 15, 960, 540
    if draft:
        fps, W, H = 5, 640, 360
    kind = "draft" if draft else "preview" if preview else "final"
    tmp = os.path.join(root, "out", "tmp" if kind == "final" else f"tmp_{kind}"); os.makedirs(tmp, exist_ok=True)
    shots = cfg["shots"]
    end = 0.0  # running end of the cut: rounding each shot against it keeps a long film in step with its sound
    for s in shots:  # snap to whole frames: xfade ends the cut early if a clip is a fraction of a frame short
        a, end = end, end + float(s["dur"])
        s["dur"] = (round(end * fps) - round(a * fps)) / fps
        for k in ("black", "xfade"):
            if s.get(k):
                s[k] = max(1, round(float(s[k]) * fps)) / fps
    tr = [trans(s, fps) for s in shots]
    cuts = len(shots) > 1 and not any(s.get("black") or s.get("xfade") for s in shots)
    if cuts:  # hard cuts only: the clips are joined end to end, without a filter chain over every shot
        tr = [("cut", 0.0)] * len(shots)
    render_scenes(shots, tr, root, fps, W, H, tmp, jobs, cfg.get("look", ""))
    # clip i = its own duration + the overlap eaten by the transition into shot i+1
    # (+1 spare frame: xfade stops the whole chain if its first input ends even a hair before offset+duration)
    clips = [render_shot(s, i, root, fps, W, H, tmp,
                         float(s["dur"]) + (tr[i + 1][1] + (0 if cuts else 1.0 / fps) if i + 1 < len(shots) else 0))
             for i, s in enumerate(shots)]
    inputs, fc, prev, t = [], [], "[0:v]", 0.0
    if cuts:
        lst = os.path.join(tmp, "clips.txt"); open(lst, "w").write("".join(f"file '{os.path.abspath(c)}'\n" for c in clips))
        clips = [os.path.join(tmp, "joined.mp4")]
        run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", clips[0]])
        shots = [dict(shots[0], dur=sum(s["dur"] for s in shots), sfx=None)] if cfg.get("soundtrack") else shots
    for c in clips:
        inputs += ["-i", c]
    for i in range(1, len(clips)):
        t += float(shots[i - 1]["dur"])
        name, d = tr[i]
        fc.append(f"{prev}[{i}:v]xfade=transition={name}:duration={d:.4f}:offset={t:.4f}[v{i}]")
        prev = f"[v{i}]"
    t = sum(float(s["dur"]) for s in shots) if cuts else t + float(shots[-1]["dur"])
    vlabel = prev
    n = len(clips)
    # audio: voiceover (-16 LUFS) + music bed (-28 LUFS + music_db, ducked under the VO) + sfx track
    stems, k = [], n
    if cfg.get("soundtrack"):  # a finished mix (see build_audio.py of the video): used as it is
        out = os.path.join(root, "out", kind + ".mp4")
        run(["ffmpeg", "-v", "error", "-y", *inputs, "-i", os.path.join(root, cfg["soundtrack"]), *(["-filter_complex", ";".join(fc)] if fc else []),
             "-map", vlabel if fc else "0:v", "-map", f"{n}:a", "-t", f"{t:.3f}", *(["-c:v", "copy"] if cuts else ["-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p"]),
             "-c:a", "aac", "-b:a", "384k", "-movflags", "+faststart", out])
        print("wrote", out, f"({t:.1f}s)"); return
    if any(sh.get("sfx") for sh in shots):
        sfx = os.path.join(root, "out", "sfx.wav")
        subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "sound.py"),
                        "sfx", path, "-o", sfx], check=True)
    else:
        sfx = None
    if cfg.get("voiceover"):
        inputs += ["-i", os.path.join(root, cfg["voiceover"])]; vo = k; k += 1
        fc.append(f"[{vo}:a]loudnorm=I=-16:TP=-2,aresample=44100,asplit=2[vo][sc]"); stems.append("[vo]")
    if cfg.get("score"):       # made for the picture (score.py): its silences and its level under the voice stay as written
        inputs += ["-i", os.path.join(root, cfg["score"])]; fc.append(f"[{k}:a]atrim=0:{t:.3f},volume={cfg.get('music_db', 0)}dB,aresample=44100[m]"); stems.append("[m]"); k += 1
        if cfg.get("voiceover"): fc.append("[sc]anullsink")
    elif cfg.get("music"):
        inputs += ["-stream_loop", "-1", "-i", os.path.join(root, cfg["music"])]; mu = k; k += 1
        fc.append(f"[{mu}:a]atrim=0:{t:.3f},loudnorm=I=-28,volume={cfg.get('music_db', 0)}dB,"
                  f"afade=t=out:st={max(0, t - 3):.3f}:d=3,aresample=44100[m]")
        if cfg.get("voiceover"):
            fc.append("[m][sc]sidechaincompress=threshold=0.05:ratio=4:attack=30:release=500[md]"); stems.append("[md]")
        else:
            stems.append("[m]")
    elif cfg.get("voiceover"):
        fc.append("[sc]anullsink")
    if sfx:
        inputs += ["-i", sfx]; fc.append(f"[{k}:a]volume={cfg.get('sfx_db', 0)}dB,aresample=44100[fx]"); stems.append("[fx]"); k += 1
    if stems:
        fc.append("".join(stems) + f"amix=inputs={len(stems)}:duration=longest:normalize=0,"
                  # bus glue: the references sit at ~-14 LUFS with only ~3 LU of loudness range
                  + ("volume=2dB,alimiter=limit=0.84:level=0,aresample=48000[a]" if cfg.get("score") else "acompressor=threshold=-20dB:ratio=2:attack=20:release=300:makeup=1dB,"
                  "loudnorm=I=-14:LRA=7:TP=-1.5,aresample=48000[a]"))
    maps = ["-map", vlabel] + (["-map", "[a]"] if stems else [])
    out = os.path.join(root, "out", kind + ".mp4")
    if len(clips) == 1:
        fc.insert(0, "[0:v]null[v0]"); maps[1] = "[v0]"
    run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(fc), *maps,
         "-t", f"{t:.3f}", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out])
    print("wrote", out, f"({t:.1f}s)")


if __name__ == "__main__":
    a = sys.argv[1:]
    jobs = int(a[a.index("--jobs") + 1]) if "--jobs" in a else 2
    files = [x for x in a if x.endswith(".json")]
    main(files[0] if files else "shots.json", preview="--preview" in a, jobs=jobs, draft="--draft" in a)
