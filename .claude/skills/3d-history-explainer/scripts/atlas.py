#!/usr/bin/env python3
"""Real maps for the new look: true coasts, true mountains, borders of the right year. Guide: references/maps.md

  atlas.py kit                                   the world's coasts, borders, rivers, places (Natural Earth, public domain; once per session, 100 MB)
  atlas.py make maps/west_med.json               draws the map: maps/west_med/ {color.jpg, height.png, id.png, map.json}
  atlas.py check maps/west_med.json              what is wrong: places in the sea, places without a source, borders of another time
  atlas.py years | names maps/west_med.json      the border recipes; the countries on this map
Card: {"title", "center": [lon, lat], "width_km", "aspect": 1.6, "year": 1943, "borders": "1938", "style": "land" | "paper", "palette": "south" | "north" | "dry",
       "places": [{"name", "lon", "lat", "kind": "city" | "town" | "point" | "sea", "source", "approx": true, "side": "l" (name left of the dot), "quiet": true (no printed name: a tag in the shot says it)}], "rename": {"Istanbul": "…"}, "print": true}
"""
import concurrent.futures, io, json, math, os, sys, unicodedata, urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); KIT = os.path.join(HERE, "..", "assets", "atlas"); FONTS = os.path.join(HERE, "..", "assets", "fonts"); R = 6371.0; Image.MAX_IMAGE_PIXELS = None
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"; FILES = ["ne_10m_admin_0_countries", "ne_10m_admin_1_states_provinces", "ne_10m_land", "ne_10m_rivers_lake_centerlines", "ne_10m_lakes", "ne_10m_populated_places", "ne_10m_geography_marine_polys"]
TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"

# Borders of another time, put together from today's countries and provinces: a country = [today's countries], + provinces of others, - provinces given away. Simplified, and always said so.
USSR = ["Russia", "Ukraine", "Belarus", "Georgia", "Armenia", "Azerbaijan", "Kazakhstan", "Uzbekistan", "Turkmenistan", "Kyrgyzstan", "Tajikistan"]; YUGO = ["Slovenia", "Croatia", "Bosnia and Herzegovina", "Republic of Serbia", "Serbia", "Montenegro", "Kosovo", "North Macedonia"]
WPOL = ["Dolnośląskie", "Lower Silesian", "Lubuskie", "Lubusz", "Zachodniopomorskie", "West Pomeranian", "Opolskie", "Opole", "Warmińsko-Mazurskie", "Warmian-Masurian"]
EPOL = ["Brest", "Hrodna", "Grodno", "Volyn", "Rivne", "L'viv", "Lviv", "Ternopil'", "Ternopil", "Ivano-Frankivs'k", "Ivano-Frankivsk", "Vilniaus", "Vilnius"]
YEARS = {
    "now": {},
    "1938": {"say": "states before the war (autumn 1937), simplified", "Germany": (["Germany"], WPOL + ["Kaliningrad"]), "Austria": (["Austria"], []), "Czechoslovakia": (["Czechia", "Slovakia"], ["Transcarpathia", "Zakarpattya"]), "Poland": (["Poland"], EPOL), "Yugoslavia": (YUGO, []), "Soviet Union": (USSR, []), "Romania": (["Romania", "Moldova"], ["Chernivtsi"]), "Italy": (["Italy", "San Marino", "Vatican"], ["Istarska", "Istria", "Zadarska?"]), "United Kingdom": (["United Kingdom", "Isle of Man", "Jersey", "Guernsey"], []), "Palestine (British)": (["Israel", "Palestine"], []), "French Morocco": (["Morocco"], []), "Spain": (["Spain", "Gibraltar"], [])},
    "cold_war": {"say": "states about 1960 to 1989, simplified", "West Germany": (["Germany"], []), "East Germany": ([], ["Brandenburg", "Mecklenburg-Vorpommern", "Sachsen", "Sachsen-Anhalt", "Thüringen"]), "Czechoslovakia": (["Czechia", "Slovakia"], []), "Yugoslavia": (YUGO, []), "Soviet Union": (USSR + ["Estonia", "Latvia", "Lithuania", "Moldova"], [])},
}
OLDNAMES = {"Kyiv": "Kiev", "Chișinău": "Kishinev", "København": "Copenhagen", "Vilnius": "Wilno", "Lviv": "Lwów", "Gdańsk": "Danzig", "Wrocław": "Breslau", "Saint Petersburg": "Leningrad", "Volgograd": "Stalingrad", "Ho Chi Minh City": "Saigon", "Podgorica": "Titograd"}
YEARS["1943"] = {**YEARS["1938"], "say": "states before the war, simplified; the front lines of the war are drawn separately"}

PAL = {  # land by height: metres -> colour; dry: how much bare ground
    "south": [(0, "#a9a56b"), (250, "#b5a468"), (700, "#b08f5c"), (1400, "#96774f"), (2200, "#8b7f74"), (3000, "#e9e6df")],
    "north": [(0, "#7f9a5e"), (250, "#8d9c5c"), (600, "#97925a"), (1100, "#877a55"), (1800, "#857f78"), (2500, "#eceae5")],
    "dry": [(0, "#d1b47b"), (300, "#cda76c"), (800, "#bd9160"), (1600, "#a17a55"), (2600, "#8f8074"), (3800, "#ebe7e0")],
    "night": [(0, "#3a4a58"), (300, "#42525e"), (900, "#4e5b66"), (1800, "#626d78"), (2800, "#a9b4be")]}
SEA = {"south": ["#2f6f82", "#1f566d", "#173f57"], "north": ["#4a7280", "#345a6c", "#24445a"], "dry": ["#3a7f8c", "#266276", "#19465c"], "night": ["#16242f", "#111c27", "#0c151e"]}


def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
def load(n):
    p = os.path.join(KIT, n + ".geojson")
    if not os.path.exists(p): sys.exit("first: atlas.py kit")
    return json.load(open(p))["features"]


class Proj:
    """equal-area seen from above the middle of the map: true sizes, hardly any bending. x to the east, y to the north, in km"""
    def __init__(s, lon, lat): s.l0, s.p0 = math.radians(lon), math.radians(lat)
    def fwd(s, lon, lat):
        l, p = np.radians(lon) - s.l0, np.radians(lat); c = np.sin(s.p0) * np.sin(p) + np.cos(s.p0) * np.cos(p) * np.cos(l); k = R * np.sqrt(2 / np.maximum(1 + c, 1e-3)); return k * np.cos(p) * np.sin(l), k * (np.cos(s.p0) * np.sin(p) - np.sin(s.p0) * np.cos(p) * np.cos(l))
    def inv(s, x, y):
        r = np.hypot(x, y) + 1e-9; c = 2 * np.arcsin(np.clip(r / 2 / R, -1, 1)); p = np.arcsin(np.cos(c) * np.sin(s.p0) + y * np.sin(c) * np.cos(s.p0) / r); l = s.l0 + np.arctan2(x * np.sin(c), r * np.cos(s.p0) * np.cos(c) - y * np.sin(s.p0) * np.sin(c)); return np.degrees(l), np.degrees(p)


class Sheet:
    def __init__(s, card, W):
        s.c = card; s.big = card; s.off = (0.0, 0.0); o = card.get("_big"); s.P = Proj(*(o or card)["center"]); s.off = tuple(float(v) for v in s.P.fwd(*card["center"])) if o else (0.0, 0.0); s.wk = float(card["width_km"]); s.hk = s.wk / card.get("aspect", 1.6); s.W, s.H = W, int(round(W / card.get("aspect", 1.6))); s.k = W / s.wk
        t = np.linspace(-0.5, 0.5, 60); e = np.concatenate([np.stack([t * s.wk, 0 * t + g * s.hk], 1) for g in (-0.5, 0.5)] + [np.stack([0 * t + g * s.wk, t * s.hk], 1) for g in (-0.5, 0.5)]); lo, la = s.P.inv(e[:, 0] + s.off[0], e[:, 1] + s.off[1]); s.box = (lo.min() - 2, la.min() - 2, lo.max() + 2, la.max() + 2)
    def px(s, lon, lat): x, y = s.P.fwd(np.asarray(lon, float), np.asarray(lat, float)); return (x - s.off[0] + s.wk / 2) * s.k, (s.hk / 2 - y + s.off[1]) * s.k
    def shape(s, g):
        """a GeoJSON geometry, clipped to the surroundings of the map and projected to pixels"""
        import shapely; from shapely.geometry import shape, box; q = shape(g)
        if not q.intersects(box(*s.box)): return None
        q = q if q.geom_type.endswith("LineString") else shapely.make_valid(q); q = shapely.clip_by_rect(q, s.box[0] - 6, s.box[1] - 6, s.box[2] + 6, s.box[3] + 6); q = shapely.transform(q, lambda a: np.stack(s.px(a[:, 0], a[:, 1]), 1)); q = q if "Line" in q.geom_type else shapely.make_valid(q); q = shapely.clip_by_rect(q, -60, -60, s.W + 60, s.H + 60); return None if q.is_empty else q


def polys(g):
    if g is None or g.is_empty: return []
    return [g] if g.geom_type == "Polygon" else [p for q in getattr(g, "geoms", []) for p in polys(q)]
def lines(g):
    if g is None or g.is_empty: return []
    return [np.array(g.coords)] if g.geom_type in ("LineString", "LinearRing") else [l for q in getattr(g, "geoms", []) for l in lines(q)]


def countries(s):
    """the states of the card's year on this sheet: {name: shape}"""
    import shapely; y = YEARS.get(str(s.c.get("borders", "now")))
    if y is None: sys.exit(f"atlas: borders \"{s.c['borders']}\": one of {' '.join(YEARS)}")
    now = {}
    for f in load("ne_10m_admin_0_countries"):
        g = s.shape(f["geometry"]); g is not None and now.__setitem__(f["properties"]["ADMIN"], g)
    if len(y) == 0: return now, "borders of today"
    prov = {}
    if any(v[1] for k, v in y.items() if k != "say"):
        want = {n for k, v in y.items() if k != "say" for n in v[1]}
        for f in load("ne_10m_admin_1_states_provinces"):
            p = f["properties"]; n = next((q for q in (p.get("name"), p.get("name_en"), p.get("woe_name"), p.get("gn_name")) if q in want), None)
            if n: g = s.shape(f["geometry"]); g is not None and prov.setdefault((n, p["admin"]), g)
    out = dict(now); given = {}
    for k, v in y.items():
        if k == "say": continue
        parts = [now[n] for n in v[0] if n in now] + [g.buffer(0.6) for (n, a), g in prov.items() if n in v[1]]
        for n in v[0]: out.pop(n, None)
        if parts: given[k] = shapely.union_all(parts); given[k + "\0"] = [g for (n, a), g in prov.items() if n in v[1]]
    names = [k for k in given if not k.endswith("\0")]
    for k in names:                                                              # what one state has, the others have not
        for o in names:
            if o != k and given[o + "\0"]: given[k] = given[k].difference(shapely.union_all(given[o + "\0"])) if not any(g.equals(h) for g in given[k + "\0"] for h in given[o + "\0"]) else given[k]
        for o in list(out):
            if given[k + "\0"]: out[o] = out[o].difference(shapely.union_all(given[k + "\0"]))
    out.update({k: given[k] for k in names}); return {k: g for k, g in out.items() if not g.is_empty}, y["say"]


def heights(s, w):
    """metres above the sea on a grid w wide (below the sea: negative). Real measurements: Terrain Tiles (ETOPO1, SRTM, GMTED2010, EU-DEM …)"""
    from scipy import ndimage
    h = int(round(w * s.H / s.W)); X, Y = np.meshgrid((np.arange(w) + 0.5) / w * s.wk - s.wk / 2, s.hk / 2 - (np.arange(h) + 0.5) / h * s.hk); lo, la = s.P.inv(X + s.off[0], Y + s.off[1]); z = min(11, max(2, int(round(math.log2(40075 * math.cos(math.radians(s.c["center"][1])) / (s.wk / w) / 256)))))
    while True:
        n = 256 * 2 ** z; mx = (lo + 180) / 360 * n; my = (1 - np.arcsinh(np.tan(np.radians(np.clip(la, -84, 84)))) / np.pi) / 2 * n; x0, x1, y0, y1 = int(mx.min() // 256), int(mx.max() // 256), int(my.min() // 256), int(my.max() // 256)
        if (x1 - x0 + 1) * (y1 - y0 + 1) <= 130 or z <= 2: break
        z -= 1
    M = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32); os.makedirs(os.path.join(KIT, "tiles"), exist_ok=True)
    def one(a):
        x, y = a; f = os.path.join(KIT, "tiles", f"{z}_{x % 2 ** z}_{y}.png")
        for t in range(4):
            try:
                if not os.path.exists(f): b = urllib.request.urlopen(TILES.format(z=z, x=x % 2 ** z, y=min(max(y, 0), 2 ** z - 1)), timeout=40).read(); open(f, "wb").write(b)
                q = np.asarray(Image.open(f).convert("RGB")).astype(np.float32); break
            except Exception as e:
                if t == 3: raise
        M[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = q[..., 0] * 256 + q[..., 1] + q[..., 2] / 256 - 32768
    with concurrent.futures.ThreadPoolExecutor(12) as ex: list(ex.map(one, [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]))
    return ndimage.map_coordinates(M, [my - y0 * 256 - 0.5, mx - x0 * 256 - 0.5], order=1, mode="nearest"), z


def raster(s, gs, w, val=None, lakes=None):
    """shapes painted into a picture w wide"""
    k = w / s.W; im = Image.new("L", (w, int(round(s.H * k)))); d = ImageDraw.Draw(im)
    for i, g in enumerate(gs):
        for p in polys(g):
            d.polygon([tuple(q) for q in np.array(p.exterior.coords) * k], fill=255 if val is None else val[i])
            if val is None:
                for r in p.interiors: d.polygon([tuple(q) for q in np.array(r.coords) * k], fill=0)
    return np.asarray(im)
def noise(h, w, cell, seed):
    r = np.random.default_rng(seed).random((max(2, int(h / cell) + 2), max(2, int(w / cell) + 2))).astype(np.float32); return np.asarray(Image.fromarray(r).resize((w, h), Image.BICUBIC))
def shade(Z, km, up, soft=1.0):
    from scipy import ndimage
    Z = ndimage.gaussian_filter(Z, soft); gy, gx = np.gradient(Z * up / 1000 / km); n = np.sqrt(gx ** 2 + gy ** 2 + 1); a, e = math.radians(315), math.radians(42); return (math.sin(e) - math.cos(e) * (gx * math.sin(a) - gy * math.cos(a))) / n


class Pen:
    """drawing on the sheet, smooth: everything three times as large, in strips"""
    def __init__(s, im): s.im = im
    def paths(s, L, width, colour, dash=None, alpha=1.0):
        W, H = s.im.size; q = 2; m = Image.new("L", (W * q, H * q)); d = ImageDraw.Draw(m)
        for l in L:
            l = l * q
            if dash:
                seg = np.hypot(*np.diff(l, axis=0).T); at = np.r_[0, np.cumsum(seg)]; per = sum(dash) * q; t = 0
                while t < at[-1]:
                    u = 0
                    for j, x in enumerate(dash):
                        a, b = t + u, min(at[-1], t + u + x * q); u += x * q
                        if j % 2 == 0 and b > a: tt = np.r_[a, at[(at > a) & (at < b)], b]; d.line([(float(np.interp(z, at, l[:, 0])), float(np.interp(z, at, l[:, 1]))) for z in tt], fill=255, width=max(1, int(round(width * q))))
                    t += per
            else: d.line([tuple(p) for p in l], fill=255, width=max(1, int(round(width * q))), joint="curve")
        m = m.resize((W, H), Image.LANCZOS).point(lambda v: int(v * alpha)); s.im.paste(Image.new("RGB", (W, H), colour), (0, 0), m)


def borders(sh, land):
    """the lines between two states, without the coast"""
    import shapely; from shapely.strtree import STRtree
    G = list(sh.values()); T = STRtree(G); out = []
    for i, g in enumerate(G):
        for j in T.query(g.buffer(1.5)):
            if j <= i: continue
            q = g.boundary.intersection(G[j].buffer(1.6)); q = shapely.line_merge(q) if q.geom_type == "MultiLineString" else q; out += [l for l in lines(q) if np.hypot(*np.diff(l, axis=0).T).sum() > 9]
    return out


def font(n, size): return ImageFont.truetype(os.path.join(FONTS, {"serif": "old-standard-tt-latin-400-normal.woff", "italic": "old-standard-tt-latin-400-italic.woff", "bold": "old-standard-tt-latin-700-normal.woff"}[n]), int(size))


def opened(path):
    """a card; one that lies `inside` another takes its year, borders and colours, and the same way of flattening the globe"""
    c = json.load(open(path))
    if c.get("inside"): b = json.load(open(os.path.join(os.path.dirname(path), c["inside"] + ".json"))); c = {**{k: v for k, v in b.items() if k in ("year", "borders", "style", "palette", "aspect", "rename")}, **c, "_big": b}
    return c


def make(path):
    import shapely, shapely.ops; from scipy import ndimage
    card = opened(path); out = os.path.splitext(path)[0]; os.makedirs(out, exist_ok=True); paper = card.get("style", "land") == "paper"; s = Sheet(card, card.get("pixels", 4096)); W, H = s.W, s.H; km = s.wk / W
    sh, say = countries(s); land = [g for g in (s.shape(f["geometry"]) for f in load("ne_10m_land")) if g is not None]; lakes = [g for f in load("ne_10m_lakes") if (f["properties"].get("scalerank") or 9) <= (6 if s.wk < 2500 else 3) for g in [s.shape(f["geometry"])] if g is not None]
    L = np.asarray(Image.fromarray(raster(s, land, W * 2)).resize((W, H), Image.BOX)).astype(np.float32) / 255; K = np.asarray(Image.fromarray(raster(s, lakes, W * 2)).resize((W, H), Image.BOX)).astype(np.float32) / 255 if lakes else L * 0; L = L * (1 - K); hw = 2048; Z, z = heights(s, hw); sea2 = np.asarray(Image.fromarray(L).resize((hw, Z.shape[0]), Image.BOX))
    Zf = np.where(sea2 > 0.5, np.maximum(Z, 2), np.minimum(Z, -1)); up = 14 * (s.wk / 1500) ** 0.75 if not card.get("_big") else 10 * (s.wk / 1500) ** 0.5; hs = shade(np.maximum(Zf, 0), s.wk / hw, up, 1.1); hs = np.asarray(Image.fromarray(hs.astype(np.float32)).resize((W, H), Image.BICUBIC)); ZZ = np.asarray(Image.fromarray(Zf.astype(np.float32)).resize((W, H), Image.BICUBIC)); flat = math.sin(math.radians(42)); hs = hs / flat
    D = ndimage.distance_transform_edt(L < 0.5).astype(np.float32); B = borders(sh, land); u = W / 4096; riv = [(f["properties"].get("scalerank") or 9, g) for f in load("ne_10m_rivers_lake_centerlines") for g in [s.shape(f["geometry"])] if g is not None]; top = 4 if s.wk > 3500 else 6 if s.wk > 1500 else 9
    n1, n2 = noise(H, W, 9 * u, 1), noise(H, W, 130 * u, 2)
    if paper:
        img = np.ones((H, W, 3), np.float32) * rgb("#e9dfc3"); img *= (0.965 + 0.05 * n2 + 0.02 * n1)[..., None]; tint = np.zeros((H, W, 3), np.float32); A = np.zeros((H, W), np.float32)
        TINT = ["#d9a48f", "#c9bd7e", "#a9bd98", "#d3b183", "#b9a9bd", "#cfc79f"]; names = sorted(sh, key=lambda k: -sh[k].area)
        for i, k in enumerate(names[:40]):                                         # the old way: a band of colour along the inside of every border
            m = np.asarray(Image.fromarray(raster(s, [sh[k]], W // 2)).resize((W, H), Image.BILINEAR)) > 127
            if m.sum() < 400: continue
            bb = np.argwhere(m); (y0, x0), (y1, x1) = bb.min(0), bb.max(0) + 1; q = m[y0:y1, x0:x1]; d = ndimage.distance_transform_edt(np.pad(q, 1))[1:-1, 1:-1]; a = np.where(q, 0.13 + 0.55 * np.exp(-(d / (15 * u)) ** 1.6), 0); A[y0:y1, x0:x1] = np.where(q, a, A[y0:y1, x0:x1]); tint[y0:y1, x0:x1][q] = rgb(TINT[i % len(TINT)])
        A = A * L; img = img * (1 - A[..., None]) + tint * A[..., None]; e = np.clip(1 - hs, 0, 0.7)[..., None] * L[..., None] * 0.55; img = img * (1 - e) + rgb("#7a5c42") * e
        w = 1 - L; sea = rgb("#cfdcd4") * (0.98 + 0.04 * n2[..., None]); lines_ = np.zeros((H, W), np.float32)                 # engraved water: lines that follow the coast, wider and wider apart
        for i in range(7): c = u * (6 + 7 * i + 1.7 * i * i); lines_ = np.maximum(lines_, np.clip(1 - np.abs(D - c) / (0.95 * u), 0, 1) * (0.62 - 0.075 * i))
        sea = sea * (1 - lines_[..., None]) + rgb("#4d7580") * lines_[..., None]; img = img * (1 - w[..., None]) + sea * w[..., None]; im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)); p = Pen(im)
        for lo0 in range(-180, 181, card.get("grid", 5)): p.paths([np.stack(s.px(np.full(80, lo0), np.linspace(max(-85, s.box[1]), min(85, s.box[3]), 80)), 1)] if s.box[0] < lo0 < s.box[2] else [], 1.1 * u, "#7d7460", alpha=0.45)
        for la0 in range(-80, 81, card.get("grid", 5)): p.paths([np.stack(s.px(np.linspace(s.box[0], s.box[2], 80), np.full(80, la0)), 1)] if s.box[1] < la0 < s.box[3] else [], 1.1 * u, "#7d7460", alpha=0.45)
        p.paths([l for r, g in riv if r <= top for l in lines(g)], 1.7 * u, "#54808c", alpha=0.85); p.paths([l for g in land + lakes for q in polys(g) for l in [np.array(q.exterior.coords)] + [np.array(r.coords) for r in q.interiors]], 2.0 * u, "#3a3a34"); p.paths(B, 2.4 * u, "#7b2f25", dash=(13 * u, 6 * u, 2.5 * u, 6 * u))
    else:
        pal = PAL[card.get("palette", "south")]; hs2 = [a for a, _ in pal]; col = np.stack([np.interp(np.maximum(ZZ + (n2 - 0.5) * 160 + (n1 - 0.5) * 60, 0), hs2, [rgb(c)[i] for _, c in pal]) for i in range(3)], -1); col = col * (0.95 + 0.1 * n1)[..., None]
        k = np.clip(hs, 0.35, 1.55); k = np.where(k < 1, 1 - (1 - k) * 0.95, 1 + (k - 1) * 0.5); cold = np.array([0.86, 0.95, 1.12]); warm = np.array([1.05, 1.0, 0.93]); t = np.clip((k - 0.6) / 0.6, 0, 1)[..., None]; col = col * k[..., None] * (cold * (1 - t) + warm * t)
        c0, c1, c2 = [rgb(c) for c in SEA[card.get("palette", "south")]]; dp = np.clip(-ndimage.gaussian_filter(np.minimum(Z, 0), 3), 0, 6000); dp = np.asarray(Image.fromarray(dp).resize((W, H), Image.BICUBIC)); q = np.select([dp < 120, dp < 700, dp < 1800, dp < 3200], [0.0, 0.38, 0.66, 0.86], 1.0); q = ndimage.gaussian_filter(q.astype(np.float32), 1.6 * u)[..., None]; sea = np.where(q < 0.5, c0 + (c1 - c0) * q * 2, c1 + (c2 - c1) * (q * 2 - 1)); night = card.get("palette") == "night"
        f = np.exp(-D / (5 * u)) * 0.75 + np.clip(1 - np.abs(D - 15 * u) / (2.2 * u), 0, 1) * 0.34 + np.clip(1 - np.abs(D - 29 * u) / (2 * u), 0, 1) * 0.16; sea = sea + (rgb("#5d7688" if night else "#d8e8e4") - sea) * f[..., None]; img = col * L[..., None] + sea * (1 - L[..., None]); im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)); p = Pen(im)
        p.paths([l for r, g in riv if r <= top for l in lines(g)], 2.2 * u, "#24343f" if night else "#3f7f91", alpha=0.8); p.paths([l for g in land + lakes for q in polys(g) for l in [np.array(q.exterior.coords)]], 1.8 * u, "#0a0f14" if night else "#2b3338", alpha=0.8)
        if card.get("lines", True): p.paths(B, 6.5 * u, "#f3ead2", alpha=0.35); p.paths(B, 2.6 * u, "#fff6df" if not night else "#c9d4de", dash=(12 * u, 8 * u), alpha=0.95)
    # places: the card's own, then what the paper map prints
    P = []; warn = []
    for q in card.get("places", []):
        x, y = [float(v) for v in s.px(q["lon"], q["lat"])]; P.append({**q, "x": x / W, "y": y / H})
    lab = {}
    for k, g in sh.items():
        big = max(polys(g.intersection(shapely.box(0.02 * W, 0.02 * H, 0.98 * W, 0.98 * H))), key=lambda q: q.area, default=None)
        if big is not None and big.area > (0.012 * W) ** 2: c = shapely.ops.polylabel(big.simplify(3), 8); lab[k] = [c.x / W, c.y / H, math.sqrt(big.area) / W]
    if paper and card.get("print", True): letters(s, im, sh, lab, card, u, L)
    im.save(os.path.join(out, "color.jpg"), quality=90, subsampling=0)
    ids = sorted(sh, key=lambda k: -sh[k].area)[:254]; Image.fromarray(raster(s, [sh[k] for k in ids], W // 2, [i + 1 for i in range(len(ids))])).save(os.path.join(out, "id.png"))
    q = np.clip(Zf + 12000, 0, 65535 / 3) * 3; q = np.asarray(Image.fromarray(q.astype(np.float32)).resize((1024, int(round(1024 * H / W))), Image.BOX)).astype(np.uint16); Image.fromarray(np.stack([q >> 8, q & 255, q * 0], -1).astype(np.uint8)).save(os.path.join(out, "height.png"))
    json.dump({"title": card.get("title", ""), "style": "paper" if paper else "land", "palette": card.get("palette", "south"), "center": card["center"], **({"origin": card["_big"]["center"], "offset_km": list(s.off), "big_km": card["_big"]["width_km"]} if card.get("_big") else {}), "width_km": s.wk, "height_km": s.hk, "year": card.get("year"), "borders": say, "ids": {k: i + 1 for i, k in enumerate(ids)}, "names": lab, "places": P, "size": [W, H]}, open(os.path.join(out, "map.json"), "w"), indent=1, ensure_ascii=False); print(f"wrote {out}/  {W}x{H}, one pixel is {km:.2f} km, heights from zoom {z}, {len(sh)} states ({say})")


def letters(s, im, sh, lab, card, u, L):
    """the printing on a paper map: seas in slanting letters, states in wide capitals, towns small; nothing over anything"""
    import shapely; d = ImageDraw.Draw(im); W, H = im.size; used = []; ink = "#33302a"; ren = {**(OLDNAMES if card.get("year", 2020) < 1990 else {"København": "Copenhagen"}), **card.get("rename", {})}; ren.update({} if card.get("year", 2020) < 1945 or "Titograd" not in ren.values() else {"Vilnius": "Vilnius", "Lviv": "Lvov", "Gdańsk": "Gdansk", "Wrocław": "Wroclaw"}); plain = lambda q: "".join(c for c in __import__("unicodedata").normalize("NFKD", q) if ord(c) < 256); fr = 46 * u
    def free(b, m=5): b = (b[0] - m * u, b[1] - m * u, b[2] + m * u, b[3] + m * u); return b[0] > fr * 1.6 and b[1] > fr * 1.6 and b[2] < W - fr * 1.6 and b[3] < H - fr * 1.6 and not any(b[0] < q[2] and q[0] < b[2] and b[1] < q[3] and q[1] < b[3] for q in used)
    def spaced(t, x, y, f, gap, c, halo="#e7dcc0"): 
        w = sum(d.textlength(q, f) for q in t) + gap * (len(t) - 1); x0 = x - w / 2
        for q in t: d.text((x0, y), q, font=f, fill=c, anchor="lm", stroke_width=max(1, int(2.4 * u)), stroke_fill=halo); x0 += d.textlength(q, f) + gap
    a = int(fr * 1.25); m = Image.new("L", im.size, 255); ImageDraw.Draw(m).rectangle([a, a, W - a, H - a], fill=0); edge = Image.fromarray(np.clip(np.ones((H, W, 3)) * rgb("#e9dfc3") * (0.965 + 0.05 * noise(H, W, 130 * u, 2) + 0.02 * noise(H, W, 9 * u, 1))[..., None], 0, 255).astype(np.uint8)); im.paste(edge, (0, 0), m)      # the drawing stops at the frame, the paper goes on
    if card.get("title"):
        say = card.get("note", {"1938": "frontiers of 1937", "1943": "frontiers of 1937"}.get(str(card.get("borders")), "")); w, h = 760 * u, (290 if say else 250) * u; bx = {"tl": (fr * 2.4, fr * 2.4), "tr": (W - w - fr * 2.4, fr * 2.4), "bl": (fr * 2.4, H - h - fr * 2.4), "br": (W - w - fr * 2.4, H - h - fr * 2.4)}[card.get("corner", "bl")]; d.rectangle([bx[0], bx[1], bx[0] + w, bx[1] + h], fill="#ece3c9", outline=ink, width=int(5 * u)); d.rectangle([bx[0] + 11 * u, bx[1] + 11 * u, bx[0] + w - 11 * u, bx[1] + h - 11 * u], outline=ink, width=max(1, int(1.6 * u))); t = card["title"].upper(); z = 74 * u
        while d.textlength(t, font("bold", z)) > w - 70 * u: z *= 0.95
        d.text((bx[0] + w / 2, bx[1] + 78 * u), t, font=font("bold", z), fill=ink, anchor="mm"); d.text((bx[0] + w / 2, bx[1] + 134 * u), str(card.get("year", "")), font=font("italic", 44 * u), fill=ink, anchor="mm"); n = next(q for q in (2000, 1000, 500, 200, 100, 50, 20, 10, 5) if q * s.k < w * 0.6); x0 = bx[0] + w / 2 - n * s.k / 2; y0 = bx[1] + h - 60 * u; say and d.text((bx[0] + w / 2, bx[1] + 180 * u), say, font=font("italic", 32 * u), fill=ink, anchor="mm")
        for i in range(4): d.rectangle([x0 + n * s.k * i / 4, y0, x0 + n * s.k * (i + 1) / 4, y0 + 11 * u], fill=ink if i % 2 == 0 else "#ece3c9", outline=ink, width=max(1, int(1.6 * u)))
        d.text((x0 - 10 * u, y0 + 5 * u), "0", font=font("serif", 26 * u), fill=ink, anchor="rm"); d.text((x0 + n * s.k + 10 * u, y0 + 5 * u), f"{n} km", font=font("serif", 26 * u), fill=ink, anchor="lm"); used.append((bx[0], bx[1], bx[0] + w, bx[1] + h))
    for i, (a, w) in enumerate(((fr * 0.55, 3), (fr * 1.25, 8))): d.rectangle([a, a, W - a, H - a], outline=ink, width=max(1, int(w * u)))
    for q in card.get("places", []):                                              # the card's own places first: they must be there
        x, y = [float(v) for v in s.px(q["lon"], q["lat"])]; used.append((x - 9 * u, y - 9 * u, x + 9 * u, y + 9 * u))
    towns = [(q["name"], *[float(v) for v in s.px(q["lon"], q["lat"])], 1 if q.get("kind") == "city" else 4, True) for q in card.get("places", []) if q.get("kind") in ("city", "town") and not q.get("quiet")]; bare = lambda n: "".join(c for c in unicodedata.normalize("NFD", n) if not unicodedata.combining(c)).lower(); mine = {bare(q["name"]) for q in card.get("places", [])}; left = {q["name"] for q in card.get("places", []) if q.get("side") == "l"}; far = 3 if s.wk > 3500 else 4 if s.wk > 1800 else 6 if s.wk > 700 else 8
    def country(k):
        x, y, z = lab[k]; t = ren.get(k, k).upper(); f = font("serif", min(120, max(27, z * 330)) * u); gap = min(60, z * 170) * u
        for dx, dy in [(0, 0), (0, -90), (0, 90), (0, -180), (0, 180), (-300, 0), (300, 0), (-300, -150), (300, -150), (-300, 200), (300, 200), (0, -300), (0, 300), (-600, 0), (600, 0)]:
            w = sum(d.textlength(q, f) for q in t) + gap * (len(t) - 1); X = x * W + dx * u; b = (X - w / 2, y * H + dy * u - f.size / 2, X + w / 2, y * H + dy * u + f.size / 2); at = shapely.Point(X, y * H + dy * u)
            if free(b) and sh[k].contains(at): spaced(t, X, y * H + dy * u, f, gap, "#4d4438"); used.append(b); return
    [country(k) for k in sorted(lab, key=lambda k: -lab[k][2]) if lab[k][2] > 0.035]
    for f in sorted(load("ne_10m_populated_places"), key=lambda f: (f["properties"]["SCALERANK"], -f["properties"]["POP_MAX"])):
        p = f["properties"]
        if p["SCALERANK"] <= far and bare(p["NAME"]) not in mine and ren.get(p["NAME"], p["NAME"]): x, y = [float(v) for v in s.px(p["LONGITUDE"], p["LATITUDE"])]; 0 < x < W and 0 < y < H and towns.append((plain(ren.get(p["NAME"], p["NAME"])), x, y, p["SCALERANK"], False))
    for t, x, y, r, own in towns:
        f = font("bold" if r <= 1 else "serif", (40 if r <= 1 else 33 if r <= 3 else 28) * u); w = d.textlength(t, f); c = 8 * u if r <= 1 else 6 * u
        for ax, ay in (((-1, 0),) if own and t in left else ()) + ((1, 0), (-1, 0), (0.0, -1), (0.0, 1), (0.7, -0.8), (0.7, 0.8), (-0.7, -0.8), (-0.7, 0.8)):
            cx = x + ax * (w / 2 + c * 2.1) if abs(ax) > 0.1 else x; cy = y + ay * (f.size * 0.62 + c); b = (cx - w / 2, cy - f.size * 0.42, cx + w / 2, cy + f.size * 0.42)
            if free(b, 3):
                d.text((cx, cy), t, font=f, fill=ink, anchor="mm", stroke_width=max(1, int(2.2 * u)), stroke_fill="#e6dcc1"); used.append(b); d.ellipse([x - c, y - c, x + c, y + c], fill="#e9dfc3", outline=ink, width=max(1, int(2.6 * u))); r <= 1 and d.ellipse([x - c * 0.4, y - c * 0.4, x + c * 0.4, y + c * 0.4], fill=ink); used.append((x - c, y - c, x + c, y + c)); break
    import shapely, shapely.ops
    for f in sorted(load("ne_10m_geography_marine_polys"), key=lambda f: f["properties"]["scalerank"]):
        g = s.shape(f["geometry"]); n = f["properties"].get("name_en") or f["properties"].get("name") or ""; big = max(polys(g.intersection(shapely.box(fr * 2, fr * 2, W - fr * 2, H - fr * 2))) if g is not None else [], key=lambda q: q.area, default=None)
        if big is None or big.area < (0.05 * W) ** 2: continue
        z = math.sqrt(big.area) / W; F = font("italic", min(100, max(34, z * 230)) * u); gap = min(16, z * 40) * u; c = shapely.ops.polylabel(big.simplify(4), 12); w = sum(d.textlength(q, F) for q in n) + gap * len(n)
        for dx, dy in [(0, 0), (0, -110), (0, 110), (-160, 0), (160, 0), (-160, 110), (160, 110), (-160, -110), (160, -110), (0, -220), (0, 220), (-320, 0), (320, 0), (0, 330)]:
            b = (c.x + dx * u - w / 2, c.y + dy * u - F.size / 2, c.x + dx * u + w / 2, c.y + dy * u + F.size / 2)
            sea_ = L[int(max(0, b[1])):int(b[3]) + 1, int(max(0, b[0])):int(b[2]) + 1]
            if free(b) and sea_.size and sea_.mean() < 0.12: spaced(n, c.x + dx * u, c.y + dy * u, F, gap, "#3f6873", "#cfdcd4"); used.append(b); break


def check(path):
    card = opened(path); s = Sheet(card, 2048); W = []; land = raster(s, [g for g in (s.shape(f["geometry"]) for f in load("ne_10m_land")) if g is not None], 2048) > 0
    if not card.get("year"): W.append("no year: which time does the map show?")
    y = card.get("year") or 2020; b = str(card.get("borders", "now"))
    if b == "now" and y < 1991 and s.box[0] < 60 and s.box[2] > 5 and s.box[3] > 40: W.append(f"borders of today on a map of {y}: use \"borders\" ({', '.join(YEARS)})")
    if b == "cold_war" and not 1949 <= y <= 1990 or b in ("1938", "1943") and not 1919 <= y <= 1945: W.append(f"borders \"{b}\" do not belong to {y}")
    for q in card.get("places", []):
        x, yy = [int(v) for v in s.px(q["lon"], q["lat"])]; n = q["name"]
        if not (0 <= x < s.W and 0 <= yy < s.H): W.append(f"{n} is not on the map"); continue
        near = land[max(0, yy - 4):yy + 5, max(0, x - 4):x + 5]
        if q.get("kind") in ("city", "town") and not near.any(): W.append(f"{n} lies in the sea: longitude and latitude exchanged?")
        if q.get("kind") == "sea" and near.all(): W.append(f"{n} should be in the sea and is on land")
        if not q.get("source"): W.append(f"{n}: where is its position from? (`source`)")
    return W


if __name__ == "__main__":
    a = sys.argv[1:] or ["-h"]
    if a[0] == "kit":
        os.makedirs(KIT, exist_ok=True)
        def get(n): p = os.path.join(KIT, n + ".geojson"); os.path.exists(p) or urllib.request.urlretrieve(NE + n + ".geojson", p); print("have", n)
        with concurrent.futures.ThreadPoolExecutor(4) as ex: list(ex.map(get, FILES))
    elif a[0] == "years": [print(f"{k:9s} {v.get('say', 'today')}") for k, v in YEARS.items()]
    elif a[0] in ("make", "check"):
        W = check(a[1]); [print("  !", w) for w in W]; print("clean" if not W else f"{len(W)} things to look at"); a[0] == "make" and make(a[1])
    elif a[0] == "names": s = Sheet(opened(a[1]), 2048); print(", ".join(sorted(countries(s)[0])))
    else: print(__doc__)
