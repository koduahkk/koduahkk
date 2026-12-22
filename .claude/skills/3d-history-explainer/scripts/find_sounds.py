#!/usr/bin/env python3
"""Find real recordings on Freesound (CC0 and CC BY only, never NC) and keep their credits.

  find_sounds.py search "helicopter flyby" [--min 2 --max 60] [--n 12] [--cc0]
  find_sounds.py get 534855 --name heli_pass --out videos/x/assets/sfx
  find_sounds.py restore --out videos/x/assets/sfx     (downloads again whatever credits.json lists)
  find_sounds.py credits --out videos/x/assets/sfx     (attribution lines for CREDITS.md)

The environment's network secret for freesound.org signs the requests; FREESOUND_TOKEN overrides it. Files are the
high-quality MP3 previews. Audio files stay out of git; credits.json is committed so they can be restored.
"""
import argparse, json, os, sys, time, urllib.parse, urllib.request
API = "https://freesound.org/apiv2/"; OK = {"http://creativecommons.org/publicdomain/zero/1.0/": "CC0-1.0", "https://creativecommons.org/publicdomain/zero/1.0/": "CC0-1.0"}
def lic(u):
    if u in OK: return OK[u]
    p = u.split("/licenses/")[-1].strip("/").split("/") if "/licenses/" in u else [""]
    return f"CC-BY-{p[1]}" if p[0] == "by" and len(p) > 1 else None
def call(path, **q):
    r = urllib.request.Request(API + path + ("?" + urllib.parse.urlencode(q) if q else ""), headers={"Authorization": "Token " + os.environ.get("FREESOUND_TOKEN", "proxy-injected"), "User-Agent": "history-explainer-sound-finder/1.0"})
    for k in range(4):
        try: return json.load(urllib.request.urlopen(r, timeout=30))
        except urllib.error.HTTPError as e:
            if e.code == 403: sys.exit("freesound: HTTP 403, the key is refused at the moment (often too many requests in a short time): wait, then try again; searches cost requests too")
            if e.code not in (429, 502, 503) or k == 3: sys.exit(f"freesound: HTTP {e.code} for {path}")
            time.sleep(2 ** k)
F = "id,name,username,license,duration,url,avg_rating,num_downloads,previews"
def fetch(sid, name, out):
    s = call(f"sounds/{sid}/", fields=F); L = lic(s["license"])
    if not L: sys.exit(f"{sid} is {s['license']}: not allowed (only CC0 / CC BY)")
    os.makedirs(out, exist_ok=True); req = urllib.request.Request(s["previews"]["preview-hq-mp3"], headers={"User-Agent": "history-explainer-sound-finder/1.0"})
    open(f"{out}/{name}.mp3", "wb").write(urllib.request.urlopen(req, timeout=60).read())
    return {"id": s["id"], "title": s["name"], "author": s["username"], "license": L, "url": s["url"], "duration": round(s["duration"], 1)}
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sp = ap.add_subparsers(dest="c", required=True)
p = sp.add_parser("search"); p.add_argument("q"); p.add_argument("--n", type=int, default=12); p.add_argument("--min", type=float, default=1); p.add_argument("--max", type=float, default=180); p.add_argument("--cc0", action="store_true")
p = sp.add_parser("get"); p.add_argument("id"); p.add_argument("--name", required=True); p.add_argument("--out", required=True)
for c in ("restore", "credits"): p = sp.add_parser(c); p.add_argument("--out", required=True)
a = ap.parse_args(); cf = os.path.join(getattr(a, "out", ""), "credits.json"); cr = json.load(open(cf)) if os.path.exists(cf) else {}
if a.c == "search":
    L = '"Creative Commons 0"' if a.cc0 else '("Creative Commons 0" OR "Attribution")'
    r = call("search/text/", query=a.q, filter=f"license:{L} duration:[{a.min} TO {a.max}]", fields=F, page_size=a.n, sort="score")
    for s in r["results"]:
        if lic(s["license"]): print(f"{s['id']:>8}  {lic(s['license']):<10} {s['duration']:6.1f}s  *{s['avg_rating']:.1f} {s['num_downloads']:>6} dl  {s['name'][:60]}  ({s['username']})")
    if not r["results"]: print("no matches: try a broader word")
elif a.c == "get":
    cr[a.name] = fetch(a.id, a.name, a.out); json.dump(cr, open(cf, "w"), indent=1, ensure_ascii=False); print("wrote", f"{a.out}/{a.name}.mp3", cr[a.name])
elif a.c == "restore":
    for n, s in cr.items():
        if not os.path.exists(f"{a.out}/{n}.mp3"): fetch(s["id"], n, a.out); print("restored", n); time.sleep(1.5)
else:
    for n, s in cr.items(): print(f"- **{s['title']}** by {s['author']} ({s['license']}): {s['url']}")
