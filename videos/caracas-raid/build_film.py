"""The shot list for the real film: every shot of plan.json with its scene, cut on whole frames. Run again after a change of plan or voice.
  build_film.py    -> shots.json (for assemble.py)
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
import direct
FPS = 30
SCENES = {
    "sea_p1": [1, 12, 31, 32, 33, 34, 135, 149],
    "cabin_p1": [2, 3, 4, 8, 9, 10, 11, 143, 144, 147],
    "president_p1": [5, 7, 14, 37, 39],
    "table_p1": [6, 19, 21, 22, 26, 28, 29, 30, 35],
    "map_p1": [15, 36],
    "out_p1": [16, 17, 20, 24],
    "rooms_p1": [18, 23, 25, 27, 38],
    "table_p2": [40, 44, 45, 48, 52, 54, 58, 59, 67, 69],
    "out_p2": [41, 47, 49, 50, 53, 63],
    "hall_p2": [42, 46, 51, 55, 56, 57],
    "rooms_p2": [43, 64, 65],
    "map_p2": [60],
    "deck_p2": [61, 62, 66, 68],
    "map_p3": [70],
    "table_p3": [71, 85, 97, 102],
    "cockpit_p3": [72, 87, 88],
    "fly_p3": [73, 74, 75, 76, 77, 78, 79, 89, 99, 100, 101, 151],
    "raid_p3": [80, 86, 90],
    "rooms_p3": [81, 82, 83, 84, 103, 104, 105, 106, 107, 138],
    "hall_p3": [91, 92, 93, 94, 95, 96, 98],
    "out_p4": [108, 110, 124, 125, 134, 155],
    "deck_p4": [109, 148, 150, 158],
    "table_p4": [111, 117, 118, 119, 123, 130, 136, 141, 145, 146, 153],
    "rooms_p4": [112, 113, 114, 115, 116, 121, 122, 126, 137, 139, 152, 154],
    "map_p4": [120],
    "council_p4": [127, 128, 129, 131, 132, 133, 140, 157, 159, 160],
    "hall_p4": [142, 156],
}
d = direct.load(os.path.join(HERE, "plan.json")); direct.times(d); who = {n: f for f, L in SCENES.items() for n in L}; out = []; fr = lambda t: round(t * FPS); assert sorted(who) == [n for n in range(1, len(d["shots"]) + 1) if n != 13]
for s in d["shots"]:
    a, b = fr(s["at"]), fr(s["at"] + s["dur"]); q = {"part": s["part"], "src": "assets/opener.mp4" if s["id"] == 13 else f"scenes/{who[s['id']]}.js", "dur": round((b - a) / FPS, 5), "at": round(a / FPS, 5), "say": s["say"]}
    if s["id"] != 13: q["params"] = {"shot": s["id"]}
    q["grade"] = "none"; out.append(q)
json.dump({"title": d["title"], "fps": FPS, "size": [1920, 1080], "look": "flat", "soundtrack": "assets/soundtrack.wav", "shots": out}, open(os.path.join(HERE, "shots.json"), "w"), indent=1, ensure_ascii=False)
print(len(out), "shots,", out[-1]["at"] + out[-1]["dur"], "s")
