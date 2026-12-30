"""The shot list for the real film: every shot of plan.json with its scene, cut on whole frames. Run again after a change of plan or voice.
  build_film.py    -> shots.json (for assemble.py); shots without a scene yet are left out and named
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
import direct  # noqa: E402
FPS = 30
SCENES = {
    "night_p1": [1, 2, 3, 5, 6, 7, 8, 9], "out_p1": [4, 11, 15, 34], "hall_p1": [12, 13], "table_p1": [14, 25, 26],
    "cabin_p1": [16, 17, 18, 19, 20, 21, 22, 23, 24, 27, 28, 29, 30, 31, 32, 33],
    "cabin_p2": [36, 47, 48, 49, 50, 51, 52, 53, 55, 60, 62, 63, 64], "cabin2_p2": [75, 76, 77, 79, 86, 87, 90], "out_p2": [54, 56, 57, 58, 59, 61, 73, 85, 88, 89], "sky_p2": [37, 38, 69, 74, 81, 82],
    "things_p2": [35, 39, 40, 41, 42, 43, 44, 45, 46, 67, 72, 78], "cockpit_p2": [68, 80, 83, 84], "plan_p2": [66, 70, 71], "map_p2": [65],
    "things_p3": [91, 93, 94, 101, 108, 109, 112, 113, 119, 122, 123, 124, 125, 126, 127], "sky_p3": [95, 97, 98, 100, 105, 111, 116], "land_p3": [96, 103, 106, 110, 114, 117, 121], "map_p3": [99, 102], "cabin_p3": [92, 115], "room_p3": [107, 118, 120], "water_p3": [104, 128, 129],
    "water_p4": [130, 131, 132, 133, 138, 139, 143, 145, 149], "things_p4": [134, 135, 136, 137, 141, 142, 144, 146, 147, 148, 150, 151, 154, 155, 157, 158, 160, 161, 166], "map_p4": [140], "room_p4": [152, 153, 156, 159], "cabin_p4": [162, 163, 164, 165, 167], "out_p4": [168, 169, 170, 171]
}
d = direct.load(os.path.join(HERE, "plan.json")); direct.times(d); who = {n: f for f, L in SCENES.items() for n in L}; out = []; fr = lambda t: round(t * FPS); miss = [s["id"] for s in d["shots"] if s["id"] not in who and s["id"] != 10]
if miss: print("no scene yet:", miss[0], "…", miss[-1], len(miss))
for s in d["shots"]:
    if s["id"] in miss: continue
    a, b = fr(s["at"]), fr(s["at"] + s["dur"]); q = {"part": s["part"], "src": "assets/opener.mp4" if s["id"] == 10 else f"scenes/{who[s['id']]}.js", "dur": round((b - a) / FPS, 5), "at": round(a / FPS, 5), "say": s["say"]}
    if s["id"] != 10: q["params"] = {"shot": s["id"]}
    q["grade"] = "none"; out.append(q)
json.dump({"title": d["title"], "fps": FPS, "size": [1920, 1080], "look": "flat", "soundtrack": "assets/soundtrack.wav", "shots": out}, open(os.path.join(HERE, "shots.json"), "w"), indent=1, ensure_ascii=False)
print(len(out), "shots,", out[-1]["at"] + out[-1]["dur"], "s")
