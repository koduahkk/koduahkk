#!/usr/bin/env python3
"""description.txt, pinned-comment.txt and subtitles_en.srt; checks the YouTube limits."""
import json, os, re, sys
H = os.path.dirname(os.path.abspath(__file__)); F = H + "/.."; C = open(F + "/CREDITS.md").read()
M = re.findall(r'^- "(.+?)" by (.+?) \(https://sketchfab.com/[^)]+\), CC-BY-4.0[:,] (https://\S+?)$', C, re.M); assert len(M) == C.count("CC-BY-4.0"), (len(M), C.count("CC-BY-4.0"))
short = lambda n: re.sub(r"\s*(3D Model \| High Quality|- Low poly model|low poly model|\.\.\.|\.)$", "", n)
D = f"""How do you lift a president out of the middle of his own army base? And who was so sure it would happen that he put money on it?

On 3 January 2026, American helicopters flew into Caracas, Venezuela, and took Nicolás Maduro out of a guarded house. The raid lasted 2 hours and 28 minutes. Days before, somebody on a ship had bet thirteen times that he would soon be gone. This is the story of that night, of that bet, and of the chair he left behind.

CHAPTERS
0:00 Somebody bets on a president
0:54 The man nobody could move
2:08 The ships arrive
2:52 "What were his pets"
3:57 The house, built twice
4:50 The last evening
5:27 150 aircraft
6:29 The bombs begin to fall
6:56 One minute past two
7:27 Inside the house
7:56 The way out
8:42 The dead of both sides
9:28 An arrest or a kidnapping?
10:28 The empty chair
11:13 Maduro in court
11:39 Who placed the bet
12:33 Two dates in June

SOURCES
General Caine, briefing of 3 January 2026: https://www.americanrhetoric.com/speeches/dancainepressopabsoluteresolve.htm
NBC News, timeline: https://www.nbcnews.com/politics/donald-trump/us-venezuela-strike-nicolas-maduro-captured-how-timeline-trump-rcna252041
CBS News, the operation: https://www.cbsnews.com/news/u-s-officials-reveal-new-details-on-the-covert-operation-to-capture-maduro
CNN, the pilot: https://www.cnn.com/2026/02/27/politics/slover-trump-medal-of-honor-state-of-the-union
Venezuela's count of the dead: https://guacamayave.com/en/padrino-lopez-reveals-death-toll-of-83-in-u-s-operation-on-january-3/
Bellingcat, the missile: https://www.bellingcat.com/news/2026/01/07/inside-the-strike-the-us-munition-that-hit-a-residential-building-in-venezuela/
UN human rights office: https://news.un.org/en/story/2026/01/1166707
CBS News, the 2024 receipts: https://www.cbsnews.com/miami/news/experts-legitimize-tally-sheets-venezuelas-election
ABC News, the verdict on the bet: https://abcnews.com/US/soldier-polymarket-bets-maduro-raid-convicted-wire-fraud/story?id=139022648
MercoPress, the immunity hearing: https://en.mercopress.com/2026/12/17/new-york-judge-to-rule-on-whether-maduro-has-head-of-state-immunity

As of 27 December 2026. Some things are only known from one side; the film says who says them. Maduro denies the charges and has not been convicted. All scenes are animated reconstructions, not real footage; no real person is shown as a likeness. The narration is a synthetic voice (ElevenLabs).

CREDITS
3D models from Sketchfab, altered, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Links: see the pinned comment.
{"; ".join(f"{short(n)} by {re.sub(r'[^\x00-\u024f]', '', b).strip()}" for n, b, _ in M)}

Characters: Microsoft Rocketbox, (c) 2020 Microsoft, MIT License.
Some movement data from mocap.cs.cmu.edu, created with funding from NSF EIA-0196217.
Maps: Natural Earth, Terrain Tiles (credits in the pinned comment).
Public domain: Quaternius, Poly Haven, VSCO 2 orchestra, Freesound recordists. Music made for this film.

#Documentary #Venezuela #Maduro
"""
t = C[C.index("- heights: Terrain Tiles"):C.index("Music: written")]; terr = [re.sub(r"^\s*- ", "", l) for l in t.strip().split("\n")[1:]]
P = f"""He lost his chair in one night. Almost everyone around him kept theirs. Was it an arrest, or a kidnapping? Tell us what you think, and which withheld story we should open next.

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
