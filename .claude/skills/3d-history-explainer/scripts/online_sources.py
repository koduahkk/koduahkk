#!/usr/bin/env python3
"""Online 2D / game-art sources for find_assets.py. Every hit is a dict:
  {ref, licence, preview, full, credit, page, kind}   kind: "image" (fetchable) or "pack" (download by hand)

Sources (only licences safe for a monetised video: CC0 / public domain / CC BY):
  openclipart   public-domain clip art, RGBA PNG renders               (direct fetch)
  pdvectors     Public Domain Vectors, CC0 PNG + SVG                    (direct fetch)
  commons       Wikimedia Commons files; licence read per file; NC/ND/fair use dropped (direct fetch)
  openverse     museum / archive images; needs a token when anonymous quota is spent
                 (OPENVERSE_TOKEN env var, or a network secret for api.openverse.org)
  kenney        CC0 game-art packs: index + search + preview; download the zip yourself, then
                 `find_assets.py import <zip> --source kenney:<slug>`
  quaternius    CC0 low-poly 3D packs (Google Drive downloads): same as kenney

Kenney and Quaternius protect or host their downloads elsewhere: never script around that.
Each source fails soft (prints why on stderr) so a blocked host never stops a search.
"""
import html, io, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

UA = "history-explainer-asset-finder/1.0"
CACHE = os.path.expanduser("~/.cache/hx-assets")
BAD_LIC = re.compile(r"\bNC\b|\bND\b|non-?commercial|no-?deriv|fair use|copyrighted", re.I)
# brand / franchise / extremist words: such hits are dropped before you ever see them
IP = re.compile(r"\b(logo|trademark|disney|marvel|pokemon|nintendo|mario|star wars|batman|spider-?man|"
                r"coca|nike|adidas|ferrari|porsche|mercedes|bmw|swastika|nazi|hitler|ss flag)\b", re.I)


# Wikimedia rate-limits bursts hard (429 for minutes). Requests to its hosts are spaced out across processes
# (a timestamp file in the cache), retried with long back-off, and image downloads step down to the next
# standard thumbnail size (https://w.wiki/GHai) when a size keeps failing.
SLOW_HOSTS = {"upload.wikimedia.org": 2.5, "commons.wikimedia.org": 1.5, "thumb.wikimedia.org": 2.5}
THUMB_STEPS = [1280, 960, 500, 330]


def _space(url):
    host = urllib.parse.urlparse(url).netloc
    gap = SLOW_HOSTS.get(host)
    if not gap:
        return
    p = os.path.join(CACHE, "web", f"last_{host}")
    os.makedirs(os.path.dirname(p), exist_ok=True)
    last = os.path.getmtime(p) if os.path.exists(p) else 0
    wait = last + gap - time.time()
    if wait > 0:
        time.sleep(wait)
    open(p, "w").close()


def _get(url, timeout=25, headers=None, raw=False, tries=None):
    h = {"User-Agent": UA}
    h.update(headers or {})
    slow = urllib.parse.urlparse(url).netloc in SLOW_HOSTS
    tries = tries or (6 if slow else 3)
    for attempt in range(tries):  # back off politely on 429 / 503
        try:
            _space(url)
            b = urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=timeout).read()
            break
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503) or attempt == tries - 1:
                raise
            ra = int(e.headers.get("Retry-After") or 0)
            wait = ra or (min(90, 10 * 2 ** attempt) if slow else 4 * (attempt + 1))
            print(f"  {e.code} from {urllib.parse.urlparse(url).netloc}; waiting {wait} s (try {attempt + 2}/{tries})", file=sys.stderr)
            time.sleep(wait)
    return b if raw else b.decode("utf-8", "replace")


def get_image(url, timeout=40):
    """Download an image; for a Wikimedia thumbnail that keeps being refused, fall back to smaller standard sizes."""
    m = re.search(r"/(\d+)px-", url)
    if "wikimedia.org" not in url or not m:
        return _get(url, timeout=timeout, raw=True)
    last = None
    for size in [s for s in THUMB_STEPS if s <= int(m.group(1))] or [int(m.group(1))]:
        try:
            return _get(re.sub(r"/\d+px-", f"/{size}px-", url), timeout=timeout, raw=True, tries=4)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503):
                raise
            last = e
            print(f"  still refused at {size}px; trying a smaller standard size", file=sys.stderr)
    raise last


def _cached(key, url, days=7):
    """HTML/JSON pages that change slowly (indexes) are cached on disk."""
    p = os.path.join(CACHE, "web", re.sub(r"\W+", "_", key) + ".txt")
    if os.path.exists(p) and time.time() - os.path.getmtime(p) < days * 86400:
        return open(p).read()
    t = _get(url)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, "w").write(t)
    return t


def hit(ref, licence, preview, full, credit, page, kind="image"):
    return {"ref": ref, "licence": licence, "preview": preview, "full": full, "credit": credit,
            "page": page, "kind": kind}


# ---------------- Openclipart (public domain) ----------------
def openclipart(q, n=12):
    t = _get("https://openclipart.org/search/?" + urllib.parse.urlencode({"query": q}))
    out, seen = [], set()
    for m in re.finditer(r'href="/detail/(\d+)/([^"]+)"[^>]*>(?:(?!</a>).)*?<img[^>]*src="/image/\d+px/\d+"[^>]*alt="([^"]*)"', t, re.S):
        i, slug, title = m.group(1), m.group(2), html.unescape(m.group(3))
        if i in seen or IP.search(title + " " + slug):
            continue
        seen.add(i)
        out.append(hit(f"openclipart:{i}", "PD (Openclipart)", f"https://openclipart.org/image/200px/{i}",
                       f"https://openclipart.org/image/800px/{i}", f"{title}, Openclipart (public domain)",
                       f"https://openclipart.org/detail/{i}/{slug}"))
        if len(out) >= n:
            break
    if not out:  # markup changed: fall back to the bare image tags
        for i, title in list(dict(re.findall(r'src="/image/\d+px/(\d+)"[^>]*alt="([^"]*)"', t)).items())[:n]:
            out.append(hit(f"openclipart:{i}", "PD (Openclipart)", f"https://openclipart.org/image/200px/{i}",
                           f"https://openclipart.org/image/800px/{i}", f"{html.unescape(title)}, Openclipart (public domain)",
                           f"https://openclipart.org/detail/{i}"))
    return out


# ---------------- Public Domain Vectors (CC0) ----------------
def pdvectors(q, n=12):
    t = _get("https://publicdomainvectors.org/search?" + urllib.parse.urlencode({"q": q, "lang": "en"}))
    # only the site's own free-clipart links (the page also carries paid stock "sponsored" results)
    links = list(dict.fromkeys(re.findall(r'href="(?:https://publicdomainvectors\.org)?(/en/free-clipart/[^"]+/(\d+)\.html)"', t)))
    out = []
    for path, i in links:
        if len(out) >= n:
            break
        name = path.split("/")[3].replace("-", " ")
        if IP.search(name):
            continue
        # the search page's own thumbnail for this link (saves a request per hit)
        m = re.search(re.escape(path) + r'"[^>]*>(?:(?!</a>).)*?<img[^>]*src="([^"]+)"', t, re.S)
        prev = urllib.parse.urljoin("https://publicdomainvectors.org/", m.group(1)) if m else None
        out.append(hit(f"pdvectors:{i}", "CC0-1.0", prev, None, f"{name}, PublicDomainVectors.org (CC0)",
                       "https://publicdomainvectors.org" + path))
    return out


def _pdv_full(h):
    """the detail page names the full PNG (photos/<name>.png); the SVG is /download/<id>."""
    t = _get(h["page"])
    m = re.search(r'https?://publicdomainvectors\.org/photos/[^"\'& ]+\.png', t) or \
        re.search(r'(/photos/[^"\'& ]+\.png)', t)
    u = m.group(0) if m else None
    return urllib.parse.urljoin("https://publicdomainvectors.org/", u) if u else None


# ---------------- Wikimedia Commons ----------------
def commons(q, n=12, sa=False):
    if q.startswith("Category:"):  # browse a category: no search backend involved, works when search is busy
        return _commons_pages({"generator": "categorymembers", "gcmtitle": q, "gcmlimit": max(n * 2, 20), "gcmtype": "file"}, n, sa)
    return _commons_search(q, n, sa)


def commons_file(title, sa=False):
    """one file by its exact name (no search backend): 'Mona Lisa stolen-1911.jpg'"""
    t = title if title.startswith("File:") else "File:" + title
    got = _commons_pages({"titles": t}, 1, sa)
    if not got:
        raise RuntimeError(f"{t}: not found, or its licence is not allowed")
    return got[0]


def _commons_search(q, n=12, sa=False):
    return _commons_pages({"generator": "search", "gsrnamespace": 6, "gsrsearch": f"{q} filetype:bitmap|drawing",
                           "gsrlimit": n * 2}, n, sa)


def _commons_pages(gen, n=12, sa=False):
    u = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(
        {"action": "query", "format": "json", **gen, "prop": "imageinfo",
         "iiprop": "url|size|mime|extmetadata", "iiurlwidth": 1280 if "titles" in gen else 330})  # standard thumb sizes (Wikimedia asks for these)
    for attempt in range(2):
        d = json.loads(_get(u))
        if "error" not in d:
            break
        if attempt == 1 or "busy" not in d["error"].get("code", ""):
            raise RuntimeError(d["error"].get("info", "api error"))
        time.sleep(6)
    out = []
    for p in sorted(d.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 0)):
        ii = p["imageinfo"][0]
        md = ii.get("extmetadata", {})
        lic = md.get("LicenseShortName", {}).get("value", "?")
        if BAD_LIC.search(lic) or lic == "?" or IP.search(p["title"]):
            continue
        if not re.search(r"public domain|\bpd|cc0|cc[- ]by", lic, re.I):
            continue  # unknown / custom licences: skip rather than guess
        if re.search(r"SA\b", lic) and not sa:
            continue  # share-alike would bind the whole video: only with --allow-sa
        artist = re.sub("<[^>]+>", "", md.get("Artist", {}).get("value", "unknown")).strip()
        # thumbnails live on thumb.wikimedia.org; originals on upload.wikimedia.org. Previews try the thumb,
        # downloads use the original (resized here) so only upload.wikimedia.org is strictly required.
        # download a standard 1280 px thumbnail, not the original (Wikimedia rate-limits original fetches)
        big = re.sub(r"/\d+px-", "/1280px-", ii["thumburl"]) if ii.get("thumburl") and ii.get("width", 0) > 1280 else ii["url"]
        out.append(hit(f"commons:{p['title'][5:]}", lic, ii.get("thumburl") or ii["url"], big,
                       f"{p['title'][5:]} by {artist[:60]}, Wikimedia Commons ({lic})", ii["descriptionurl"]))
        if len(out) >= n:
            break
    return out


# ---------------- Openverse ----------------
def openverse(q, n=12):
    tok = os.environ.get("OPENVERSE_TOKEN")
    hd = {"Authorization": "Bearer " + tok} if tok else {}
    u = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode(
        {"q": q, "license": "cc0,pdm,by", "page_size": n, "mature": "false"})
    try:
        d = json.loads(_get(u, headers=hd))
    except urllib.error.HTTPError as e:
        if e.code in (401, 429):
            raise RuntimeError("anonymous quota spent: register a free key at api.openverse.org "
                               "(see SKILL.md) and set OPENVERSE_TOKEN or save it as a network secret")
        raise
    out = []
    for r in d.get("results", []):
        if IP.search(r.get("title") or ""):
            continue
        lic = f"{r['license'].upper()} {r.get('license_version') or ''}".strip()
        out.append(hit(f"openverse:{r['id']}", lic, r.get("thumbnail") or r["url"], r["url"],
                       f"{r.get('title')} by {r.get('creator') or 'unknown'} ({lic})", r.get("foreign_landing_url") or r["url"]))
    return out


# ---------------- Kenney packs (index, search, preview; download by hand) ----------------
def kenney_index():
    p = os.path.join(CACHE, "kenney_index.json")
    if os.path.exists(p) and time.time() - os.path.getmtime(p) < 14 * 86400:
        return json.load(open(p))
    slugs = []
    for cat in ("2D", "3D"):
        for pg in range(1, 16):
            u = f"https://kenney.nl/assets/category:{cat}" + (f"/page:{pg}" if pg > 1 else "")
            try:
                t = _get(u)
            except Exception:
                break
            new = [s for s in dict.fromkeys(re.findall(r'kenney\.nl/assets/([a-z0-9-]+)', t))
                   if not s.startswith(("category", "tag", "series")) and s not in slugs]
            if not new:
                break
            slugs += new
    idx = []
    for s in dict.fromkeys(slugs):
        try:
            t = _get("https://kenney.nl/assets/" + s)
        except Exception:
            continue
        og = lambda k: html.unescape((re.search(rf'property=["\']og:{k}["\'] content=["\']([^"\']*)', t) or
                                      re.search(rf'content=["\']([^"\']*)["\'] property=["\']og:{k}', t) or [None, ""])[1])
        tags = re.findall(r'kenney\.nl/assets/tag:([a-z0-9-]+)', t)
        idx.append({"slug": s, "title": og("title").replace(" · Kenney", ""), "desc": og("description"),
                    "preview": og("image"), "tags": sorted(set(tags))})
        time.sleep(0.2)  # be polite: this runs once a fortnight
    if not idx:
        raise RuntimeError("kenney.nl index came back empty (site layout changed?)")
    json.dump(idx, open(p, "w"), indent=1)
    return idx


def _pack_score(q, text):
    ws = [w for w in re.findall(r"[a-z]+", q.lower()) if len(w) > 2]
    # whole words (plural allowed): "car" must not match "cards"
    return sum(2 if re.search(rf"\b{w}(s|es)?\b", text) else 0 for w in ws)


def kenney(q, n=6):
    out = []
    for p in kenney_index():
        s = _pack_score(q, f"{p['slug']} {p['title']} {' '.join(p['tags'])} {p['desc']}".lower())
        if s:
            out.append((s, hit(f"kenney:{p['slug']}", "CC0-1.0", p["preview"], None,
                               f"{p['title']} by Kenney (CC0)", "https://kenney.nl/assets/" + p["slug"], "pack")))
    return [h for _, h in sorted(out, key=lambda x: -x[0])[:n]]


# ---------------- Quaternius packs (low-poly 3D, CC0; Google Drive downloads) ----------------
def quaternius_index():
    p = os.path.join(CACHE, "quaternius_index.json")
    if os.path.exists(p) and time.time() - os.path.getmtime(p) < 14 * 86400:
        return json.load(open(p))
    t = _get("https://quaternius.com/")
    idx = []
    for s in dict.fromkeys(re.findall(r'href="/packs/([a-z0-9]+)\.html"', t)):
        try:
            pt = _get(f"https://quaternius.com/packs/{s}.html")
        except Exception:
            continue
        og = lambda k: html.unescape((re.search(rf'og:{k}" content="([^"]*)"', pt) or [None, ""])[1])
        idx.append({"slug": s, "title": og("title").replace("Quaternius • ", ""), "desc": og("description"),
                    "preview": urllib.parse.urljoin("https://quaternius.com/", og("image")),
                    "cc0": "publicdomain/zero" in pt})
        time.sleep(0.2)
    if not idx:
        raise RuntimeError("quaternius.com index came back empty (site layout changed?)")
    json.dump(idx, open(p, "w"), indent=1)
    return idx


def quaternius(q, n=6):
    out = []
    for p in quaternius_index():
        if not p.get("cc0"):
            continue
        s = _pack_score(q, f"{p['slug']} {p['title']} {p['desc']}".lower())
        if s:
            out.append((s, hit(f"quaternius:{p['slug']}", "CC0-1.0", p["preview"], None,
                               f"{p['title']} by Quaternius (CC0)", f"https://quaternius.com/packs/{p['slug']}.html", "pack")))
    return [h for _, h in sorted(out, key=lambda x: -x[0])[:n]]


SOURCES = {"openclipart": openclipart, "pdvectors": pdvectors, "commons": commons, "openverse": openverse,
           "kenney": kenney, "quaternius": quaternius}
DEFAULT = ["openclipart", "pdvectors", "commons", "openverse", "kenney"]


def search(q, sources=None, n=8, sa=False):
    hits = []
    for s in sources or DEFAULT:
        try:
            got = SOURCES[s](q, n, sa=True) if (s == "commons" and sa) else SOURCES[s](q, n)
            hits += got
            print(f"  {s}: {len(got)}", file=sys.stderr)
        except Exception as e:
            print(f"  {s} unavailable: {str(e)[:110]}", file=sys.stderr)
    return hits


def image_bytes(h, preview=False):
    """bytes of the full image (or the preview). Packs have no single image to fetch."""
    if h["kind"] == "pack" and not preview:
        raise RuntimeError(f"{h['ref']} is a pack: download it from {h['page']} by hand, then "
                           f"`find_assets.py import <zip> --source {h['ref']}`")
    u = h["preview"] if preview else h["full"]
    if not u and h["ref"].startswith("pdvectors:"):
        u = h["full"] = _pdv_full(h) if not preview else None
    if not u:
        raise RuntimeError("no image url")
    try:
        return get_image(u, timeout=40)
    except Exception:
        if preview and h.get("full") and h["full"] != u:  # e.g. thumb host blocked: use the original
            return _get(h["full"], timeout=60, raw=True)
        raise


if __name__ == "__main__":
    for h in search(" ".join(sys.argv[1:]) or "vintage car"):
        print(f"{h['ref']:40s} {h['licence']:18s} {h['kind']:5s} {h['page']}")
