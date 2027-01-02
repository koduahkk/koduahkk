#!/usr/bin/env python3
"""The directing step: a reason for every shot, a plan for light and colour, and a rough moving film before real pictures.

  direct.py new script.md -o plan.json     one empty shot per sentence, to be filled in
  direct.py moods | things                 the colour moods / everything the rough pictures can show
  direct.py voice plan.json                record the narration (Daniel); only lines that changed are recorded again
  direct.py check plan.json                what is wrong with the plan (after `rough` also what the camera sees)
  direct.py rough plan.json [--only 3,4]   the rough film: out/rough.mp4  (--only: one picture per shot, out/rough_NN.jpg)
  direct.py sheet plan.json                out/plan.jpg: every shot, its reason, the colours and the tension line
  direct.py shots plan.json                out/shots_draft.json: the shot list with times and notes for shots.json
See references/directing.md for the plan format.
"""
import base64, hashlib, json, os, re, subprocess, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__)); ENG = os.path.join(HERE, "..", "engine"); FONTS = os.path.join(HERE, "..", "assets", "fonts")
VOICE, TEMPO, SR = "onwK4e9ZLuTAKqWW03F9", 1.08, 44100
MOODS = json.load(open(os.path.join(ENG, "assets", "moods.json")))
SIZES = ["extreme", "close", "medium", "full", "wide", "vast"]; MOVES = ["still", "push", "pull", "pan", "rise", "orbit", "follow"]
FEELS = sorted({f for m in MOODS.values() for f in m["feel"]})
VAGUE = re.compile(r"^(what happens( next)?|what (is )?next|and then|nothing|none|tbd|\?*)\W*$", re.I)


def load(p):
    d = json.load(open(p)); d["dir"] = os.path.dirname(os.path.abspath(p)); parts = {str(q["n"]): q for q in d.get("parts", [])}
    for i, s in enumerate(d["shots"], 1):
        s.setdefault("id", i); s.setdefault("say", ""); s["mood"] = s.get("mood") or parts.get(str(s.get("part")), {}).get("mood", "")
    return d


def out(d, *p): os.makedirs(os.path.join(d["dir"], "out"), exist_ok=True); return os.path.join(d["dir"], "out", *p)


# ---------------------------------------------------------------- time
def groups(d):
    """lines spoken in one breath: a new recording starts after a silence, a hold or a new part"""
    g = []
    for s in d["shots"]:
        if not s["say"]: g.append(None); continue
        if g and g[-1] and not s.get("air") and not g[-1][-1].get("hold") and g[-1][-1].get("part") == s.get("part"): g[-1].append(s)
        else: g.append([s])
    return [x for x in g if x]


def take(d, g):
    text = " ".join(s["say"] for s in g); return text, os.path.join(d["dir"], "assets", "vo", hashlib.sha1(text.encode()).hexdigest()[:12])


def voice(d):
    os.makedirs(os.path.join(d["dir"], "assets", "vo"), exist_ok=True); G = groups(d); T = [take(d, g) for g in G]

    def rec(k):
        text, base = T[k]
        if os.path.exists(base + ".json"): return 0
        body = {"text": text, "model_id": "eleven_multilingual_v2", "seed": 2024, "previous_text": T[k - 1][0] if k else "", "next_text": T[k + 1][0] if k + 1 < len(T) else "",
                "voice_settings": {"stability": 0.55, "similarity_boost": 0.75, "style": 0.15, "use_speaker_boost": True}}
        for n in range(5):
            try:
                rq = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps?output_format=mp3_44100_128", json.dumps(body).encode(), {"content-type": "application/json"})
                r = json.load(urllib.request.urlopen(rq, timeout=90)); break
            except urllib.error.HTTPError as e:
                if e.code not in (429, 500, 502, 503) or n == 4: raise SystemExit(f"voice: {e.code} {e.read()[:300]}")
                time.sleep(3 * (n + 1))
        a = r["alignment"]; open(base + ".mp3", "wb").write(base64.b64decode(r["audio_base64"]))
        json.dump({"text": text, "start": a["character_start_times_seconds"], "end": a["character_end_times_seconds"]}, open(base + ".json", "w")); return len(text)
    with ThreadPoolExecutor(3) as ex: n = list(ex.map(rec, range(len(G))))
    print(f"{sum(map(bool, n))} of {len(G)} passages recorded, {sum(n)} characters")


def times(d):
    """gives every shot at/dur; from the recording if there is one, else 2.4 words a second. Returns [(passage, start)] and whether all is recorded"""
    t, vo, real = 0.0, [], True; first = {id(g[0]): g for g in groups(d)}
    for s in d["shots"]:
        if not s["say"]: s["at"], s["dur"] = t, float(s.get("secs", 2.5)); t += s["dur"]; continue
        g = first.get(id(s))
        if not g: continue
        base = take(d, g)[1]; a0 = t; v0 = t + s.get("air", 0.25); c = 0; marks = []
        if os.path.exists(base + ".json"):
            j = json.load(open(base + ".json"))
            for q in g: marks.append((v0 + j["start"][c] / TEMPO, v0 + j["end"][c + len(q["say"]) - 1] / TEMPO)); c += len(q["say"]) + 1
            vo.append((base + ".mp3", v0))
        else:
            real = False; x = v0
            for q in g: y = x + len(q["say"].split()) / 2.4 + 0.25; marks.append((x, y)); x = y + 0.1
        for i, q in enumerate(g):
            q["at"] = a0; end = (marks[i][1] + marks[i + 1][0]) / 2 if i + 1 < len(g) else marks[i][1] + 0.35 + q.get("hold", 0)
            q["dur"] = end - a0; q["word"] = marks[i][0]; a0 = end
        t = a0
    return vo, real


# ---------------------------------------------------------------- checks
def check(d, quiet=False):
    vo, real = times(d); S = d["shots"]; W = []; w = lambda s, m: W.append((s["id"] if s else 0, m)); ids = {s["id"] for s in S}; end = S[-1]["at"] + S[-1]["dur"]; answered = {}
    if len(ids) < len(S): w(None, "two shots have the same id")
    if not d.get("question"): w(None, "the film has no question: what does the viewer want to know from the first minute to the last?")
    for i, s in enumerate(S):
        p = S[i - 1] if i else None; things = {q.get("id"): q for q in s.get("things", [])}
        for k, q in (("feel", "what should the viewer feel?"), ("see", "what should they look at?"), ("want", "what do they want to know after it?")):
            if not s.get(k): w(s, f"no `{k}`: {q}")
        if s.get("feel") and s["feel"] not in FEELS: w(s, f"feel \"{s['feel']}\": use one of {' '.join(FEELS)}")
        if s.get("want") and VAGUE.match(s["want"]): w(s, f"\"{s['want']}\" is not a question about this story")
        if s.get("see") and s["see"] not in things: w(s, f"`see` is \"{s['see']}\" but nothing in the picture has that id")
        if s["mood"] not in MOODS: w(s, f"mood \"{s['mood']}\" does not exist"); continue
        m = MOODS[s["mood"]]
        if s.get("feel") in FEELS and s["feel"] not in m["feel"]: w(s, f"should feel like {s['feel']}, but the light \"{s['mood']}\" says {', '.join(m['feel'])}")
        if s.get("size", "full") not in SIZES: w(s, f"size \"{s['size']}\": {' '.join(SIZES)}")
        if s.get("move", "still") not in MOVES: w(s, f"move \"{s['move']}\": {' '.join(MOVES)}")
        if not isinstance(s.get("tension"), (int, float)): w(s, "no `tension` (0 calm … 10 unbearable)")
        n = len(s["say"].split())
        if n > 20: w(s, f"{n} words over one picture: split it")
        if s["dur"] < 1: w(s, f"only {s['dur']:.1f} s")
        if s["dur"] > 7.5 and s.get("move", "still") == "still" and not any(q.get("to") for q in s.get("things", [])): w(s, f"{s['dur']:.1f} s and nothing moves")
        elif s["dur"] > 10: w(s, f"{s['dur']:.1f} s is long: is there a second picture in it?")
        for a in s.get("answers", []):
            if a == "film": answered["film"] = s["at"]
            elif a not in ids: w(s, f"answers shot {a}, which does not exist")
            elif next(q["at"] for q in S if q["id"] == a) >= s["at"]: w(s, f"answers shot {a} before it was asked")
            else: answered[a] = s["at"]
        if not p: continue
        if p.get("want") and p.get("want") == s.get("want"): w(s, "same question as the shot before: it does not take the story further")
        if s.get("size") == p.get("size") and s.get("from") == p.get("from") and s.get("set") == p.get("set") and s.get("see") == p.get("see"): w(s, "same subject, size and side as the shot before: the cut will look like a mistake")
        if i > 1 and s.get("size", "full") == p.get("size", "full") == S[i - 2].get("size", "full"): w(s, f"third {s.get('size', 'full')} shot in a row")
        if s["mood"] != p["mood"] and s.get("part") == p.get("part") and not s.get("turn"): w(s, f"the light changes from {p['mood']} to {s['mood']} inside a part: say why in `turn`")
        if i > 2:
            L = [q["dur"] for q in S[i - 3:i + 1]]
            if max(L) - min(L) < 0.12 * max(L): w(s, "four shots of the same length in a row: the cutting becomes a clock")
    ten = [(s["at"], s["dur"], s["tension"]) for s in S if isinstance(s.get("tension"), (int, float))]
    if len(ten) == len(S) and end > 20:
        i = 0
        while i < len(ten):                                   # stretches where nothing rises or falls
            j = i
            while j + 1 < len(ten) and max(q[2] for q in ten[i:j + 2]) - min(q[2] for q in ten[i:j + 2]) <= 1: j += 1
            L = ten[j][0] + ten[j][1] - ten[i][0]
            if L > 25: w(S[i], f"{L:.0f} s where the tension does not change (to shot {S[j]['id']}): the viewer leaves here")
            i = j + 1
        hi = max(ten, key=lambda q: (q[2], q[0]))
        if end > 120 and hi[0] < end * 0.55: w(None, f"the strongest moment is at {hi[0]:.0f} s of {end:.0f}: everything after it is weaker")
        if max(q[2] for q in ten if q[0] < 15) < 4: w(None, "nothing happens in the first 15 seconds")
        if max(q[2] for q in ten) - min(q[2] for q in ten) < 4: w(None, "loud and quiet are nearly the same: give the film a low point")
    if not d.get("excerpt") and "film" not in answered: w(None, "no shot answers the question of the film (\"answers\": [\"film\"])")
    gone = [s["id"] for s in S if s.get("must") and s["id"] not in answered]
    for a in gone: w(next(s for s in S if s["id"] == a), "this question must be answered and never is")
    wait = [(s["id"], answered[s["id"]] - s["at"]) for s in S if s["id"] in answered]
    ms = [m for m in (s["mood"] for s in S) if m in MOODS]
    if ms and end > 40 and max(MOODS[m]["bright"] for m in ms) - min(MOODS[m]["bright"] for m in ms if m != "black" or len(set(ms)) == 1) < 0.2: w(None, "the whole film has the same brightness")
    eyes = {}
    f = out(d, "eyes.json")
    if os.path.exists(f):                                     # what the rough camera saw, if the shot is still the same
        E = json.load(open(f)); eyes = {s["id"]: E[key(s)] for s in S if key(s) in E}
    for i, s in enumerate(S):
        e = eyes.get(s["id"])
        if not e or "a" not in e: continue
        for n, k in (("a", "beginning"), ("b", "end")):
            x, y, h, front = e[n]
            if not front or abs(x) > 0.92 or abs(y) > 0.92: w(s, f"{s['see']} is outside the picture at the {k}"); break
            if h > 1.15 and not e.get("person") and s.get("size") != "extreme": w(s, f"{s['see']} is larger than the picture at the {k}: nobody can tell what it is"); break
            if h < 0.025: w(s, f"{s['see']} is a dot at the {k} ({h * 100:.1f}% of the height)"); break
        if e.get("hid"): w(s, f"{s['see']} is hidden behind {e['hid']}")
        q = eyes.get(S[i - 1]["id"]) if i else None
        if q and "b" in q and s["dur"] < 2.6 and abs(q["b"][0] - e["a"][0]) > 0.75: w(s, f"the eye must jump across the screen at the cut ({q['b'][0]:+.1f} to {e['a'][0]:+.1f}) and has only {s['dur']:.1f} s")
    d["warn"] = W
    if not quiet:
        L = [s["dur"] for s in S]; print(f"{len(S)} shots, {end:.1f} s ({'recorded voice' if real else 'guessed times: run voice'}), {sum(L) / len(L):.1f} s a shot, camera seen: {len(eyes)}/{len(S)}")
        for a, t in wait: print(f"  question of shot {a} is answered after {t:.0f} s")
        for a, m in W: print(f"  {'film' if not a else 'shot ' + str(a)}: {m}")
        print("ready" if not W else f"{len(W)} to look at")
    return W


# ---------------------------------------------------------------- the rough film
PIC = ("things", "box", "see", "mood", "set", "size", "from", "move", "place", "up", "flip", "eye", "eye2", "look", "look2", "fov", "world", "hold_on", "sky", "pan", "behind_ok", "open", "night", "vent", "holes", "grow", "bars", "side", "lit")
key = lambda s: hashlib.sha1(json.dumps([s.get(k) for k in PIC if k != "night" or k in s], sort_keys=True).encode()).hexdigest()[:12]
RW, RH, FPS = 960, 540, 12


def render(d, S, args):
    keep = [{**{k: s[k] for k in PIC if k in s}, "id": s["id"], "at": s["_at"], "dur": s["_dur"]} for s in S]; f = out(d, f"_shots_{S[0]['id']}.json"); json.dump({"shots": keep, "moods": MOODS}, open(f, "w"))
    r = subprocess.run(["node", os.path.join(ENG, "render.mjs"), os.path.join(ENG, "rough.js"), "--look", "flat", "--size", f"{RW}x{RH}", "--params", json.dumps({"file": f})] + args, capture_output=True, text=True, timeout=3000); os.remove(f)
    if r.returncode or "[scene error]" in r.stderr: raise SystemExit((r.stderr + r.stdout)[-1500:])
    e = next(x for x in r.stderr.splitlines() if "EYES " in x); return json.loads(e.split("EYES ", 1)[1])


def remember(d, S, E):
    f = out(d, "eyes.json"); o = json.load(open(f)) if os.path.exists(f) else {}; o.update({key(s): e for s, e in zip(S, E)}); json.dump(o, open(f, "w"))


def font(n, px):
    from PIL import ImageFont
    return ImageFont.truetype(os.path.join(FONTS, f"oswald-latin-{n}-normal.woff"), px)


def strip(d, W, H, bar=0.45):
    """the film from left to right: its colours, with the tension line over them"""
    from PIL import Image, ImageDraw
    S = d["shots"]; end = S[-1]["at"] + S[-1]["dur"]; im = Image.new("RGB", (W, H), "#101114"); g = ImageDraw.Draw(im); X = lambda t: t / end * W; pts = []
    for s in S:
        c = MOODS[s["mood"]]["colours"]; a, b = X(s["at"]), X(s["at"] + s["dur"]); y = 0
        for col, k in zip((c[2], c[1], c[0]), (0.34, 0.36, 0.3)): g.rectangle([a, y, b, y + H * k], fill=col); y += H * k
        g.rectangle([a, 0, a, H], fill="#101114"); u = H - 5 - (H - 10) * s.get("tension", 0) / 10; pts += [(a + (b - a) * 0.25, u), (b - (b - a) * 0.25, u)]
    pts = [(0, pts[0][1])] + pts + [(W, pts[-1][1])]; g.line(pts, fill="#000000", width=7, joint="curve"); g.line(pts, fill="#ffffff", width=3, joint="curve"); return im


def sound(d, vo, end, f):
    """the voice, a low chord that follows the tension, a hit where the plan says so"""
    sys.path.insert(0, HERE); import numpy as np, audio_kit as A
    T = A.Track(end); S = d["shots"]; e = [(0, 0)] + [(s["at"] + s["dur"] * 0.5, 0 if s.get("quiet") else 0.12 + 0.088 * s.get("tension", 3)) for s in S] + [(end, 0)]
    for s in S:                                               # silence is cut, not faded
        if s.get("quiet"): e += [(s["at"] - 0.02, 0.4), (s["at"], 0), (s["at"] + s["dur"] - 0.02, 0)]
    e = sorted(dict(e).items()); T.add(A.pad(["D2", "A2", "D3"], end, 0.12) * A.env(end, e)[:, None], 0, -9)
    P = [s for s in S if s.get("tension", 0) >= 6 and not s.get("quiet")]
    for s in P: T.add(A.pulse("D2", s["dur"], 92, 2, 0.2), s["at"], -19 + 1.5 * (s["tension"] - 6))
    for s in S:
        if s.get("hit"): T.add(A.boom(2.6), s["at"], -7)
    for p, t in vo:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-af", f"atempo={TEMPO}", "-ac", "1", "-ar", str(A.SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout; T.add(np.frombuffer(raw, np.float32).copy(), t, 0)
    T.write(f)


def rough(d, only=None):
    from PIL import Image, ImageDraw
    vo, real = times(d); S = d["shots"]; end = S[-1]["at"] + S[-1]["dur"]
    bad = [m for s in S for m in [s["mood"] not in MOODS and f"shot {s['id']}: no mood"] if m]
    if bad: raise SystemExit("\n".join(bad))
    if only:
        P = [s for s in S if str(s["id"]) in only]; t = 0
        for s in P: s["_at"], s["_dur"] = t, s["dur"]; t += s["dur"]
        remember(d, P, render(d, P, ["--stills", ",".join(f"{s['_at'] + s['_dur'] * float(os.environ.get("AT", 0.6)):.3f}" for s in P), "-o", out(d, "rough.jpg")]))
        for i, s in enumerate(P): os.replace(out(d, f"rough_{i}.jpg"), out(d, f"rough_s{s['id']}.jpg"))
        print("wrote", ", ".join(f"out/rough_s{s['id']}.jpg" for s in P)); return
    # three page loads side by side, each with about the same number of seconds; every shot starts on a frame
    t = 0
    for s in S: n = max(1, round((s["at"] + s["dur"]) * FPS) - round(s["at"] * FPS)); s["_n"] = n
    J = [[], [], []] if len(S) > 5 else [[]]
    for s in S: J[min(len(J) - 1, int(s["at"] / end * len(J)))].append(s)
    J = [j for j in J if j]
    for j in J:
        t = 0
        for s in j: s["_at"], s["_dur"] = t / FPS, s["_n"] / FPS; t += s["_n"]
    with ThreadPoolExecutor(3) as ex: E = list(ex.map(lambda q: render(d, q[1], ["--fps", str(FPS), "--dur", f"{sum(s['_n'] for s in q[1]) / FPS:.5f}", "-o", out(d, f"rough_part{q[0]}.mp4")]), enumerate(J)))
    for j, e in zip(J, E): remember(d, j, e)
    open(out(d, "rough_list.txt"), "w").write("".join(f"file 'rough_part{i}.mp4'\n" for i in range(len(J)))); sound(d, vo, end, out(d, "rough.wav"))
    B = 46; strip(d, RW, B).save(out(d, "rough_strip.png")); Image.new("RGB", (3, B), "#ff3b20").save(out(d, "rough_head.png")); tags = []
    for i, s in enumerate(S):                                 # shot number and the words that will be on the screen
        im = Image.new("RGBA", (RW, RH), (0, 0, 0, 0)); g = ImageDraw.Draw(im); g.text((RW - 16, 12), f"ROUGH  {s['id']}", font=font(500, 17), fill="#ffffffcc", anchor="ra", stroke_width=2, stroke_fill="#00000099")
        if s.get("text"): g.text((RW / 2, RH - 54), s["text"], font=font(700, 34), fill="#fff", anchor="mm", stroke_width=4, stroke_fill="#000000cc")
        im.save(out(d, f"rough_tag{i}.png")); tags.append(f"file 'rough_tag{i}.png'\nduration {s['_n'] / FPS:.5f}\n")
    open(out(d, "rough_tags.txt"), "w").write("".join(tags) + f"file 'rough_tag{len(S) - 1}.png'\n")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", out(d, "rough_list.txt"), "-f", "concat", "-safe", "0", "-i", out(d, "rough_tags.txt"), "-i", out(d, "rough_strip.png"), "-i", out(d, "rough_head.png"), "-i", out(d, "rough.wav"), "-filter_complex",
                    f"[0:v][1:v]overlay=eof_action=repeat[a];[a]pad={RW}:{RH + B}:0:0[b];[b][2:v]overlay=0:{RH}[c];[c][3:v]overlay=x='t/{end:.3f}*{RW}':y={RH}[v];[4:a]loudnorm=I=-16:TP=-1.5[s]", "-map", "[v]", "-map", "[s]", "-r", str(FPS), "-t", f"{end:.3f}",
                    "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", out(d, "rough.mp4")], check=True)
    for f in os.listdir(out(d)):
        if re.fullmatch(r"rough_(part\d+\.mp4|tag\d+\.png|list\.txt|tags\.txt|strip\.png|head\.png)|rough\.wav", f): os.remove(out(d, f))
    print(f"wrote {out(d, 'rough.mp4')} ({end:.1f} s)")


# ---------------------------------------------------------------- the sheet
def sheet(d):
    from PIL import Image, ImageDraw
    check(d, quiet=True); S = d["shots"]; bad = {}; [bad.setdefault(a, []).append(m) for a, m in d["warn"]]
    if not os.path.exists(out(d, "rough.mp4")): raise SystemExit("make the rough film first")
    C, TW, TH, G, TX = 4, 440, 248, 24, 168; W = C * TW + (C + 1) * G; rows = -(-len(S) // C); H = 330 + rows * (TH + TX) + 20; im = Image.new("RGB", (W, H), "#f2eee4"); g = ImageDraw.Draw(im); ink, dim, red = "#1d1b18", "#6d675c", "#b5301b"

    def wrap(x, y, text, f, fill, w, n=2):
        L, cur = [], ""
        for a in text.split():
            if g.textlength(cur + " " + a, font=f) > w and cur: L.append(cur); cur = a
            else: cur = (cur + " " + a).strip()
        L.append(cur)
        if len(L) > n: L = L[:n]; L[-1] += " …"
        for l in L: g.text((x, y), l, font=f, fill=fill); y += int(f.size * 1.34)
        return y
    g.text((G, 16), d["title"].upper(), font=font(700, 42), fill=ink); g.text((G, 76), "The question: " + d.get("question", "-"), font=font(500, 23), fill=red)
    end = S[-1]["at"] + S[-1]["dur"]; im.paste(strip(d, W - 2 * G, 120), (G, 122)); g.text((W - G, 30), f"{len(S)} shots   {int(end // 60)}:{int(end % 60):02d}   white line = tension", font=font(500, 21), fill=dim, anchor="ra")
    last = None; x0 = -1e9
    for s in S:                                               # name of each light under the strip, where it begins
        if s["mood"] != last:
            x = G + s["at"] / end * (W - 2 * G); row = 0 if x > x0 else 1; g.line([(x, 242), (x, 250 + row * 24)], fill=dim); g.text((x + 4, 244 + row * 24), s["mood"].replace("_", " "), font=font(500, 17), fill=ink); x0 = x + 14 + g.textlength(s["mood"], font=font(500, 17)) if row == 0 else x0
        last = s["mood"]
    for i, s in enumerate(S):
        x, y = G + (i % C) * (TW + G), 312 + (i // C) * (TH + TX); f = out(d, "_t.jpg")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{s['at'] + s['dur'] * float(os.environ.get("AT", 0.6)):.3f}", "-i", out(d, "rough.mp4"), "-frames:v", "1", "-vf", f"crop={RW}:{RH}:0:0,scale={TW}:{TH}", f], check=True); im.paste(Image.open(f), (x, y)); os.remove(f)
        for k, c in enumerate(MOODS[s["mood"]]["colours"]): g.rectangle([x + k * TW / 4, y + TH, x + (k + 1) * TW / 4, y + TH + 8], fill=c)
        g.text((x, y + TH + 12), f"{s['id']}   {s['dur']:.1f} s   {s.get('size', 'full')}, {s.get('move', 'still')}", font=font(500, 16), fill=dim); g.text((x + TW, y + TH + 12), f"tension {s.get('tension', '-')}", font=font(500, 16), fill=dim, anchor="ra")
        yy = wrap(x, y + TH + 36, s["say"] or "(no words)", font(500, 19), ink, TW); see = next((q.get("name", q.get("id")) for q in s.get("things", []) if q.get("id") == s.get("see")), "-")
        yy = wrap(x, yy + 3, f"Feel: {s.get('feel', '-')}.  Look at: {see}.", font(500, 17), dim, TW, 1); yy = wrap(x, yy, "They ask: " + s.get("want", "-"), font(500, 17), red, TW)
        if s["id"] in bad: g.rectangle([x, y, x + TW - 1, y + TH - 1], outline=red, width=5)
    im.save(out(d, "plan.jpg"), quality=90); print("wrote", out(d, "plan.jpg"))


def new(src, dst):
    if os.path.exists(dst): raise SystemExit(dst + " exists")
    txt = open(src).read(); shots, part, title = [], 0, ""
    for para in re.split(r"\n\s*\n", txt):
        para = para.strip(); h = re.match(r"(#+)\s*(.*)", para)
        if h:
            if len(h[1]) == 1: title = h[2]
            elif re.match(r"part", h[2], re.I): part += 1
            continue
        if re.match(r"\*?\[|\*\*|\||-{3}|- ", para) or (not part and "## Part" in txt): continue
        first = True
        for a in re.findall(r"[^.!?]+[.!?]+[”\"']*|[^.!?]+$", re.sub(r"\*?\[.*?\]\*?", "", para).replace("\n", " ")):
            if a.strip(): shots.append({"id": len(shots) + 1, "part": part or 1, "say": a.strip(), **({"air": 0.5} if first else {}), "feel": "", "see": "", "want": "", "tension": None, "set": "", "size": "", "from": "", "move": "", "things": []}); first = False
    json.dump({"title": title, "question": "", "parts": [{"n": i + 1, "mood": ""} for i in range(max(1, part))], "shots": shots}, open(dst, "w"), indent=1, ensure_ascii=False); print(f"wrote {dst}: {len(shots)} shots to fill in")


def draft(d):
    times(d); f = out(d, "shots_draft.json")
    json.dump([{"part": s.get("part"), "src": "", "dur": round(s["dur"], 3), "say": s["say"], "mood": s["mood"], "note": f"feel {s.get('feel')}; look at {s.get('see')}; they ask: {s.get('want')}", "camera": {k: s[k] for k in ("size", "from", "move") if k in s}} for s in d["shots"]], open(f, "w"), indent=1, ensure_ascii=False); print("wrote", f)


if __name__ == "__main__":
    a = sys.argv[1:]
    if not a: sys.exit(__doc__)
    if a[0] == "moods": [print(f"{k:12} {m['say']}\n{'':12} light: {m['light']}; feel: {', '.join(m['feel'])}") for k, m in MOODS.items()]
    elif a[0] == "things":
        t = open(os.path.join(ENG, "rough.js")).read(); f = lambda b: " ".join(re.findall(r"(?:^|\s)(\w+): \(", b)); print("things: man woman person soldier", f(t[t.index("const MAKE"):t.index("const SETS")]), "\nsets:  ", f(t[t.index("const SETS"):t.index("const S =")]), "\npose:   stand walk run sit kneel lie float bend point phone hold read write salute wave kick crawl climb row\nsize:  ", *SIZES, "\nfrom:   front half side behind back above low, or degrees\nmove:  ", *MOVES)
    elif a[0] == "new": new(a[1], a[a.index("-o") + 1])
    else:
        d = load(a[1])
        if a[0] == "check": sys.exit(bool(check(d)))
        {"voice": voice, "rough": lambda q: rough(q, a[a.index("--only") + 1].split(",") if "--only" in a else None), "sheet": sheet, "shots": draft}[a[0]](d)
