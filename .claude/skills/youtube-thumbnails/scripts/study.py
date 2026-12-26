#!/usr/bin/env python3
"""Look at what works on a channel: its videos by views, best and weakest side by side, with their thumbnails.

  study.py @fern-tv @AtriumExplores -o DIR [--tops 12] [--lows 6]

"times" is the video's views against the middle video of the same channel, so a big channel does not drown a small one.
Only for looking and learning. The pictures belong to their makers: keep DIR outside the repository, never reuse or publish them.
"""
import argparse, html, json, os, re, statistics, time, urllib.request
from PIL import Image, ImageDraw, ImageFont
UA = {"User-Agent": "Mozilla/5.0", "Accept-Language": "en", "Cookie": "CONSENT=YES+1"}


def get(u):
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=25).read()
        except Exception as e: err = e; time.sleep(2 + 2 * k)
    print("  not loaded:", u, err); return b""


def num(t):
    m = re.search(r"([\d.,]+)\s*([KMB]?)", t or ""); return int(float(m[1].replace(",", "")) * {"": 1, "K": 1e3, "M": 1e6, "B": 1e9}[m[2]]) if m else 0


def videos(ch):
    """[(id, title, views, age, length)] of the newest page and the most popular page"""
    s = get(f"https://www.youtube.com/{ch}/videos").decode("utf8", "replace"); m = re.search(r"var ytInitialData = (\{.*?\});</script>", s, re.S); out = {}
    def walk(o):
        if isinstance(o, dict):
            if "lockupViewModel" in o:
                v = o["lockupViewModel"]; j = json.dumps(v); md = v.get("metadata", {}).get("lockupMetadataViewModel", {}); L = re.search(r'"text": "(\d+:\d\d(?::\d\d)?)"', j)
                w = re.search(r'"accessibilityLabel": "([\d.,]+)( thousand| million| billion)? views?"', j); ago = re.search(r'"accessibilityLabel": "([^"]+ ago)"', j)
                if v.get("contentId") and w: out[v["contentId"]] = (v["contentId"], md.get("title", {}).get("content", ""), int(float(w[1].replace(",", "")) * {None: 1, " thousand": 1e3, " million": 1e6, " billion": 1e9}[w[2]]), ago[1] if ago else "", L[1] if L else "")
            if "videoRenderer" in o:
                v = o["videoRenderer"]; out[v["videoId"]] = (v["videoId"], v["title"]["runs"][0]["text"], num(v.get("viewCountText", {}).get("simpleText")), v.get("publishedTimeText", {}).get("simpleText", ""), v.get("lengthText", {}).get("simpleText", ""))
            for x in o.values(): walk(x)
        elif isinstance(o, list):
            for x in o: walk(x)
    if m: walk(json.loads(m[1]))
    return [v for v in out.values() if v[2]]


def thumb(i, d):
    f = f"{d}/{i}.jpg"
    if not os.path.exists(f):
        b = get(f"https://i.ytimg.com/vi/{i}/maxresdefault.jpg") or get(f"https://i.ytimg.com/vi/{i}/hqdefault.jpg")
        if b: open(f, "wb").write(b)
    return f if os.path.exists(f) else None


def sheet(rows, out, cols=4, w=480):
    h = w * 9 // 16; im = Image.new("RGB", (cols * w, -(-len(rows) // cols) * (h + 42)), "white"); d = ImageDraw.Draw(im); F = ImageFont.load_default(15)
    for k, (f, title, times) in enumerate(rows):
        x, y = k % cols * w, k // cols * (h + 42); a = Image.open(f).convert("RGB")
        if a.width / a.height < 1.5: c = a.height - a.width * 9 // 16; a = a.crop((0, c // 2, a.width, a.height - c // 2))
        im.paste(a.resize((w - 6, h)), (x, y)); d.text((x + 4, y + h + 2), f"{times:.1f}x  {title[:56]}", fill="black", font=F)
    im.save(out, quality=88)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument("channels", nargs="+"); p.add_argument("-o", required=True); p.add_argument("--tops", type=int, default=12); p.add_argument("--lows", type=int, default=4); a = p.parse_args(); os.makedirs(a.o, exist_ok=True)
    for ch in a.channels:
        V = videos(ch)
        if not V: print(ch, "nothing found"); continue
        mid = statistics.median(v[2] for v in V); V.sort(key=lambda v: -v[2]); pick = V if len(V) <= a.tops + a.lows else V[: a.tops] + V[-a.lows:]; rows = []
        print(f"\n{ch}: {len(V)} videos, middle {mid:,.0f} views")
        for v in pick:
            print(f"  {v[2] / mid:5.1f}x {v[2]:>11,}  {v[4]:>8}  {v[3]:<14} {html.unescape(v[1])}"); f = thumb(v[0], a.o)
            if f: rows.append((f, v[1], v[2] / mid))
        if rows: sheet(rows, f"{a.o}/sheet_{ch.strip('@/').replace('/', '_')}.jpg")
