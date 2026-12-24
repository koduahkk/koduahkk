#!/usr/bin/env python3
"""Plan, check and approve the places of a film before anything is filmed there. Process: references/places.md

  place.py new   videos/<slug> <id> "<name>"        write an empty place card  videos/<slug>/places/<id>.json
  place.py sun   <card>                             where the sun stood at that place and hour -> the light to use
  place.py find  <card> [--per 3]                   search found models for every object that has none yet (reuses what other films have)
  place.py library [word ...]                       all models already downloaded, over all films
  place.py check <card> [--final]                   what is missing or does not fit; exit 1 on errors. --final also wants user approval
  place.py look  <picture ...> [--clip film.mp4]    are the pictures empty, flat, muddy or frozen? numbers per picture
  place.py board <card> --shots wide.jpg medium.jpg close.jpg [plan.jpg] -o board.jpg     the approval sheet
"""
import argparse, concurrent.futures as cf, datetime as dt, json, math, pathlib, re, subprocess, sys, zoneinfo
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parents[3]
NEED = {'facts': 3, 'surfaces': 3, 'things': 8, 'wear': 3, 'life': 2, 'contact': 2}
LIGHTS = 'noon morning golden overcast storm dusk moon street room_day room_night'.split()
BADLIC = re.compile(r'\b(NC|ND|SA)\b|non.?commercial|no.?deriv|share.?alike|editorial', re.I)

def template(i, name):
    return {'id': i, 'name': name, 'real': True, 'inside': True, 'lat': None, 'lon': None, 'when': 'YYYY-MM-DDTHH:MM', 'zone': 'America/New_York', 'weather': '', 'size_m': [0, 0, 0],
            'facts': [{'fact': 'what the place really looked like', 'source': 'https://…', 'sure': True}], 'unknown': ['what no source tells us, and what we show instead'],
            'light': {'preset': '', 'sources': ['every lamp, window or fire that lights the place']}, 'surfaces': [{'what': 'floor', 'texture': ''}, {'what': 'walls', 'texture': ''}, {'what': 'ceiling or sky', 'texture': ''}],
            'things': [{'what': '', 'n': 1, 'model': '', 'why': 'who uses it, or what it tells'}], 'wear': ['dirt, damage, stains: where and from what'], 'life': ['what moves although nobody acts'], 'contact': ['what people touch, lean on, leave behind'],
            'avoid': ['what did not exist yet, brands, seals'], 'approved': False}

def load(p): return json.loads(pathlib.Path(p).read_text())
def video_of(card): return pathlib.Path(card).resolve().parents[1]

def sun(card):
    t = dt.datetime.fromisoformat(card['when']).replace(tzinfo=zoneinfo.ZoneInfo(card['zone'])); u = t.astimezone(dt.timezone.utc); r = math.radians
    d = (u - dt.datetime(2000, 1, 1, 12, tzinfo=dt.timezone.utc)).total_seconds() / 86400; g = r(357.529 + .98560028 * d); L = r(280.459 + .98564736 * d + 1.915 * math.sin(g) + .02 * math.sin(2 * g)); e = r(23.439)
    ra = math.atan2(math.cos(e) * math.sin(L), math.cos(L)); de = math.asin(math.sin(e) * math.sin(L)); H = r(280.46062 + 360.98564737 * d + card['lon']) - ra; la = r(card['lat'])
    el = math.degrees(math.asin(math.sin(la) * math.sin(de) + math.cos(la) * math.cos(de) * math.cos(H))); az = math.degrees(math.atan2(-math.sin(H), math.tan(de) * math.cos(la) - math.sin(la) * math.cos(H))) % 360
    grey = re.search(r'overcast|cloud|rain|snow|fog|storm|grey', card.get('weather', ''), re.I) and not re.search(r'partly|few cloud|scattered', card.get('weather', ''), re.I)
    if card.get('inside'): ok = ['room_day'] if el > 4 else ['room_day', 'dusk', 'room_night'] if el > -6 else ['room_night']
    elif el < -6: ok = ['moon', 'street']
    elif el < 1: ok = ['dusk']
    elif grey: ok = ['overcast', 'storm']
    elif el < 14: ok = ['golden', 'morning']
    else: ok = ['morning'] if el < 28 else ['morning', 'noon'] if el < 40 else ['noon']
    return {'utc': u.strftime('%Y-%m-%dT%H:%M'), 'az': round(az, 1), 'el': round(el, 1), 'fits': ok}

def library():
    out = []
    for c in sorted(ROOT.glob('videos/*/assets/models/credits.json')) + sorted(ROOT.glob('videos/*/assets/textures/credits.json')):
        for n, v in json.loads(c.read_text()).items():
            if isinstance(v, dict): out.append({'path': str((c.parent / n).relative_to(ROOT)), 'name': n, 'title': v.get('title') or v.get('name') or (re.search(r'"(.+?)"', v.get('credit', '')) or [0, ''])[1], 'licence': str(v.get('license') or v.get('licence') or ''), 'source': v.get('source', '')})
    return out

def find(card, per):
    lib = library(); todo = [t for t in card['things'] if t.get('what') and not t.get('model')]
    def one(t):
        words = [w for w in re.findall(r'[a-z]{4,}', t['what'].lower())]; have = [m for m in lib if any(w in (m['name'] + ' ' + m['title']).lower() for w in words)][:3]
        try: r = subprocess.run([sys.executable, str(HERE / 'find_models.py'), 'search', t.get('search', t['what'])], capture_output=True, text=True, timeout=50); new = [l for l in (r.stdout or r.stderr).splitlines() if l.strip()][:per]
        except subprocess.TimeoutExpired: new = ['(search took too long, try again)']
        return t['what'], have, new
    with cf.ThreadPoolExecutor(5) as ex:
        for what, have, new in ex.map(one, todo):
            print(f'\n{what}'); [print(f"  have  {m['path']}  ({m['title']})") for m in have]; [print(f'  new   {l}') for l in new]
    if not todo: print('every object has a model')

def check(path, final=False):
    c = load(path); err, warn = [], []; vid = video_of(path)
    full = lambda x: x if isinstance(x, str) else x.get('fact') or x.get('texture') or x.get('model') or ''
    T = template('', '')
    for k, n in NEED.items():
        if k == 'facts' and not c.get('real', True): continue
        have = [x for x in c.get(k, []) if full(x).strip() and x not in T[k]]
        if len(have) < n: (err if k != 'things' or len(have) < 4 else warn).append(f'{k}: {len(have)} filled in, at least {n} wanted')
    if c.get('real', True):
        for f in c.get('facts', []):
            if not str(f.get('source', '')).startswith('http') or '…' in f['source']: err.append(f"fact without a source: {f.get('fact')}")
        if len({re.sub(r'^https?://(www\.)?([^/]+).*', r'\2', f.get('source', '')) for f in c.get('facts', [])}) < 2: warn.append('all facts come from one site: find a second one')
    if any(f.get('sure') is False for f in c.get('facts', [])) and not c.get('unknown'): err.append('unsure facts, but "unknown" does not say what is shown instead')
    if not all(isinstance(x, (int, float)) and x > 0 for x in c.get('size_m', [0])): err.append('size_m: real size in metres missing')
    L = c.get('light', {}); p = L.get('preset')
    if p not in LIGHTS: err.append(f"light.preset must be one of {' '.join(LIGHTS)}")
    if not [s for s in L.get('sources', []) if s not in T['light']['sources']]: err.append('light.sources: nothing in the picture gives the light')
    if None in (c.get('lat'), c.get('lon')) or 'Y' in c.get('when', 'Y'): (err if c.get('real', True) else warn).append('lat, lon and when are needed for the right sun')
    else:
        s = sun(c)
        if p in LIGHTS and p not in s['fits'] and not (c.get('inside') and p == 'room_night' and L.get('dark_room')): err.append(f"light \"{p}\" does not fit: the sun stood at {s['el']}° then; use {' or '.join(s['fits'])}")
    lib = {m['path']: m for m in library()}
    for t in c.get('things', []) + c.get('surfaces', []):
        m = t.get('model') or t.get('texture') or ''
        if not m or m.startswith('code:') or m.startswith('0x'): continue
        q = m if m.startswith('videos/') else str((vid / m).relative_to(ROOT)); q = q.split('#')[0]
        if q not in lib: err.append(f'{m}: not in any credits.json (get it with find_models.py)')
        elif BADLIC.search(lib[q]['licence']): err.append(f"{m}: licence not allowed ({lib[q]['licence']})")
        elif not (ROOT / q).exists(): warn.append(f'{m}: not downloaded here, run find_models.py restore')
    if final and not c.get('approved'): err.append('the user has not approved this place yet ("approved": "date")')
    for e in err: print('MISSING ', e)
    for w in warn: print('BETTER  ', w)
    print(f"{c['name']}: {'ready' if not err else str(len(err)) + ' to fix'}"); return 1 if err else 0

def look(files, clip):
    import numpy as np; from PIL import Image, ImageFilter
    bad = 0
    for f in files:
        im = Image.open(f).convert('RGB').resize((640, 360)); a = np.asarray(im, float); g = a @ [.299, .587, .114]; cell = lambda x: x.reshape(18, 20, 32, 20).transpose(0, 2, 1, 3).reshape(18, 32, -1)
        blur = np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(1)), float); sd = cell(blur).std(2); empty = (sd < 2.2).mean() * 100; black = (g < 12).mean() * 100; white = (g > 246).mean() * 100; lo, hi = np.percentile(g, [3, 97])
        mx, mn = a.max(2), a.min(2); sat = np.where(mx > 25, (mx - mn) / np.maximum(mx, 1), 0).mean(); big = np.bincount(((a // 24).astype(int) @ [121, 11, 1]).ravel()).max() / g.size * 100
        n = []
        if empty > 26: n.append('empty: large areas with nothing on them')
        if big > 30 and black < 35: n.append('one colour fills the picture')
        if hi - lo < 95: n.append('flat light: no real dark or bright')
        if black > 38: n.append('too dark: people on phones see nothing')
        if white > 12: n.append('burnt out')
        if sat > .62: n.append('colours too strong')
        bad += bool(n); print(f"{pathlib.Path(f).name:28s} empty {empty:3.0f}%  one colour {big:3.0f}%  range {hi - lo:3.0f}  black {black:3.0f}%  white {white:3.0f}%  colour {sat:.2f}  {'; '.join(n) or 'good'}")
    if clip:
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', clip, '-vf', 'fps=4,scale=160:90,format=gray', '-t', '12', '-f', 'rawvideo', '-'], capture_output=True).stdout; v = np.frombuffer(r, np.uint8).reshape(-1, 90, 160).astype(float)
        moved = (np.abs(v - np.median(v, 0)).max(0) > 14); share = moved.reshape(6, 15, 8, 20).mean((1, 3)); alive = (share > .02).mean() * 100; print(f"{pathlib.Path(clip).name}: something moves in {alive:.0f}% of the picture  {'good' if alive > 25 else 'frozen: only the actor moves'}  (use a clip with a still camera)"); bad += alive <= 25
    return 1 if bad else 0

def board(path, shots, out):
    from PIL import Image, ImageDraw, ImageFont
    c = load(path); W = 1920; font = lambda s, b=False: ImageFont.truetype(f"/usr/share/fonts/truetype/liberation/LiberationSans-{'Bold' if b else 'Regular'}.ttf", s); I = [Image.open(s).convert('RGB') for s in shots]; n = len(I) - 1; big = I[0].resize((W, W * I[0].height // I[0].width)); sw = W // max(n, 1); small = [i.resize((sw, sw * i.height // i.width)) for i in I[1:]]; sh = max([i.height for i in small] or [0])
    im = Image.new('RGB', (W, 110 + big.height + sh + 1400), '#14181f'); d = ImageDraw.Draw(im); d.text((40, 26), c['name'], font=font(48, True), fill='#f3ead7'); y = 110; im.paste(big, (0, y)); y += big.height
    for k, i in enumerate(small): im.paste(i, (k * sw, y))
    y += sh + 34; s = sun(c) if None not in (c.get('lat'), c.get('lon')) and 'Y' not in c['when'] else None
    def col(x, y, w, head, rows):
        d.text((x, y), head, font=font(27, True), fill='#e0a13c'); y += 42
        for r in rows:
            line = ''
            for word in ('• ' + r).split():
                if d.textlength(line + ' ' + word, font=font(23)) > w: d.text((x, y), line, font=font(23), fill='#e8e4da'); y += 31; line = '   ' + word
                else: line = (line + ' ' + word).strip() if line.strip() else word
            d.text((x, y), line, font=font(23), fill='#e8e4da'); y += 38
        return y + 14
    when = [f"{c['when'].replace('T', ', ')} ({c['zone']})", c['weather'], f"{c['size_m'][0]} × {c['size_m'][1]} × {c['size_m'][2]} m (wide, high, deep)"] + ([f"sun {abs(s['el'])}° {'above' if s['el'] > 0 else 'below'} the horizon"] if s else [])
    cw = 580; a = col(40, y, cw, 'When and how big', [w for w in when if w]); a = col(40, a, cw, 'Light comes from', c['light']['sources']); b = col(670, y, cw, 'What we know' if c['real'] else 'An invented place', [f"{f['fact']}{'' if f.get('sure', True) else ' (not certain)'}" for f in c['facts']] or ['no real room is meant']); b = col(670, b, cw, 'Not known, our choice', c['unknown']); e = col(1300, y, cw, 'Wear and dirt', c['wear']); e = col(1300, e, cw, 'What moves', c['life']); e = col(1300, e, cw, 'What people touch', c['contact'])
    im.crop((0, 0, W, max(a, b, e) + 10)).save(out, quality=90); print('wrote', out)

if __name__ == '__main__':
    P = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); S = P.add_subparsers(dest='cmd', required=True)
    q = S.add_parser('new'); q.add_argument('video'); q.add_argument('id'); q.add_argument('name')
    q = S.add_parser('sun'); q.add_argument('card'); q = S.add_parser('find'); q.add_argument('card'); q.add_argument('--per', type=int, default=3); q = S.add_parser('library'); q.add_argument('words', nargs='*')
    q = S.add_parser('check'); q.add_argument('card'); q.add_argument('--final', action='store_true'); q = S.add_parser('look'); q.add_argument('files', nargs='*'); q.add_argument('--clip')
    q = S.add_parser('board'); q.add_argument('card'); q.add_argument('--shots', nargs='+', required=True); q.add_argument('-o', '--out', required=True); a = P.parse_args()
    if a.cmd == 'new':
        p = pathlib.Path(a.video) / 'places' / f'{a.id}.json'; p.parent.mkdir(parents=True, exist_ok=True)
        if p.exists(): sys.exit(f'{p} exists already')
        p.write_text(json.dumps(template(a.id, a.name), indent=1, ensure_ascii=False) + '\n'); print('wrote', p)
    elif a.cmd == 'sun': print(json.dumps(sun(load(a.card))))
    elif a.cmd == 'find': find(load(a.card), a.per)
    elif a.cmd == 'library': [print(f"{m['path']}  {m['title']}  [{m['licence']}]") for m in library() if all(w.lower() in (m['name'] + m['title']).lower() for w in a.words)]
    elif a.cmd == 'check': sys.exit(check(a.card, a.final))
    elif a.cmd == 'look': sys.exit(look(a.files, a.clip))
    elif a.cmd == 'board': board(a.card, a.shots, a.out)
