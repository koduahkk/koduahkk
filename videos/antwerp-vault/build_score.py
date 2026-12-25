#!/usr/bin/env python3
"""Writes score.json (see references/music.md). The secret of this music: the thief's polite tune comes back in golden colours when HIS version of the story is told."""
import json, os
C = []
def c(a, b, style, why, end, theme=None, **k): C.append({"from": a, "to": b, "style": style, "why": why, **({"theme": theme} if theme else {}), "end": end, **k})
def t(name, **k): return {"name": name, **k}
# 1 the good tenant
c(1, 8, "dread", "we are where nobody may be; the four notes at the bag are the wood, long before we know it", "cut", [t("wood", at=7, notes=3, lead="glock")])
c(10, 13, "puzzle", "the title falls, then the clockwork of a district that counts stones; his first four notes fall on the title", "hang", [t("tenant", at=10, notes=4, lead="clarinet")])
c(19, 24, "wry", "a polite new tenant: his tune, only its beginning, at his name", "cut", [t("tenant", at=22, notes=4, lead="clarinet")])
c(27, 35, "wry", "good morning, good morning: the same tune whole, while he looks at everything", "cut", [t("tenant", at=28, lead="bassoon")])
# 2 the impossible vault
c(36, 42, "puzzle", "lock after lock: a machine explains itself", "cut")
c(51, 56, "pulse", "now we look with his eyes: his tune low in the cello", "cut", [t("tenant", lead="celli", at=52)])
c(62, 69, "pulse", "it is tonight; everybody holds his breath, so does the music", "into")
c(70, 78, "chase", "the lights go on: six hours, 109 boxes", "cut")
c(81, 85, "puzzle", "what was he doing on Monday? his tune asks; at the bag, four notes of the wood", "cut", [t("tenant", at=81, lead="bassoon", notes=4), t("wood", at=85, notes=4, lead="glock")])
# 3 the rubbish
c(87, 93, "sorrow", "people have lost their living", "hang")
c(97, 102, "wonder", "morning, a wood, an honest man: his tune for the first time", "cut", [t("wood", at=98, lead="oboe")])
c(104, 109, "wry", "the great plan and the silly mistake", "hang")
c(111, 118, "puzzle", "piece by piece they lay the crime together", "into")
c(119, 122, "dread", "they know who. Will he come?", "cut", [t("tenant", at=121, notes=4, lead="celli")])
c(124, 127, "chase", "he walks in; the hand goes to the phone", "cut")
# 4 the thief's version
c(130, 134, "puzzle", "the green dust closes the circle; the treasure is not there", "hang")
c(140, 142, "sorrow", "the sentence: no triumph", "hang")
c(144, 149, "warm", "the golden story: it is HIS tune, dressed up as a film", "cut", [t("tenant", at=145, lead="violin")])
c(152, 157, "pulse", "the facts push back; at the end his tune, naked", "cut", [t("tenant", at=155, lead="celli", notes=4)])
c(162, 163, "wry", "wood pellets: half a smile", "hang", [t("tenant", at=163, notes=4, lead="clarinet")])
c(164, 166, "lonely", "three men without a name, a treasure nobody found", "hang")
c(167, 169, "hope", "the tune of the wood, whole, and home", "home", [t("wood", lead="oboe")])
json.dump({"plan": "plan.json", "key": "C", "seed": 3, "level": 0, "themes": {
    "tenant": {"stands_for": "Notarbartolo: polite, patient, always one step too friendly", "notes": "1:1 3:0.5 4:0.5 5:1.5 #4:0.5 | 5:0.5 3:0.5 2:1 7,:1 1:1"},
    "wood": {"stands_for": "the grocer and his clean wood; the small honest thing that wins", "notes": "3:1.5 2:0.5 5:2 | 4:1 2:1 1:2"}},
    "cues": C}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "score.json"), "w"), indent=1, ensure_ascii=False)
