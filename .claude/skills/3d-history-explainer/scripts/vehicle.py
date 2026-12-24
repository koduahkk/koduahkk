#!/usr/bin/env python3
"""Decide which car, bicycle, train, plane or ship a scene really had, and check it before it is filmed. Process: references/vehicles.md

  vehicle.py list [--country GB] [--year 1943] [--kind plane]      the vehicles in the kit that fit
  vehicle.py new  videos/<slug> <id> "<what it was>" --vehicle van --country GB --year 1943 [--invented]
                                                       an empty card  videos/<slug>/vehicles/<id>.json
  vehicle.py models "Fordson van"                      looks for a better model (free licences only)
  vehicle.py check <card> [--final]                    wrong year, country, side of the road, speed, stand-ins, markings, facts without source; --final also wants approval
  vehicle.py board <card> --shots big.jpg a.jpg b.jpg -o board.jpg        the approval sheet
"""
import argparse, json, pathlib, subprocess, sys
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE)); load = lambda p: json.loads(pathlib.Path(p).read_text())
KIT = load(HERE.parent / 'engine/assets/vehicles/vehicles.json'); CRED = load(HERE.parent / 'engine/assets/vehicles/credits.json')
LEFT = 'GB IE IN PK AU NZ JP ZA KE HK SG MY TH CY MT JM'.split()          # drive on the left, driver on the right
SWAP = {'SE': 1967, 'IS': 1968, 'AT': 1938, 'CZ': 1939, 'HU': 1941, 'NG': 1972, 'GH': 1974, 'PT': 1928, 'MM': 1970, 'CN': 1946}   # drove on the left before
left = lambda c, y: c in LEFT or y < SWAP.get(c, 0)
fits = lambda v, c=None, y=None: (not c or '*' in v['where'] or c in v['where']) and (not y or v['years'][0] <= y <= v['years'][1])

def new(a):
    f = pathlib.Path(a.video) / 'vehicles' / f'{a.id}.json'; f.parent.mkdir(parents=True, exist_ok=True)
    if f.exists(): sys.exit(f'{f} exists already')
    v = KIT[a.vehicle]; c = {'id': a.id, 'name': a.name, 'real': not a.invented, 'vehicle': a.vehicle, 'stand_in': '', 'country': a.country, 'year': a.year, 'opts': {'mirror': True} if v['kind'] == 'road' and left(a.country, a.year) else {}, 'speed_kmh': round(v['kmh'] * .7), 'markings': '',
        'facts': [{'fact': t, 'source': s, 'sure': sure} for t, s, sure in v['facts']], 'unknown': [], 'avoid': list(v['avoid']), 'approved': False}
    f.write_text(json.dumps(c, indent=1, ensure_ascii=False) + '\n'); print(f"wrote {f}\nopts: anything vehicles.get takes (paint, tint, dirt, mirror). markings: what is painted on it, or 'none'.\nstand_in: when the real type was another one, say how it differs; the film must not claim it is the real one.")

def check(path, final):
    c = load(path); err, warn = [], []; v = KIT.get(c['vehicle'])
    if not v: sys.exit(f"no vehicle {c['vehicle']}: {' '.join(KIT)}")
    y, w, o = c['year'], c['country'], c.get('opts', {}); same = [k for k, q in KIT.items() if q['kind'] == v['kind'] and fits(q, w, y)]
    if not v['years'][0] <= y <= v['years'][1]: err.append(f"{v['name']}: seen from {v['years'][0]} to {v['years'][1]}, the scene plays in {y}; fits: {', '.join(same) or 'nothing yet, look for a model'}")
    if '*' not in v['where'] and w not in v['where'] and 'SEA' not in v['where']: (warn if c.get('stand_in') else err).append(f"{v['name']}: not usual in {w} ({', '.join(v['where'])}); fits: {', '.join(same) or 'nothing yet'}, or say in stand_in why it was there")
    if 'SEA' in v['where'] and w not in v['where'] and not c.get('stand_in'): err.append(f"{v['name']} under the flag of {w}? Its own: {', '.join(v['where'])}. If it only stands for another type, say so in stand_in")
    if v['kind'] == 'road':
        if left(w, y) and not o.get('mirror'): err.append(f'{w} in {y} drives on the left: opts.mirror true puts the wheel on the right')
        if not left(w, y) and o.get('mirror'): err.append(f'{w} in {y} drives on the right: no mirror')
        if o.get('mirror') and c.get('markings', '').lower() not in ('', 'none'): warn.append('mirrored: letters and signs on it are the wrong way round; put them on again as planes')
    if c['speed_kmh'] > v['kmh'] * 1.1: err.append(f"{c['speed_kmh']} km/h: this one managed about {v['kmh']}")
    if not c.get('markings'): err.append("markings: what is painted on it? 'none' is an answer, an unknown unit sign is not")
    if c['real']:
        n = [f for f in c['facts'] if str(f.get('source', '')).startswith('http')]
        if len(n) < 2: err.append(f'{len(n)} facts with a source, at least 2 wanted: which type it was, colour, who drove it')
        if not c.get('stand_in') and not any(f.get('that_one') for f in c['facts']): err.append('is this the type that was really there? Mark that fact with "that_one": true, or fill in stand_in')
    for f in c['facts']:
        if f.get('sure', True) and not str(f.get('source', '')).startswith('http'): err.append(f"fact without a source: {f['fact']}")
    if any(f.get('sure') is False for f in c['facts']) and not c['unknown']: warn.append('unsure facts, but "unknown" does not say what is not known')
    if c.get('stand_in'): warn.append(f"stand-in ({c['stand_in']}): the narration must not name it as the real one")
    if v['file'] not in CRED: err.append(f"no credit for {v['file']} in credits.json")
    if final and not c.get('approved'): err.append('the user has not approved this vehicle yet ("approved": "date")')
    [print('WRONG   ', e) for e in err]; [print('BETTER  ', e) for e in warn]; print(f"{c['name']} ({v['name']}), {w} {y}: {'ready' if not err else str(len(err)) + ' to fix'}"); return 1 if err else 0

def board(path, shots, out):
    import building, tempfile
    c = load(path); v = KIT[c['vehicle']]; c = {**c, 'style': c['vehicle'], 'changed_since': [], 'horizon': 1, 'facts': [{'fact': f"{v['name']}, {v['size']} m long, {c['speed_kmh']} km/h, markings: {c['markings']}", 'sure': True}] + ([{'fact': 'Stand-in: ' + c['stand_in'], 'sure': True}] if c.get('stand_in') else []) + c['facts']}
    with tempfile.NamedTemporaryFile('w', suffix='.json') as f: json.dump(c, f); f.flush(); building.STY = {k: {**q, 'facts': []} for k, q in KIT.items()}; building.board(f.name, shots, out)

if __name__ == '__main__':
    P = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); S = P.add_subparsers(dest='cmd', required=True)
    q = S.add_parser('list'); q.add_argument('--country'); q.add_argument('--year', type=int); q.add_argument('--kind')
    q = S.add_parser('new'); [q.add_argument(x) for x in ('video', 'id', 'name')]; q.add_argument('--vehicle', required=True, choices=list(KIT)); q.add_argument('--country', required=True); q.add_argument('--year', type=int, required=True); q.add_argument('--invented', action='store_true')
    q = S.add_parser('models'); q.add_argument('name'); q = S.add_parser('check'); q.add_argument('card'); q.add_argument('--final', action='store_true'); q = S.add_parser('board'); q.add_argument('card'); q.add_argument('--shots', nargs='+', required=True); q.add_argument('-o', '--out', required=True); a = P.parse_args()
    if a.cmd == 'list': [print(f"{k:13s} {v['name']}  ({v['kind']}, {v['size']} m, {v['years'][0]} to {v['years'][1]}, {', '.join(v['where'])}, up to {v['kmh']} km/h)") for k, v in KIT.items() if fits(v, a.country, a.year) and a.kind in (None, v['kind'])] or print('nothing yet: vehicle.py models "<name>"')
    elif a.cmd == 'new': new(a)
    elif a.cmd == 'models': sys.exit(subprocess.run([sys.executable, str(HERE / 'find_models.py'), 'search', a.name]).returncode)
    elif a.cmd == 'check': sys.exit(check(a.card, a.final))
    else: board(a.card, a.shots, a.out)
