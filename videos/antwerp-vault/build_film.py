"""The shot list for the real film: every shot of plan.json with its scene, cut on whole frames. Run again after a change of plan or voice.
  build_film.py    -> shots.json (for assemble.py)
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "..", ".claude", "skills", "3d-history-explainer", "scripts"))
import direct
FPS = 30
SCENES = {
    "vault_p1": [1, 2, 3, 4, 5, 6, 8, 29, 30, 33, 34, 35],
    "hall_p1": [7, 25, 27, 31, 32, 120],
    "street_p1": [11, 14, 15, 16, 19, 20, 26],
    "map_p1": [12],
    "office_p1": [13, 17, 18, 21, 22, 28, 121, 122],
    "papers_p1": [23, 24],
    "vault_p2": [36, 38, 39, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 59, 64, 65, 66, 67, 68, 70, 71, 72, 73, 74, 75, 76, 77, 81, 82],
    "cut_p2": [37],
    "table_p2": [40, 79, 80],
    "rooms_p2": [56, 57, 61, 69, 78, 95, 165],
    "street_p2": [58, 60, 62, 83],
    "out_p2": [63, 84, 85, 97],
    "street_p3": [86, 123],
    "vault_p3": [87, 88, 89, 90, 91, 92, 93, 117],
    "hall_p3": [94, 124, 125, 126, 127, 128, 129],
    "table_p3": [96, 104, 111, 112, 113, 115, 116, 119],
    "wood_p3": [98, 99, 100, 101, 102, 103, 107, 108, 109, 118, 168, 169],
    "map_p3": [105, 106],
    "police_p3": [110, 114],
    "room_p4": [130, 131, 134, 135, 151],
    "table_p4": [132, 133, 136, 138, 139, 147, 148, 152, 157, 159],
    "vault_p4": [137, 145, 146, 153, 154, 156, 166, 167],
    "court_p4": [140, 141, 142, 143, 144],
    "cell_p4": [149, 150, 155, 161],
    "out_p4": [158, 160, 162, 163, 164],
}
label = lambda k, t: {"kicker": k, "label": t, "label_size": 56}
HUD = {20: label("Antwerp", "November 2000"), 47: label("In the vault", "189 boxes"), 58: label("Friday, Valentine's Day", "14 February 2003"), 62: label("Saturday night", "15 February 2003"),
       75: label("Broken open", "109 of 189 boxes"), 86: label("Monday morning", "17 February 2003"), 117: label("Emeralds: place 1", "The vault"), 118: label("Emeralds: place 2", "The woods"),
       132: label("Emeralds: place 3", "The apartment"), 141: label("Court in Antwerp, 2005", "10 years"), 142: label("The other three", "5 years each"), 158: label("Let out early", "2009"),
       161: label("Still to serve", "1,443 days"), 162: label("Near Turin", "2025"), 164: label("One expert study", "7 men, 4 convicted")}
d = direct.load(os.path.join(HERE, "plan.json")); direct.times(d); who = {n: f for f, L in SCENES.items() for n in L}; out = []; fr = lambda t: round(t * FPS)
for s in d["shots"]:
    a, b = fr(s["at"]), fr(s["at"] + s["dur"]); q = {"part": s["part"], "src": "", "dur": round((b - a) / FPS, 5), "at": round(a / FPS, 5), "say": s["say"]}
    if s["id"] == 9: q["src"] = "assets/black.png"; q["move"] = "none"
    elif s["id"] == 10: q["src"] = "assets/opener.mp4"
    else: q["src"] = f"scenes/{who[s['id']]}.js"; q["params"] = {"shot": s["id"]}
    if s["id"] in HUD: q["hud"] = HUD[s["id"]]
    q["grade"] = "none"; out.append(q)
json.dump({"title": d["title"], "fps": FPS, "size": [1920, 1080], "look": "flat", "soundtrack": "assets/soundtrack.wav", "shots": out}, open(os.path.join(HERE, "shots.json"), "w"), indent=1, ensure_ascii=False)
print(len(out), "shots,", out[-1]["at"] + out[-1]["dur"], "s")
