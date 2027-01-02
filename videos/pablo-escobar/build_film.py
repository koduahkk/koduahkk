"""The shot list for the real film: every shot of plan.json with its scene, cut on whole frames. Run again after a change of plan or voice.
  build_film.py    -> shots.json (for assemble.py); shots without a scene yet are left out and named
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
import direct  # noqa: E402
FPS = 30
SCENES = {
    "hide_p1": [1, 2, 3, 4, 6, 7, 8], "street_p1": [5, 9, 38], "road_p1": [11, 12], "jail_p1": [14, 16, 19], "card_p1": [17],
    "things_p1": [13, 15, 18, 20, 21, 22, 23, 27, 28, 42], "map_p1": [24], "out_p1": [25, 26, 29, 30, 31, 32, 33], "rich_p1": [34, 35, 36, 37, 39, 40, 41], "archive_p1": [43, 44, 45],
    "archive_p2": [46, 47, 48, 49, 50, 51, 69, 70], "press_p2": [52, 53, 74, 75], "state_p2": [54, 61, 62, 64], "things_p2": [55, 58, 66, 67, 68, 90, 91, 94, 134], "car_p2": [57, 59, 60, 71, 72], "car2_p2": [56, 73],
    "map_p2": [63], "card_p2": [65, 76], "stage_p2": [77, 78, 79, 80, 81], "plane_p2": [82, 83, 84, 85], "city_p2": [86, 87, 88, 89], "heli_p2": [92, 93],
    "hill_p3": [95, 96, 97, 100, 102, 103, 122, 123, 124, 129, 131, 133], "view_p3": [99, 101, 138, 139], "road_p3": [104, 105, 111, 112, 113, 114], "room_p3": [98, 106, 108, 110, 116, 118, 119, 120, 132],
    "table_p3": [107, 109, 115, 125, 126, 127, 128, 130], "card_p3": [117, 121], "wall_p3": [135, 136, 137],
    "street_p4": [140, 141, 152, 155], "van_p4": [150, 151, 154, 169, 171], "out_p4": [144, 153, 160, 161, 178, 179, 180], "wall_p4": [181, 182, 183, 184, 185, 187],
    "hide2_p4": [163], "hide_p4": [162, 164, 166, 168, 170, 172], "room_p4": [145, 146, 147, 149, 156, 157, 158, 159, 165, 167, 173, 176, 177], "roof_p4": [174, 175],
    "table_p4": [142, 148, 188, 193], "map_p4": [189], "card_p4": [143, 186, 194], "end_p4": [190, 191, 192]
}
d = direct.load(os.path.join(HERE, "plan.json")); direct.times(d); who = {n: f for f, L in SCENES.items() for n in L}; out = []; fr = lambda t: round(t * FPS); miss = [s["id"] for s in d["shots"] if s["id"] not in who and s["id"] != 10]
if miss: print("no scene yet:", miss[0], "…", miss[-1], len(miss))
for s in d["shots"]:
    if s["id"] in miss: continue
    a, b = fr(s["at"]), fr(s["at"] + s["dur"]); q = {"part": s["part"], "src": "assets/opener.mp4" if s["id"] == 10 else "assets/black.mp4" if s["id"] == 194 else f"scenes/{who[s['id']]}.js", "dur": round((b - a) / FPS, 5), "at": round(a / FPS, 5), "say": s["say"]}
    if s["id"] != 10: q["params"] = {"shot": s["id"]}
    q["grade"] = "none"; out.append(q)
json.dump({"title": d["title"], "fps": FPS, "size": [1920, 1080], "look": "flat", "soundtrack": "assets/soundtrack.wav", "shots": out}, open(os.path.join(HERE, "shots.json"), "w"), indent=1, ensure_ascii=False)
print(len(out), "shots,", out[-1]["at"] + out[-1]["dur"], "s")
