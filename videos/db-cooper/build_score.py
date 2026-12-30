#!/usr/bin/env python3
"""Writes score.json (see references/music.md). The secret: everybody talks about the man, but the first tune of the film is Tina's. It is only three notes long at the beginning, grows each time she goes forward, and is heard whole and at rest only when she walks back in."""
import json, os
C = []
def c(a, b, style, why, end, theme=None, **k): C.append({"from": a, "to": b, "style": style, "why": why, **({"theme": theme} if theme else {}), "end": end, **k})
def t(name, **k): return {"name": name, **k}
# 1 Miss, I have a bomb
c(1, 4, "lonely", "one young woman in an empty plane: the first notes of her tune, before we know her name", "into", [t("tina", at=1, notes=3, lead="glock", loud=1.6)])
c(5, 6, "dread", "a door that will open in the air; it stops before she asks him", "cut")
c(8, 9, "dread", "the curtain; cut dead before the title", "cut")
c(10, 10, "lonely", "the title: his tune, alone, four notes, without an answer", "hang", [t("man", at=10, notes=4, lead="celli", loud=1.4)])
c(11, 14, "wry", "an ordinary afternoon, a thirty-minute flight", "hang")
c(16, 19, "puzzle", "a polite man, a bourbon, a folded note", "cut", [t("man", at=17, notes=4, lead="clarinet")])
c(20, 21, "dread", "she has thrown away the most important thing of the day; nothing under the word bomb", "cut")
c(24, 26, "pulse", "what he wants; it stops on the number", "cut")
c(28, 30, "dread", "she sits down beside him; thirty-five heads", "hang")
c(32, 33, "lonely", "she lets go: her tune takes one step further", "cut", [t("tina", at=32, notes=4, lead="oboe")])
# 2 thirty-five people who don't know
c(36, 38, "dread", "circles over the water, and why", "cut")
c(39, 43, "pulse", "a race on the ground; it stops dead before the second figure appears", "cut", meet=[41])
c(45, 46, "march", "the cleverest number of the day", "hang")
c(47, 50, "puzzle", "smoke and small talk; his tune sits between them, and stops when he laughs", "cut", [t("man", at=47, lead="bassoon")], loud=0.8)
c(53, 53, "dread", "she has asked too much", "cut")
c(54, 56, "lonely", "rain, floodlight, one thin uniform; silence when she could run", "cut", [t("tina", at=55, notes=4, lead="oboe")])
c(59, 61, "hope", "she goes back, and they go home: her tune gets a second half, but not its last note", "hang", [t("tina", at=59, notes=7, lead="horn")])
c(62, 63, "dread", "and for her it begins again; silence when she stays", "cut")
c(65, 67, "puzzle", "orders, exact to a degree", "cut")
c(69, 72, "pulse", "one thing the pilots do not know", "cut", [t("man", at=69, notes=4, lead="horn")])
c(73, 75, "dread", "up again, with two shadows behind", "into")
c(76, 77, "lonely", "we have been here before: the same three notes as in the first second", "cut", [t("tina", at=76, notes=3, lead="glock", loud=1.6)])
c(79, 81, "chase", "the stairs are open; it runs into the jump and is gone", "cut")
c(84, 86, "dread", "no answer; a torch, a door", "cut")
c(88, 89, "sorrow", "it comes out of her at last", "home", [t("tina", at=88, notes=4, lead="violin")])
# 3 the empty sky
c(91, 94, "puzzle", "a cheap tie, a careful man", "cut", [t("man", at=91, notes=4, lead="clarinet")])
c(95, 98, "chase", "what he jumped into", "cut")
c(100, 102, "pulse", "a sled, a minute, a line on the map", "cut")
c(103, 105, "march", "two hundred soldiers, a submarine, a spy plane; and then nothing", "cut")
c(107, 109, "wry", "famous under a name that is not his", "hang", [t("man", at=108, notes=4, lead="bassoon")])
c(112, 113, "pulse", "fifteen copies", "cut")
c(114, 116, "chase", "boots, snow, wind", "cut")
c(118, 120, "puzzle", "caught, and still not him", "hang")
c(121, 121, "wonder", "he may have walked out of there: his tune, almost whole, almost beautiful", "cut", [t("man", at=121, lead="horn")])
c(122, 125, "puzzle", "a whole country turns its money over", "cut")
c(127, 127, "dread", "never one bill", "cut")
c(129, 129, "wonder", "a child on a beach", "hang")
# 4 what the river gave back
c(130, 132, "warm", "a family, a fire, a morning; silence when it lies there", "cut")
c(134, 135, "pulse", "do the numbers match", "cut")
c(137, 138, "sorrow", "so that is how it ended; it is not", "cut", [t("man", at=137, notes=4, lead="celli")])
c(140, 143, "puzzle", "nothing fits", "hang")
c(144, 145, "wonder", "glass flowers from the river; cut dead by one date", "cut")
c(147, 148, "dread", "somebody had it in his hands", "cut")
c(150, 152, "pulse", "a name is waiting in an ashtray", "cut")
c(154, 156, "puzzle", "metal dust: his tune, nearly an answer", "hang", [t("man", at=155, lead="clarinet")])
c(158, 160, "sorrow", "the lamp goes out over sixty-six files", "hang")
c(161, 161, "dread", "his tune for the last time; it never finds its last note", "cut", [t("man", at=161, notes=4, lead="celli")])
c(162, 163, "warm", "the pretty legend; switched off like a lamp", "cut")
c(165, 165, "lonely", "the one who sat beside him", "cut", [t("tina", at=165, notes=4, lead="celli")])
c(168, 171, "wonder", "her tune, whole at last, under the last picture: it comes home when she goes back in", "home", [t("tina", at=168, notes=4, lead="oboe"), t("tina", at=170, lead="horn")])
json.dump({"plan": "plan.json", "key": "F", "seed": 7, "level": 0, "themes": {
    "tina": {"stands_for": "Tina Mucklow: a step up, a look back, and on; it comes to rest only when she has gone back in", "notes": "5,:1 1:1 2:1.5 3:0.5 | 5:1.5 3:0.5 2:1 1:1"},
    "man": {"stands_for": "the man nobody knows: polite, falling, and without an ending", "notes": "5:1.5 6:0.5 5:1 2:1 | 4:1.5 3:0.5 7,:2"}},
    "cues": C}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "score.json"), "w"), indent=1, ensure_ascii=False)
