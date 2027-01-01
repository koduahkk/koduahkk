#!/usr/bin/env python3
"""Ad Studio: the ugc-ad-mirror SKILL.md workflow, without Arcads.

Images: Nano-Banana Pro, 9:16, 2K. Video: Seedance 2.5, 9:16, 1080p. Both through
fal.ai. The edit is ffmpeg. See README.md.

Paid commands only print their price unless you pass --yes.
"""
import argparse
import base64
import io
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

import requests
from PIL import Image

ROOT = Path(os.environ.get("STUDIO_PROJECTS", Path(__file__).parent / "projects"))
QUEUE = os.environ.get("FAL_QUEUE_URL", "https://queue.fal.run").rstrip("/")
# In a Claude cloud session the proxy swaps in the real key.
FAL_KEY = os.environ.get("FAL_KEY", "set-by-proxy")

IMAGE_EDIT = "fal-ai/nano-banana-pro/edit"
IMAGE_TEXT = "fal-ai/nano-banana-pro"
VIDEO = "bytedance/seedance-2.5/us/reference-to-video"

# fal.ai list prices, read 2027-01-01. Estimates only: the fal dashboard is the real bill.
IMAGE_PRICE = 0.15
VIDEO_PRICE = {"480p": 0.2205, "1080p": 1.164}  # per second; drafts are 480p
# With a reference video the token rate drops, but its seconds are billed too.
REF_FACTOR = {"480p": 0.0128 / 0.0214, "1080p": 0.0140 / 0.0234}

W, H, FPS = 1080, 1920, 30


def die(msg):
    sys.exit(f"error: {msg}")


def run(cmd):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True)
    if r.returncode:
        die(f"{cmd[0]} failed:\n{r.stderr[-1500:]}")
    return r


def probe(path):
    data = json.loads(run(["ffprobe", "-v", "error", "-show_format", "-show_streams",
                           "-of", "json", path]).stdout)
    kinds = [s["codec_type"] for s in data["streams"]]
    return {"duration": float(data["format"]["duration"]), "audio": "audio" in kinds}


def project(name):
    p = ROOT / name
    if not p.is_dir():
        die(f"no project '{name}'. Create it with: studio.py new {name}")
    return p


def need(path):
    path = Path(path)
    if not path.is_file():
        die(f"file not found: {path}")
    return path


# ---------- fal.ai ----------

def image_uri(path):
    img = Image.open(need(path)).convert("RGB")
    img.thumbnail((2048, 2048))
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=92)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def video_uri(path, tmp):
    """Shrink the reference clip so it fits inline in the request."""
    small = tmp / "ref_small.mp4"
    run(["ffmpeg", "-y", "-v", "error", "-i", need(path), "-vf", "scale=720:-2,fps=30",
         "-c:v", "libx264", "-crf", "24", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", small])
    uri = "data:video/mp4;base64," + base64.b64encode(small.read_bytes()).decode()
    small.unlink()
    return uri


def fal(method, url, **kw):
    r = requests.request(method, url, headers={"Authorization": f"Key {FAL_KEY}"}, timeout=120, **kw)
    if r.status_code >= 400:
        raise requests.HTTPError(f"fal returned {r.status_code}: {r.text[:800]}", response=r)
    return r.json()


def load_jobs(p):
    f = p / "jobs.json"
    return json.loads(f.read_text()) if f.exists() else []


def save_job(p, job):
    jobs = [j for j in load_jobs(p) if j["request_id"] != job["request_id"]] + [job]
    tmp = p / "jobs.json.tmp"
    tmp.write_text(json.dumps(jobs, indent=1))
    tmp.replace(p / "jobs.json")


def generate(p, model, payload, cost, out, yes):
    spent = sum(j["cost"] for j in load_jobs(p) if j["status"] != "failed")
    print(f"{model}\nestimated cost ${cost:.2f} (project so far ${spent:.2f})")
    if not yes:
        print("Dry run: nothing was sent. Add --yes to run it.")
        return
    # Never retried automatically: a second submit could be a second charge.
    try:
        r = fal("POST", f"{QUEUE}/{model}", json=payload)
    except requests.RequestException as e:
        die(f"submit failed: {e}\nIf this was a timeout, check the fal dashboard before rerunning.")
    job = {"request_id": r["request_id"], "status_url": r["status_url"],
           "response_url": r["response_url"], "model": model, "cost": round(cost, 3),
           "out": out, "status": "running", "prompt": payload.get("prompt", "")}
    save_job(p, job)
    finish(p, job)


def finish(p, job):
    """Wait for a submitted job and download its files. Safe to run again."""
    print(f"waiting for {job['out']} ({job['request_id']})", flush=True)
    misses = 0
    while True:
        try:
            s = fal("GET", job["status_url"])
            misses = 0
        except requests.RequestException as e:
            misses += 1
            if misses >= 6:
                die(f"lost contact: {e}\nThe job is saved. Run: studio.py resume {p.name}")
            time.sleep(10)
            continue
        if s["status"] == "COMPLETED":
            break
        time.sleep(float(os.environ.get("STUDIO_POLL", 5)))

    def failed(why):
        job.update(status="failed", error=str(why)[:800])
        save_job(p, job)
        die(f"generation failed: {why}")

    if s.get("error"):
        failed(s["error"])
    try:
        res = fal("GET", job["response_url"])
    except requests.HTTPError as e:
        if e.response.status_code in (400, 403, 422):
            failed(e)
        die(f"{e}\nThe job is saved. Run: studio.py resume {p.name}")

    if "video" in res:
        files = [(res["video"]["url"], f"{job['out']}.mp4")]
    else:
        ims = res["images"]
        files = [(im["url"], f"{job['out']}_{i}.png") for i, im in enumerate(ims, 1)]
    job["urls"] = [u for u, _ in files]
    save_job(p, job)
    for url, name in files:
        try:
            with requests.get(url, timeout=300, stream=True) as r:
                r.raise_for_status()
                part = p / (name + ".part")
                with part.open("wb") as f:
                    shutil.copyfileobj(r.raw, f)
                part.replace(p / name)
        except requests.RequestException as e:
            die(f"made, but download failed: {e}\nRun: studio.py resume {p.name}")
        print("saved", p / name)
    job["status"] = "done"
    save_job(p, job)


def free_name(p, folder, out):
    """Never overwrite something that was paid for."""
    taken = {j["out"] for j in load_jobs(p)}
    name, n = f"{folder}/{out}", 2
    while name in taken:
        name, n = f"{folder}/{out}_v{n}", n + 1
    return name


def cmd_image(a):
    p = project(a.project)
    payload = {"prompt": need(a.prompt).read_text().strip(), "num_images": a.n,
               "aspect_ratio": "9:16", "resolution": "2K", "output_format": "png"}
    if a.ref:
        payload["image_urls"] = [image_uri(r) for r in a.ref]
    generate(p, IMAGE_EDIT if a.ref else IMAGE_TEXT, payload, IMAGE_PRICE * a.n,
             free_name(p, "images", a.out), a.yes)


def video_cost(seconds, res, ref_seconds=0):
    if ref_seconds:
        return VIDEO_PRICE[res] * REF_FACTOR[res] * (seconds + ref_seconds)
    return VIDEO_PRICE[res] * seconds


def cmd_video(a):
    p = project(a.project)
    if not 4 <= a.seconds <= 30:
        die("Seedance makes 4 to 30 seconds per Part")
    ref_s = 0
    # Seedance names its references @Image1 and @Video1.
    prompt = re.sub(r"@(image|video)(?=\d)", lambda m: "@" + m[1].capitalize(), need(a.prompt).read_text().strip())
    payload = {"prompt": prompt, "task": "reference",
               "resolution": "1080p", "duration": str(a.seconds), "aspect_ratio": "9:16",
               "generate_audio": not a.no_audio, "draft": a.draft,
               "image_urls": [image_uri(r) for r in a.image]}
    if a.video:
        ref_s = probe(need(a.video))["duration"]
        if not 1.8 <= ref_s <= 30.2:
            die(f"reference clip is {ref_s:.1f}s; it must be 1.8 to 30.2s. Use: studio.py trim")
        payload["video_urls"] = [video_uri(a.video, p)]
    cost = video_cost(a.seconds, "480p" if a.draft else "1080p", ref_s)
    generate(p, VIDEO, payload, cost, free_name(p, "clips", a.out), a.yes)


def cmd_resume(a):
    p = project(a.project)
    todo = [j for j in load_jobs(p) if j["status"] == "running"]
    for j in todo:
        finish(p, j)
    print(f"{len(todo)} job(s) resumed")


# ---------- local video tools ----------

def cmd_new(a):
    if not re.fullmatch(r"[\w-]+", a.project):
        die("use letters, numbers, - and _ in the project name")
    for d in ("refs", "prompts", "images", "clips", "final"):
        (ROOT / a.project / d).mkdir(parents=True, exist_ok=True)
    print("ready:", ROOT / a.project)


def sheet(src, out, count=24, cols=8):
    d = probe(src)["duration"]
    rows = -(-count // cols)
    run(["ffmpeg", "-y", "-v", "error", "-i", src, "-vf",
         f"fps={count / d:.5f},scale=216:384:force_original_aspect_ratio=decrease,"
         f"pad=216:384:-1:-1,tile={cols}x{rows}", "-frames:v", "1", out])


def cmd_breakdown(a):
    p = project(a.project)
    ref = p / "refs" / "original.mp4"
    if need(a.video).resolve() != ref.resolve():
        shutil.copy(a.video, ref)
    d = probe(ref)["duration"]
    log = run(["ffmpeg", "-i", ref, "-vf", "select='gt(scene,0.2)',showinfo", "-f", "null", "-"]).stderr
    edges = [0.0] + [float(t) for t in re.findall(r"pts_time:([\d.]+)", log)] + [d]
    edges = [e for i, e in enumerate(edges) if i == 0 or e - edges[i - 1] > 0.15]
    edges[-1] = d
    sheet(ref, p / "refs" / "sheet.jpg")
    for i, (s, e) in enumerate(zip(edges, edges[1:]), 1):
        frame(ref, (s + e) / 2, p / "refs" / f"shot{i:02}.png")
        print(f"shot {i:2}  {s:6.2f} - {e:6.2f}  ({e - s:.2f}s)")
    print("sheet:", p / "refs" / "sheet.jpg")


def frame(src, t, out):
    run(["ffmpeg", "-y", "-v", "error", "-ss", f"{t:.3f}", "-i", src, "-frames:v", "1", out])
    if not Path(out).exists():
        die(f"no frame at {t}s in {src}")


def cmd_frame(a):
    frame(need(a.video), a.time, a.out)
    print("saved", a.out)


def cmd_trim(a):
    run(["ffmpeg", "-y", "-v", "error", "-ss", a.start, "-to", a.end, "-i", need(a.video),
         "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", "-c:a", "aac", a.out])
    print(f"saved {a.out} ({probe(a.out)['duration']:.2f}s)")


# ---------- edit ----------

def speech_spans(clip, noise):
    d = probe(clip)["duration"]
    log = run(["ffmpeg", "-i", clip, "-af", f"silencedetect=noise={noise}dB:d=0.12",
               "-f", "null", "-"]).stderr
    raw, pos = [], 0.0
    ends = re.findall(r"silence_end: ([\d.]+)", log)
    for i, s in enumerate(re.findall(r"silence_start: (-?[\d.]+)", log)):
        if float(s) > pos:
            raw.append((pos, float(s)))
        pos = float(ends[i]) if i < len(ends) else d
    if d - pos > 0.05:
        raw.append((pos, d))
    spans = []
    for s, e in raw:
        if spans and s - spans[-1][1] <= 0.14:
            spans[-1][1] = max(e, spans[-1][1])
        else:
            spans.append([s, e])
    return [(max(0, s - 0.07), min(d, e + 0.07)) for s, e in spans]


def cmd_autocut(a):
    """First-draft edit: pauses out, zoom changing on each cut."""
    p = project(a.project)
    clips = []
    for c in a.clips:
        for s, e in speech_spans(need(c), a.noise):
            clips.append({"src": str(Path(c).resolve()), "in": round(s, 3), "out": round(e, 3),
                          "zoom": 1.2 if len(clips) % 2 else 1.0, "push": 0.03})
    if not clips:
        die("no speech found")
    f = p / "edit.json"
    if f.exists():
        shutil.copy(f, p / "edit.backup.json")
    f.write_text(json.dumps({"clips": clips, "captions": [], "music": None}, indent=1))
    print(f"{f}: {len(clips)} cuts, {sum(c['out'] - c['in'] for c in clips):.1f}s")


def ass_time(t):
    cs = max(0, round(t * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02}:{cs // 100 % 60:02}.{cs % 100:02}"


def write_ass(captions, path):
    lines = ["[Script Info]", "ScriptType: v4.00+", f"PlayResX: {W}", f"PlayResY: {H}", "WrapStyle: 0",
             "[V4+ Styles]",
             "Format: Name,Fontname,Fontsize,PrimaryColour,OutlineColour,Bold,BorderStyle,Outline,Shadow,"
             "Alignment,MarginL,MarginR,MarginV",
             "Style: D,Inter,70,&H00FFFFFF,&H00000000,-1,1,5,0,5,110,110,0",
             "[Events]", "Format: Layer,Start,End,Style,Text"]
    for c in captions:
        text = re.sub(r"[{}\\]", "", c["text"]).replace("\n", r"\N")
        tags = rf"{{\pos({c.get('x', 0.5) * W:.0f},{c.get('y', 0.7) * H:.0f})" \
               rf"\fs{c.get('size', 70)}\bord{c.get('outline', 5)}}}"
        lines.append(f"Dialogue: 0,{ass_time(c['start'])},{ass_time(c['end'])},D,{tags}{text}")
    path.write_text("\n".join(lines) + "\n")


def cmd_edit(a):
    p = project(a.project)
    edl = json.loads(need(p / "edit.json").read_text())
    work = p / "work"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir()
    keep_audio = edl.get("clip_audio", True)
    clips = edl["clips"]
    for c in clips:  # paths may be relative to the project
        c["src"] = str(need(p / c["src"]))
    parts = []
    for i, c in enumerate(clips):
        zoom, push = c.get("zoom", 1), c.get("push", 0)
        # Snap to whole frames so picture, sound and captions can't drift apart.
        n = max(1, round((c["out"] - c["in"]) * FPS))
        c["out"] = c["in"] + n / FPS
        length = n / FPS
        vf = f"setpts=PTS-STARTPTS,fps={FPS}"
        if zoom != 1 or push:
            # 2x canvas keeps the slow push from shaking.
            vf += (f",scale={2 * W}:{2 * H}:force_original_aspect_ratio=increase,crop={2 * W}:{2 * H},"
                   f"zoompan=z='{zoom}+{push}*on/{n}':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2.5'"
                   f":d=1:s={W}x{H}:fps={FPS}")
        else:
            vf += f",scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}"
        vf += f",setsar=1,tpad=stop_mode=clone:stop_duration=1,trim=end_frame={n}"
        cmd = ["ffmpeg", "-y", "-v", "error", "-ss", f"{c['in']:.3f}", "-t", f"{length:.3f}", "-i", c["src"]]
        if keep_audio and probe(c["src"])["audio"]:
            src = "[0:a]"
        else:
            cmd += ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]
            src = "[1:a]"
        af = (f"{src}aformat=sample_rates=48000:channel_layouts=stereo,apad,atrim=end={length:.5f},"
              f"afade=t=in:d=0.01,afade=t=out:st={max(0, length - 0.01):.5f}:d=0.01")
        out = work / f"{i:03}.mkv"
        run(cmd + ["-filter_complex", f"[0:v]{vf}[v];{af}[a]", "-map", "[v]", "-map", "[a]",
                   "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-pix_fmt", "yuv420p",
                   "-c:a", "pcm_s16le", out])
        parts.append(out)
    (work / "list.txt").write_text("".join(f"file '{x.name}'\n" for x in parts))
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-i", work / "list.txt", "-c", "copy", work / "cut.mkv"])
    total = sum(c["out"] - c["in"] for c in clips)

    write_ass(edl.get("captions", []), work / "captions.ass")
    cmd = ["ffmpeg", "-y", "-v", "error", "-i", work / "cut.mkv"]
    graph = f"[0:v]ass='{work / 'captions.ass'}'[v];"
    music = edl.get("music")
    if music:
        cmd += ["-ss", str(music.get("start", 0)), "-i", need(p / music["src"])]
        fade = music.get("fade_out", 0.6)
        graph += (f"[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={music.get('volume', 0.15)},"
                  f"afade=t=out:st={max(0, total - fade):.3f}:d={fade}[m];"
                  f"[0:a][m]amix=inputs=2:duration=first:normalize=0[mix];")
    else:
        graph += "[0:a]anull[mix];"
    graph += "[mix]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]"
    n = 1
    while (out := p / "final" / f"{p.name} - FINAL ad v{n}.mp4").exists():
        n += 1
    run(cmd + ["-filter_complex", graph, "-map", "[v]", "-map", "[a]", "-t", f"{total:.3f}",
               "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-r", str(FPS),
               "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out])
    sheet(out, out.with_suffix(".jpg"))
    shutil.rmtree(work)
    print(f"saved {out} ({probe(out)['duration']:.2f}s)")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    def add(name, fn, help, *args):
        s = sub.add_parser(name, help=help)
        s.set_defaults(fn=fn)
        for names, kw in args:
            s.add_argument(*names.split(), **kw)

    proj, yes = ("project", {}), ("--yes", {"action": "store_true", "help": "spend the money"})
    prompt, out = ("--prompt", {"required": True, "help": "text file"}), ("--out", {"required": True})
    add("new", cmd_new, "create a project", proj)
    add("breakdown", cmd_breakdown, "shots, timings and stills of the original", proj, ("video", {}))
    add("image", cmd_image, "PAID: make images", proj, prompt, out, yes,
        ("--ref", {"action": "append", "default": [], "help": "repeat: @image1, @image2..."}),
        ("--n", {"type": int, "default": 4, "choices": range(1, 5)}))
    add("video", cmd_video, "PAID: make a Part", proj, prompt, out, yes,
        ("--image", {"action": "append", "required": True, "help": "repeat: @image1, @image2..."}),
        ("--video", {"help": "trimmed piece of the original: @video1"}),
        ("--seconds", {"type": int, "required": True}),
        ("--draft", {"action": "store_true", "help": "cheap 480p test"}),
        ("--no-audio", {"action": "store_true"}))
    add("resume", cmd_resume, "collect paid jobs that were interrupted", proj)
    add("frame", cmd_frame, "grab one frame", ("video", {}), ("time", {"type": float}), ("out", {}))
    add("trim", cmd_trim, "cut a piece out", ("video", {}), ("start", {}), ("end", {}), ("out", {}))
    add("autocut", cmd_autocut, "draft edit.json with pauses removed", proj, ("clips", {"nargs": "+"}),
        ("--noise", {"type": float, "default": -35, "help": "silence level in dB"}))
    add("edit", cmd_edit, "render edit.json into the final ad", proj)
    a = ap.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
