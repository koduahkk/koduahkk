#!/usr/bin/env python3
"""Writes score.json (see references/music.md). Two secrets: the tune of the bet flies along in the helicopters long before we know who placed it; and the tune of the chair does not change when somebody else sits down."""
import json, os
C = []
def c(a, b, style, why, end, theme=None, **k): C.append({"from": a, "to": b, "style": style, "why": why, **({"theme": theme} if theme else {}), "end": end, **k})
def t(name, **k): return {"name": name, **k}
# 1 the bet
c(1, 7, "lonely", "a dark ship, one blue light: four notes of the bet", "into", [t("bet", at=3, notes=4, lead="glock", loud=1.8)])
c(8, 12, "pulse", "yes, and yes again; then the helicopters", "cut")
c(14, 17, "puzzle", "who is this man? the first notes of the chair", "hang", [t("chair", at=14, notes=4, lead="celli")])
c(20, 23, "puzzle", "paper by paper, the other count", "hang")
c(24, 29, "march", "army, courts, bodyguards: the chair, whole, in the horn", "cut", [t("chair", at=25, lead="horn")])
c(31, 33, "pulse", "the ships are there", "cut")
c(37, 38, "warm", "he dances: the tune of the chair with a smile, and false", "cut", [t("chair", at=37, notes=4, lead="clarinet")])
# 2 the pets
c(40, 45, "puzzle", "somebody is measuring his whole life", "cut")
c(47, 49, "dread", "every night another bed", "hang")
c(55, 57, "chase", "again, faster", "cut")
c(59, 62, "lonely", "clouds and waiting; one of the men looks at his phone, and we hear the bet, nobody knows why", "hang", [t("bet", at=62, notes=4, lead="glock", loud=1.8)])
c(63, 65, "warm", "the last friendly afternoon in the chair", "hang", [t("chair", at=64, lead="oboe")])
c(66, 68, "pulse", "the sky opens, the order comes", "cut")
# 3 the night
c(70, 77, "pulse", "low over the water; the tune of the bet is on board", "into", [t("bet", at=73, lead="horn")])
c(78, 78, "wonder", "a sleeping city", "cut")
c(80, 81, "chase", "the bombs", "cut")
c(82, 83, "dread", "one bedroom", "cut")
c(86, 90, "chase", "fire; he holds the machine", "cut")
c(92, 96, "pulse", "a race for a steel door", "cut")
c(99, 100, "chase", "out again", "cut")
c(101, 102, "lonely", "dark sea, nobody cheers; the bet flies home", "hang", [t("bet", at=101, lead="celli", loud=0.8)])
c(106, 107, "lonely", "the chair without him: its tune, low", "hang", [t("chair", at=107, notes=4, lead="celli")])
# 4 the empty chair
c(115, 116, "sorrow", "a wall, and no answer", "hang")
c(117, 120, "puzzle", "arrest or kidnapping", "hang")
c(124, 124, "hope", "they cry for joy: that is true as well", "cut")
c(127, 133, "march", "the same tune, the same horn: only the person is new", "cut", [t("chair", at=131, lead="horn")])
c(134, 134, "warm", "prison gates open", "hang")
c(138, 142, "lonely", "the man without the chair", "cut", [t("chair", at=139, notes=4, lead="celli")])
c(144, 146, "lonely", "the blue light again: the bet", "cut", [t("bet", at=144, notes=4, lead="glock", loud=1.8)])
c(148, 151, "pulse", "now we know whose tune it was: whole, and loud", "cut", [t("bet", at=149, lead="trumpet")])
c(155, 158, "lonely", "two men, one month, one city", "into", [t("bet", at=157, lead="oboe", notes=4)])
c(159, 160, "sorrow", "the chair has the last word, while the lamps go out", "home", [t("chair", at=159, lead="horn")])
json.dump({"plan": "plan.json", "key": "D", "seed": 5, "level": 0, "themes": {
    "bet": {"stands_for": "the bet, and the one who placed it: a rising question", "notes": "5,:0.5 1:0.5 2:1 5:2 | 4:0.5 3:0.5 2:1 1:2"},
    "chair": {"stands_for": "power: heavy, slow, always the same whoever sits there", "notes": "1:1 1:1 6,:1.5 7,:0.5 | 2:1 1:1 5,:2"}},
    "cues": C}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "score.json"), "w"), indent=1, ensure_ascii=False)
