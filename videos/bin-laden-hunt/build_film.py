"""The shot list for the real film: every shot of plan.json with its scene, cut on whole frames. Run again after a change of plan or voice.
  build_film.py    -> shots.json (for assemble.py); shots without a scene yet are left out and named
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
import direct  # noqa: E402
FPS = 30
SCENES = {
    "house_p1": [1, 7, 33], "writer_p1": [2, 3, 4, 5], "fly_p1": [6], "sit_p1": [8, 9], "table_p1": [11, 20, 21, 22, 24, 27],
    "snow_p1": [12, 14, 15, 16, 17, 18], "city_p1": [13], "map_p1": [19, 32], "cells_p1": [23, 25, 26], "street_p1": [28, 29, 30, 31],
    "house_p2": [34, 35, 36, 37, 38, 42, 43, 45, 46, 47, 55], "table_p2": [44, 48, 49, 50, 56, 63, 65], "watch_p2": [41, 52, 54, 60, 62, 66],
    "shadow_p2": [39, 53, 59], "map_p2": [61], "out_p2": [40, 51, 57, 58, 64, 67, 68, 69],
    "sky_p3": [70, 71, 78, 79, 81], "table_p3": [72, 74, 75, 85, 86, 102, 103], "rooms_p3": [73, 76, 77, 82, 90, 91, 104, 116],
    "cabin_p3": [80, 88], "raid_p3": [83, 84, 87, 89, 92, 93], "inside_p3": [94, 95, 96, 97, 98, 99, 100, 101], "map_p3": [105],
    "table_p4": [106, 114, 124, 125, 126, 130, 132, 134, 135, 139], "inside_p4": [107, 108, 121, 122, 123, 127, 131, 133, 137],
    "raid_p4": [109, 110, 112, 113, 129, 136, 138, 140, 141], "field_p4": [111, 115, 117, 118, 119, 120], "sea_p4": [128],
}
d = direct.load(os.path.join(HERE, "plan.json")); direct.times(d); who = {n: f for f, L in SCENES.items() for n in L}; out = []; fr = lambda t: round(t * FPS); assert sorted(who) == [n for n in range(1, len(d["shots"]) + 1) if n != 10]
for s in d["shots"]:
    a, b = fr(s["at"]), fr(s["at"] + s["dur"]); q = {"part": s["part"], "src": "assets/opener.mp4" if s["id"] == 10 else f"scenes/{who[s['id']]}.js", "dur": round((b - a) / FPS, 5), "at": round(a / FPS, 5), "say": s["say"]}
    if s["id"] != 10: q["params"] = {"shot": s["id"]}
    q["grade"] = "none"; out.append(q)
json.dump({"title": d["title"], "fps": FPS, "size": [1920, 1080], "look": "flat", "soundtrack": "assets/soundtrack.wav", "shots": out}, open(os.path.join(HERE, "shots.json"), "w"), indent=1, ensure_ascii=False)
print(len(out), "shots,", out[-1]["at"] + out[-1]["dur"], "s")
