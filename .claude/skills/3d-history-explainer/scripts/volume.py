#!/usr/bin/env python3
"""The right volume, learned: how loud music and effects may be against the voice. Guide: references/music.md, part 4

  volume.py learn videos/<film> [...]     measure an approved film (assets/voiceover, music, fx, soundtrack .wav) and remember it
  volume.py say "music softer under the voice" [--film NAME]     the user's words; also: louder, a bit, much, in the gaps, hits, effects, in chase
  volume.py mix voice.wav music.wav [effects.wav] -o soundtrack.wav     the finished sound at -14 LUFS, effects levelled too
  volume.py show                          what has been learned, and the numbers in use
  volume.py undo                          forget the last thing said
Everything is in dB against the voice, measured as the ear weighs it (K-weighting, 0.4 s windows: the broadcast loudness standard).
Memory: references/volume.json (in git, so the next film starts where the last one ended).
"""
import argparse, json, os, re, subprocess, sys
import numpy as np
from scipy import signal
HERE = os.path.dirname(os.path.abspath(__file__)); MEM = os.path.join(HERE, "..", "references", "volume.json"); SR = 44100; HOP = 0.1
START = {"under": 13.0, "words": 16.0, "gap": 5.0, "hit": 1.0, "fx": 14.0}      # voice minus music, dB: under speech, in the speech band, in pauses, on a blow; effects under speech


def memory():
    m = json.load(open(MEM)) if os.path.exists(MEM) else {}; m.setdefault("films", {}); m.setdefault("said", []); return m
def keep(m): json.dump(m, open(MEM, "w"), indent=1); return m


def kweigh(x, sr=SR):
    """the ear's weighting of ITU-R BS.1770, for this sample rate"""
    x = np.atleast_2d(x.T).T; f0, G, Q = 1681.974450955533, 3.999843853973347, 0.7071752369554196; K = np.tan(np.pi * f0 / sr); V = 10 ** (G / 20); Vb = V ** 0.4996667741545416; a0 = 1 + K / Q + K * K
    y = signal.lfilter([(V + Vb * K / Q + K * K) / a0, 2 * (K * K - V) / a0, (V - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], x, axis=0)
    f0, Q = 38.13547087602444, 0.5003270373238773; K = np.tan(np.pi * f0 / sr); a0 = 1 + K / Q + K * K
    return signal.lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], y, axis=0)


def loud(x, win=0.4, band=None):
    """loudness every 0.1 s, in LUFS; mono counts as the same signal on both sides"""
    x = np.asarray(x, np.float32); two = x.ndim == 2; h = int(HOP * SR); n = len(x) // h; out = np.zeros(n)
    sos = signal.butter(2, band, "bandpass", fs=SR, output="sos") if band else None; B = 600 * h                # in minutes: a film of 12 minutes must fit in memory
    for i in range(0, n * h, B):
        p = min(i, SR); y = x[i - p:min(i + B, n * h)]; y = signal.sosfilt(sos, y, axis=0) if band else kweigh(y); y = np.asarray(y)[p:]; e = y ** 2; e = e.sum(1) if two else np.ravel(e) * 2; k = len(e) // h; out[i // h: i // h + k] = e[: k * h].reshape(k, h).mean(1)
    w = max(1, int(round(win / HOP))); return -0.691 + 10 * np.log10(np.convolve(out, np.ones(w) / w, "same") + 1e-12)


def speaking(L):
    """from the voice's loudness: (speaks now, seconds since or until the nearest word)"""
    top = np.percentile(L[L > -60], 90) if (L > -60).any() else 0; on = L > max(-60, top - 18); k = np.arange(len(L)); w = np.flatnonzero(on)
    if not len(w): return on, np.full(len(L), 99.0)
    j = np.searchsorted(w, k); return on, np.minimum(abs(k - w[np.clip(j, 0, len(w) - 1)]), abs(k - w[np.clip(j - 1, 0, len(w) - 1)])) * HOP


def rd(p, af="anull", ch=2):
    x = np.frombuffer(subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", p, "-af", af, "-ac", str(ch), "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32); return x.reshape(-1, ch) if ch > 1 else x


def measure(voice, music, fx=None):
    """how music (and effects) stand against the voice"""
    V, M, Vb, Mb = loud(voice), loud(music), loud(voice, band=[900, 3800]), loud(music, band=[900, 3800]); n = min(len(V), len(M)); V, M, Vb, Mb = V[:n], M[:n], Vb[:n], Mb[:n]; on, far = speaking(V); ref = np.median(V[on]); refb = np.median(Vb[on]); there = M > ref - 40; u, g = on & there, (far > 1.0) & there; q = lambda z, p: round(float(np.percentile(z, p)), 1)
    r = {"voice": round(float(ref), 1), "minutes": round(n * HOP / 60, 1), "under": q(ref - M[u], 50), "under_loudest": q(ref - M[u], 5), "under_softest": q(ref - M[u], 95), "words": q(refb - Mb[u], 50), "music_share": round(float(there.mean()), 2)}
    if g.sum() > 20: r["gap"] = q(ref - M[g], 50); r["hit"] = q(ref - M[g], 3)
    if fx is not None: X = loud(fx)[:n]; z = on & (X > ref - 40); r["fx"] = q(ref - X[z], 50) if z.sum() > 20 else None
    return r


def learn(d):
    A = lambda f: os.path.join(d, "assets", f); vo = rd(A("voiceover.wav"), "highpass=70,acompressor=threshold=-21dB:ratio=2.5:attack=8:release=160,equalizer=f=3200:t=q:w=1:g=1.5", 1)
    end = rd(A("soundtrack.wav")); mu, fx = rd(A("music.wav")), rd(A("fx.wav")); n = min(len(end), len(mu), len(fx)); vo = np.pad(vo, (0, max(0, n - len(vo))))[:n]; end, mu, fx = end[:n], mu[:n], fx[:n]
    # the limiter of the mix looks ahead: find by how much, sample by sample
    s = slice(n // 3, n // 3 + SR * 40); C = np.fft.irfft(np.fft.rfft(end[s].mean(1), 1 << 22) * np.conj(np.fft.rfft(vo[s] + mu[s].mean(1) * 0.3, 1 << 22))); lag = int(np.argmax(np.abs(np.r_[C[-4410:], C[:4410]]))) - 4410; end = np.roll(end, -lag, 0)
    # how loud was each of them in the finished mix? asked of the mix itself, second by second: end = v*voice + m*music + e*effects
    h = 441; r = np.sqrt((vo[: n // h * h].reshape(-1, h) ** 2).mean(1)); act = np.convolve(r > 0.006, np.ones(30), "same") > 0; act = np.repeat(act, h); act = np.pad(act, (0, n - len(act)), "edge"); S = []
    for sel in (True, False):
        Q = []
        for a in range(0, n - SR * 2, SR * 2):
            z = slice(a, a + SR * 2)
            if act[z].mean() < 0.97 if sel else act[z].mean() > 0.03: continue
            Q.append(z)
        Q = Q[:: max(1, len(Q) // 60)]; X = np.concatenate([np.stack([vo[z], mu[z].mean(1), fx[z].mean(1)], 1) for z in Q]); y = np.concatenate([end[z].mean(1) for z in Q]); X = X if sel else X[:, 1:]; c, res, *_ = np.linalg.lstsq(X, y, rcond=None); S.append((c, 1 - ((y - X @ c) ** 2).sum() / (y ** 2).sum()))
    (v, m1, e1), (m0, e0) = S[0][0], S[1][0]; k = signal.sosfiltfilt(signal.butter(1, 1.2, fs=SR, output="sos"), act.astype(np.float32)); k = np.clip(k, 0, 1)[:, None].astype(np.float32)
    print(f"{d}: mix taken apart, explained {S[0][1]:.0%} with voice, {S[1][1]:.0%} without; music x{m1:.2f} under the voice, x{m0:.2f} in pauses; shifted by {lag} samples")
    if min(S[0][1], S[1][1]) < 0.75: sys.exit("the mix cannot be taken apart well enough to learn from it")
    r = measure(vo * v, mu * (m0 + (m1 - m0) * k), fx * (e0 + (e1 - e0) * k)); print("  ", r); return r


def smooth(x, s, how=None):
    """soft movement of a gain, s seconds; how = min: goes down in time before the word comes"""
    w = max(1, int(round(s / HOP)) | 1); p = w // 2
    if how == "min": x = np.lib.stride_tricks.sliding_window_view(np.pad(x, (p, p), "edge"), w).min(1)
    k = np.hanning(w + 2)[1:-1]; return np.convolve(np.pad(x, (p, p), "edge"), k / k.sum(), "valid")
def gain(x, g): return x * (10 ** (np.interp(np.arange(len(x)) / SR, (np.arange(len(g)) + 0.5) * HOP, g) / 20)).astype(np.float32)[:, None]


def lift(p): return float(np.clip((p.get("tension", 5) - 5) * 0.4, -1.5, 1.5)) + p.get("lift", 0.0)      # tension, and the wish for this one piece


def ride(x, voice, pieces, mem=None):
    """a hand on the fader: every piece of music gets its level, moment by moment. pieces: [{a, b, style, tension}]. -> music, what was done"""
    n = len(x); v = np.asarray(voice, np.float32); v = np.pad(v, (0, max(0, n - len(v))))[:n]; V = loud(v); N = len(V); on, far = speaking(V); ref = float(np.median(V[on])) if on.any() else -16.0; tm = (np.arange(N) + 0.5) * HOP; W = [(p, targets(p.get("style"), mem)) for p in pieces]
    near = smooth(np.where(on, V, ref), 4.0); near = np.clip(near - ref, -3, 2)                 # a sentence said softly gets softer music
    talk = smooth((far < 0.6).astype(float), 0.8)                                                                   # breaths between words do not count as pauses
    G = np.zeros(N); cut = np.zeros(N); M = loud(x); full = np.percentile(M, 95); heard = M > full - 30; slow = smooth(np.maximum(M, full - 18), 3.0)      # a silence that was written stays a silence
    for p, T in W:
        z = (tm >= p["a"]) & (tm < p["b"]); tilt = lift(p)
        if z.any(): want = ref + tilt + talk * (near - T["under"]) - (1 - talk) * T["gap"]; med = np.median(M[z & heard]) if (z & heard).any() else ref - 20; G[z] = (want - 0.5 * slow - 0.5 * med)[z]; p["_z"] = z
    ends = sorted([(p["a"], p["b"]) for p, _ in W])                                                              # after a piece its echo keeps the last level
    for (a, b), nx in zip(ends, [e[0] for e in ends[1:]] + [1e9]): z = (tm >= b) & (tm < nx); G[z] = G[max(0, np.searchsorted(tm, b) - 1)]
    G = smooth(G, 0.6); y = x
    for turn in range(4):
        y = gain(x, G)
        if cut.any(): b = signal.sosfiltfilt(signal.butter(1, [900, 3800], "bandpass", fs=SR, output="sos"), y, axis=0).astype(np.float32); y = y - b * np.interp(np.arange(n) / SR, tm, cut * talk).astype(np.float32)[:, None]
        M = loud(y); Vb, Mb = loud(v, band=[900, 3800]), loud(y, band=[900, 3800]); refb = np.median(Vb[on]) if on.any() else 0
        for p, T in W:
            z = p.get("_z")
            if z is None: continue
            tilt = lift(p); p.pop("gap", None); u, g = z & on & heard, z & (far > 1.0) & heard; p["aim"] = T
            if u.sum() > 4: p["under"] = float(np.median((ref + near)[u] - M[u])); p["words"] = float(refb - np.median(Mb[u]))
            if g.sum() > 6: p["gap"] = float(ref - np.median(M[g]))
            if turn < 3:
                du = (p["under"] - (T["under"] - tilt)) if "under" in p else 0; dg = (p["gap"] - (T["gap"] - tilt)) if "gap" in p else 0; du, dg = np.clip([du, dg], -6, 6); G[z] += (talk * du + (1 - talk) * dg)[z]
                if "words" in p: cut[z] = np.clip(cut[z] + (T["words"] - p["words"]) * 0.05, 0, 0.7)
        if turn < 3:                                                                                           # no single moment may cover a word, no blow may jump out
            top = np.full(N, 99.0)
            for p, T in W:
                if "_z" in p: top[p["_z"]] = np.where(on, ref + near - (T["under"] - 4) + p.get("lift", 0), ref - T["hit"] + p.get("lift", 0))[p["_z"]]
            G = smooth(G, 0.4) - smooth(np.maximum(0, M - top), 0.3)
    for p, _ in W: z = p.pop("_z", None); z is not None and (z & on).any() and p.update(closest=float(np.min((ref + near - M)[z & on])))
    return y, ref


def effects(fx, voice, T, ref):
    """steps, doors, rain: one gain for all, back under the words, nothing louder than a blow"""
    X = loud(fx); V = loud(voice); n = min(len(X), len(V)); on, far = speaking(V[:n]); talk = np.r_[smooth((far < 0.6).astype(float), 0.8), np.zeros(len(X) - n)]; u = np.r_[on, np.zeros(len(X) - n, bool)] & (X > X.max() - 35); base = np.median(X[u]) if u.sum() > 5 else np.median(X[X > X.max() - 35]) + 5
    G = np.full(len(X), ref - T["fx"] - base) + 5 * (1 - talk); L = X + G; top = np.where(talk > 0.5, ref - T["fx"] + 6, ref - max(1.0, T["hit"])); return gain(fx, smooth(G - np.maximum(0, L - top), 0.3))


def master(voice, music, fx, dst):
    """voice, scored music and effects -> the finished soundtrack, -14 LUFS, as all our films"""
    import score as K
    v = np.asarray(voice, np.float32); v = v * 10 ** ((-16 - K.lufs(np.stack([v, v], 1))) / 20); n = max(len(v), len(music), len(fx) if fx is not None else 0); P = lambda z: np.pad(z, ((0, n - len(z)),) + ((0, 0),) * (z.ndim - 1)); v, music = P(v), P(music); V = loud(v); ref = float(np.median(V[speaking(V)[0]])); e = effects(P(fx), v, targets(), ref) if fx is not None else None; mix = np.stack([v, v], 1) + music + (e if e is not None else 0); g = -14 - K.lufs(mix)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", f"volume={g:.2f}dB,aresample=192000,alimiter=limit=0.80:attack=2:release=60:level=false,aresample=48000", "-c:a", "pcm_s16le", dst], input=mix.astype(np.float32).tobytes(), check=True); print("wrote", dst, {k: q for k, q in measure(v, music, e).items()})


WORDS = [("hit", r"\b(hits?|blows?|booms?|drums?|bangs?)\b"), ("fx", r"\b(effects?|sfx|footsteps|steps|sounds?)\b"), ("gap", r"\b(gaps?|pauses?|between|when nobody|without voice|alone)\b"), ("under", r"\b(under|voice|talk\w*|speak\w*|words?|daniel|music|everything|volume|it)\b")]
def understand(t):
    """plain words -> {what: dB}, and the mood they are about"""
    import score as K
    s = t.lower(); up = re.search(r"\b(louder|up|higher|stronger|more|raise|too (soft|quiet|low|weak)|can'?t hear the music|cannot hear the music)\b", s); dn = re.search(r"\b(softer|quieter|down|lower|less|reduce|too (loud|strong|high|much)|can'?t hear (the )?(voice|daniel|words)|cannot hear (the )?(voice|daniel|words))\b", s)
    if bool(up) == bool(dn): return None
    num = re.search(r"(\d+(?:\.\d+)?)\s*db", s); d = float(num[1]) if num else 1.5 if re.search(r"\b(bit|little|slightly|touch)\b", s) else 5.0 if re.search(r"\b(much|lot|far|way)\b", s.replace("too much", "")) else 3.0; d = d if up else -d; w = [k for k, r in WORDS if re.search(r, s)]
    w = ["under"] if dn and re.search(r"can('?t|not) hear (the )?(voice|daniel|words)", s) else w[:1] if w and w[0] in ("hit", "fx") else ["under", "gap"] if "under" in w and not re.search(r"\b(under|voice|talk\w*|speak\w*|words?|daniel)\b", s) and "gap" not in w else [w[0]] if w else ["under", "gap"]
    if re.search(r"\b(voice|daniel|words?) (is |are |sounds? )?(a (bit|little) |much |far |way )?(too (loud|soft|quiet|low|weak)|louder|softer|quieter)\b", s) and "music" not in s: w, d = ["under"], -d      # it is the voice that should change: move the music the other way
    return {k: d for k in w}, next((m for m in K.STYLES if re.search(rf"\b{m}\b", s)), None)


def targets(style=None, m=None):
    """the numbers in use: a careful start, pulled towards the approved films, then moved by everything the user has said"""
    m = m or memory(); T = dict(START)
    for k in T:
        x = [f[k] for f in m["films"].values() if f.get(k) is not None]
        if x: T[k] = (T[k] + 2 * len(x) * float(np.mean(x))) / (1 + 2 * len(x))
    for s in m["said"]:
        if s.get("style") in (None, style):
            for k, d in s["change"].items(): T[k] -= d; T["words"] -= d if k == "under" else 0
    T["under"] = float(np.clip(T["under"], 8, 26)); T["words"] = float(np.clip(T["words"], max(12, T["under"]), 30)); T["gap"] = float(np.clip(T["gap"], 0, T["under"] - 2)); T["hit"] = float(np.clip(T["hit"], -3, T["gap"])); T["fx"] = float(np.clip(T["fx"], 4, 26)); return T


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument("do", choices=["learn", "mix", "say", "show", "undo"]); ap.add_argument("what", nargs="*"); ap.add_argument("--film"); ap.add_argument("-o", default="soundtrack.wav"); a = ap.parse_args(); m = memory()
    if a.do == "learn":
        for d in a.what: m["films"][os.path.basename(os.path.normpath(d))] = learn(d); keep(m)
    elif a.do == "mix": master(rd(a.what[0], ch=1), rd(a.what[1]), rd(a.what[2]) if len(a.what) > 2 else None, a.o); sys.exit()
    elif a.do == "say":
        t = " ".join(a.what); r = understand(t)
        if not r: sys.exit("not understood: say louder or softer, and of what (music, under the voice, in the gaps, hits, effects)")
        m["said"].append({"words": t, "film": a.film, "style": r[1], "change": r[0]}); keep(m)
    elif a.do == "undo": print("forgotten:", m["said"].pop()["words"] if m["said"] else "nothing"); keep(m)
    for k, f in m["films"].items(): print(f"  learned from {k}: under the voice {f['under']}, pauses {f.get('gap')}, loudest {f.get('hit')}, effects {f.get('fx')} dB below it")
    for s in m["said"]: print(f"  you said: \"{s['words']}\" -> {', '.join(f'{k} {d:+g} dB' for k, d in s['change'].items())}" + (f" in {s['style']}" if s.get("style") else ""))
    print("  in use, dB below the voice:", {k: round(v, 1) for k, v in targets(m=m).items()})
