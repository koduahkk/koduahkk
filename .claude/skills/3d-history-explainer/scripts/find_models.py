#!/usr/bin/env python3
"""Find free 3D models (and CC0 textures / HDRI skies) that match what a shot needs, instead of modelling them.

Sources
  Poly Haven  (api.polyhaven.com)  ~500 models, ~700 textures, ~700 HDRIs, all CC0, photoscanned, consistent scale.
  Sketchfab   (api.sketchfab.com)  millions of models; only downloadable ones with CC0 / CC BY licences are listed
              (CC BY-SA with --allow-sa). Search needs no key; DOWNLOAD needs a Sketchfab API token, either as
              a network secret on the environment (Authorization: Token <key>) or in $SKETCHFAB_TOKEN.

usage
  find_models.py search "vintage car" [--source all|polyhaven|sketchfab] [--type models|textures|hdris]
                 [--n 24] [--max-faces 150000] [--sheet sheet.jpg] [--allow-sa]
  find_models.py get polyhaven:Barrel_01 [--out assets/models] [--name barrel] [--res 1k]
  find_models.py get sketchfab:<uid>     [--out assets/models] [--name limo]
  find_models.py cutout polyhaven:<id> [--out assets/2d] [--name fir] [--split] [--ink 4] [--tint '#hex']
                 2D route, no download: Poly Haven's own transparent render of the model (~1200 px) becomes a
                 comic cut-out; --split saves each separate object in it (most plant/tree/rock assets hold
                 several variants) as <name>_00.png, <name>_01.png ... largest first.
  find_models.py info sketchfab:<uid>     licence, author, faces, animations, page URL
  find_models.py credits assets/models    credit lines for the video description
  find_models.py restore assets/models    re-download everything listed in credits.json (models are not committed)

Then use the model, adapted to the shot:
  3D:  const m = await found.model('<abs path>/scene.gltf', { length: 5.4, yaw: Math.PI/2, paint: {Body: 0x434a57}, hide: 'plate' })
  2D:  bake_sprite.py assets/2d/x.png --make found.model --src assets/models/x/scene.gltf --args '{"length":5}'

Rules: look at the contact sheet before picking (titles mislead); prefer low face counts (renders faster);
skip fan art of films/games/brands, real people's likenesses and extremist symbols even when the licence is open;
check licence and author with `info` and keep the credits file with the project.
"""
import io, json, os, re, sys, time, urllib.parse, urllib.request, zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from find_assets import words, log  # noqa: E402  (same synonym list and credits file format)

CACHE = os.path.expanduser("~/.cache/hx-assets")
UA = {"User-Agent": "history-explainer-model-finder/1.0"}
SF_OK = {"cc0": "CC0-1.0", "by": "CC-BY-4.0"}
SF_SA = {"by-sa": "CC-BY-SA-4.0"}
IP_WORDS = re.compile(r"mandalorian|grogu|star ?wars|marvel|disney|pokemon|nintendo|mario|batman|spider|harry potter|"
                      r"lego|fortnite|minecraft|gta|call of duty|halo|ferrari|lamborghini|porsche|mercedes|bmw|"
                      r"audi|tesla|ford|coca|nike|adidas|yoda|jedi|sith|swastika|nazi|hitler", re.I)


def fetch(url, headers=None, timeout=60):
    req = urllib.request.Request(url, headers={**UA, **(headers or {})})
    return urllib.request.urlopen(req, timeout=timeout).read()


def getj(url, headers=None):
    return json.loads(fetch(url, headers))


# ---------------- Poly Haven ----------------
def ph_assets(kind="models"):
    os.makedirs(CACHE, exist_ok=True)
    f = os.path.join(CACHE, f"polyhaven_{kind}.json")
    if not os.path.exists(f) or time.time() - os.path.getmtime(f) > 86400:
        open(f, "wb").write(fetch(f"https://api.polyhaven.com/assets?t={kind}"))
    return json.load(open(f))


def ph_search(q, kind="models"):
    ws = words(q)
    head = set(words(re.findall(r"[a-z0-9]+", q.lower())[-1])) if re.findall(r"[a-z0-9]+", q.lower()) else set()
    out = []
    for aid, a in ph_assets(kind).items():
        toks = set(re.findall(r"[a-z0-9]+", " ".join([aid.lower(), a["name"].lower()] + a.get("tags", []) + a.get("categories", [])).lower()))
        sc = sum((2 if w in head else 1) * (2 if w in toks else 0) for w in ws)
        if sc and (not head or head & toks):
            out.append({"ref": f"polyhaven:{aid}", "name": a["name"], "licence": "CC0-1.0",
                        "author": ", ".join(a.get("authors", {})), "faces": a.get("polycount"),
                        "thumb": f"https://cdn.polyhaven.com/asset_img/thumbs/{aid}.png?width=256&height=256",
                        "url": f"https://polyhaven.com/a/{aid}", "score": sc + 0.5})  # CC0 + clean scans: small bonus
    return out


def ph_get(aid, out, name, res="1k", kind="models", opt_w=4096):
    files = getj(f"https://api.polyhaven.com/files/{aid}")
    d = os.path.join(out, name)
    os.makedirs(d, exist_ok=True)
    if aid not in ph_assets(kind):  # no --type given: find which kind the id is (model, texture or HDRI)
        kind = next((k for k in ("models", "textures", "hdris") if aid in ph_assets(k)), kind)
    a = ph_assets(kind)[aid]
    if kind == "models":
        g = files["gltf"].get(res) or files["gltf"][sorted(files["gltf"])[0]]
        main = g["gltf"]
        open(os.path.join(d, os.path.basename(main["url"])), "wb").write(fetch(main["url"]))
        for rel, f in main.get("include", {}).items():
            p = os.path.join(d, rel)
            os.makedirs(os.path.dirname(p), exist_ok=True)
            open(p, "wb").write(fetch(f["url"]))
        entry = os.path.join(d, os.path.basename(main["url"]))
    elif kind == "hdris":
        # the tonemapped equirectangular JPG (a real panorama) is what the comic look wants: sky.jpg, 4096x2048
        from PIL import Image
        Image.MAX_IMAGE_PIXELS = None
        im = Image.open(io.BytesIO(fetch(files["tonemapped"]["url"], timeout=600))).convert("RGB")
        im.thumbnail((int(opt_w), int(opt_w) // 2), Image.LANCZOS)
        entry = os.path.join(d, "sky.jpg")
        im.save(entry, quality=92)
    else:  # textures: diffuse / normal / roughness JPGs
        for m in ("Diffuse", "nor_gl", "Rough", "AO", "arm", "diff"):
            if m in files:
                f = files[m].get(res, next(iter(files[m].values())))
                f = f.get("jpg") or f.get("png") or next(iter(f.values()))
                open(os.path.join(d, os.path.basename(f["url"])), "wb").write(fetch(f["url"]))
        entry = d
    log(out, name, f"polyhaven:{aid}", "CC0-1.0", f"{a['name']} by {', '.join(a.get('authors', {}))}, Poly Haven (CC0)",
        f"https://polyhaven.com/a/{aid}")
    return entry


def cutout(aid, out, name=None, split=False, ink=4, tint=None):
    import numpy as np
    from PIL import Image
    from scipy import ndimage
    from find_assets import comic
    name = name or aid.lower()
    im = Image.open(io.BytesIO(fetch(f"https://cdn.polyhaven.com/asset_img/primary/{aid}.png?width=2048"))).convert("RGBA")
    a = np.asarray(im.getchannel("A")) > 40
    pieces = []
    if split:
        lab, n = ndimage.label(ndimage.binary_dilation(a, iterations=6))  # bridge needles/leaf gaps
        for k in range(1, n + 1):
            ys, xs = np.where(lab == k)
            if len(ys) > 0.01 * a.sum():
                pieces.append((len(ys), (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1), lab == k))
        pieces.sort(key=lambda p: -p[0])
    else:
        pieces = [(0, im.getchannel("A").getbbox(), None)]
    os.makedirs(out, exist_ok=True)
    a_full = im.getchannel("A")
    paths = []
    for i, (_, box, mask) in enumerate(pieces):
        piece = im.copy()
        if mask is not None:  # keep only this object
            piece.putalpha(Image.fromarray((np.asarray(a_full) * mask).astype("uint8")))
        piece = piece.crop(box)
        piece = comic(piece, ink=ink, tint=tint)
        p = os.path.join(out, f"{name}_{i:02d}.png" if split else f"{name}.png")
        piece.save(p)
        paths.append(p)
        print("wrote", p, piece.size)
    a_ = ph_assets("models").get(aid, {"name": aid, "authors": {}})
    log(out, name, f"polyhaven:{aid}", "CC0-1.0", f"{a_['name']} by {', '.join(a_.get('authors', {}))}, Poly Haven (CC0)",
        f"https://polyhaven.com/a/{aid}")
    return paths


# ---------------- Sketchfab ----------------
def sf_search(q, n=24, allow_sa=False, max_faces=None):
    out = []
    ws = words(q) + [w for w in re.findall(r"[a-z0-9]+", q.lower()) if w not in words(q)]
    last = re.findall(r"[a-z0-9]+", q.lower())[-1:]
    head = set(words(last[0])) if last else set()
    lics = list(SF_OK) + (list(SF_SA) if allow_sa else [])
    for lic in lics:
        u = "https://api.sketchfab.com/v3/search?" + urllib.parse.urlencode(
            {"type": "models", "q": q, "downloadable": "true", "license": lic, "count": n})
        try:
            res = getj(u).get("results", [])
        except Exception as e:
            print("sketchfab search failed:", str(e)[:100], file=sys.stderr)
            continue
        for x in res:
            if x.get("isAgeRestricted") or IP_WORDS.search(x["name"] + " " + " ".join(t["name"] for t in x.get("tags", []))):
                continue
            if max_faces and (x.get("faceCount") or 0) > max_faces:
                continue
            th = sorted(x["thumbnails"]["images"], key=lambda i: abs(i["width"] - 256))[0]["url"]
            toks = set(re.findall(r"[a-z0-9]+", (x["name"] + " " + " ".join(t["name"] for t in x.get("tags", []))).lower()))
            hit = [w for w in ws if w in toks]
            if not hit or (head and not head & toks):  # the head noun ("car" in "vintage car") must be there
                continue
            sc = 2 * len(hit) + min(1.0, (x.get("likeCount") or 0) / 200) + (0.5 if (x.get("faceCount") or 9e9) < 60000 else 0)
            out.append({"ref": f"sketchfab:{x['uid']}", "name": x["name"], "licence": {**SF_OK, **SF_SA}[lic],
                        "author": x["user"]["username"], "faces": x.get("faceCount"), "thumb": th,
                        "url": x["viewerUrl"], "anim": x.get("animationCount", 0), "score": sc})
    return out


def sf_token_headers():
    t = os.environ.get("SKETCHFAB_TOKEN")
    return {"Authorization": f"Token {t}"} if t else {"Authorization": "Token dummy"}  # proxy injects a saved secret


def sf_info(uid):
    return getj(f"https://api.sketchfab.com/v3/models/{uid}")


def sf_get(uid, out, name):
    info = sf_info(uid)
    slug = info["license"]["slug"] if isinstance(info.get("license"), dict) else info.get("license")
    if slug not in SF_OK and slug not in SF_SA:
        sys.exit(f"licence {slug!r} is not allowed (need cc0 or by)")
    try:
        dl = getj(f"https://api.sketchfab.com/v3/models/{uid}/download", sf_token_headers())
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            sys.exit("Sketchfab download needs an API token (sketchfab.com > Settings > Password & API). Save it as a "
                     "network secret for api.sketchfab.com (header Authorization, prefix Token) or export SKETCHFAB_TOKEN. "
                     "Poly Haven models need no token.")
        raise
    g = dl.get("gltf") or dl.get("glb")
    d = os.path.join(out, name)
    os.makedirs(d, exist_ok=True)
    data = fetch(g["url"], timeout=300)
    if g["url"].split("?")[0].endswith(".zip") or data[:2] == b"PK":
        zipfile.ZipFile(io.BytesIO(data)).extractall(d)
    else:
        open(os.path.join(d, "scene.glb"), "wb").write(data)
    entry = next((os.path.join(r, f) for r, _, fs in os.walk(d) for f in fs if f.endswith((".gltf", ".glb"))), d)
    lic = {**SF_OK, **SF_SA}[slug]
    log(out, name, f"sketchfab:{uid}", lic, f"\"{info['name']}\" by {info['user']['displayName']} "
        f"({info['user']['profileUrl']}), {lic}", info["viewerUrl"])
    return entry


# ---------------- sheet / cli ----------------
def sheet(hits, path):
    from PIL import Image, ImageDraw, ImageFont
    cols, cw, ch = 5, 300, 200
    rows = (len(hits) + cols - 1) // cols
    img = Image.new("RGB", (cols * cw, rows * (ch + 46)), (236, 232, 222))
    d = ImageDraw.Draw(img)
    fdir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "fonts")
    f = ImageFont.truetype(os.path.join(fdir, "oswald-latin-500-normal.woff"), 15)
    for i, h in enumerate(hits):
        x, y = (i % cols) * cw, (i // cols) * (ch + 46)
        try:
            im = Image.open(io.BytesIO(fetch(h["thumb"], timeout=20))).convert("RGB")
            im.thumbnail((cw - 10, ch - 10))
            img.paste(im, (x + (cw - im.width) // 2, y + (ch - im.height) // 2))
        except Exception:
            d.text((x + 10, y + 80), "no preview", fill=(150, 0, 0), font=f)
        d.text((x + 6, y + ch), f"{i + 1}. {h['name'][:34]}", fill=(20, 20, 20), font=f)
        fc = f"{h['faces'] // 1000}k faces" if h.get("faces") else ""
        d.text((x + 6, y + ch + 20), f"{h['ref'].split(':')[0]}  {h['licence']}  {fc}", fill=(110, 110, 110), font=f)
    img.save(path)
    print("contact sheet:", path)


def main(a):
    if not a or a[0] in ("-h", "--help"):
        print(__doc__); return
    opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    if a[0] == "search":
        src, kind = opt("--source", "all"), opt("--type", "models")
        mf = int(opt("--max-faces", 0)) or None
        hits = []
        if src in ("all", "polyhaven"):
            hits += ph_search(a[1], kind)
        if src in ("all", "sketchfab") and kind == "models":
            hits += sf_search(a[1], 24, "--allow-sa" in a, mf)
        # Sketchfab is the main source for models (largest choice, most real); Poly Haven fills in after it.
        # Poly Haven stays first for textures and HDRI skies, which Sketchfab doesn't offer as such.
        hits.sort(key=lambda h: (not h["ref"].startswith("sketchfab:"), -h["score"]))
        hits = hits[:int(opt("--n", 24))]
        for i, h in enumerate(hits):
            print(f"{i + 1:3d}. {h['ref']:44s} {h['licence']:13s} {str(h.get('faces') or ''):>8s}  {h['name'][:40]}  ({h['author']})")
        json.dump(hits, open(os.path.join(CACHE, "last_models.json"), "w"))
        if not hits:
            print("no matches: try another phrasing, a broader word, or --source all")
        elif opt("--sheet"):
            sheet(hits, opt("--sheet"))
    elif a[0] == "get":
        src, ident = a[1].split(":", 1)
        out = opt("--out", "assets/models")
        name = opt("--name", re.sub(r"\W+", "_", ident).lower()[:40])
        if src == "polyhaven":
            p = ph_get(ident, out, name, opt("--res", "1k"), opt("--type", "models"))
        else:
            p = sf_get(ident, out, name)
        print("wrote", p)
    elif a[0] == "info":
        src, ident = a[1].split(":", 1)
        if src == "sketchfab":
            i = sf_info(ident)
            print(json.dumps({k: i.get(k) for k in ("name", "faceCount", "animationCount", "viewerUrl", "isDownloadable")}
                             | {"license": i["license"]["label"], "author": i["user"]["displayName"]}, indent=1))
        else:
            print(json.dumps(ph_assets(opt("--type", "models"))[ident], indent=1)[:2000])
    elif a[0] == "cutout":
        cutout(a[1].split(":", 1)[1], opt("--out", "assets/2d"), opt("--name"), "--split" in a,
               int(opt("--ink", 4)), opt("--tint"))
    elif a[0] == "restore":
        out = a[1] if len(a) > 1 else "assets/models"
        for name, c in json.load(open(os.path.join(out, "credits.json"))).items():
            if os.path.isdir(os.path.join(out, name)):
                continue
            src, ident = c["source"].split(":", 1)
            print("restore", name, "<-", c["source"])
            (ph_get(ident, out, name) if src == "polyhaven" else sf_get(ident, out, name))
    elif a[0] == "credits":
        from find_assets import credits
        credits(a[1] if len(a) > 1 else "assets/models")
    else:
        print(__doc__)


if __name__ == "__main__":
    import signal; signal.signal(signal.SIGPIPE, signal.SIG_DFL)
    main(sys.argv[1:])
