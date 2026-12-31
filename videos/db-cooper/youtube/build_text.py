#!/usr/bin/env python3
"""description.txt, pinned-comment.txt and subtitles_en.srt; checks the YouTube limits."""
import json, os, re, sys
H = os.path.dirname(os.path.abspath(__file__)); F = H + "/.."; C = open(F + "/CREDITS.md").read()
M = re.findall(r'^- "(.+)" by (.+?) \(https://sketchfab.com/[^)]+\), CC-BY-4.0[:,] (https://\S+?)$', C, re.M); assert len(M) == C.count("CC-BY-4.0"), (len(M), C.count("CC-BY-4.0"))
short = lambda n: re.sub(r"\s*(3D Model \| High Quality|- Low poly model|low poly model|\.\.\.|\.)$", "", n)
D = f"""She is twenty-two years old. And she is alone on a plane with a man and his bomb.

On 24 November 1971, a man in a dark suit bought a one-way ticket in cash, sat down in the last row, and hijacked the plane. Hours later he jumped into the night with $200,000 tied to his body. The world calls him D.B. Cooper, a name he never used. Nobody has ever found out who he was.

This is the story of the man who vanished, the money a little boy found in the sand, and the young stewardess, Tina Mucklow, who could have run, and went back in.

CHAPTERS
0:00 Alone with a man and a bomb
0:46 Five hours earlier
1:31 "Miss, I have a bomb"
2:06 The newest of the crew
2:51 Thirty-five people who don't know
3:28 Why four parachutes?
4:24 She could run
5:45 The stairs in the tail
6:07 The curtain
6:39 8:13 p.m.: the plane jumps
7:34 The black tie
8:18 The hunt
9:28 Five men who copied him
10:23 The money nobody spent
11:04 A boy digs in the sand
11:42 Nothing fits
12:34 The evidence that was lost
13:43 The woman who went back in

SOURCES
FBI, "D.B. Cooper Hijacking": https://www.fbi.gov/history/famous-cases/db-cooper-hijacking
FBI, "Richard Floyd McCoy, Jr.": https://www.fbi.gov/history/famous-cases/richard-floyd-mccoy-jr
Rolling Stone, interview with Tina Mucklow, by Andrea Marks (12 January 2021)
Wikipedia, "D. B. Cooper", and the works listed there: https://en.wikipedia.org/wiki/D._B._Cooper

Some things are disputed: the weather that night, the exact place of the jump, and how the money reached the river. The film presents no suspect as the hijacker. All scenes are animated reconstructions, not real footage; no real person is shown as a likeness, and the police sketch was not used. The narration is a synthetic voice (ElevenLabs).

CREDITS
3D models from Sketchfab, altered, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Links: see the pinned comment.
{"; ".join(f"{short(n)} by {re.sub(r'[^\x00-\u024f]', '', b).strip()}" for n, b, _ in M)}

Characters: Microsoft Rocketbox, (c) 2020 Microsoft, MIT License.
Some movement data from mocap.cs.cmu.edu, created with funding from NSF EIA-0196217.
Maps: Natural Earth, Terrain Tiles (credits in the pinned comment).
Public domain: Quaternius, Poly Haven, VSCO 2 orchestra, Freesound recordists. Music made for this film.

#DBCooper #Documentary #TrueCrime
"""
t = C[C.index("- heights: Terrain Tiles"):C.index("Music: written")]; terr = [re.sub(r"^\s*- ", "", l) for l in t.strip().split("\n")[1:]]
P = f"""She could have run. She went back in. What do you think happened to him: did he live, or did he die in that forest? Tell us, and tell us which withheld story we should open next.

Links to the 3D models in this film and its thumbnails (Sketchfab, CC BY 4.0, altered):
{chr(10).join(f"{n} by {b}: {u}" for n, b, u in M)}

Heights on the maps, Terrain Tiles on AWS (Mapzen / Tilezen Joerd):
{chr(10).join(terr)}
"""
for f, x, lim in (("description.txt", D, 5000), ("pinned-comment.txt", P, 10000)):
    x = x.replace("<", "(").replace(">", ")"); n = len(x.encode()); print(f, len(x), "characters", n, "bytes"); open(f"{H}/{f}", "w").write(x); assert n < lim, "too long"
ch = [int(a) * 60 + int(b) for a, b in re.findall(r"^(\d+):(\d\d) ", D, re.M)]; assert ch[0] == 0 and all(b - a >= 10 for a, b in zip(ch, ch[1:])), ch

# ---------- subtitles, from the recorded voice itself
sys.path.insert(0, F + "/../../.claude/skills/3d-history-explainer/scripts"); import direct
vo, real = direct.times(direct.load(F + "/plan.json")); assert real; cues = []
for f, at in vo:
    j = json.load(open(re.sub(r"\.mp3$", ".json", f))); T = j["text"]; S = j["start"]; E = j["end"]; w = [(m.start(), m.end()) for m in re.finditer(r"\S+", T)]; cur = []
    def flush():
        if cur: cues.append([at + S[cur[0][0]] / direct.TEMPO, at + E[cur[-1][1] - 1] / direct.TEMPO, T[cur[0][0]:cur[-1][1]]]); cur.clear()
    for k, (a, b) in enumerate(w):
        rest = T[a:].find(". "); cur.append((a, b)); n = b - cur[0][0]; nxt = w[k + 1][1] - cur[0][0] if k + 1 < len(w) else 999
        if re.search(r"[.?!][\"”]?$", T[a:b]) and n > 14 or re.search(r"[,:;]$", T[a:b]) and n > 42 or nxt > 80: flush()
    flush()
for a, b in zip(cues, cues[1:]): a[1] = min(max(a[1] + .25, a[0] + 1.1), b[0] - .04)
def split(t):
    if len(t) <= 42: return t
    k = min((i for i, c in enumerate(t) if c == " "), key=lambda i: abs(i - len(t) / 2)); return t[:k] + "\n" + t[k + 1:]
ts = lambda s: f"{int(s // 3600):02}:{int(s // 60 % 60):02}:{int(s % 60):02},{int(round(s % 1 * 1000)) % 1000:03}"
open(H + "/subtitles_en.srt", "w").write("\n".join(f"{i}\n{ts(a)} --> {ts(b)}\n{split(t)}\n" for i, (a, b, t) in enumerate(cues, 1)))
bad = [(ts(a), t, round(len(t) / (b - a))) for a, b, t in cues if b - a < .8 or len(t) / (b - a) > 24 or max(map(len, split(t).split("\n"))) > 46]; print(len(cues), "subtitles, last ends", ts(cues[-1][1]), "| check:", bad)
said = re.sub(r"\W+", " ", " ".join(c[2] for c in cues)).lower().split(); film = re.sub(r"\W+", " ", " ".join(s.get("say") or "" for s in json.load(open(F + "/shots.json"))["shots"])).lower().split(); print("same words as the film:", said == film)
