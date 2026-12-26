#!/usr/bin/env python3
"""description.txt and pinned-comment.txt from CREDITS.md; checks the YouTube limits."""
import os, re
H = os.path.dirname(os.path.abspath(__file__)); C = open(H + "/../CREDITS.md").read()
M = re.findall(r'^- "(.+?)" by (.+?) \(https://sketchfab.com/.+?\), CC-BY-4.0[:,] (https://\S+?)$', C, re.M); assert len(M) == 18, len(M)
THUMB = open(H + "/thumbnail-credits.txt").read().strip() if os.path.exists(H + "/thumbnail-credits.txt") else ""
D = f"""They beat a vault that was supposed to be impossible to rob. Then they threw away their rubbish.

In February 2003, thieves emptied 109 safe deposit boxes under the Diamond Center in Antwerp, Belgium. The loot was estimated at around 100 million dollars. No alarm rang and nobody was hurt. Within a week, police had the man at the centre of it, thanks to a few bags in a wood. The treasure was never found, and the version most people know comes from the thief himself.

CHAPTERS
0:00 In the dark, two floors down
0:41 The diamond district
1:09 The good tenant
2:14 The impossible vault
3:50 The weekend
4:10 Past every sensor
4:57 109 boxes
5:27 The missing tapes
6:00 "It is impossible, and yet it happened"
6:47 Rubbish in the wood
7:46 What was in the bags
8:43 He comes back
9:08 The apartment
9:36 The DNA and the court
10:12 The story you may have heard
10:52 What the detective said
11:28 Prison, Paris and wood pellets
12:00 What nobody can explain

SOURCES
History of Safes, from Belgian court reporting: https://historyofsafes.com/antwerp-diamond-heist/
Case study with police evidence photos (2004): https://www.securitylaboratories.org/wp-content/uploads/2020/06/ANTWERP-THEFT.pdf
Seattle Times, 4 March 2003: https://archive.seattletimes.com/archive/20030304/heist04/4-held-in-incredible-diamond-heist
CBS News / AP, February 2003: https://www.cbsnews.com/news/jewel-thieves-pull-off-impossible-heist
Brussels Times, August 2025: https://www.brusselstimes.com/1704573/netflixs-latest-antwerp-based-diamond-heist-whats-the-story
Overview: https://en.wikipedia.org/wiki/Antwerp_diamond_heist

Numbers differ between reports, and the value is an estimate. Where only the thief says something, the film marks it as his version. All scenes are animated reconstructions, not real footage; people are not shown as likenesses. The narration is a synthetic voice (ElevenLabs).

CREDITS
3D models from Sketchfab, recolored and altered, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Link to every model: see the pinned comment.
{chr(10).join(f"{n} by {b}" for n, b, _ in M)}

{THUMB}

Characters: Microsoft Rocketbox Avatar Library, (c) 2020 Microsoft, MIT License.
Some movement data from mocap.cs.cmu.edu, created with funding from NSF EIA-0196217.
Maps: Natural Earth; heights: Terrain Tiles (credits in the pinned comment).
Also used, public domain: Quaternius, Poly Haven, VSCO 2 orchestra, Freesound recordists. Music made for this film.

#Documentary #Heist #TrueCrime
"""
t = C[C.index("- heights: Terrain Tiles"):C.index("Music: written")]; terr = [re.sub(r"^\s*- ", "", l) for l in t.strip().split("\n")[1:]]
P = f"""They had an answer for every lock, camera and sensor, and forgot about the rubbish. Do you believe the thief's story of the empty boxes, or the detective? Tell us which withheld story we should open next.

Links to the 3D models in this film (Sketchfab, CC BY 4.0, recolored and altered):
{chr(10).join(f"{n} by {b}: {u}" for n, b, u in M)}

Heights on the maps, Terrain Tiles on AWS (Mapzen / Tilezen Joerd):
{chr(10).join(terr)}
"""
for f, x, lim in (("description.txt", D, 5000), ("pinned-comment.txt", P, 10000)):
    x = x.replace("<", "(").replace(">", ")"); n = len(x.encode()); print(f, len(x), "characters", n, "bytes"); assert n < lim; open(f"{H}/{f}", "w").write(x)
ch = [int(a) * 60 + int(b) for a, b in re.findall(r"^(\d+):(\d\d) ", D, re.M)]; assert ch[0] == 0 and all(b - a >= 10 for a, b in zip(ch, ch[1:])), ch
