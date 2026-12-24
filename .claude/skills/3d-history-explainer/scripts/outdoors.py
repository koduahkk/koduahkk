#!/usr/bin/env python3
"""Decide what the land, the plants, the sky and the weather of a scene were like, and check it before it is filmed. Process: references/outdoors.md

  outdoors.py styles [--country GB]                     the landscapes in the kit that fit
  outdoors.py new  videos/<slug> <id> "<place>" --style english_country --utc 1943-05-04T04:50 --lat 51.7 --lon 0.6 [--invented]
                                                        an empty card  videos/<slug>/outdoors/<id>.json, with the sun already worked out
  outdoors.py sun  1943-05-04T04:50 51.7 0.6            where the sun stands and which sky fits
  outdoors.py check <card> [--final]                    wrong country, month, sun, snow, trees, roads; facts without source; --final also wants the user's approval
  outdoors.py board <card> --shots big.jpg a.jpg b.jpg -o board.jpg        the approval sheet
"""
import argparse, json, math, pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE)); import building
LAND = json.loads((HERE.parent / 'engine/assets/nature/landscapes.json').read_text()); load = lambda p: json.loads(pathlib.Path(p).read_text())
SKIES = {'day': (14, 90), 'summer': (14, 90), 'haze': (14, 90), 'overcast': (0, 90), 'storm': (0, 90), 'golden': (3, 20), 'dawn': (-3, 14), 'dusk': (-7, 6), 'moon': (-90, -6)}   # how high the sun may stand

def sun(utc, lat, lon):
    import datetime as dt
    D = math.pi / 180; d = (dt.datetime.fromisoformat(utc).replace(tzinfo=dt.timezone.utc).timestamp()) / 86400 - 10957.5
    g = (357.529 + .98560028 * d) * D; L = (280.459 + .98564736 * d + 1.915 * math.sin(g) + .02 * math.sin(2 * g)) * D; e = 23.439 * D; ra = math.atan2(math.cos(e) * math.sin(L), math.cos(L)); de = math.asin(math.sin(e) * math.sin(L)); H = (280.46062 + 360.98564737 * d + lon) * D - ra; la = lat * D
    return round(math.degrees(math.atan2(-math.sin(H), math.tan(de) * math.cos(la) - math.sin(la) * math.cos(H))) % 360, 1), round(math.degrees(math.asin(math.sin(la) * math.sin(de) + math.cos(la) * math.cos(de) * math.cos(H))), 1)
def fits(az, el): return [k for k, (a, b) in SKIES.items() if a <= el <= b and not (k == 'dawn' and az > 180) and not (k == 'dusk' and az < 180)]

def new(a):
    f = pathlib.Path(a.video) / 'outdoors' / f'{a.id}.json'; f.parent.mkdir(parents=True, exist_ok=True)
    if f.exists(): sys.exit(f'{f} exists already')
    s = LAND[a.style]; az, el = sun(a.utc, a.lat, a.lon); c = {'id': a.id, 'name': a.name, 'real': not a.invented, 'style': a.style, 'country': a.country or s['where'][0], 'utc': a.utc, 'year': int(a.utc[:4]), 'lat': a.lat, 'lon': a.lon, 'sun': {'az': az, 'el': el}, 'sky': (fits(az, el) + ['?'])[0],
        'weather': '', 'weather_source': '', 'horizon': '', 'opts': {}, 'facts': [], 'changed_since': [], 'unknown': [], 'avoid': s['avoid'], 'approved': False}
    f.write_text(json.dumps(c, indent=1, ensure_ascii=False) + '\n'); print(f'wrote {f}\nsun: {az} degrees from north, {el} high; skies that fit: {", ".join(fits(az, el))}\nhorizon: what is seen in the distance. opts: anything outdoors.make takes (road, snow, mist, trees …)')

def check(path, final):
    c = load(path); err, warn = [], []; s = LAND.get(c['style'])
    if not s: sys.exit(f"no landscape {c['style']}: {' '.join(LAND)}")
    o = c.get('opts', {}); month = int(c['utc'][5:7]); y = c['year']; az, el = sun(c['utc'], c['lat'], c['lon']); south = c['lat'] < 0
    if c['country'] not in s['where']: err.append(f"{s['name']} belongs to {', '.join(s['where'])}, the scene plays in {c['country']}; fits: {', '.join(k for k, v in LAND.items() if c['country'] in v['where']) or 'nothing yet, write a new landscape'}")
    if abs(c['sun']['az'] - az) % 360 > 3 or abs(c['sun']['el'] - el) > 1.5: err.append(f'sun: at that hour it stands at {az}, {el}, the card says {c["sun"]["az"]}, {c["sun"]["el"]}')
    if c['sky'] not in SKIES: err.append(f"no sky '{c['sky']}': {' '.join(SKIES)}")
    elif c['sky'] not in fits(az, el): err.append(f"sky '{c['sky']}': the sun stands {el} degrees high then; fits: {', '.join(fits(az, el)) or 'overcast'}")
    if c['sky'] == 'moon' and not any('moon' in f['fact'].lower() for f in c['facts']): err.append('a moonlit night: which phase had the moon that night? Look it up and add the fact')
    if south and not s.get('tropic'): err.append('south of the equator the seasons are turned round: give outdoors.make the month plus six and say so on the card')
    if o.get('snow') and (abs(c['lat']) < 38 or 4 < month < 11) and not any('snow' in f['fact'].lower() for f in c['facts']): err.append(f'snow in month {month} at {c["lat"]} degrees: a fact with a source, or no snow')
    own = {k for k, *_ in s.get('wood', []) + s.get('under', [])}; asked = {t[0] for t in o.get('trees', [])} | {t[0] for t in o.get('wood', [])}
    for t in sorted(asked - own): warn.append(f"{t}: does not belong to this landscape by itself; a fact that it grew there?")
    for t, last in s.get('until', {}).items():
        if t in asked and y > last: err.append(f'{t}: gone from this landscape by about {last}')
    for r in o.get('roads', []) + ([o['road']] if o.get('road') else []):
        if r.get('kind') == 'tarmac' and y < 1905: err.append(f'a tarmac road in {y}')
        if r.get('poles') and not 1850 <= y <= 1985: err.append(f'telegraph poles along the road in {y}')
        if (r.get('fence') or {}).get('kind') == 'wire' and y < 1870: err.append(f'a wire fence in {y}')
    if c['real']:
        if len(c['facts']) < 3: err.append(f"facts: {len(c['facts'])}, at least 3 wanted (ground, plants, what the land looked like that year)")
        if not c['weather_source']: warn.append('weather of that day: look for a source, else say "weather not known" under unknown')
        if not c['changed_since']: warn.append('changed_since: what was planted, built or drained after that year?')
    if not c['horizon']: err.append('horizon: what stands in the distance? An empty horizon looks like a model on a table')
    for f in c['facts']:
        if f.get('sure', True) and not str(f.get('source', '')).startswith('http'): err.append(f"fact without a source: {f['fact']}")
    if any(f.get('sure') is False for f in c['facts']) and not c['unknown']: err.append('unsure facts, but "unknown" does not say what is shown instead')
    if final and not c.get('approved'): err.append('the user has not approved this landscape yet ("approved": "date")')
    [print('WRONG   ', e) for e in err]; [print('BETTER  ', e) for e in warn]; print(f"{c['name']}, month {month} of {y}, sun {az}/{el}: {'ready' if not err else str(len(err)) + ' to fix'}"); return 1 if err else 0

if __name__ == '__main__':
    P = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); S = P.add_subparsers(dest='cmd', required=True)
    q = S.add_parser('styles'); q.add_argument('--country'); q = S.add_parser('new'); [q.add_argument(x) for x in ('video', 'id', 'name')]; q.add_argument('--style', required=True, choices=list(LAND)); q.add_argument('--utc', required=True); q.add_argument('--lat', type=float, required=True); q.add_argument('--lon', type=float, required=True); q.add_argument('--country'); q.add_argument('--invented', action='store_true')
    q = S.add_parser('sun'); q.add_argument('utc'); q.add_argument('lat', type=float); q.add_argument('lon', type=float); q = S.add_parser('check'); q.add_argument('card'); q.add_argument('--final', action='store_true'); q = S.add_parser('board'); q.add_argument('card'); q.add_argument('--shots', nargs='+', required=True); q.add_argument('-o', '--out', required=True); a = P.parse_args()
    if a.cmd == 'styles': [print(f"{k:16s} {s['name']}  ({', '.join(s['where'])})") for k, s in LAND.items() if not a.country or a.country in s['where']] or print('nothing yet: write a new landscape (references/outdoors.md)')
    elif a.cmd == 'new': new(a)
    elif a.cmd == 'sun': az, el = sun(a.utc, a.lat, a.lon); print(f'{az} degrees from north (90 = east), {el} high; skies that fit: {", ".join(fits(az, el))}')
    elif a.cmd == 'check': sys.exit(check(a.card, a.final))
    elif a.cmd == 'board': building.STY = LAND; building.board(a.card, a.shots, a.out)
