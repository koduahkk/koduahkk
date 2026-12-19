"""Code-only sound design and score for the documentary style (numpy + scipy, no samples, no AI).

Import it from a video's build_audio.py:

    import sys; sys.path.insert(0, ".claude/skills/3d-history-explainer/scripts")
    from audio_kit import *
    fx = Track(32.8)                       # stereo bus, seconds
    fx.add(wind(32.8), 0, gain=-18)        # place a sound at t (s) with gain (dB)
    fx.add(heli_ext(6, near=[(0, 0), (2.4, 1)]), 8.0)
    fx.write("assets/fx.wav")

Every generator returns a float32 array (n, 2) at SR = 44100. Levels are rough (peak ~0.5); set them with gain.

Effects: wind, rain (steady downpour, optional on glass/metal), jet (airliner: cabin hum or outside roar),
         train (rolling stock: rumble + rail-joint clatter, speed curve), brakes (squeal), diesel (idling loco), crickets, bleat (goat/sheep call), heli_ext (helicopter outside, distance curve),
         heli_int (inside the cabin), whoosh, riser, boom, paper, clicks (typing), room_tone
Music:   pad (sustained chord), pulse (bass ostinato), strings (high sustained line), swell
Bus:     Track.add / Track.write, reverb(), fade()
"""
import wave

import numpy as np
from scipy import signal

SR = 44100
rng = np.random.default_rng(7)


# ---------------------------------------------------------------- helpers
def _n(d):
    return int(round(d * SR))


def t_axis(d):
    return np.arange(_n(d)) / SR


def stereo(m, width=0.0, seed=0):
    """mono → stereo; width > 0 decorrelates the right channel with a tiny delay."""
    if m.ndim == 2:
        return m
    r = np.roll(m, int(width * 0.012 * SR) + seed) if width else m
    return np.stack([m, r], 1).astype(np.float32)


def pan(x, p):
    """p = -1 (left) … 1 (right), constant power."""
    a = (p + 1) * np.pi / 4
    m = x.mean(1) if x.ndim == 2 else x
    return np.stack([m * np.cos(a), m * np.sin(a)], 1).astype(np.float32)


def filt(x, kind, f, order=2):
    sos = signal.butter(order, f, kind, fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=0).astype(np.float32)


def env(d, pts):
    """piecewise-linear envelope from [(t, value), ...]"""
    t = t_axis(d)
    ts, vs = zip(*pts)
    return np.interp(t, ts, vs).astype(np.float32)


def fade(x, fin=0.01, fout=0.05):
    n = len(x)
    e = np.ones(n, np.float32)
    a, b = min(n, _n(fin)), min(n, _n(fout))
    if a: e[:a] = np.linspace(0, 1, a)
    if b: e[n - b:] = np.minimum(e[n - b:], np.linspace(1, 0, b))
    return x * (e[:, None] if x.ndim == 2 else e)


def noise(d, color="white"):
    w = rng.standard_normal(_n(d)).astype(np.float32)
    if color == "brown":
        w = np.cumsum(w); w = filt(w, "highpass", 20); w /= np.abs(w).max() + 1e-9
    elif color == "pink":
        f = np.fft.rfft(w); k = np.arange(len(f)); k[0] = 1
        w = np.fft.irfft(f / np.sqrt(k), len(w)).astype(np.float32); w /= np.abs(w).max() + 1e-9
    return w


def reverb(x, size=2.2, mix=0.3, tone=4000):
    """synthetic hall: exponentially decaying stereo noise impulse, convolved."""
    n = _n(size)
    t = np.arange(n) / SR
    ir = np.stack([noise(size), noise(size)], 1) * np.exp(-t * 6.9 / size)[:, None]
    ir = filt(ir, "lowpass", tone)
    ir /= np.sqrt((ir ** 2).sum(0)) + 1e-9
    x2 = stereo(x)
    wet = np.stack([signal.fftconvolve(x2[:, c], ir[:, c])[: len(x2)] for c in (0, 1)], 1)
    return ((1 - mix) * x2 + mix * wet).astype(np.float32)


def norm(x, peak=0.5):
    return (x / (np.abs(x).max() + 1e-9) * peak).astype(np.float32)


class Track:
    """a stereo bus of fixed length; add() mixes a sound in at time t with gain in dB."""
    def __init__(self, dur):
        self.a = np.zeros((_n(dur), 2), np.float32)

    def add(self, x, t, gain=0.0):
        x = stereo(x) * (10 ** (gain / 20))
        i = _n(t)
        j = min(len(self.a), i + len(x))
        if j > i: self.a[i:j] += x[: j - i]
        return self

    def write(self, path, peak=0.89):
        a = self.a
        m = np.abs(a).max()
        if m > peak: a = np.tanh(a / m * 1.2) / np.tanh(1.2) * peak  # soft-limit only if needed
        with wave.open(path, "wb") as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes((np.clip(a, -1, 1) * 32767).astype("<i2").tobytes())
        print("wrote", path)


# ---------------------------------------------------------------- effects
def wind(d, strength=1.0):
    b = noise(d, "brown")
    g = 0.6 + 0.4 * np.sin(2 * np.pi * 0.09 * t_axis(d) + 1) * np.sin(2 * np.pi * 0.23 * t_axis(d))
    hiss = filt(noise(d), "bandpass", [700, 2600]) * 0.05 * g
    x = filt(b, "lowpass", 450) * g + hiss
    return norm(stereo(x, 1.0), 0.5 * strength)



def rain(d, heavy=1.0, surface="ground", seed=5):
    """steady rain: a bed of filtered noise plus thousands of tiny drop ticks. surface "glass" (on a window: brighter
    ticks, softer bed) or "metal" (on a fuselage / roof: louder pings)."""
    r = np.random.default_rng(seed)
    bed = filt(noise(d, "pink"), "bandpass", [400, 9000]) * (0.35 if surface == "glass" else 0.55)
    n = _n(d); ticks = np.zeros(n, np.float32)
    k = int(d * 900 * heavy)
    idx = r.integers(0, n - 300, k); amp = r.uniform(0.1, 1.0, k).astype(np.float32) ** 3
    for i, a in zip(idx, amp):
        ticks[i] += a
    f = {"glass": [2500, 9000], "metal": [1200, 6000]}.get(surface, [1500, 7000])
    drops = filt(ticks, "bandpass", f) * (2.0 if surface == "metal" else 1.2)
    x = bed * (0.6 + 0.4 * heavy) + drops
    return norm(stereo(x, 1.0), 0.5)


def jet(d, inside=True, near=((0, 1),), seed=9):
    """1960s–70s airliner. inside: the cabin's steady low roar with a faint turbine whine. outside: a broad roar with
    a high whine following the distance curve near = [(t, 0..1)]."""
    t = t_axis(d); k = env(d, list(near))
    roar = filt(noise(d, "brown"), "lowpass", 260 if inside else 700) * (1.0 if inside else 0.8)
    hiss = filt(noise(d, "pink"), "bandpass", [600, 3000]) * (0.12 if inside else 0.35)
    whine = (np.sin(2 * np.pi * (3400 if inside else 4100) * t) + 0.5 * np.sin(2 * np.pi * 6900 * t)) * (0.004 if inside else 0.02)
    x = roar + hiss + whine
    if not inside:
        x = filt(x, "lowpass", 900) * (1 - k) + x * k
        x *= 0.1 + 0.9 * k
    return norm(stereo(x, 0.8), 0.5) * (1.0 if inside else float(np.max(0.1 + 0.9 * k)))

def train(d, speed=((0, 1),), near=((0, 1),), car=20.0, v=16.0, seed=3):
    """rolling train: low rumble plus the double clack of each bogie over a rail joint. speed = [(t, 0..1)] fraction of
    v m/s (the clatter slows with it); near = [(t, 0..1)] distance curve. car = coach length (m)."""
    r = np.random.default_rng(seed)
    t = t_axis(d); k = env(d, list(speed)); nr = env(d, list(near))
    rumble = filt(noise(d, "brown"), "lowpass", 140) * (0.3 + 0.7 * k)
    body = filt(noise(d, "pink"), "bandpass", [150, 900]) * 0.25 * k
    x = np.zeros(len(t), np.float32)
    pos = np.cumsum(k * v) / SR                         # metres travelled
    joint = 18.3                                        # one rail length
    # each bogie wheelset (2 per bogie, 2 bogies per car) crosses joints: clacks at offsets within a car
    offs = [0.0, 2.6, car - 5.2, car - 2.6]
    hit = _n(0.03); shape = np.exp(-np.linspace(0, 8, hit)).astype(np.float32)
    for o in offs:
        ph = np.floor((pos + o) / joint)
        idx = np.nonzero(np.diff(ph) > 0)[0]
        for i in idx:
            if i + hit < len(x): x[i:i + hit] += shape * r.uniform(0.6, 1.0) * k[i]
    clack = filt(x, "bandpass", [300, 2500]) * 1.4 + filt(x, "lowpass", 200) * 1.2
    near_mix = rumble + body + clack
    far = filt(near_mix, "lowpass", 400) * 0.8
    out = far * (1 - nr) + near_mix * nr
    out *= 0.15 + 0.85 * nr
    return norm(stereo(out, 0.6, seed), 0.5)


def brakes(d=3.0, seed=4):
    """long metallic brake squeal with grinding underneath, fading as the train stops."""
    r = np.random.default_rng(seed)
    t = t_axis(d)
    f = 2600 + 200 * np.sin(2 * np.pi * 0.7 * t) + 60 * np.sin(2 * np.pi * 5.3 * t)
    sq = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR)
    sq *= env(d, [(0, 0), (0.3, 0.8), (d * 0.6, 1.0), (d - 0.3, 0.4), (d, 0)]) * (0.7 + 0.3 * r.random(len(t)))
    grind = filt(noise(d), "bandpass", [400, 2000]) * env(d, [(0, 0.2), (d * 0.8, 0.6), (d, 0)]) * 0.8
    hiss = filt(noise(d), "highpass", 3000) * env(d, [(0, 0), (d - 0.6, 0), (d - 0.4, 0.6), (d, 0)]) * 0.6   # air release
    return norm(reverb(stereo(sq * 0.4 + grind + hiss, 0.5), 1.2, 0.25), 0.45)


def diesel(d, rpm=450, near=((0, 1),), seed=6):
    """big diesel locomotive idling or ticking over: slow, deep throb with turbo whine."""
    t = t_axis(d); nr = env(d, list(near))
    ph = np.cumsum(np.full(len(t), rpm / 60 * 8, np.float32)) / SR
    fire = (np.mod(ph, 1) < 0.25).astype(np.float32)
    throb = filt(fire, "lowpass", 160, 4) * 1.5
    whine = np.sin(2 * np.pi * 1800 * t) * 0.02 + filt(noise(d), "bandpass", [1500, 2500]) * 0.03
    rumble = filt(noise(d, "brown"), "lowpass", 90) * 0.5
    x = (throb + whine + rumble) * (0.2 + 0.8 * nr)
    return norm(stereo(x, 0.5, seed), 0.45)


def crickets(d, voices=4, seed=3):
    """night insects: short trains of ~4–5 kHz pulses, a few voices panned apart."""
    r = np.random.default_rng(seed)
    out = np.zeros((_n(d), 2), np.float32)
    for v in range(voices):
        f, rate, per = 4200 + v * 230 + r.uniform(-80, 80), r.uniform(0.6, 1.1), 3 + v % 2
        t0 = r.uniform(0, 0.8)
        mono = np.zeros(_n(d), np.float32)
        while t0 < d - 0.3:
            for k in range(per):
                s, ln = _n(t0 + k * 0.034), _n(0.022)
                tt = np.arange(ln) / SR
                if s + ln < len(mono):
                    mono[s:s + ln] += np.sin(2 * np.pi * f * tt) * np.sin(np.pi * tt / tt[-1]) ** 2
            t0 += rate + r.uniform(-0.15, 0.15)
        out += pan(mono, r.uniform(-0.8, 0.8))
    return norm(out, 0.4)


def bleat(d=1.0, f0=380):
    """goat/sheep call: buzzy voiced source gliding in pitch with fast tremolo, through 3 formants."""
    t = t_axis(d)
    f = f0 * (1 + 0.15 * np.sin(np.pi * t / d) - 0.08 * t / d) * (1 + 0.012 * np.sin(2 * np.pi * 6 * t))
    ph = 2 * np.cumsum(f) / SR * np.pi
    src = sum(np.sin(k * ph) / k for k in range(1, 18))
    src *= 0.55 + 0.45 * np.sin(2 * np.pi * 8.5 * t) ** 2  # the "a-a-a" tremolo
    x = sum(filt(src, "bandpass", [fc * 0.85, fc * 1.15]) * g for fc, g in ((900, 1), (1700, 0.6), (2600, 0.3)))
    x *= env(d, [(0, 0), (0.06, 1), (d * 0.7, 0.9), (d, 0)])
    return norm(reverb(filt(x, "lowpass", 3500), 1.6, 0.35), 0.4)


def heli_ext(d, near=((0, 1),), blades=17.2, seed=1):
    """helicopter heard from outside. near = [(t, 0..1)] distance curve: 0 far (dull, quiet), 1 close (full, loud).
    Blade slap at the blade-pass rate (~17 Hz for a four-blade utility helicopter), turbine whine, broadband roar."""
    r = np.random.default_rng(seed)
    t = t_axis(d)
    k = env(d, list(near))
    # blade slap: one band-limited thump per blade pass, slightly irregular
    slap = np.zeros(len(t), np.float32)
    ph = np.cumsum(blades * (1 + 0.01 * np.sin(2 * np.pi * 0.3 * t))) / SR
    idx = np.where(np.diff(np.floor(ph)) > 0)[0]
    burst = filt(r.standard_normal(_n(0.03)), "lowpass", 900) * np.exp(-np.linspace(0, 6, _n(0.03)))
    for i in idx:
        j = min(len(slap), i + len(burst)); slap[i:j] += burst[: j - i] * r.uniform(0.7, 1.0)
    thump = filt(slap, "lowpass", 260, 4) * 2.5 + filt(slap, "bandpass", [300, 1600]) * 0.6
    roar = filt(noise(d, "pink"), "lowpass", 1800) * 0.35
    whine = (np.sin(2 * np.pi * 610 * t + 0.4 * np.sin(2 * np.pi * 0.5 * t)) * 0.06
             + np.sin(2 * np.pi * 1220 * t) * 0.015 + np.sin(2 * np.pi * 3650 * t) * 0.002)
    near_mix = thump + roar + whine
    far_mix = filt(thump * 1.4 + roar * 0.5, "lowpass", 300)
    x = far_mix * (1 - k) + near_mix * k
    x *= 0.08 + 0.92 * k
    return norm(stereo(x, 0.6), 0.5) * float(np.max(0.08 + 0.92 * k))


def heli_int(d):
    """inside the cabin: heavy low rumble pulsing with the blades, gearbox tones, wind through the open door, rattles."""
    t = t_axis(d)
    rumble = filt(noise(d, "brown"), "lowpass", 180) * (0.75 + 0.25 * np.sin(2 * np.pi * 17.2 * t))
    gear = sum(np.sin(2 * np.pi * f * t) * a for f, a in ((95, 0.12), (610, 0.04), (915, 0.025)))
    door = filt(noise(d), "bandpass", [400, 3000]) * 0.12 * (0.8 + 0.2 * np.sin(2 * np.pi * 0.4 * t))
    rat = np.zeros(len(t), np.float32)
    for s in rng.integers(0, len(t) - 400, int(d * 9)):
        rat[s:s + 300] += rng.standard_normal(300) * np.exp(-np.linspace(0, 8, 300)) * 0.25
    rat = filt(rat, "highpass", 1800)
    return norm(stereo(rumble + gear + door + rat, 1.0), 0.5)


def whoosh(d=1.2, up=True):
    t = t_axis(d)
    x = noise(d)
    lo, hi = (300, 4000) if up else (4000, 300)
    out = np.zeros_like(x)
    blk = 1024
    for i in range(0, len(x), blk):  # sweep a band-pass across the burst
        f = lo + (hi - lo) * (i / len(x)) ** 1.5
        out[i:i + blk] = filt(x[max(0, i - 4096):i + blk], "bandpass", [f * 0.7, f * 1.3])[-len(x[i:i + blk]):]
    out *= np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    return norm(reverb(stereo(out, 0.8), 1.2, 0.25), 0.45)


def riser(d=2.5, f0=110):
    """tension riser ending at d: noise swelling up plus a gliding tone; place it so it ends on the cut."""
    t = t_axis(d)
    e = (t / d) ** 2.2
    tone = sum(np.sin(2 * np.pi * np.cumsum(f0 * m * (1 + t / d)) / SR) / m for m in (1, 2, 3))
    hiss = filt(filt(noise(d), "highpass", 1500), "lowpass", 7000) * 0.07
    return norm(reverb(stereo((tone * 0.4 + hiss) * e, 0.7), 1.5, 0.3), 0.45)


def boom(d=3.0, f=48):
    """deep cinematic impact: falling sub sine + body thud + air, long tail."""
    t = t_axis(d)
    sub = np.sin(2 * np.pi * np.cumsum(f * (1 - 0.35 * t / d)) / SR) * np.exp(-t * 1.6)
    body = filt(noise(d), "lowpass", 220) * np.exp(-t * 7) * 0.8
    click = filt(noise(d), "bandpass", [1500, 5000]) * np.exp(-t * 60) * 0.3
    return norm(reverb(sub + body + click, 2.8, 0.3, 2500), 0.6)


def paper(d=0.5):
    t = t_axis(d)
    crack = filt(noise(d), "bandpass", [1500, 7000]) * (rng.random(_n(d)) > 0.97) * 3
    rust = filt(noise(d), "bandpass", [2000, 6000]) * 0.3
    return norm(stereo((crack + rust) * np.sin(np.pi * t / d), 0.5), 0.3)


def clicks(d, rate=7, seed=5):
    """distant keyboard typing"""
    r = np.random.default_rng(seed)
    x = np.zeros(_n(d), np.float32)
    tt = r.uniform(0.1, 0.3)
    while tt < d - 0.05:
        s = _n(tt); x[s:s + 200] += r.standard_normal(200) * np.exp(-np.linspace(0, 9, 200)) * r.uniform(0.5, 1)
        tt += r.exponential(1 / rate) + 0.04
    return norm(reverb(filt(x, "bandpass", [1500, 6000]), 0.8, 0.3), 0.25)


def room_tone(d):
    t = t_axis(d)
    hum = np.sin(2 * np.pi * 60 * t) * 0.02 + np.sin(2 * np.pi * 120 * t) * 0.01
    air = filt(noise(d, "pink"), "bandpass", [80, 1200]) * 0.2
    return norm(stereo(hum + air, 1.0), 0.3)



def engine(d, near=((0, 1),), rpm=1500, cyl=6, seed=2, wet=0.0):
    """period petrol car / truck heard from outside. near = [(t, 0..1)] distance curve (doppler-ish pitch rise on
    approach, fall after the peak). Firing rate = rpm/60*cyl/2. wet > 0 adds tyre hiss on a wet road."""
    r = np.random.default_rng(seed)
    t = t_axis(d); k = env(d, list(near))
    dk = np.gradient(k) * SR                        # approaching (dk>0) → higher pitch
    f = rpm / 60 * cyl / 2 * (1 + np.clip(dk, -1.5, 1.5) * 0.05) * (1 + 0.02 * np.sin(2 * np.pi * 0.7 * t))
    ph = np.cumsum(f) / SR
    fire = (np.mod(ph, 1) < 0.18).astype(np.float32) * r.uniform(0.8, 1.0, len(t)).astype(np.float32)
    body = filt(fire, "lowpass", 420, 4) * 1.4 + filt(fire, "bandpass", [500, 1800]) * 0.25
    exhaust = filt(noise(d, "brown"), "lowpass", 160) * 0.4
    tyres = filt(noise(d), "bandpass", [1500, 7000]) * 0.18 * wet
    near_mix = body + exhaust + tyres
    far_mix = filt(body * 0.8 + exhaust, "lowpass", 380) + tyres * 0.15
    x = far_mix * (1 - k) + near_mix * k
    x *= 0.05 + 0.95 * k ** 1.5
    return norm(stereo(x, 0.5), 0.5) * float(np.max(0.05 + 0.95 * k ** 1.5))


def birdsong(d, birds=3, seed=4, density=0.6):
    """small songbirds: fast chirps and trills (frequency sweeps 2–6 kHz) at random, a little room on them."""
    r = np.random.default_rng(seed)
    x = np.zeros(_n(d), np.float32)
    for b in range(birds):
        f0 = r.uniform(2400, 4800); tt = r.uniform(0, 1.0)
        while tt < d - 0.4:
            n = r.integers(2, 7)
            for k in range(n):  # a phrase of n chirps
                cd = r.uniform(0.04, 0.11); tc = t_axis(cd)
                sweep = f0 * (1 + r.uniform(-0.35, 0.35) * tc / cd)
                c = np.sin(2 * np.pi * np.cumsum(sweep) / SR) * np.sin(np.pi * tc / cd) ** 2
                s0 = _n(tt); x[s0:s0 + len(c)] += c[: len(x) - s0] * r.uniform(0.4, 1.0)
                tt += cd + r.uniform(0.02, 0.08)
            tt += r.exponential(1.2 / density)
    return norm(reverb(stereo(filt(x, "highpass", 1500), 0.8), 1.0, 0.2), 0.3)


def footsteps(d, rate=1.8, surface="gravel", seed=6):
    """walking: gravel crunches (noisy, 1–6 kHz) or soft earth thuds, at `rate` steps per second."""
    r = np.random.default_rng(seed)
    x = np.zeros(_n(d), np.float32); tt = 0.1
    while tt < d - 0.2:
        sd = 0.16; e = np.exp(-np.linspace(0, 7, _n(sd)))
        if surface == "gravel":
            st = filt(r.standard_normal(_n(sd)), "bandpass", [900, 6000]) * e * (r.random(_n(sd)) > 0.55) * 1.5
            st += filt(r.standard_normal(_n(sd)), "lowpass", 300) * e * 0.4
        else:
            st = filt(r.standard_normal(_n(sd)), "lowpass", 400) * e
        s0 = _n(tt); x[s0:s0 + len(st)] += st[: len(x) - s0] * r.uniform(0.7, 1.0)
        tt += 1 / rate * r.uniform(0.94, 1.06)
    return norm(stereo(x, 0.3), 0.35)


def creak(d, rate=1.8, f=900, seed=8):
    """small rhythmic squeaks (pram springs, cart axle, leather)"""
    r = np.random.default_rng(seed)
    x = np.zeros(_n(d), np.float32); tt = 0.3
    while tt < d - 0.2:
        cd = 0.12; tc = t_axis(cd)
        c = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.3 * tc / cd) + 40 * r.standard_normal(len(tc))) / SR) * np.sin(np.pi * tc / cd)
        s0 = _n(tt); x[s0:s0 + len(c)] += c[: len(x) - s0] * 0.5
        tt += 1 / rate
    return norm(stereo(filt(x, "bandpass", [500, 3000]), 0.2), 0.2)


def bolt(d=0.6):
    """rifle bolt worked: two metallic clacks (up-back, forward-down)"""
    x = np.zeros(_n(d), np.float32)
    for t0, f in ((0.05, 3200), (0.32, 2600)):
        n = _n(0.05); e = np.exp(-np.linspace(0, 10, n))
        c = (filt(rng.standard_normal(n), "bandpass", [f * 0.6, f * 1.6]) + np.sin(2 * np.pi * f * np.arange(n) / SR) * 0.4) * e
        s0 = _n(t0); x[s0:s0 + n] += c
    return norm(reverb(stereo(x, 0.2), 0.5, 0.2), 0.4)


def tick(d=0.12, f=1800):
    """UI tick / map pop"""
    t = t_axis(d)
    return norm(stereo(np.sin(2 * np.pi * f * t) * np.exp(-t * 60) + filt(noise(d), "highpass", 3000) * np.exp(-t * 90) * 0.3), 0.3)

# ---------------------------------------------------------------- music
NOTE = {n: i for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name):
    """'D2', 'A#3', 'Bb3' → Hz"""
    n, o = name[:-1], int(name[-1])
    n = n.replace("Db", "C#").replace("Eb", "D#").replace("Gb", "F#").replace("Ab", "G#").replace("Bb", "A#")
    return 440.0 * 2 ** ((NOTE[n] + 12 * (o + 1) - 69) / 12)


def _saw(f, t, harm=24, detune=0.0):
    ph = 2 * np.pi * f * (1 + detune) * t
    nyq = int(min(harm, (SR / 2) // max(f, 1)))
    return sum(np.sin(k * ph) / k for k in range(1, nyq + 1))


def pad(notes, d, bright=0.4, attack=1.5, release=2.0):
    """sustained dark chord: detuned saws per note, low-passed; bright 0..1 opens the filter."""
    t = t_axis(d)
    x = np.zeros((len(t), 2), np.float32)
    for i, n in enumerate(notes):
        f = hz(n)
        l = _saw(f, t, 16, -0.003) + _saw(f, t, 16, 0.004)
        r = _saw(f, t, 16, 0.002) + _saw(f, t, 16, -0.005)
        x += np.stack([l, r], 1) / len(notes)
    x = filt(x, "lowpass", 250 + 2200 * bright, 2)
    x *= env(d, [(0, 0), (attack, 1), (max(attack, d - release), 1), (d, 0)])[:, None]
    return norm(x, 0.45)


def pulse(note, d, bpm=96, div=2, bright=0.35, accent=4):
    """bass ostinato: short filtered saw plucks on every 1/div beat, accent every `accent` steps."""
    t = t_axis(d)
    step = 60 / bpm / div
    f = hz(note)
    x = np.zeros(len(t), np.float32)
    ln = _n(step * 0.9)
    tt = np.arange(ln) / SR
    one = (_saw(f, tt, 20) + 0.5 * np.sin(2 * np.pi * f / 2 * tt)) * np.exp(-tt * 9)
    for k, s in enumerate(range(0, len(t), _n(step))):
        j = min(len(x), s + ln); x[s:j] += one[: j - s] * (1.0 if k % accent == 0 else 0.6)
    x = filt(x, "lowpass", 180 + 1500 * bright, 2)
    return norm(stereo(x, 0.3), 0.45)


def strings(notes, d, attack=2.0, release=2.0):
    """high sustained line [(t_start, note), ...] with vibrato: a thin, uneasy violin-section colour."""
    t = t_axis(d)
    x = np.zeros(len(t), np.float32)
    pts = list(notes) + [(d, None)]
    for (t0, n), (t1, _) in zip(pts, pts[1:]):
        a, b = _n(t0), _n(t1)
        tt = t[a:b] - t0
        f = hz(n) * (1 + 0.004 * np.sin(2 * np.pi * 5.2 * tt))
        ph = 2 * np.pi * np.cumsum(f) / SR
        x[a:b] += sum(np.sin(k * ph) * (0.6 ** k) for k in range(1, 7)) * np.minimum(1, tt / 0.3) * np.minimum(1, (t1 - t0 - tt) / 0.3)
    x = filt(x, "lowpass", 3500) * env(d, [(0, 0), (attack, 1), (d - release, 1), (d, 0)])
    return norm(reverb(stereo(x, 1.0), 2.5, 0.45), 0.35)


def swell(notes, d, peak_at=None):
    """crescendo chord that peaks at peak_at (default: end) then cuts: builds into a cut or reveal."""
    p = peak_at or d
    x = pad(notes, d, bright=0.6, attack=0.05, release=0.05)
    return x * env(d, [(0, 0), (p, 1), (min(d, p + 0.08), 0), (d, 0)])[:, None] ** 1.5
