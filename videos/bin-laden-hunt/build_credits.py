"""CREDITS.md of this film, from the credit files of what its scenes use."""
import glob, json, os, re
H = os.path.dirname(os.path.abspath(__file__)); R = lambda *q: open(os.path.join(H, *q)).read(); T = R("..", "animation-test", "CREDITS.md").split("\n")
code = "".join(open(f).read() for f in glob.glob(H + "/scenes/*.js") + glob.glob(H + "/places/*.json")) + R("characters.json") + R("..", "..", ".claude", "skills", "3d-history-explainer", "engine", "lib", "place.js")
J = lambda *q: json.loads(R(*q)); line = lambda v: f"- {v['credit']}: {v.get('url', '')}"; seen = {}
for f in (("assets",), ("..", "animation-test", "assets")):
    for k, v in J(*f, "models", "credits.json").items():
        if re.search(rf"\b{k}\b", code): seen[v["credit"]] = line(v)
for k, v in J("..", "..", ".claude", "skills", "3d-history-explainer", "engine", "assets", "vehicles", "credits.json").items():
    if re.search(rf"'{k}'|\"{k}\"", code): seen[v["credit"]] = line(v)
for f, k in sorted(set(re.findall(r"([\w-]+)/assets/models/(\w+)", code))) + [("bin-laden-raid", k) for k in ("blackhawk", "cvn", "jimny", "rhino", "stall1", "stall2")]:          # models that live with an earlier film
    if f == "bin-laden-hunt": continue
    c = J("..", f, "assets", "models", "credits.json")
    if k in c: seen[c[k]["credit"]] = line(c[k])
    else: print("not found:", f, k)
held = [l for l in T if any(n in l for n in ('"Flashlight"', '"1940s Fountain Pen"'))]; a = next(i for i, l in enumerate(T) if l.startswith("- heights: Terrain")); terrain = []
for l in T[a:]:
    if terrain and not l.startswith(" -"): break
    terrain.append(l)
snd = [f"- {v['title']} by {v['author']} (CC0): {v['url']}" for v in J("assets", "sfx", "credits.json").values()] + [f"- {v['title']} by {v['author']} (CC0): {v['url']}" for v in J("..", "..", ".claude", "skills", "3d-history-explainer", "assets", "foley", "credits.json").values()]
out = ["# Credits: The Hunt for Bin Laden", "", "3D models (changed for this film: repainted, names and logos removed):", "", *sorted(seen.values()), *held, "",
       "Character models: Microsoft Rocketbox Avatar Library, (c) 2020 Microsoft, MIT License.", "", "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. More movement: Universal Animation Library by Quaternius (CC0).", "",
       "Surfaces: Poly Haven (CC0).", "", "Maps:", "", "- Made with Natural Earth (public domain): https://www.naturalearthdata.com", *terrain, "",
       "Music: written for this film; instruments: Versilian Studios Chamber Orchestra 2 Community Edition (CC0): https://github.com/sgossner/VSCO-2-CE", "", "Narration: ElevenLabs, voice \"Daniel\".", "", "Lettering: Oswald, Old Standard TT, Special Elite, Bebas Neue (open licences).", "", "Sounds, Freesound, all CC0:", "", *dict.fromkeys(snd), "", "Sources of the facts: `facts.md`."]
open(os.path.join(H, "CREDITS.md"), "w").write("\n".join(out) + "\n"); print(len(seen), "models,", len(snd), "sounds")
