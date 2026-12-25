#!/usr/bin/env python3
"""Music written for the picture: it knows the shots, the tension, the silences and when the voice speaks. Guide: references/music.md

  score.py new plan.json -o score.json      the music plan: where music plays, why, which colour; themes to be filled in
  score.py styles                            the colours of music, and the feelings they carry
  score.py check score.json                  what is wrong: hits beside the cut, too much music, a theme heard once, music against the voice
  score.py make score.json [-o out/music.wav] [--video rough.mp4 -v out/scored.mp4] [--only 2]
  score.py sheet score.json                  out/score.jpg: shots, tension, loudness, themes and hits on one line
  score.py themes score.json                 out/themes.wav: every theme alone, in all the moods of the film
Played by a recorded orchestra (orchestra.py kit once per session).
"""
import argparse, json, os, re, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import orchestra as O
SR = O.SR; KEYS = {k: i for i, k in enumerate("C C# D Eb E F F# G Ab A Bb B".split())}
MODES = {"minor": [0, 2, 3, 5, 7, 8, 10], "dark": [0, 1, 3, 5, 7, 8, 10], "dorian": [0, 2, 3, 5, 7, 9, 10], "major": [0, 2, 4, 5, 7, 9, 11], "bright": [0, 2, 4, 6, 7, 9, 11], "folk": [0, 2, 4, 5, 7, 9, 10]}
# chords: number = step of the scale, + = with the leading note (the strong way home), s = open, without the third
# layers: (what, from which tension on)
STYLES = {
    "dread": dict(bpm=60, mode="dark", loop="1 1 2 1 1 6 2 1", every=1, lead="bassoon", layers=[("low", 0), ("tolls", 1), ("cluster", 3), ("heart", 5), ("highline", 6), ("brass", 7)], says="something is wrong, and it is near"),
    "lonely": dict(bpm=64, mode="minor", loop="1 6 3 7 1 4 6 5s", every=1, lead="oboe", layers=[("thin", 0), ("drops", 0), ("bed", 4)], says="one person, too much space"),
    "pulse": dict(bpm=100, mode="minor", loop="1 1 6 7 1 4 6 5+", every=1, lead="horn", layers=[("run", 0), ("steps", 2), ("trem", 4), ("answer", 5), ("kettle", 6), ("brass", 7), ("taps", 8), ("highline", 9)], says="time is running"),
    "chase": dict(bpm=134, mode="minor", loop="1 1 6 6 4 4 5+ 5+", every=1, lead="trumpet", layers=[("fast", 0), ("steps", 0), ("answer", 3), ("kettle", 4), ("stabs", 5), ("brass", 7), ("snare", 7)], says="run"),
    "puzzle": dict(bpm=92, mode="dorian", loop="1 4 1 7 1 3 4 5s", every=1, lead="clarinet", layers=[("pluck", 0), ("ticks", 2), ("thin", 3), ("drops", 5), ("trem", 7)], says="how does this fit together?"),
    "wry": dict(bpm=108, mode="folk", loop="1 4 1 5 6 2 5 1", every=1, lead="bassoon", layers=[("oompah", 0), ("wink", 2), ("ticks", 5)], says="the joke is on somebody"),
    "wonder": dict(bpm=72, mode="bright", loop="1 2 1 6 4 2 3 1", every=1, lead="horn", layers=[("bed", 0), ("harp", 0), ("sparks", 2), ("deep", 4), ("highline", 7)], says="look how large it is"),
    "sorrow": dict(bpm=56, mode="minor", loop="1 6 4 5+ 1 3 6 5s", every=1, lead="violin", layers=[("bed", 0), ("hands", 0), ("deep", 5)], says="somebody is lost"),
    "warm": dict(bpm=76, mode="major", loop="1 6 4 5 1 3 4 1", every=1, lead="clarinet", layers=[("bed", 0), ("hands", 0), ("deep", 5)], says="here one can breathe"),
    "hope": dict(bpm=84, mode="major", loop="1 5 6 4 1 3 4 5", every=1, lead="horn", layers=[("bed", 0), ("harp", 0), ("deep", 3), ("run", 5), ("brass", 7)], says="it may still end well"),
    "triumph": dict(bpm=104, mode="major", loop="1 4 1 5 6 4 5 1", every=1, lead="trumpet", layers=[("bed", 0), ("steps", 0), ("snare", 2), ("brass", 3), ("kettle", 5), ("sparks", 7)], says="they did it"),
    "march": dict(bpm=112, mode="minor", loop="1 1 7 1 6 7 1 5+", every=1, lead="horn", layers=[("snare", 0), ("steps", 0), ("kettle", 3), ("bed", 4), ("brass", 6)], says="orders are being followed")}
FEEL = {"dread": "dread", "loneliness": "lonely", "tension": "pulse", "curiosity": "puzzle", "amusement": "wry", "wonder": "wonder", "sadness": "sorrow", "calm": "warm", "trust": "warm", "hope": "hope", "relief": "hope", "shock": "dread"}


# ---------------------------------------------------------------- the film
def film(path):
    """shots with at/dur/feel/tension/quiet/hit, and when the voice speaks. From a directing plan, or a list that already has the times"""
    d = json.load(open(path)); d["dir"] = os.path.dirname(os.path.abspath(path)); vo = []
    if "at" not in d["shots"][0]:
        import direct; d = direct.load(path); vo, _ = direct.times(d); tempo = direct.TEMPO
    for i, s in enumerate(d["shots"], 1): s.setdefault("id", i); s.setdefault("tension", 3)
    end = d["shots"][-1]["at"] + d["shots"][-1]["dur"]; v = np.zeros(int((end + 1) * SR), np.float32)
    if d.get("voice"): vo, tempo = [(os.path.join(d["dir"], d["voice"]), 0.0)], 1.0
    for p, t in vo:
        x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-af", f"atempo={tempo}", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32); i = int(t * SR); n = min(len(x), len(v) - i); v[i:i + n] += x[:n]
    if v.any(): v *= 10 ** ((-16 - lufs(np.stack([v, v], 1))) / 20)      # as loud as in the finished film
    k = SR // 100; e = np.sqrt((v[: len(v) // k * k].reshape(-1, k) ** 2).mean(1)); on = (e > 0.06 * (np.percentile(e, 95) + 1e-9)) & (e > 1e-4)
    on = np.convolve(on, np.ones(25), "same") > 0; d["voice_wave"], d["talk"], d["end"] = v, on, end; return d      # talk: 100 a second, short breaths closed
def talking(F, a, b): x = F["talk"][int(a * 100):max(int(a * 100) + 1, int(b * 100))]; return float(x.mean()) if len(x) else 0.0


# ---------------------------------------------------------------- the plan of the music
def new(plan, dst):
    F = film(plan); cues = []; S = F["shots"]
    for s in S:
        st = FEEL.get(s.get("feel"), "pulse"); st = "chase" if st == "pulse" and s["tension"] >= 9 else st
        if s.get("quiet"): cues.append(None); continue
        if cues and cues[-1] and (cues[-1]["style"] == st or (s.get("part") == cues[-1]["_p"] and s["dur"] < 6 and st not in ("sorrow", "wry", "lonely"))): cues[-1]["to"] = s["id"]
        else: cues.append({"from": s["id"], "to": s["id"], "style": st, "why": "", "theme": None, "end": "", "_p": s.get("part")})
    C = [c for c in cues if c]; [c.pop("_p") for c in C]
    json.dump({"plan": os.path.relpath(plan, os.path.dirname(os.path.abspath(dst))), "key": "D", "seed": 1, "themes": {"main": {"stands_for": "", "notes": ""}}, "cues": C}, open(dst, "w"), indent=1); print(f"wrote {dst}: {len(C)} pieces of music for {len(S)} shots. Now fill in: themes, why, where a theme plays, how each piece ends")


def degree(tok):
    m = re.fullmatch(r"(-|[b#]?[1-7])([',]*)(?::([\d.]+))?", tok)
    if not m: sys.exit(f"score: \"{tok}\" is no note. Write a step of the scale 1-7, b or # before it, ' higher or , lower after it, :beats  (5,:1.5)  or -:1 for a rest")
    s, o, b = m[1], m[2], float(m[3] or 1); a = {"b": -1, "#": 1}.get(s[0], 0); return (None if s == "-" else int(s[-1]) - 1, a, o.count("'") - o.count(","), b)
def theme(t): return [degree(x) for x in t["notes"].replace("|", " ").split()]
def pitch(deg, alt, octv, key, mode, chord=None):
    o, k = divmod(deg, 7); p = MODES[mode][k] + 12 * (o + octv) + alt
    if chord and chord["lead"] and k == 6 and MODES[mode][6] == 10: p += 1
    return key + p


# ---------------------------------------------------------------- time: the beat meets the cut
def beats(a, b, bpm, must, may=(), metre=4, free=0.12):
    """beats from a to b that fall on every blow (must) and on as many cuts (may) as one steady tempo can reach. -> [(time, place in the bar)], [(from, to, bpm)]"""
    ok = lambda m: a + 1.2 < m < b - 1.2; must = sorted(m for m in set(must) if ok(m)); may = [m for m in sorted(set(may)) if ok(m) and all(abs(m - q) > 0.5 for q in must)]; best = None
    def fit(Q, r0):
        out, c = [], 0
        for u, v in zip(Q, Q[1:]):
            L = v - u; z = min(((abs(np.log(n / L * 60 / r0)) * 3 + (0 if n % metre == 0 else 0.05 if n % 2 == 0 else 0.1), n) for n in range(max(1, int(L * r0 / 60 * 0.8)), int(L * r0 / 60 * 1.25) + 2))); c += z[0] * min(1, L / 4) + max(0, abs(np.log(z[1] / L * 60 / r0)) - 0.05) * 4; out.append((u, v, z[1]))
        return c, out
    for r0 in bpm * np.linspace(1 - free, 1 + free, 13):
        Q = [a] + must + [b]; c, o = fit(Q, r0); c += abs(np.log(r0 / bpm)) * 0.6
        for m in may:                                    # a cut is met when it costs little
            c2, o2 = fit(sorted(Q + [m]), r0); c2 += abs(np.log(r0 / bpm)) * 0.6 - 0.09
            if c2 < c + 1e-9: Q, c, o = sorted(Q + [m]), c2, o2
        if best is None or c < best[0]: best = (c, o)
    out, tm = [], []
    for u, v, n in best[1]: tm.append((u, v, n / (v - u) * 60)); out += [(u + (v - u) * i / n, i % metre) for i in range(n)]
    return out, tm


def compose(M, F, only=None):
    """-> notes [(time, instrument, midi or drum, length, loudness, curve, attack, release)], and what happened"""
    S = F["shots"]; by = {s["id"]: s for s in S}; order = [s["id"] for s in S]; N, info = [], []; rg = np.random.default_rng(M.get("seed", 1)); key0 = KEYS[M["key"]] + 48; TH = {k: theme(t) for k, t in M["themes"].items() if t.get("notes")}
    for ci, c in enumerate(M["cues"]):
        if only and ci + 1 not in only: continue
        for k in ("from", "to"):
            if c[k] not in by: sys.exit(f"score: piece {ci + 1}: there is no shot {c[k]}")
        if c["style"] not in STYLES: sys.exit(f"score: piece {ci + 1}: style \"{c['style']}\": one of {' '.join(STYLES)}")
        first = len(N); X = STYLES[c["style"]]; mode = c.get("mode", X["mode"]); key = key0 + c.get("up", 0); I = [s for s in S if order.index(c["from"]) <= order.index(s["id"]) <= order.index(c["to"])]; a = I[0]["at"] + c.get("late", 0); last = I[-1]; b = last["at"] + last["dur"] - c.get("early", 0); nxt = S[order.index(last["id"]) + 1] if last is not S[-1] else None
        end = c.get("end") or ("cut" if nxt and nxt.get("quiet") else "home" if nxt is None else "hang")
        must = [s["at"] for s in I[1:] if s.get("hit") or s["id"] in c.get("meet", [])]; may = [s["at"] for p, s in zip(I, I[1:]) if abs(s["tension"] - p["tension"]) >= 1 or s.get("part") != p.get("part") or s.get("feel") != p.get("feel")]
        B, tm = beats(a, b, c.get("bpm", X["bpm"]), must, may, free=0.0 if "bpm" in c else 0.12); bt = [t for t, _ in B] + [b]
        T = np.array([a] + sum([[s["at"] + (0.05 if k else 0), s["at"] + s["dur"] - 0.05] for k, s in enumerate(I)], []) + [b]); Y = np.array([I[0]["tension"]] + sum([[s["tension"]] * 2 for s in I], []) + [last["tension"]], float); ten = lambda t: float(np.interp(t, T, Y))
        level = lambda t: (0.2 + 0.06 * ten(t)) * c.get("loud", 1) * (1 - 0.12 * talking(F, t - 0.1, t + 0.5))
        bars = []
        for i, (t, k) in enumerate(B):
            if k == 0: bars.append({"i": i, "n": 0})
            bars[-1]["n"] += 1
        for q in bars: q["a"], q["b"] = bt[q["i"]], bt[q["i"] + q["n"]]; q["t"] = bt[q["i"]: q["i"] + q["n"] + 1]; q["ten"] = ten((q["a"] + q["b"]) / 2)
        beat = lambda x: float(np.interp(x, np.arange(len(bt)), bt))
        # ---- where the theme sounds
        mel = []; said = []
        for r in (c["theme"] if isinstance(c.get("theme"), list) else [c["theme"]] if c.get("theme") else []):
            r = {"name": r} if isinstance(r, str) else r
            if r["name"] not in TH: sys.exit(f"score: piece {ci + 1}: no theme \"{r['name']}\" ({' '.join(TH) or 'none written yet'})")
            u = r.get("notes"); th = TH[r["name"]][slice(*u) if isinstance(u, list) else slice(u)]; sp = r.get("slow", 1); Ln = sum(n[3] for n in th) * sp; st = [q["i"] for q in bars]
            if "at" in r: w = [min(st, key=lambda i: abs(bt[i] - by[r["at"]]["at"]))]
            else: w = sorted(st, key=lambda i: talking(F, bt[i], beat(min(i + Ln, len(B)))) + (3 if i + Ln > len(B) + 0.01 else 0) + 0.01 * i)
            i0 = w[0]; x = i0
            for d, al, oc, ln in th:
                if d is not None and x < len(B) - 0.2: mel.append(dict(x=x, n=min(ln * sp, len(B) - x), d=d, al=al, oc=oc + r.get("octave", 0), lead=r.get("lead", c.get("lead", X["lead"])), loud=r.get("loud", 1)))
                x += ln * sp
            said.append(dict(name=r["name"], a=bt[i0], b=beat(min(i0 + Ln, len(B))), whole=i0 + Ln <= len(B) + 0.01))
        # ---- harmony: the style's own way of going, bent so that the theme fits
        loop = X["loop"].split(); pool = list(dict.fromkeys(loop)); num = lambda s: int(s[0]) - 1; has = lambda s: {(num(s) + k) % 7 for k in ((0, 4) if s.endswith("s") else (0, 2, 4))}; prev = None; hold = None
        for bi, q in enumerate(bars):
            sec = bi // len(loop); lp = loop if sec % 2 == 0 else loop[4:] + loop[:4]; want = lp[bi // X["every"] % len(loop)]; m = [n for n in mel if q["i"] <= n["x"] < q["i"] + q["n"]]
            def cost(s): return sum(n["n"] * (1.6 if n["x"] % 1 == 0 else 0.6) for n in m if n["d"] % 7 not in has(s) or n["al"]) + (0 if s == want else 0.7) + (0.5 if prev and s == prev and not X["every"] > 1 and s != "1" else 0)
            ch = min(pool, key=cost) if m else want
            if bi == len(bars) - 1: ch = {"home": "1", "hang": "5s", "cut": want}.get(end, want)
            if bi == len(bars) - 2 and end == "home" and len(bars) > 2 and not m: ch = "5+" if MODES[mode][6] == 10 else "5"
            q["ch"] = {"s": ch, "root": num(ch), "tones": sorted(has(ch), key=lambda d: (d - num(ch)) % 7), "lead": ch.endswith("+")}; prev = ch
        P = lambda d, q, o=0: pitch(d, 0, o, key, mode, q["ch"]); pcs = lambda q: [P(d, q) % 12 for d in q["ch"]["tones"]]
        near = lambda pc, target: target + ((pc - target + 6) % 12) - 6
        def put(t, inst, m, d, dyn, curve=None, at=None, rel=None, hum=0.007): N.append((max(0, t + (rg.normal(0, hum) if hum else 0)), inst, m, d, float(np.clip(dyn * rg.normal(1, 0.04), 0.03, 1.05)), curve, at, rel))
        def held(inst, line, g=1.0, at=None, longest=9.0):
            """a voice that keeps its note while it can: [(a, b, midi)]"""
            j = []
            for u, v, m in line:
                if j and j[-1][2] == m and abs(j[-1][1] - u) < 0.02 and v - j[-1][0] < longest: j[-1][1] = v
                else: j.append([u, v, m])
            for k, (u, v, m) in enumerate(j): d0 = max(0.05, level(u + 0.1)); cv = [(z, level(u + (v - u) * z) / d0 * (1 if 0 < z < 1 else 0.86)) for z in (0, 0.2, 0.4, 0.6, 0.8, 1)]; stop = end == "cut" and v > b - 0.05; put(u - 0.05, inst, m, v - u + (0 if stop else 0.06), d0 * g, cv, at, 0.07 if stop else 0.45, 0.012)
        on = lambda q, w: q["ten"] >= w
        def voices(tg, qs, top=99):
            """chord notes next to the last ones, each chord tone at least once"""
            out = []; cur = list(tg)
            for q in qs:
                pc = pcs(q); best = None
                for z in range(60):
                    pick = [pc[i % len(pc)] for i in range(len(cur))] if z == 0 else list(rg.choice(pc, len(cur))); 
                    if not set(pc) <= set(pick) and len(cur) >= len(pc): continue
                    v = [near(p, t) for p, t in zip(pick, cur)]; v = [x - 12 if x > top else x for x in v]; co = sum(abs(x - y) for x, y in zip(v, cur)) + 0.35 * sum(abs(x - y) for x, y in zip(v, tg)) + 6 * (len(set(v)) < len(v)) + 5 * sum(y - x < 3 for x, y in zip(v, v[1:])); best = min(best or (9e9,), (co, v))
                cur = best[1]; out.append(cur)
            return out
        lay = dict((w, z) for w, z in X["layers"] if w not in c.get("without", [])); lay.update({w: 0 for w in c.get("with", [])})
        def runs(w): return [q for q in bars if on(q, lay[w])] if w in lay else []
        def cont(w): return [q for q in runs(w)]
        def pads(w, insts, tg, g, at=None, top=99):
            Q = cont(w)
            if Q:
                V = voices(tg, Q, top)
                for k, nm in enumerate(insts): held(nm, [(q["a"], q["b"], v[k]) for q, v in zip(Q, V)], g, at)
        r = key % 12
        pads("bed", ["celli", "violas", "violas", "violins"], [50, 57, 62, 69], 0.82)
        pads("thin", ["violas", "violins"], [64, 74], 0.6); pads("trem", ["violas_trem", "violins_trem"], [57, 64], 0.72)
        if "brass" in lay: pads("brass", ["trombone", "trombone", "horn"], [46, 53, 58], 0.86)
        for q in cont("deep") + ([] if "bed" not in lay else [q for q in cont("bed") if "deep" not in lay]): pass
        if "deep" in lay: held("basses", [(q["a"], q["b"], near(P(q["ch"]["root"], q) % 12, 35)) for q in cont("deep")], 0.85)
        if "low" in lay: held("basses", [(q["a"], q["b"], near(r, 33)) for q in cont("low")], 0.95); held("celli", [(q["a"], q["b"], near(P(q["ch"]["root"], q) % 12, 41)) for q in cont("low")], 0.8)
        if "cluster" in lay:
            Q = cont("cluster"); held("violas_trem", [(q["a"], q["b"], near((r + 7) % 12, 55)) for q in Q], 0.68); held("violins_trem", [(q["a"], q["b"], near((r + 8) % 12, 56)) for i, q in enumerate(Q) if i % 2], 0.6)
        if "highline" in lay: held("violins_trem", [(q["a"], q["b"], near(r, 81)) for q in cont("highline")], 0.55)
        for bi, q in enumerate(bars):
            R = P(q["ch"]["root"], q) % 12; tones = [P(d, q) for d in q["ch"]["tones"]]; ups = sorted({near(x % 12, 60) for x in tones}); L = level(q["a"] + 0.05); half = lambda i: beat(min(q["i"] + i, q["i"] + q["n"])); final = bi == len(bars) - 1 and end == "home"
            rest = {1: lay and list(lay)[1:2], 3: list(lay)[:1] if len(lay) > 2 and "bed" not in lay else []}.get(bi // 8 % 4, []) if q["ten"] < 7 else []      # in a long piece somebody rests for eight bars
            def go(w): return w in lay and on(q, lay[w]) and not final and w not in rest
            if go("tolls") and bi % 2 == 0: put(q["a"], "piano", near(r, 28), 5, L * 0.95); put(q["a"], "piano", near(r, 40), 5, L * 0.7)
            if go("heart"): [put(half(x), "timpani", near(r, 45), 1.5, L * g) for x, g in ((0, 0.62), (0.5, 0.42))] + ([put(half(x), "timpani", near(r, 45), 1.5, L * g) for x, g in ((2, 0.55), (2.5, 0.38))] if q["n"] > 2 else [])
            if go("drops"):
                pat = [(0, 2), (1.5, 1), (2.5, 0)] if bi % 2 == 0 else [(1, 1), (3, 2)]; [put(half(x), "harp" if bi % 4 < 2 else "piano", ups[k % len(ups)] + 12 * (k > 0), 4, L * 0.72) for x, k in pat if x < q["n"]]
            if go("run"):
                pat = [0, 0, 7, 0, 0, 7, 0, 7] if bi % 2 == 0 else [0, 0, 7, 0, 12, 0, 7, 0]; [put(half(x / 2), "celli_short", near(R, 43) + (pat[x % 8] if pat[x % 8] != 7 or not q["ch"]["s"].startswith("x") else 0), 0.3, L * (0.95 if x % 4 == 0 else 0.68)) for x in range(q["n"] * 2)]
            if go("steps"): [put(half(x), "basses_short", near(R, 34), 0.5, L * (1 if x == 0 else 0.75)) for x in range(q["n"]) if x % (1 if q["ten"] >= 7 else 2) == 0]
            if go("fast"):
                [put(half(x / 4), "violas_short", ups[[0, 1, 2, 1][x % 4] % len(ups)], 0.2, L * (0.85 if x % 4 == 0 else 0.55)) for x in range(q["n"] * 4)]; [put(half(x / 2), "celli_short", near(R, 43), 0.3, L * (0.95 if x % 2 == 0 else 0.7)) for x in range(q["n"] * 2)]
            if go("answer"): [put(half(x + 0.5), "violas_short" if X["bpm"] < 120 else "violins_short", u, 0.25, L * 0.62) for x in range(q["n"]) for u in ups[-2:]]
            if go("kettle"): put(q["a"], "timpani", near(R if 38 <= near(R, 45) <= 56 else r, 45), 2, L * 0.95); q["n"] > 3 and bi % 2 and [put(half(x), "timpani", near(r, 45), 1, L * 0.6) for x in (3, 3.5)]
            if go("taps"): [put(half(x / 2), "drums", "tap", 0.4, L * (0.8 if x % 4 == 0 else 0.45)) for x in range(q["n"] * 2)]
            if go("snare"): [put(half(x), "drums", "snare", 0.4, L * g) for x, g in ((0, 0.9), (0.75, 0.4), (1, 0.65), (2, 0.85), (2.5, 0.45), (2.75, 0.5), (3, 0.65), (3.5, 0.5)) if x < q["n"]]
            if go("stabs") and bi % 2 == 0: [put(half(x), nm, u, 0.35, L * 1.05) for x in (0, 1.5) if x < q["n"] for nm, u in (("horn_short", ups[0]), ("trombone_short", near(R, 46)), ("trumpet_short", ups[-1]))]
            if go("pluck"):
                pat = [(0, "basses_pizz", near(R, 38)), (0.5, "violas_pizz", ups[1 % len(ups)]), (1, "violas_pizz", ups[-1]), (2, "celli_pizz", near((R + 7) % 12 if 1 else R, 48)), (2.5, "violas_pizz", ups[-1]), (3.5, "violas_pizz", ups[1 % len(ups)])]; [put(half(x), nm, u, 1.2, L * (0.95 if x == 0 else 0.72)) for x, nm, u in pat if x < q["n"]]
            if go("ticks"): [put(half(x + 0.5), "marimba", ups[(x + bi) % len(ups)] + 12, 0.8, L * 0.55) for x in range(q["n"])]
            if go("oompah"): [put(half(x), "basses_pizz" if x % 2 == 0 else "violas_pizz", u, 0.9, L * (0.95 if x == 0 else 0.7)) for x in range(q["n"]) for u in ([near(R if x % 4 == 0 else (R + 7) % 12, 40)] if x % 2 == 0 else ups[:2])]
            if go("wink") and bi % 4 == 3: [put(half(2 + k / 2), "clarinet_short", near(x % 12, 74), 0.25, L * 0.7) for k, x in enumerate((tones[-1], tones[0], tones[1 % len(tones)])) if 2 + k / 2 < q["n"]]
            if go("harp"):
                A8 = [near(R, 45), near(R, 45) + 7] + ups + [u + 12 for u in ups]; seq = [0, 1, 2, 3, 4, 5, 4, 3]; [put(half(x / 2), "harp", A8[seq[x % 8] % len(A8)], 4, L * (0.8 if x == 0 else 0.6)) for x in range(q["n"] * 2)]
            if go("sparks") and bi % 2 == 0: [put(half(x), "glock", near(t % 12, 86), 3, L * 0.55) for x, t in ((0, tones[-1]), (1.5, tones[0]), (3, tones[1 % len(tones)])) if x < q["n"]]
            if go("hands"): put(q["a"], "piano", near(R, 41), q["b"] - q["a"] + 1, L * 0.68); [put(half(x), "piano", u, 3, L * 0.55) for x, u in zip((1, 1.5, 2, 3), (ups * 2)[:4]) if x < q["n"]]
            if final:
                D = max(3.5, q["b"] - q["a"] + 2.0) if nxt else max(1.5, q["b"] - q["a"] - 1.0); cv = [(0, 1), (0.35, 0.95), (1, 0.15)]; [put(q["a"] - 0.04, nm, u, D, max(L, 0.4), cv, 0.12, 1.2) for nm, u in (("basses", near(r, 34)), ("celli", near(r, 46)), ("violas", near((r + 7) % 12, 57)), ("violins", near(tones[1 % len(tones)] % 12, 66)))]; put(q["a"], "piano", near(r, 34), 6, L); put(q["a"], "harp", near(r, 48), 6, L * 0.8)
        # ---- the theme, sung over it
        n0 = len(N)
        for k, n in enumerate(mel):
            q = next(q for q in reversed(bars) if q["i"] <= n["x"] + 1e-6); m = pitch(n["d"], n["al"], n["oc"] + 1, key, mode, q["ch"]); lo, hi = O.reach(n["lead"]); 
            while m < lo: m += 12
            while m > hi: m -= 12
            t0, t1 = beat(n["x"]), beat(n["x"] + n["n"]); d0 = min(0.95, (level(t0) + 0.13) * n["loud"] * (0.86 if talking(F, t0, t1) > 0.5 else 1)); lg = O.INST[n["lead"]][1] == "long"
            put(t0 - (0.045 if lg else 0), n["lead"], m, t1 - t0 + (0.05 if lg else 1.5), d0, [(0, 0.85), (0.35, 1.08), (1, 0.72)] if lg else None, 0.07 if lg else None, None, 0.005)
            if ten(t0) >= 7 and c.get("double", True): put(t0 - 0.05, "violins" if n["lead"] != "violin" else "celli", m + (12 if m + 12 < 84 and n["lead"] != "violin" else 0), t1 - t0 + 0.05, d0 * 0.85, None, 0.1, None, 0.008)
        leads = (n0, len(N))
        # ---- blows on the cut, and the breath before them
        for s in I:
            if s.get("hit") and c.get("hits", True):
                h = s["at"]; g = 0.62 + 0.035 * s["tension"]; low = near(r, 29)
                for nm, m, d, z in (("drums", "bass_drum", None, 1), ("drums", "gong", None, 0.55), ("timpani", near(r, 45), None, 0.9), ("piano", low, 7, 1), ("piano", low + 1 if MODES[mode][2] == 3 else low + 12, 7, 0.7), ("basses", low + 12 if low + 12 <= 60 else low, 2.2, 0.9), ("trombone", near(r, 41), 1.8, 0.9), ("tuba", near(r, 33), 1.8, 0.85)): N.append((max(0, h - (0.03 if nm in ("basses", "trombone", "tuba") else 0)), nm, m, d, min(1, g * z), [(0, 1), (0.3, 0.6), (1, 0.12)] if nm in ("basses", "trombone", "tuba") else None, 0.02 if nm in ("basses", "trombone", "tuba") else None, 0.8 if nm in ("basses", "trombone", "tuba") else None))
                room = min(2.6, h - max(a, max([x["at"] for x in I if x.get("hit") and x["at"] < h - 0.1], default=a))); room > 0.9 and N.append((h, "SWELL", None, room, min(0.9, g * 0.8), None, None, None))
        if end == "cut" and c.get("breath", True) and b - a > 5: N.append((b, "SWELL", None, 2.0, min(0.85, level(b - 0.3) * 0.9), None, None, None))
        if end == "into" and nxt: N.append((b, "SWELL", None, 2.4, 0.6, None, None, None))
        cuts = [s["at"] for s in I[1:]]; info.append(dict(lead=leads, all=(first, len(N)), tension=float(np.average([s["tension"] for s in I], weights=[s["dur"] for s in I])) * c.get("loud", 1), n=ci + 1, a=a, b=b, style=c["style"], end=end, tempo=tm, said=said, hits=[s["at"] for s in I if s.get("hit")], beats=bt, cuts=cuts, chords=[q["ch"]["s"] for q in bars], why=c.get("why", ""), mel=[(beat(n["x"]), beat(n["x"] + n["n"]), pitch(n["d"], n["al"], n["oc"] + 1, key, mode)) for n in mel]))
    return N, info


# ---------------------------------------------------------------- playing and mixing
def score(N, info, dur, ahead=5.0):
    """piece by piece: everybody plays, a theme stands `ahead` dB in front of the rest, and the piece is as loud as its tension asks"""
    from scipy import signal
    out = np.zeros((int((dur + 6) * SR), 2), np.float32); bp = signal.butter(2, [220, 3500], "bandpass", fs=SR, output="sos")
    for i in info:
        o = max(0, i["a"] - 3); k0, k1 = i["lead"]; A = play([(n[0] - o, *n[1:]) for k, n in enumerate(N[i["all"][0]: i["all"][1]], i["all"][0]) if not k0 <= k < k1], i["b"] - o + 4)
        if k1 > k0:
            B = play([(n[0] - o, *n[1:]) for n in N[k0:k1]], i["b"] - o + 4); a, b = signal.sosfilt(bp, A.mean(1)), signal.sosfilt(bp, B.mean(1)); T, G, Q = [0], [1], [1]
            for s in i["said"]:
                z = slice(int((s["a"] - o) * SR), int((s["b"] - o) * SR)); need = ahead - 10 * np.log10(((b[z] ** 2).mean() + 1e-12) / ((a[z] ** 2).mean() + 1e-12)); up = float(np.clip(need, -7, 9)); dn = float(np.clip(up - need, -7, 0)); s["ahead"] = ahead - need + up - dn; T += [s["a"] - o - 0.15, s["b"] - o + 0.25]; G += [10 ** (up / 20)] * 2; Q += [10 ** (dn / 20)] * 2
            k = np.argsort(T); T = np.array(T)[k]; t = np.arange(len(B)) / SR; edge = np.zeros(len(B)); q = np.ones(len(B)); g = np.interp(t, T, np.array(G)[k])
            for s, w in zip(i["said"], Q[1::2]): e = np.interp(t, [s["a"] - o - 0.5, s["a"] - o, s["b"] - o, s["b"] - o + 0.5], [0, 1, 1, 0]); q *= 1 - (1 - w) * e
            A = A * q[:, None].astype(np.float32) + B * g[:, None].astype(np.float32)
        z = A[int((i["a"] - o) * SR): int((i["b"] - o) * SR)]; A = A * 10 ** (float(np.clip(-27 + 1.1 * i["tension"] - lufs(z), -14, 14)) / 20); p = int(o * SR); m = min(len(A), len(out) - p); out[p:p + m] += A[:m]
    return out


def play(N, dur):
    H = O.Hall(dur)
    for t, inst, m, d, dyn, cv, at, rel in N:
        if inst == "SWELL": x, n = O.swell_to(d, dyn); H.add(x, t - n, "drums", O.DLEVEL["swell"]); continue
        x = O.drum(m, dyn, d) if inst == "drums" else O.note(inst, int(m), d, dyn, cv, at, rel); H.add(x, t - O.note.on, inst)
    return H.mix()


def lufs(x):
    r = subprocess.run(["ffmpeg", "-nostdin", "-v", "info", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "ebur128", "-f", "null", "-"], input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode(); return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r)[-1])


def write(x, f, peak=0.89):
    import wave; m = np.abs(x).max(); x = np.tanh(x / m * 1.15) / np.tanh(1.15) * peak if m > peak else x; os.makedirs(os.path.dirname(os.path.abspath(f)), exist_ok=True)
    with wave.open(f, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())


def clearance(F, info, x):
    """for every piece: how far the voice stands above the music (dB), over all and in the band where words are understood"""
    from scipy import signal
    n = min(len(x), len(F["voice_wave"])); v = F["voice_wave"][:n]; m = x[:n].mean(1); bp = signal.butter(2, [900, 3800], "bandpass", fs=SR, output="sos"); vb, mb = signal.sosfilt(bp, v), signal.sosfilt(bp, m); tk = np.interp(np.arange(n) / SR, np.arange(len(F["talk"])) / 100, F["talk"].astype(float)) > 0.5
    for i in info:
        z = np.zeros(n, bool); z[int(i["a"] * SR):int(i["b"] * SR)] = True; z &= tk
        if z.sum() >= SR // 2: db = lambda s: 10 * np.log10((s[z] ** 2).mean() + 1e-12); i["over"], i["words"] = float(db(v) - db(m)), float(db(vb) - db(mb))


def under(x, F, info, over=13.0, words=16.0):
    """under the voice every piece finds its own level, and gives way most where words are understood; in the gaps it comes forward again"""
    from scipy import signal
    n = len(x); t = np.arange(n) / SR; e = np.interp(t, np.arange(len(F["talk"])) / 100, F["talk"].astype(float)); e = np.clip(signal.sosfiltfilt(signal.butter(1, 1.6, fs=SR, output="sos"), e), 0, 1); band = signal.sosfiltfilt(signal.butter(1, [900, 3800], "bandpass", fs=SR, output="sos"), x, axis=0).astype(np.float32); D = {i["n"]: 5.0 for i in info}; Z = {i["n"]: 0.35 for i in info}; pts = sum([[i["a"] + 0.01, i["b"] - 0.01] for i in info], [])
    for _ in range(4):
        d = np.interp(t, pts, sum([[D[i["n"]]] * 2 for i in info], [])); z = np.interp(t, pts, sum([[Z[i["n"]]] * 2 for i in info], [])); y = ((x - band * (e * z)[:, None]) * (10 ** (-d * e / 20))[:, None]).astype(np.float32); clearance(F, info, y)
        for i in info:
            if "over" in i: D[i["n"]] = float(np.clip(D[i["n"]] + max(over - i["over"], words - 2 - i["words"] if Z[i["n"]] > 0.74 else -99), 1.5, 18)); Z[i["n"]] = float(np.clip(Z[i["n"]] + (words - i["words"]) * 0.05, 0, 0.75))
    return y


def judge(M, F, info):
    W = []; w = lambda m: W.append(m); T = F["end"]; tot = sum(i["b"] - i["a"] for i in info); heard = {}
    for i in info:
        for s in i["said"]: heard.setdefault(s["name"], []).append(s)
    for k, t in M["themes"].items():
        if not t.get("notes"): w(f"theme \"{k}\" has no notes yet"); continue
        if not t.get("stands_for"): w(f"theme \"{k}\": what does it stand for? (`stands_for`)")
        n = theme(t); p = [d + 7 * o for d, _, o, _ in n if d is not None]; L = sum(z[3] for z in n)
        if L % 4: w(f"theme \"{k}\" has {L:g} beats: make it whole bars of 4")
        if len(p) > 14 or len(p) < 4: w(f"theme \"{k}\" has {len(p)} notes: 5 to 12 can be remembered")
        if max(p) - min(p) > 9: w(f"theme \"{k}\" jumps over {max(p) - min(p) + 1} steps: hard to sing, hard to remember")
        h = heard.get(k, [])
        if len(h) < (3 if T > 240 else 2): w(f"theme \"{k}\" is heard {len(h)} times: nobody can recognise it" )
        elif not F.get("excerpt") and not any(talking(F, s["a"], s["b"]) < 0.35 for s in h): w(f"theme \"{k}\" always sounds under the voice: give it one free moment")
    for i, c in zip(info, M["cues"]):
        L = i["b"] - i["a"]; q = f"piece {i['n']} ({i['style']})"
        if not c.get("why"): w(f"{q}: why is there music here? (`why`)")
        if L < 4: w(f"{q} lasts only {L:.1f} s")
        if L > 100: w(f"{q} lasts {L:.0f} s in one colour: change it, or stop it")
        for u, v, r in i["tempo"]:
            if abs(r / c.get("bpm", STYLES[i["style"]]["bpm"]) - 1) > 0.17: w(f"{q}: from {u:.1f} to {v:.1f} s the tempo must be {r:.0f} to meet the cut: too far from {c.get('bpm', STYLES[i['style']]['bpm'])}; set `bpm` or drop a `meet`")
        for s in i["said"]:
            if not s["whole"]: w(f"{q}: the theme \"{s['name']}\" is broken off by the end of the piece")
        for s in i["said"]:
            if s.get("ahead", 9) < 1: w(f"{q}: the theme \"{s['name']}\" is covered by the rest ({s['ahead']:.0f} dB)")
        for h in i["hits"]:
            if min(abs(h - t) for t in i["beats"]) > 0.02: w(f"{q}: the blow at {h:.2f} s is not on a beat")
    if T > 90 and tot / T > 0.8: w(f"music plays {tot / T:.0%} of the time: silence is the strongest tool, 50 to 75 % is enough")
    for a, b in zip(info, info[1:]):
        if a["style"] == b["style"] and b["a"] - a["b"] < 1: w(f"pieces {a['n']} and {b['n']} have the same colour without a break: one piece")
    for i in info:
        if "over" not in i: continue
        if i["over"] < 10: w(f"piece {i['n']}: the voice is only {i['over']:.0f} dB above the music")
        if i["words"] < 13: w(f"piece {i['n']}: words may be hard to understand ({i['words']:.0f} dB in the band of speech)")
    return W


def loaded(p): M = json.load(open(p)); M["dir"] = os.path.dirname(os.path.abspath(p)); return M, film(os.path.join(M["dir"], M["plan"]))


def make(p, dst=None, only=None, video=None, vout=None, keep=None):
    M, F = loaded(p); N, info = compose(M, F, only); x = score(N, info, F["end"] + 1.5); n = int((F["end"] + (3 if F["shots"][-1].get("ring") else 0)) * SR); x = x[:n]; x[-int(0.35 * SR):] *= np.linspace(1, 0, int(0.35 * SR))[:, None]
    x *= 10 ** ((-19.5 + M.get("level", 0) - lufs(x)) / 20); m = under(x, F, info) if F["talk"].any() else x; dst = dst or os.path.join(M["dir"], "out", "music.wav"); write(m, dst); W = judge(M, F, info)
    for i in info: print(f"  {i['n']}. {i['a']:6.1f}-{i['b']:6.1f} s  {i['style']:8s} {' '.join(i['chords'])}   tempo {' '.join(f'{r:.0f}' for *_, r in i['tempo'])}   ends: {i['end']}" + (f"   voice {i['over']:.0f} dB over, words {i['words']:.0f}" if "over" in i else ""))
    print(f"wrote {dst}: {len(N)} notes"); [print("  !", q) for q in W]; print("clean" if not W else f"{len(W)} things to look at")
    if video:
        v = F["voice_wave"][:n]; v = np.pad(v, (0, n - len(v))); mix = m + np.stack([v, v], 1)
        if keep is not None:                             # the film's own steps, doors, rain stay in
            s = np.frombuffer(subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", video, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)[:n]; mix[: len(s)] += s * 10 ** (keep / 20)
        f = dst.replace(".wav", "_mix.wav"); write(mix, f)
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", video, "-i", f, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", vout], check=True); print("wrote", vout)
    return M, F, info, m


def themes(p):
    M, F = loaded(p); st = list(dict.fromkeys(c["style"] for c in M["cues"])); out, at = [], []
    for k, t in M["themes"].items():
        for s in st:
            L = sum(z[3] for z in theme(t)); d = L * 60 / STYLES[s]["bpm"]; G = dict(shots=[dict(id=1, at=0.0, dur=d, tension=5)], talk=np.zeros(int(d * 100) + 200, bool), end=d, voice_wave=np.zeros(9)); N, inf = compose({**M, "cues": [dict([("from", 1), ("to", 1), ("style", s), ("theme", k), ("end", "home" if STYLES[s]["mode"] in ("major", "bright", "folk") else "hang")])]}, G); x = score(N, inf, d + 2); x = x[: int((d + 2.2) * SR)]; x[-int(0.6 * SR):] *= np.linspace(1, 0, int(0.6 * SR))[:, None]; at.append((sum(len(y) for y in out) / SR, d, k, s, inf[0])); x *= 10 ** ((-19 - lufs(x)) / 20); out.append(x); print(f"{sum(len(y) for y in out[:-1]) / SR:6.1f} s  {k} as {s}")
    write(np.concatenate(out), os.path.join(M["dir"], "out", "themes.wav")); return M, at


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sp = ap.add_subparsers(dest="c", required=True)
    for c in ("new", "styles", "check", "make", "sheet", "themes"):
        q = sp.add_parser(c)
        if c != "styles": q.add_argument("file")
        q.add_argument("-o"); q.add_argument("--video"); q.add_argument("-v"); q.add_argument("--keep", type=float, help="keep the video's own sound, at this many dB"); q.add_argument("--only", type=lambda s: [int(x) for x in s.split(",")])
    a = ap.parse_args()
    if a.c == "styles": [print(f"{k:8s} {v['bpm']:3d} beats a minute, {v['mode']:6s} {v['lead']:9s} {v['says']}   (for: {', '.join(f for f, s in FEEL.items() if s == k) or '-'})") for k, v in STYLES.items()]
    elif a.c == "new": new(a.file, a.o or os.path.join(os.path.dirname(os.path.abspath(a.file)), "score.json"))
    elif a.c == "check": M, F = loaded(a.file); W = judge(M, F, compose(M, F)[1]); [print("  !", q) for q in W]; print("clean" if not W else f"{len(W)} things to look at")
    elif a.c == "make": make(a.file, a.o, a.only, a.video, a.v, a.keep)
    elif a.c == "themes": themes(a.file)
    else:
        import score_sheet; score_sheet.draw(a.file)
