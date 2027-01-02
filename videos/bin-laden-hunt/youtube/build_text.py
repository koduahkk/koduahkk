#!/usr/bin/env python3
"""description.txt, pinned-comment.txt and subtitles_en.srt; checks the YouTube limits."""
import json, os, re, sys
H = os.path.dirname(os.path.abspath(__file__)); F = H + "/.."; C = open(F + "/CREDITS.md").read()
M = re.findall(r'^- "(.+?)" by (.+?) \(https://sketchfab.com/[^)]+\), CC-BY-4.0[:,] (https://\S+?)$', C, re.M); assert len(M) == C.count("CC-BY-4.0"), (len(M), C.count("CC-BY-4.0"))
short = lambda n: re.sub(r"\s*(3D Model \| High Quality|- Low poly model|low poly model|\.\.\.|\.)$", "", n)
D = f"""In May 2011, two American helicopters flew into Pakistan to get Osama bin Laden. Nobody, not even the President, knew if he was really there.

This is the true story of the hunt for Osama bin Laden and the raid in Abbottabad (Operation Neptune Spear). It took ten years. A courier with a rhinoceros on his spare tyre led the CIA to a house with no telephone and no internet, where a tall man walked in circles behind high walls. Then Navy SEALs went in, and the first helicopter came down in the yard. At the end there was one question left, and nobody had brought a tape measure: is it really him?

Would you have said yes to this mission? Tell us in the comments. Subscribe to Pages Withheld for more true stories.

CHAPTERS
0:00 A rare event
0:49 2001: he disappears
1:37 The courier
2:06 The white jeep
2:31 The house that made no sense
3:30 The man who walks in circles
4:12 Bombs, a missile, or people
4:42 McRaven's plan
5:34 One dark week
5:52 Forty to sixty percent
6:18 Two Black Hawks take off
7:01 The helicopter falls
7:45 Inside the house
8:39 "Geronimo"
8:57 Thirty minutes
9:45 Not enough fuel
10:21 Is it him?
11:06 The questions that stay open
11:23 The letter in the rubbish bags
11:54 What is left

SOURCES
Adm. William McRaven, interview, CTC Sentinel, West Point (2021): https://ctc.westpoint.edu/a-view-from-the-ct-foxhole-admiral-retired-william-h-mcraven-former-commander-u-s-special-operations-command-and-nicholas-rasmussen-former-national-counterterrorism-center-director-reflect/
CIA, "Minutes and Years: The Bin Ladin Operation": https://www.cia.gov/stories/story/minutes-and-years-the-bin-ladin-operation
White House, "The Weight of One Mission" (2016): https://obamawhitehouse.archives.gov/blog/2016/05/02/weight-one-mission-recounting-death-usama-bin-laden-five-years-later
9/11 Memorial & Museum, "Revealed: The Hunt for Bin Laden": https://911memorial.org/visit/museum/exhibitions/digital-exhibition-revealed-hunt-bin-laden/president-considers

Accounts of the raid differ, and the film says so where it matters. Times inside the house follow the CIA's own timeline; 48 minutes is McRaven's count. All scenes are animated reconstructions, not real footage; no real person is shown as a likeness. The narration is a synthetic voice (ElevenLabs).

CREDITS
3D models from Sketchfab, altered, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Links: see the pinned comment.
{"; ".join(f"{short(n)} by {re.sub(r'[^\x00-\u024f]', '', b).strip()}" for n, b, _ in M)}

Characters: Microsoft Rocketbox, (c) 2020 Microsoft, MIT License.
Some movement data from mocap.cs.cmu.edu, created with funding from NSF EIA-0196217.
Maps: Natural Earth, Terrain Tiles (credits in the pinned comment).
Public domain: Quaternius, Poly Haven, VSCO 2 orchestra, Freesound recordists. Music made for this film.

#Documentary #BinLaden #TrueStory
"""
t = C[C.index("- heights: Terrain Tiles"):C.index("Music: written")]; terr = [re.sub(r"^\s*- ", "", l) for l in t.strip().split("\n")[1:]]
P = f"""Nobody could promise the President that it was him. The chance was put at 40 to 60 percent, or much higher, depending on who was asked. Would you have said yes? Tell us, and tell us which withheld story we should open next.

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
