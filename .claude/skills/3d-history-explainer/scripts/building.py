#!/usr/bin/env python3
"""Find out what a building really looked like, choose the parts for it, and check it before it is filmed. Process: references/buildings.md

  building.py styles [--country GB] [--year 1943]       the building styles in the kit that fit a country and a year
  building.py new   videos/<slug> <id> "<name>" --style london_terrace [--country GB] [--year 1943] [--invented]
                                                        an empty card  videos/<slug>/buildings/<id>.json
  building.py facts "<building or type>" [-o DIR]       Wikipedia: the sentences with sizes, storeys, materials and years; Commons: reference photos (to look at only)
  building.py models "<building>"                       found models that may be used (licence checked by find_models.py)
  building.py check <card> [--final]                    wrong year or country, impossible sizes, facts without source; --final also wants the user's approval
  building.py board <card> --shots big.jpg a.jpg b.jpg -o board.jpg        the approval sheet
"""
import argparse, json, pathlib, re, subprocess, sys, time, urllib.parse, urllib.request
HERE = pathlib.Path(__file__).resolve().parent; STY = json.loads((HERE.parent / 'engine/assets/buildings/styles.json').read_text())
load = lambda p: json.loads(pathlib.Path(p).read_text())
WORDS = re.compile(r'\b(\d[\d.,]*\s?(m|ft|feet|metres|meters|foot)\b|store?ys?|stor(y|ies)|floors?|façade|facade|roof|brick|stone|stucco|windows?|columns?|balcon|chimney|built|completed|demolished|bomb|destroyed|rebuilt|restored|architect)', re.I)

def get(url, **q):
    u = url + ('?' + urllib.parse.urlencode(q) if q else ''); r = urllib.request.Request(u, headers={'User-Agent': 'building-card-tool/1.0'})
    for k in range(3):
        try: return urllib.request.urlopen(r, timeout=30).read()
        except urllib.error.HTTPError as e:
            if e.code == 429 and k == 2: sys.exit('Wikimedia asks us to slow down: wait some minutes, or search the web for the building instead')
            if e.code != 429: raise
            time.sleep(5 * (k + 1))   # asked to slow down: do so

def styles(country, year): return [(k, s) for k, s in STY.items() if (not country or country in s['where']) and (not year or s['years'][0] <= year <= s['years'][1])]

def new(a):
    s = STY[a.style]; f = pathlib.Path(a.video) / 'buildings' / f'{a.id}.json'; f.parent.mkdir(parents=True, exist_ok=True)
    if f.exists(): sys.exit(f'{f} exists already')
    c = {'id': a.id, 'name': a.name, 'real': not a.invented, 'style': a.style, 'country': a.country or s['where'][0], 'year': a.year, 'real_m': {'width': None, 'height': None, 'storeys': None, 'bays': None}, 'opts': {},
         'facts': [], 'changed_since': [], 'unknown': [], 'photos': [], 'avoid': s['avoid'], 'approved': False}
    f.write_text(json.dumps(c, indent=1, ensure_ascii=False) + '\n'); print(f'wrote {f}\nreal_m.height: up to the eaves or the top of the front wall. opts: anything building.make takes (bays, storeys, door, damage …)')

def facts(name, out):
    W = 'https://en.wikipedia.org/w/api.php'; hits = json.loads(get(W, action='query', list='search', srsearch=name, srlimit=3, format='json'))['query']['search']
    if not hits: sys.exit('nothing found')
    t = hits[0]['title']; time.sleep(1); p = list(json.loads(get(W, action='query', prop='extracts', explaintext=1, redirects=1, titles=t, format='json'))['query']['pages'].values())[0]; S = [s.strip() for s in re.split(r'(?<=[.])\s+|\n+', p.get('extract', '')) if 25 < len(s) < 420]
    best = sorted(range(len(S)), key=lambda i: -len({m.group(0).lower() for m in WORDS.finditer(S[i])}))[:14]; print(f"{t}  https://en.wikipedia.org/wiki/{urllib.parse.quote(t.replace(' ', '_'))}\n(also: {', '.join(h['title'] for h in hits[1:])})\n"); [print('-', S[i]) for i in sorted(best) if WORDS.search(S[i])]
    ask = lambda q: json.loads(get('https://commons.wikimedia.org/w/api.php', action='query', generator='search', gsrsearch=q + ' filetype:bitmap', gsrnamespace=6, gsrlimit=8, prop='imageinfo', iiprop='url|extmetadata', iiurlwidth=1024, format='json')); time.sleep(1); r = ask(name)
    if 'query' not in r: time.sleep(1); r = ask(' '.join(name.split()[:3]))
    P = sorted(r.get('query', {}).get('pages', {}).values(), key=lambda x: x['index'])
    print('\nphotos, only to look at (never commit them):')
    for i, x in enumerate(P):
        I = x['imageinfo'][0]; m = I['extmetadata']; print(f"  {i}  {x['title'][5:]}  [{m.get('LicenseShortName', {}).get('value', '?')}]  {re.sub('<.*?>', '', m.get('DateTimeOriginal', {}).get('value', ''))[:24]}  {I['descriptionurl']}")
        if out: d = pathlib.Path(out); d.mkdir(parents=True, exist_ok=True); time.sleep(1); (d / f'{i}.jpg').write_bytes(get(I['thumburl']))
    if out: print('saved in', out)

def check(path, final):
    c = load(path); err, warn = [], []; s = STY.get(c['style'])
    if not s: sys.exit(f"no style {c['style']}: {' '.join(STY)}")
    y, (a, b) = c.get('year'), s['years']
    if not y: err.append('year: missing')
    elif not a <= y <= b: err.append(f"{s['name']} stood from about {a} to {b}, the scene plays in {y}")
    if c['country'] not in s['where']: err.append(f"{s['name']} belongs to {', '.join(s['where'])}, the scene plays in {c['country']}; fits: {', '.join(k for k, _ in styles(c['country'], y)) or 'nothing yet, write a new style'}")
    o = c.get('opts', {}); n = o.get('storeys', s['storeys']); w = o.get('width') or o.get('bays', s['bays']) * o.get('bay', s['bay']); F = {**s['floors'], **o.get('floors', {})}; pick = lambda f: F.get('ground' if f == 0 else 'top' if f == n - 1 and 'top' in F else 'first' if f == 1 and 'first' in F else 'second' if f == 2 and 'second' in F else 'typical', F.get('typical') or F.get('top') or F['ground'])
    h = s.get('raise', s.get('steps', 0) * .165) + sum(pick(f)['h'] for f in range(n)) + (s['roof']['h'] if s['roof']['kind'] == 'parapet' else 0); R = c['real_m']
    for f in range(n):
        q = pick(f)['h']
        if not 2.0 <= q <= 6: err.append(f'floor {f}: {q} m high is not possible')
        if 'win' in pick(f) and pick(f)['win']['sill'] + pick(f)['win']['h'] > q - .15: err.append(f'floor {f}: the window is higher than the room')
    if {**s['entry'], **o.get('entry', {})}['h'] < 1.95: err.append('the front door is lower than 1.95 m: people hit their heads')
    for k, v, r in (('storeys', n, s['size']['storeys']), ('width', w, s['size']['width']), ('height', h, s['size']['height'])):
        real = R.get(k)
        if real and abs(v / real - 1) > .08: err.append(f'{k}: we build {v:.1f}, really {real}')
        if not real and not r[0] * .9 <= v <= r[1] * 1.1: warn.append(f'{k} {v:.1f} is unusual for this kind of building ({r[0]} to {r[1]})')
    if c['real']:
        if not all(R.get(k) for k in ('height', 'storeys')): (err if not c['unknown'] else warn).append('real_m: height and storeys of the real building (or say under "unknown" that no source gives them)')
        if len(c['facts']) < 4: err.append(f"facts: {len(c['facts'])}, at least 4 wanted (year, material, storeys, windows, roof)")
        if len(c['photos']) < 2: err.append('photos: at least 2 links, one close to the year of the story')
        if not c['changed_since']: warn.append('changed_since: what was added or lost after the year of the story? (write "nothing known" if so)')
        if len({urllib.parse.urlparse(f.get('source', '')).netloc for f in c['facts']}) < 2: warn.append('all facts come from one site')
    for f in c['facts']:
        if f.get('sure', True) and not str(f.get('source', '')).startswith('http'): err.append(f"fact without a source: {f['fact']}")
    if any(f.get('sure') is False for f in c['facts']) and not c['unknown']: err.append('unsure facts, but "unknown" does not say what is shown instead')
    if final and not c.get('approved'): err.append('the user has not approved this building yet ("approved": "date")')
    [print('WRONG   ', e) for e in err]; [print('BETTER  ', e) for e in warn]; print(f"{c['name']}: {w:.1f} m wide, {h:.1f} m high, {n} storeys: {'ready' if not err else str(len(err)) + ' to fix'}"); return 1 if err else 0

def board(path, shots, out):
    from PIL import Image, ImageDraw, ImageFont
    c = load(path); s = STY[c['style']]; W = 1920; font = lambda z, b=False: ImageFont.truetype(f"/usr/share/fonts/truetype/liberation/LiberationSans-{'Bold' if b else 'Regular'}.ttf", z); I = [Image.open(x).convert('RGB') for x in shots]; big = I[0].resize((W, W * I[0].height // I[0].width)); m = len(I) - 1; sw = W // max(1, m); small = [i.resize((sw, sw * i.height // i.width)) for i in I[1:]]; sh = max([i.height for i in small] or [0])
    im = Image.new('RGB', (W, 110 + big.height + sh + 1200), '#14181f'); d = ImageDraw.Draw(im); d.text((40, 26), f"{c['name']}, {c['year']}", font=font(48, True), fill='#f3ead7'); im.paste(big, (0, 110)); y = 110 + big.height; [im.paste(i, (k * sw, y)) for k, i in enumerate(small)]; y += sh + 34
    def col(x, y, head, rows):
        if not rows: return y
        d.text((x, y), head, font=font(27, True), fill='#e0a13c'); y += 42
        for r in rows:
            line = ''
            for word in ('• ' + r).split():
                if d.textlength(line + ' ' + word, font=font(23)) > 860: d.text((x, y), line, font=font(23), fill='#e8e4da'); y += 31; line = '   ' + word
                else: line = (line + ' ' + word) if line else word
            d.text((x, y), line, font=font(23), fill='#e8e4da'); y += 38
        return y + 14
    mark = lambda f: f['fact'] + ('' if f.get('sure', True) else ' (not certain)'); a = col(40, y, ('The real place' if c['real'] else 'An invented place of its kind') if 'horizon' in c else 'The real building' if c['real'] else 'An invented building of its kind', [mark(f) for f in c['facts'] + s['facts']]); b = col(990, y, 'Not known, our choice', c['unknown']); b = col(990, b, 'Changed since then', c['changed_since']); b = col(990, b, 'Must not be in the picture', c['avoid']); im.crop((0, 0, W, max(a, b) + 10)).save(out, quality=90); print('wrote', out)

if __name__ == '__main__':
    P = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); S = P.add_subparsers(dest='cmd', required=True)
    q = S.add_parser('styles'); q.add_argument('--country'); q.add_argument('--year', type=int); q = S.add_parser('new'); [q.add_argument(x) for x in ('video', 'id', 'name')]; q.add_argument('--style', required=True, choices=list(STY)); q.add_argument('--country'); q.add_argument('--year', type=int); q.add_argument('--invented', action='store_true')
    q = S.add_parser('facts'); q.add_argument('name'); q.add_argument('-o', '--out'); q = S.add_parser('models'); q.add_argument('name'); q = S.add_parser('check'); q.add_argument('card'); q.add_argument('--final', action='store_true'); q = S.add_parser('board'); q.add_argument('card'); q.add_argument('--shots', nargs='+', required=True); q.add_argument('-o', '--out', required=True); a = P.parse_args()
    if a.cmd == 'styles': [print(f"{k:16s} {s['name']}  ({', '.join(s['where'])}, {s['years'][0]} to {s['years'][1]})") for k, s in styles(a.country, a.year)] or print('nothing yet: write a new style (references/buildings.md)')
    elif a.cmd == 'new': new(a)
    elif a.cmd == 'facts': facts(a.name, a.out)
    elif a.cmd == 'models': sys.exit(subprocess.run([sys.executable, str(HERE / 'find_models.py'), 'search', a.name]).returncode)
    elif a.cmd == 'check': sys.exit(check(a.card, a.final))
    elif a.cmd == 'board': board(a.card, a.shots, a.out)
