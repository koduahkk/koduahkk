#!/usr/bin/env python3
"""Writes score.json (see references/music.md). The secret: the walking tune of the Pacer is already there when bin Laden disappears in the snow, ten years before anybody sees him walk. The music knows who he is; the film may not say it."""
import json, os
C = []
def c(a, b, style, why, end, theme=None, **k): C.append({"from": a, "to": b, "style": style, "why": why, **({"theme": theme} if theme else {}), "end": end, **k})
def t(name, **k): return {"name": name, **k}
# 1 the house
c(1, 5, "lonely", "one lit window in a sleeping town; the question, only its first notes", "into", [t("him", at=1, notes=3, lead="glock", loud=1.6)])
c(6, 9, "pulse", "two helicopters nobody asked in; cut dead before the title", "cut")
c(11, 12, "puzzle", "ten years back", "hang")
c(14, 16, "chase", "bombs in the snow; it stops at the word no", "cut")
c(18, 18, "lonely", "he walks away through the snow: four steps of the Pacer, long before he has that name", "hang", [t("pacer", at=18, notes=4, lead="celli")])
c(20, 22, "puzzle", "how do you look for a man without a telephone", "hang")
c(25, 26, "dread", "they play him down", "cut")
c(28, 33, "pulse", "a white jeep, a map, a wall; the question, whole for the first time", "cut", [t("him", at=32, lead="horn")])
# 2 the Pacer
c(34, 38, "puzzle", "this house does not fit together; it stops behind the wall on the balcony", "cut")
c(41, 44, "puzzle", "counting shirts", "cut")
c(45, 48, "dread", "he walks: one note a step, round and round, and never home", "hang", [t("pacer", lead="celli", notes=4)])
c(50, 51, "puzzle", "photograph, vaccine: nothing", "hang")
c(54, 56, "dread", "thirty-two bombs", "cut")
c(59, 62, "march", "or send people", "hang")
c(64, 65, "warm", "home on leave; the last easy minute", "cut")
c(67, 68, "march", "again and again; and then only a fence, and silence", "cut")
# 3 nine minutes
c(70, 72, "dread", "one dark week", "hang")
c(74, 77, "puzzle", "forty to sixty percent; yes", "cut", [t("him", at=76, notes=4, lead="clarinet")])
c(78, 81, "pulse", "low through the mountains; the question flies with them", "into", [t("him", at=80, lead="horn")])
c(82, 84, "dread", "a small room, a screen, a machine that sinks", "cut")
c(87, 88, "chase", "it hits the wall", "cut")
c(90, 92, "pulse", "his voice does not change; they go on", "cut")
c(96, 98, "dread", "children, green light, a shadow at the top of the stairs; nothing after the flash", "cut", [t("pacer", at=96, notes=4, lead="bassoon")])
c(102, 102, "lonely", "nine minutes", "cut", loud=0.6)
c(104, 105, "pulse", "a word is not a proof, and home is far", "cut", [t("him", at=104, notes=3, lead="horn")])
# 4 proof
c(106, 108, "puzzle", "the clock runs", "cut")
c(111, 112, "chase", "who is faster", "cut")
c(113, 114, "lonely", "gone, and nearly out of fuel", "cut")
c(116, 117, "dread", "nineteen minutes on the ground", "cut")
c(118, 118, "wry", "can we watch? sure", "cut")
c(120, 120, "hope", "first sun, everybody is back", "hang")
c(122, 123, "puzzle", "nobody has a tape measure", "into", [t("him", at=122, notes=4, lead="clarinet")])
c(124, 125, "wonder", "the question gets its last note at last", "home", [t("him", at=124, lead="horn")])
c(126, 127, "warm", "a joke between two tired men, then a long corridor", "cut")
c(129, 131, "puzzle", "who helped him", "hang")
c(132, 134, "dread", "one more thing in the bags; it stops before the date", "cut")
c(136, 136, "pulse", "a night that never was", "cut")
c(138, 140, "sorrow", "empty ground: his steps once more, slow, and they stop", "home", [t("pacer", at=138, lead="celli")])
json.dump({"plan": "plan.json", "key": "E", "seed": 8, "level": 0, "themes": {
    "pacer": {"stands_for": "the man who walks in circles: equal steps, a tune that always comes back to where it began", "notes": "1:1 3:1 2:1 7,:1 | 1:1 4:1 3:1 2:1"},
    "him": {"stands_for": "the question of the film, is it him: it climbs and stays open", "notes": "5,:0.5 6,:0.5 3:2 2:1 | 1:1 2:0.5 4:0.5 5:2"}},
    "cues": C}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "score.json"), "w"), indent=1, ensure_ascii=False)
