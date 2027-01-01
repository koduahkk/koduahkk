"""End-to-end check against a fake fal server. Free: run with python3 test_studio.py"""
import json
import os
import subprocess
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HERE = Path(__file__).parent
T = Path(tempfile.mkdtemp())
seen, polls = [], {}


class Fake(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def send(self, body, code=200):
        if not isinstance(body, bytes):
            body = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        seen.append((self.path, body))
        rid = f"r{len(seen)}"
        self.send({"request_id": rid, "status_url": f"{BASE}/requests/{rid}/status",
                   "response_url": f"{BASE}/requests/{rid}"})

    def do_GET(self):
        if self.path.startswith("/file/"):
            return self.send((T / self.path[6:]).read_bytes())
        rid = self.path.split("/")[2]
        path, body = seen[int(rid[1:]) - 1]
        if self.path.endswith("/status"):
            polls[rid] = polls.get(rid, 0) + 1
            return self.send({"status": "COMPLETED" if polls[rid] > 1 else "IN_PROGRESS"})
        if "BLOCKED" in body.get("prompt", ""):
            return self.send({"detail": [{"msg": "content policy"}]}, 422)
        if "nano-banana" in path:
            return self.send({"images": [{"url": f"{BASE}/file/a.png"}] * body["num_images"]})
        self.send({"video": {"url": f"{BASE}/file/talk.mp4"}, "seed": 1})


srv = HTTPServer(("127.0.0.1", 0), Fake)
BASE = f"http://127.0.0.1:{srv.server_port}"
threading.Thread(target=srv.serve_forever, daemon=True).start()
ENV = {**os.environ, "FAL_QUEUE_URL": BASE, "STUDIO_PROJECTS": str(T / "projects"), "STUDIO_POLL": "0.05",
       "NO_PROXY": "127.0.0.1", "no_proxy": "127.0.0.1"}


def s(*args, ok=True):
    r = subprocess.run([sys.executable, HERE / "studio.py", *map(str, args)], env=ENV, capture_output=True, text=True)
    assert (r.returncode == 0) == ok, r.stdout + r.stderr
    return r.stdout + r.stderr


def ff(*args):
    subprocess.run(["ffmpeg", "-y", "-v", "error", *map(str, args)], check=True)


# A 6 s "talking" clip: tone at 0.5-2.0 and 3.5-5.0, hard picture cut at 3 s.
ff("-f", "lavfi", "-i", "testsrc=s=540x960:r=24:d=3", "-f", "lavfi", "-i", "color=red:s=540x960:r=24:d=3",
   "-f", "lavfi", "-i", "sine=f=300:d=6", "-filter_complex",
   "[0][1]concat[v];[2]volume='between(t,0.5,2)+between(t,3.5,5)':eval=frame[a]",
   "-map", "[v]", "-map", "[a]", "-pix_fmt", "yuv420p", T / "talk.mp4")
ff("-f", "lavfi", "-i", "color=blue:s=900x1600", "-frames:v", "1", T / "a.png")
ff("-f", "lavfi", "-i", "sine=f=200:d=30", T / "song.mp3")
(T / "p.txt").write_text("copy @video1 with @image1")
(T / "bad.txt").write_text("BLOCKED")
P = T / "projects" / "demo"

s("new", "demo")
assert "shot  2    3.00" in s("breakdown", "demo", T / "talk.mp4")

img = ["image", "demo", "--prompt", T / "p.txt", "--ref", T / "a.png", "--out", "actor"]
assert "$0.60" in s(*img) and not seen, "a dry run must send nothing"
s(*img, "--yes")
s(*img, "--yes")
assert (P / "images/actor_4.png").exists() and (P / "images/actor_v2_4.png").exists()
assert seen[0][0] == "/fal-ai/nano-banana-pro/edit" and seen[0][1]["image_urls"][0].startswith("data:image/jpeg")

vid = ["video", "demo", "--prompt", T / "p.txt", "--image", T / "a.png", "--video", T / "talk.mp4",
       "--seconds", 20, "--out", "part1"]
assert "$18.1" in s(*vid)                      # 1.164 * 0.598 * (20 + 6)
assert "$3.43" in s(*vid, "--draft", "--yes")  # 480p
body = seen[-1][1]
assert body["prompt"] == "copy @Video1 with @Image1" and body["draft"] and body["duration"] == "20" and body["video_urls"][0].startswith("data:video/mp4")
s(*vid, "--yes")
assert seen[-1][1]["resolution"] == "1080p" and not seen[-1][1]["draft"]
s("image", "demo", "--prompt", T / "bad.txt", "--out", "x", "--yes", ok=False)
assert json.loads((P / "jobs.json").read_text())[-1]["status"] == "failed"
s("video", "demo", "--prompt", T / "p.txt", "--image", T / "a.png", "--seconds", 40, "--out", "z", ok=False)

# An interrupted job is collected without paying twice.
jobs = json.loads((P / "jobs.json").read_text())
jobs[0]["status"] = "running"
(P / "jobs.json").write_text(json.dumps(jobs))
(P / "images/actor_1.png").unlink()
n = len(seen)
s("resume", "demo")
assert (P / "images/actor_1.png").exists() and len(seen) == n

# Edit: pauses cut, then captions and music.
clip = P / "clips/part1_v2.mp4"
s("autocut", "demo", clip)
e = json.loads((P / "edit.json").read_text())
assert len(e["clips"]) == 2 and abs(e["clips"][0]["in"] - 0.43) < 0.06, e
want = sum(c["out"] - c["in"] for c in e["clips"])
e["music"] = {"src": str(T / "song.mp3"), "start": 2}
e["captions"] = [{"text": "top title", "start": 0, "end": 1, "y": 0.2}]
(P / "edit.json").write_text(json.dumps(e))
s("edit", "demo")
final = P / "final/demo - FINAL ad v1.mp4"
info = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-of", "json", final]))
v, au = info["streams"]
assert (v["width"], v["height"], v["r_frame_rate"]) == (1080, 1920, "30/1")
assert abs(float(v["duration"]) - want) < 0.08 and abs(float(au["duration"]) - float(v["duration"])) < 0.06
print("all checks passed; sample:", final)
