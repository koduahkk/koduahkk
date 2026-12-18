#!/usr/bin/env python3
"""Find free, licence-clean 2D art (flat illustrations, emoji-style objects, silhouettes, map symbols)
for the things a script mentions, and turn it into comic-look PNG cut-outs.

Local library (no web access needed): open icon / emoji sets published on npm by Iconify, installed once
into ~/.cache/hx-assets. ~45 000 drawings. Only permissive licences are searched by default
(CC0, MIT, Apache-2.0, CC BY); share-alike sets need --allow-sa. Brand-logo sets are never installed.

Online sources, used only when this environment allows their hosts: Openverse (CC0 / public-domain /
CC BY images from many museums and archives) and Wikimedia Commons. If a host is blocked they are skipped.

usage:
  find_assets.py setup                                  install / update the local library
  find_assets.py search "vintage car" [--style color|mono|any] [--n 24] [--sheet sheet.png] [--online]
  find_assets.py get noto:automobile [--out assets/2d] [--name limo] [--size 1024] [--tint '#434a57']
                       [--ink 6] [--flip] [--poster 6]     -> <out>/<name>.png (+ .svg), credit logged
  find_assets.py credits assets/2d                      print the credit lines for the video description

Every `get` appends to <out>/credits.json; `credits` turns that into description text. Always check the
contact sheet before picking: names can mislead (e.g. "tank" also matches fish tanks).
"""
import json, os, re, subprocess, sys, io, urllib.request, urllib.parse

CACHE = os.path.expanduser("~/.cache/hx-assets")
NM = os.path.join(CACHE, "node_modules", "@iconify-json")
# set: (style, licence, credit name). colour sets first: they make the best "2D mockups" of objects.
SETS = {
    "fluent-emoji-flat": ("color", "MIT", "Fluent Emoji by Microsoft"),
    "noto": ("color", "Apache-2.0", "Noto Emoji by Google"),
    "twemoji": ("color", "CC-BY-4.0", "Twemoji by Twitter (CC BY 4.0)"),
    "fxemoji": ("color", "Apache-2.0", "FxEmoji by Mozilla"),
    "streamline-emojis": ("color", "CC-BY-4.0", "Streamline Emojis by Streamline (CC BY 4.0)"),
    "flat-color-icons": ("color", "MIT", "Flat Color Icons by Icons8"),
    "icon-park": ("color", "Apache-2.0", "IconPark by ByteDance"),
    "game-icons": ("mono", "CC-BY-3.0", "Game-icons.net (CC BY 3.0)"),
    "healthicons": ("mono", "MIT", "Health Icons"),
    "maki": ("mono", "CC0-1.0", "Maki by Mapbox (CC0)"),
    "temaki": ("mono", "CC0-1.0", "Temaki by Bryan Housel (CC0)"),
    "mdi": ("mono", "Apache-2.0", "Material Design Icons by Pictogrammers"),
    "tabler": ("mono", "MIT", "Tabler Icons"),
    "ph": ("mono", "MIT", "Phosphor Icons"),
    # share-alike: only with --allow-sa (the whole video would have to be CC BY-SA)
    "openmoji": ("color", "CC-BY-SA-4.0", "OpenMoji (CC BY-SA 4.0)"),
    "emojione-v1": ("color", "CC-BY-SA-4.0", "EmojiOne v1 (CC BY-SA 4.0)"),
}
SA = {"openmoji", "emojione-v1"}
ATTRIB = {"CC-BY-3.0", "CC-BY-4.0", "CC-BY-SA-4.0"}

# documentary nouns -> words the icon sets actually use
SYN = {
    "limousine": "car automobile sedan", "limo": "car automobile", "sedan": "car automobile", "convoy": "car truck",
    "jeep": "car pickup-truck", "lorry": "truck delivery-truck", "truck": "truck lorry",
    "pram": "baby-carriage carriage stroller baby", "stroller": "baby-carriage", "baby": "baby-carriage",
    "sniper": "rifle crosshair scope", "rifle": "rifle gun", "gun": "pistol rifle gun", "pistol": "pistol revolver",
    "soldier": "soldier military helmet guard", "guard": "guard police soldier", "officer": "police officer",
    "plane": "airplane aircraft plane", "aircraft": "airplane plane", "bomber": "airplane bomb", "jet": "airplane jet",
    "helicopter": "helicopter", "ship": "ship boat", "submarine": "submarine",
    "bomb": "bomb dynamite", "explosion": "collision explosion fire", "explosive": "bomb dynamite",
    "fire": "fire flame", "smoke": "cloud smoke",
    "house": "house home", "chalet": "house house-with-garden", "villa": "house", "retreat": "house",
    "castle": "castle", "bunker": "bunker", "prison": "prison jail", "factory": "factory",
    "tree": "tree", "pine": "evergreen-tree pine", "forest": "evergreen-tree deciduous-tree",
    "bush": "bush shrub herb", "mountain": "mountain snow-capped-mountain", "alps": "snow-capped-mountain mountain",
    "train": "locomotive train", "railway": "railway-track train",
    "letter": "envelope letter", "documents": "page-facing-up file-folder document", "map": "map world-map",
    "radio": "radio", "telephone": "telephone", "phone": "telephone mobile-phone",
    "money": "money-bag dollar banknote", "gold": "gold coin", "briefcase": "briefcase",
    "binoculars": "binoculars", "camera": "camera", "clock": "alarm-clock clock", "watch": "watch",
    "parachute": "parachute", "knife": "knife dagger", "poison": "poison skull test-tube",
    "spy": "detective spy", "detective": "detective", "doctor": "doctor health-worker",
    "crowd": "people crowd", "man": "man person", "woman": "woman person",
    "flag": "flag", "medal": "medal", "crown": "crown", "lock": "lock", "key": "key",
}
STOP = {"a", "an", "the", "of", "and", "with", "old", "vintage", "black", "small", "big"}


def setup():
    os.makedirs(CACHE, exist_ok=True)
    if not os.path.exists(os.path.join(CACHE, "package.json")):
        open(os.path.join(CACHE, "package.json"), "w").write('{"name":"hx-assets","private":true}')
    pk = [f"@iconify-json/{s}" for s in SETS]
    subprocess.run(["npm", "i", "--silent", "--no-audit", "--no-fund", *pk], cwd=CACHE, check=True)
    print("library ready:", CACHE)


def ensure():
    if not all(os.path.exists(os.path.join(NM, s, "icons.json")) for s in SETS):
        print("installing the 2D library (one time)...", file=sys.stderr)
        setup()


_sets = {}
def load(s):
    if s not in _sets:
        _sets[s] = json.load(open(os.path.join(NM, s, "icons.json")))
    return _sets[s]


def words(q):
    out = []
    for w in re.findall(r"[a-z0-9]+", q.lower()):
        if w in STOP:
            continue
        out.append(w)
        if w.endswith("s") and len(w) > 3:
            out.append(w[:-1])
        out += SYN.get(w, "").split()
    return list(dict.fromkeys(out))


def score(name, ws, first):
    toks = name.split("-")
    if "skin" in toks or "tone" in toks:  # skin-tone variants: keep the default drawing only
        return 0
    s = 3.0 if name in ws else 0.0  # the plain drawing ("house") beats variants ("derelict-house")
    for i, w in enumerate(ws):
        wt = 2.0 if w in first else 1.0
        if "-" in w and w in name:
            s += 3 * wt
        elif w in toks:
            s += 2 * wt
        elif len(w) >= 4 and any(t.startswith(w) for t in toks):
            s += 1 * wt
    return s / (1 + 0.15 * max(0, len(toks) - 2)) if s else 0


def search_local(q, style="any", n=24, allow_sa=False):
    ensure()
    ws = words(q)
    first = set(words(" ".join(re.findall(r"[a-z0-9]+", q.lower())[-1:])))  # the head noun matters most
    hits = []
    for si, (s, (st, lic, _)) in enumerate(SETS.items()):
        if (s in SA and not allow_sa) or (style != "any" and st != style):
            continue
        j = load(s)
        for name in list(j["icons"]) + list(j.get("aliases", {})):
            sc = score(name, ws, first)
            if sc > 0:
                hits.append((sc - si * 0.01, f"{s}:{name}", lic))
    hits.sort(key=lambda h: -h[0])
    # variety: the same drawing name in many sets, or weight variants (-bold, -fill...), crowds the sheet
    seen, out = {}, []
    for h in hits:
        base = re.sub(r"-(bold|fill|filled|light|thin|duotone|outline|outlined|rounded|sharp|variant|off|box)\b", "",
                      h[1].split(":", 1)[1])
        seen[base] = seen.get(base, 0) + 1
        if seen[base] <= 2:
            out.append(h)
    return out[:n]


def svg_of(ref, tint=None, flip=False):
    s, name = ref.split(":", 1)
    j = load(s)
    hf = flip
    if name not in j["icons"]:
        a = j["aliases"][name]
        hf ^= bool(a.get("hFlip"))
        name = a["parent"]
    ic = j["icons"][name]
    w, h = ic.get("width", j.get("width", 16)), ic.get("height", j.get("height", 16))
    l, t = ic.get("left", 0), ic.get("top", 0)
    body = ic["body"].replace("currentColor", tint or "#1b1b1f")
    if hf ^ bool(ic.get("hFlip")):
        body = f'<g transform="translate({2 * l + w} 0) scale(-1 1)">{body}</g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{l} {t} {w} {h}" width="{w}" height="{h}">{body}</svg>'


def rasterise(svg, size):
    import cairosvg
    from PIL import Image
    m = re.search(r'viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"', svg)
    w, h = float(m.group(1)), float(m.group(2))
    sc = size / max(w, h)
    png = cairosvg.svg2png(bytestring=svg.encode(), output_width=round(w * sc), output_height=round(h * sc))
    return Image.open(io.BytesIO(png)).convert("RGBA")


def comic(im, ink=6, poster=0, tint=None):
    """Ink outline round the silhouette (and optional posterise), so emoji-style art matches the comic look."""
    from PIL import Image, ImageFilter, ImageOps
    if tint:  # recolour while keeping shading: multiply luminance by the tint
        r, g, b = (int(tint.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4))
        lum = ImageOps.grayscale(im.convert("RGB")).point(lambda v: min(255, int(v * 1.35)))
        col = Image.merge("RGB", [lum.point(lambda v, c=c: v * c // 255) for c in (r, g, b)])
        col.putalpha(im.getchannel("A"))
        im = col
    if poster:
        a = im.getchannel("A")
        im = ImageOps.posterize(im.convert("RGB"), poster).convert("RGBA")
        im.putalpha(a)
    if ink:
        pad = ink * 2
        big = Image.new("RGBA", (im.width + 2 * pad, im.height + 2 * pad))
        big.paste(im, (pad, pad))
        a = big.getchannel("A").point(lambda v: 255 if v > 40 else 0)
        line = a.filter(ImageFilter.MaxFilter(ink * 2 + 1))
        out = Image.new("RGBA", big.size, (17, 17, 22, 0))
        out.putalpha(line)
        out.alpha_composite(big)
        im = out
    return im


def get(ref, out="assets/2d", name=None, size=1024, tint=None, ink=6, flip=False, poster=0):
    ensure()
    s = ref.split(":")[0]
    os.makedirs(out, exist_ok=True)
    name = name or ref.split(":", 1)[1]
    mono = SETS[s][0] == "mono"
    svg = svg_of(ref, tint if mono else None, flip)
    open(os.path.join(out, name + ".svg"), "w").write(svg)
    im = comic(rasterise(svg, size), ink=ink, poster=poster, tint=None if mono else tint)
    im = im.crop(im.getchannel("A").getbbox())  # trim: sprites are anchored at their bottom centre
    p = os.path.join(out, name + ".png")
    im.save(p)
    log(out, name, ref, SETS[s][1], SETS[s][2])
    print("wrote", p, im.size)
    return p


def log(out, name, ref, lic, credit, url=""):
    cj = os.path.join(out, "credits.json")
    c = json.load(open(cj)) if os.path.exists(cj) else {}
    c[name] = {"source": ref, "licence": lic, "credit": credit, "url": url}
    json.dump(c, open(cj, "w"), indent=1)


def credits(out):
    c = json.load(open(os.path.join(out, "credits.json")))
    by = {}
    for k, v in c.items():
        by.setdefault((v["credit"], v["licence"]), []).append(k)
    for (cr, lic), names in by.items():
        need = ("attribution required" if lic.upper().startswith("CC-BY") else
                "no attribution required" if lic.upper() in ("CC0-1.0", "OWN") else "credit recommended")
        print(f"{cr}, {lic} ({need}): {', '.join(sorted(names))}")


# ---- online sources (only when the environment allows their hosts) ----
def _json(url):
    req = urllib.request.Request(url, headers={"User-Agent": "history-explainer-asset-finder/1.0"})
    return json.load(urllib.request.urlopen(req, timeout=20))


def search_online(q, n=12):
    hits = []
    try:  # Openverse: commercial-use licences only
        u = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode(
            {"q": q, "license": "cc0,pdm,by", "page_size": n, "mature": "false"})
        for r in _json(u).get("results", []):
            hits.append((0, f"openverse:{r['id']}", f"{r['license']} {r.get('license_version') or ''}".strip(),
                         r["url"], f"{r.get('title')} by {r.get('creator')} ({r.get('foreign_landing_url')})"))
    except Exception as e:
        print("openverse unavailable:", str(e)[:80], file=sys.stderr)
    try:  # Wikimedia Commons: files only; licence read from the file's metadata
        u = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(
            {"action": "query", "format": "json", "generator": "search", "gsrnamespace": 6,
             "gsrsearch": f"{q} filetype:bitmap|drawing", "gsrlimit": n, "prop": "imageinfo",
             "iiprop": "url|extmetadata", "iiurlwidth": 1024})
        for p in _json(u).get("query", {}).get("pages", {}).values():
            ii = p["imageinfo"][0]; md = ii.get("extmetadata", {})
            lic = md.get("LicenseShortName", {}).get("value", "?")
            if re.search(r"NC|ND|fair use", lic, re.I):
                continue
            hits.append((0, f"commons:{p['title']}", lic, ii.get("thumburl") or ii["url"],
                         f"{p['title']} by {re.sub('<[^>]+>', '', md.get('Artist', {}).get('value', '?'))} ({ii['descriptionurl']})"))
    except Exception as e:
        print("commons unavailable:", str(e)[:80], file=sys.stderr)
    return hits


def sheet(hits, path, online=False):
    from PIL import Image, ImageDraw, ImageFont
    cols, cell = 6, 220
    rows = (len(hits) + cols - 1) // cols
    img = Image.new("RGB", (cols * cell, rows * (cell + 34)), (236, 232, 222))
    d = ImageDraw.Draw(img)
    try:
        f = ImageFont.truetype(os.path.join(os.path.dirname(__file__), "..", "assets", "fonts", "oswald-latin-500-normal.woff"), 15)
    except OSError:
        f = ImageFont.load_default()
    for i, h in enumerate(hits):
        x, y = (i % cols) * cell, (i // cols) * (cell + 34)
        try:
            if h[1].split(":")[0] in SETS:
                im = comic(rasterise(svg_of(h[1]), cell - 40), ink=3)
            else:
                req = urllib.request.Request(h[3], headers={"User-Agent": "history-explainer-asset-finder/1.0"})
                im = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=20).read())).convert("RGBA")
                im.thumbnail((cell - 30, cell - 30))
            img.paste(im, (x + (cell - im.width) // 2, y + (cell - im.height) // 2), im)
        except Exception as e:
            d.text((x + 10, y + 90), "preview failed", fill=(150, 0, 0), font=f)
        d.text((x + 6, y + cell + 2), f"{i + 1}. {h[1].replace(':', ' / ')[:32]}", fill=(20, 20, 20), font=f)
        d.text((x + 6, y + cell + 17), h[2][:30], fill=(110, 110, 110), font=f)
    img.save(path)
    print("contact sheet:", path)


def fetch_online(hit, out, name, size=1024, ink=6):
    from PIL import Image
    req = urllib.request.Request(hit[3], headers={"User-Agent": "history-explainer-asset-finder/1.0"})
    im = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=30).read())).convert("RGBA")
    im.thumbnail((size, size))
    os.makedirs(out, exist_ok=True)
    p = os.path.join(out, name + ".png")
    comic(im, ink=ink).save(p)
    log(out, name, hit[1], hit[2], hit[4], hit[3])
    print("wrote", p)


def main(a):
    opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    if not a or a[0] in ("-h", "--help"):
        print(__doc__); return
    if a[0] == "setup":
        setup()
    elif a[0] == "search":
        hits = search_local(a[1], opt("--style", "any"), int(opt("--n", 24)), "--allow-sa" in a)
        if "--online" in a:
            hits += search_online(a[1])
        for i, h in enumerate(hits):
            print(f"{i + 1:3d}. {h[1]:45s} {h[2]}" + (f"  {h[4][:70]}" if len(h) > 4 else ""))
        if opt("--sheet"):
            sheet(hits, opt("--sheet"))
        if "--online" in a:  # remember online hits so `get openverse:<id>` can fetch them
            json.dump([h for h in hits if len(h) > 4], open(os.path.join(CACHE, "last_online.json"), "w"))
    elif a[0] == "get":
        ref = a[1]
        if ref.split(":")[0] in ("openverse", "commons"):
            last = json.load(open(os.path.join(CACHE, "last_online.json")))
            hit = next(h for h in last if h[1] == ref)
            fetch_online(hit, opt("--out", "assets/2d"), opt("--name", re.sub(r"\W+", "_", ref.split(":", 1)[1])[:40]),
                         int(opt("--size", 1024)), int(opt("--ink", 6)))
        else:
            get(ref, opt("--out", "assets/2d"), opt("--name"), int(opt("--size", 1024)), opt("--tint"),
                int(opt("--ink", 6)), "--flip" in a, int(opt("--poster", 0)))
    elif a[0] == "credits":
        credits(a[1] if len(a) > 1 else "assets/2d")
    else:
        print(__doc__)


if __name__ == "__main__":
    import signal; signal.signal(signal.SIGPIPE, signal.SIG_DFL)
    main(sys.argv[1:])
