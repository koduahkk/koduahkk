#!/usr/bin/env python3
"""Turn product facts plus your own footage into captioned 9:16 TikTok videos.

  python ugc.py new garlic-press       create a project folder to fill in
  python ugc.py script garlic-press    write three script angles
  python ugc.py render garlic-press    voice, caption and render them
"""
import argparse
import base64
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PROJECTS = ROOT / "projects"
W, H, FPS = 1080, 1920, 30
SCENE_GAP = 0.2  # seconds of air after each line
IMAGES = {".jpg", ".jpeg", ".png", ".webp"}
VIDEOS = {".mp4", ".mov", ".m4v", ".webm"}

TEMPLATE = {
    "name": "EDIT: short product name, e.g. garlic press",
    "problem": "EDIT: one full sentence about the everyday problem.",
    "solution": "EDIT: one full sentence on what the product does about it.",
    "facts": [
        "EDIT: a fact you can prove from the listing or by looking.",
        "EDIT: a second fact.",
        "EDIT: a third fact.",
    ],
    "steps": ["EDIT: first step of using it.", "EDIT: second step."],
    "best_for": "EDIT: who it suits, e.g. people who cook most nights",
    "i_used_it": False,
    "affiliate": True,
    "ai_media": [],
    "voice_id": "EXAVITQu4vr4xnSDxMaL",
    "font": "Arial",
}

EXPERIENCE = re.compile(
    r"\b(i|we)(['’]ve| have)?( \w+)? (used|tried|tested|bought|love|loved|swear by|use)\b"
    r"|\b(i|we)(['’]m| am| are) obsessed\b|\bchanged my life\b|\bmy (honest )?review\b",
    re.I,
)
RISKY = re.compile(
    r"\b(cures?|heals?|treats?|guaranteed?|miracle|clinically|fda|lose weight|weight loss"
    r"|risk[- ]free|100%|doctor[- ]recommended)\b",
    re.I,
)


class UgcError(Exception):
    pass


# ---------- project and scripts ----------

def project_dir(name):
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*", name):
        raise UgcError("Project names can use letters, numbers, - and _ only.")
    return PROJECTS / name


def load_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise UgcError(f"Missing {path}")
    except json.JSONDecodeError as e:
        raise UgcError(f"{path} has a typo at line {e.lineno}: {e.msg}")


def save_json(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def load_product(folder):
    product = load_json(folder / "product.json")
    missing = [k for k in TEMPLATE if k not in product]
    if missing:
        raise UgcError(f"product.json is missing: {', '.join(missing)}")
    if "EDIT:" in json.dumps(product):
        raise UgcError(f"Fill in every EDIT: line in {folder / 'product.json'} first.")
    if len(product["facts"]) < 3 or not product["steps"]:
        raise UgcError("product.json needs at least 3 facts and 1 step.")
    return product


def list_media(folder):
    return sorted(
        p.name for p in (folder / "media").iterdir()
        if p.suffix.lower() in IMAGES | VIDEOS
    )


def build_scripts(p):
    """Three angles. Every spoken line comes from facts the user supplied."""
    cta = "Tap the product link to see the details."
    return {
        "problem": [
            ("Sound familiar?", p["problem"]),
            ("Here's a fix", p["solution"]),
            ("", p["facts"][0]),
            ("", p["facts"][1]),
            ("Who it's for", f"It suits {p['best_for'].rstrip('.')}."),
            ("Link below", cta),
        ],
        "reasons": [
            ("Before you buy", f"Three things to know about this {p['name']}."),
            ("1", p["facts"][0]),
            ("2", p["facts"][1]),
            ("3", p["facts"][2]),
            ("Link below", cta),
        ],
        "demo": [
            ("Watch this", f"Here's how this {p['name']} works."),
            *[(f"Step {i}", s) for i, s in enumerate(p["steps"], 1)],
            ("Good to know", p["facts"][0]),
            ("Link below", cta),
        ],
    }


def check_script(script, product):
    """Return problems that could get a video removed or mislead buyers."""
    problems = []
    for i, scene in enumerate(script["scenes"], 1):
        text = f"{scene.get('headline', '')} {scene['say']}"
        hit = EXPERIENCE.search(text)
        if hit and not product["i_used_it"]:
            problems.append(
                f"scene {i}: \"{hit.group(0)}\" claims personal use. Reword it, or set "
                "i_used_it to true if you really have used the product."
            )
        hit = RISKY.search(text)
        if hit:
            problems.append(f"scene {i}: \"{hit.group(0)}\" is a risky claim. Reword it.")
        if not scene["say"].strip():
            problems.append(f"scene {i}: nothing to say.")
    return problems


# ---------- voice ----------

def words_from_alignment(alignment):
    """Group ElevenLabs per-character times into (word, start, end)."""
    words, current, start, end = [], "", 0.0, 0.0
    for ch, s, e in zip(
        alignment["characters"],
        alignment["character_start_times_seconds"],
        alignment["character_end_times_seconds"],
    ):
        if ch.isspace():
            if current:
                words.append((current, start, end))
            current = ""
            continue
        if not current:
            start = s
        current += ch
        end = e
    if current:
        words.append((current, start, end))
    return words


def estimated_words(text):
    """Rough timing for silent drafts (about 2.7 words a second)."""
    words, t = [], 0.0
    for w in text.split():
        d = 0.2 + 0.035 * len(w)
        words.append((w, t, t + d))
        t += d
    return words


def speak(text, voice_id, cache):
    """Return (mp3 path, words). Cached, so re-renders don't spend credits."""
    model = "eleven_multilingual_v2"
    key = hashlib.sha256(f"{model}|{voice_id}|{text}".encode()).hexdigest()[:20]
    mp3, meta = cache / f"{key}.mp3", cache / f"{key}.json"
    if not (mp3.exists() and meta.exists()):
        request = urllib.request.Request(
            f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps",
            data=json.dumps({"text": text, "model_id": model}).encode(),
            headers={
                "Content-Type": "application/json",
                "xi-api-key": os.environ.get("ELEVENLABS_API_KEY", "not-set"),
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=90) as r:
                data = json.load(r)
        except urllib.error.HTTPError as e:
            detail = e.read().decode(errors="replace")[:300]
            hint = " Set ELEVENLABS_API_KEY, or use --silent." if e.code == 401 else ""
            raise UgcError(f"ElevenLabs returned {e.code}.{hint}\n{detail}")
        except urllib.error.URLError as e:
            raise UgcError(f"Could not reach ElevenLabs: {e.reason}")
        mp3.write_bytes(base64.b64decode(data["audio_base64"]))
        save_json(meta, data["alignment"])
    return mp3, words_from_alignment(load_json(meta))


# ---------- captions ----------

def ass_time(t):
    cs = max(0, round(t * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def ass_text(s):
    return s.replace("\\", "/").replace("{", "(").replace("}", ")").replace("\n", " ")


def caption_groups(words, size=4):
    """Split into short groups, breaking at sentence punctuation."""
    groups, group = [], []
    for w in words:
        group.append(w)
        if len(group) == size or w[0][-1] in ".,!?;:":
            groups.append(group)
            group = []
    if group:
        groups.append(group)
    return groups


def build_ass(timeline, total, disclosure, font):
    # Text stays clear of TikTok's top bar, right-hand buttons and bottom caption.
    lines = [
        "[Script Info]", "ScriptType: v4.00+", f"PlayResX: {W}", f"PlayResY: {H}",
        "WrapStyle: 0", "ScaledBorderAndShadow: yes", "", "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, "
        "BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, "
        "BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        f"Style: Head,{font},84,&H00111111,&H0,&H00FFFFFF,&H0,-1,0,0,0,100,100,0,0,3,22,0,8,120,120,330,1",
        f"Style: Cap,{font},80,&H00FFFFFF,&H0,&H00000000,&H0,-1,0,0,0,100,100,0,0,1,7,0,2,150,150,560,1",
        f"Style: Tag,{font},34,&H00FFFFFF,&H0,&H60000000,&H0,-1,0,0,0,100,100,0,0,3,10,0,8,60,60,180,1",
        "", "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ]

    def event(start, end, style, text):
        lines.append(f"Dialogue: 0,{ass_time(start)},{ass_time(end)},{style},,0,0,0,,{text}")

    event(0, total, "Tag", ass_text(disclosure))
    for start, duration, headline, words in timeline:
        if headline:
            event(start, start + duration, "Head", ass_text(headline))
        for group in caption_groups(words):
            for i, (_, w_start, w_end) in enumerate(group):
                # Hold each word until the next begins, so captions never blink.
                until = group[i + 1][1] if i + 1 < len(group) else w_end
                text = " ".join(
                    r"{\c&H00E5FF&}" + ass_text(w) + r"{\c&HFFFFFF&}" if j == i else ass_text(w)
                    for j, (w, _, _) in enumerate(group)
                )
                event(start + w_start, start + until, "Cap", text)
    return "\n".join(lines) + "\n"


# ---------- rendering ----------

def run(cmd, cwd=None):
    result = subprocess.run([str(c) for c in cmd], cwd=cwd, capture_output=True, text=True)
    if result.returncode:
        raise UgcError(f"{cmd[0]} failed:\n{result.stderr[-1500:]}")
    return result.stdout


def audio_length(path):
    return float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                      "-of", "csv=p=0", path]))


def compose_still(src, dst):
    """Fit the photo over a blurred copy, at 2x so the slow zoom stays smooth."""
    from PIL import Image, ImageFilter, ImageOps
    size = (W * 2, H * 2)
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
    small = ImageOps.fit(im, (W // 4, H // 4)).filter(ImageFilter.GaussianBlur(14))
    canvas = small.point(lambda v: int(v * 0.6)).resize(size)
    fitted = ImageOps.contain(im, size)
    canvas.paste(fitted, ((size[0] - fitted.width) // 2, (size[1] - fitted.height) // 2))
    canvas.save(dst, quality=95)


def render_segment(src, frames, index, work):
    out = work / f"seg{index}.mp4"
    encode = ["-frames:v", frames, "-an", "-c:v", "libx264", "-preset", "veryfast",
              "-crf", "16", "-pix_fmt", "yuv420p", "-r", FPS, out]
    if src.suffix.lower() in IMAGES:
        still = work / f"still{index}.jpg"
        compose_still(src, still)
        step = 0.10 / frames
        zoom = f"1+{step}*on" if index % 2 == 0 else f"1.1-{step}*on"
        vf = (f"zoompan=z='{zoom}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2'"
              f":d={frames}:s={W}x{H}:fps={FPS},setsar=1")
        run(["ffmpeg", "-y", "-v", "error", "-i", still, "-vf", vf, *encode])
    else:
        graph = (
            f"[0:v]fps={FPS},split[a][b];"
            f"[a]scale={W // 4}:{H // 4}:force_original_aspect_ratio=increase,"
            f"crop={W // 4}:{H // 4},boxblur=10,eq=brightness=-0.15,scale={W}:{H}[bg];"
            f"[b]scale={W}:{H}:force_original_aspect_ratio=decrease[fg];"
            "[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1"
        )
        run(["ffmpeg", "-y", "-v", "error", "-stream_loop", "-1", "-i", src,
             "-filter_complex", graph, *encode])
    return out


def disclosure_text(product, scenes, silent):
    parts = []
    if any(s["media"] in product["ai_media"] for s in scenes):
        parts.append("AI-generated visuals" + ("" if silent else " and voice"))
    elif not silent:
        parts.append("AI-generated voice")
    if product["affiliate"]:
        parts.append("Ad: I earn commission")
    return "  |  ".join(parts)


def render(folder, name, silent=False):
    product = load_product(folder)
    script = load_json(folder / "scripts" / f"{name}.json")
    problems = check_script(script, product)
    if problems:
        raise UgcError(f"{name}: fix these lines first\n  - " + "\n  - ".join(problems))
    scenes = script["scenes"]
    for i, s in enumerate(scenes, 1):
        if not (folder / "media" / s["media"]).is_file():
            raise UgcError(f"{name}, scene {i}: media/{s['media']} not found")

    work = folder / "work" / name
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    cache = folder / "work" / "voice"
    cache.mkdir(exist_ok=True)

    timeline, segments, sounds, start = [], [], [], 0.0
    for i, s in enumerate(scenes):
        if silent:
            words = estimated_words(s["say"])
            length, source = words[-1][2], ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono"]
        else:
            mp3, words = speak(s["say"], product["voice_id"], cache)
            length, source = audio_length(mp3), ["-i", mp3]
        # Whole frames per scene keep sound and picture locked together.
        frames = math.ceil((length + SCENE_GAP) * FPS)
        duration = frames / FPS
        wav = work / f"seg{i}.wav"
        run(["ffmpeg", "-y", "-v", "error", *source, "-af", "apad", "-t", f"{duration:.6f}",
             "-ar", "48000", "-ac", "1", wav])
        segments.append(render_segment(folder / "media" / s["media"], frames, i, work))
        sounds.append(wav)
        timeline.append((start, duration, s.get("headline", ""), words))
        start += duration
        print(f"  {name}: scene {i + 1}/{len(scenes)}")

    (work / "captions.ass").write_text(
        build_ass(timeline, start, disclosure_text(product, scenes, silent), product["font"]),
        encoding="utf-8")
    for label, files in (("video", segments), ("audio", sounds)):
        (work / f"{label}.txt").write_text("".join(f"file '{f.name}'\n" for f in files))

    out = folder / "output" / f"{name}{'-draft' if silent else ''}.mp4"
    out.parent.mkdir(exist_ok=True)
    loudness = [] if silent else ["-af", "loudnorm=I=-14:TP=-1.5:LRA=11"]
    run(["ffmpeg", "-y", "-v", "error",
         "-f", "concat", "-i", "video.txt", "-f", "concat", "-i", "audio.txt",
         "-vf", "ass=captions.ass", *loudness, "-map", "0:v", "-map", "1:a",
         "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-t", f"{start:.6f}",
         "-movflags", "+faststart", out.resolve()], cwd=work)
    print(f"  saved {out} ({start:.1f}s)")
    return out


# ---------- commands ----------

def cmd_new(args):
    folder = project_dir(args.project)
    if folder.exists():
        raise UgcError(f"{folder} already exists.")
    (folder / "media").mkdir(parents=True)
    save_json(folder / "product.json", TEMPLATE)
    print(f"Created {folder}\n1. Fill in product.json\n2. Put your photos and clips in media/")


def cmd_script(args):
    folder = project_dir(args.project)
    product = load_product(folder)
    media = list_media(folder)
    if not media:
        raise UgcError(f"Add at least one photo or clip to {folder / 'media'} first.")
    (folder / "scripts").mkdir(exist_ok=True)
    for offset, (name, lines) in enumerate(build_scripts(product).items()):
        path = folder / "scripts" / f"{name}.json"
        if path.exists() and not args.force:
            print(f"Kept your existing {path.name} (use --force to replace it)")
            continue
        script = {"scenes": [
            {"headline": h, "say": say, "media": media[(i + offset) % len(media)]}
            for i, (h, say) in enumerate(lines)
        ]}
        save_json(path, script)
        print(f"Wrote {path}")
        for problem in check_script(script, product):
            print(f"  ! {problem}")


def cmd_render(args):
    folder = project_dir(args.project)
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            raise UgcError(f"{tool} is not installed. See README.md.")
    names = [args.only] if args.only else sorted(
        p.stem for p in (folder / "scripts").glob("*.json"))
    if not names:
        raise UgcError(f"No scripts yet. Run: python ugc.py script {args.project}")
    for name in names:
        render(folder, name, args.silent)
    print("Before posting: turn on TikTok's AI-generated content and commercial "
          "content settings, and add the product link.")


def main():
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(required=True)
    p = sub.add_parser("new", help="create a project")
    p.set_defaults(func=cmd_new)
    p.add_argument("project")
    p = sub.add_parser("script", help="write three script angles")
    p.set_defaults(func=cmd_script)
    p.add_argument("project")
    p.add_argument("--force", action="store_true", help="replace existing scripts")
    p = sub.add_parser("render", help="render videos")
    p.set_defaults(func=cmd_render)
    p.add_argument("project")
    p.add_argument("--only", help="render one script, e.g. demo")
    p.add_argument("--silent", action="store_true", help="free draft with no voice")
    args = parser.parse_args()
    try:
        args.func(args)
    except UgcError as e:
        sys.exit(f"Error: {e}")


if __name__ == "__main__":
    main()
