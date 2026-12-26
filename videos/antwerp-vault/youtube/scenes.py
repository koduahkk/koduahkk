"""Pictures for the thumbnails of The Impossible Vault. /opt/bpy/bin/python scenes.py [--draft] [--only bag,door,trail]"""
import os, sys, random, math
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H + "/../../../.claude/skills/youtube-thumbnails/scripts")
from stage import *
BAG = H + "/models/rubbish_bag/scene.gltf"; GREEN = "#17ff7a"; WALK = float(os.environ.get("WALK", 19))


def deposit_wall(cols, rows, w=.42, h=.26, y=0, x0=0, z0=0, torn=.6, seed=3, look=None, lit=None):
    """steel deposit boxes; torn = share of them ripped open"""
    R = random.Random(seed); fr = steel("#6d7278", .4); dr = steel("#a8adb3", .3); dark = mat("dark", "#050506", .9); knob = steel("#d8dade", .2)
    for i in range(cols):
        for j in range(rows):
            x = x0 + (i - (cols - 1) / 2) * w; z = z0 + (j + .5) * h; op = R.random() < torn
            for sx in (-1, 1): box((.014, .5, h), (x + sx * w / 2, y + .25, z), fr, 0)
            for sz in (-1, 1): box((w, .5, .012), (x, y + .25, z + sz * h / 2), fr, 0)
            box((w, .01, h), (x, y + .5, z), dark, 0)
            a = R.uniform(1.0, 2.3) if op else 0; dw, dh = w - .03, h - .026; d = box((dw, .022, dh), (x, y - .012, z), dr, .004)
            parts = [d, tube(.022, .03, (x + dw * .3, y - .034, z), knob, "y", .003, 24)] + [tube(.013, .02, (x + dw * (.12 - k * .1), y - .03, z), knob, "y", .002, 20) for k in range(3)]
            if op:
                p = Vector((x - dw / 2, y - .012, z)); M = Matrix.Translation(p) @ Matrix.Rotation(-a, 4, "Z") @ Matrix.Rotation(R.uniform(-.08, .08), 4, "Y") @ Matrix.Translation(-p)
                for q in parts: q.matrix_world = M @ q.matrix_basis


def crumbs(n, at, spread, m, lo=.012, hi=.03, seed=1, cut="step", z=0):
    R = random.Random(seed); out = []
    for k in range(n): a = R.uniform(0, 6.28); r = spread * R.random() ** .8; s = R.uniform(lo, hi); out.append(stone(s, (at[0] + r * math.cos(a), at[1] + r * math.sin(a) * .7, z + s * .3), (R.uniform(1.0, 2.1), R.uniform(-.5, .5), R.uniform(0, 6)), m, cut))
    return out


def only(lamp, objs):
    """this lamp lights these things and nothing else"""
    c = bpy.data.collections.new("lit"); [c.objects.link(o) for o in objs]; lamp.light_linking.receiver_collection = c


def empty_box(at, yaw, swing=1.9, w=.62, h=.295, d=.55):
    """one deposit box out of the vault: open at the front, its little door hanging wide, nothing inside"""
    S = steel("#aab0b7", .3); IN = steel("#7c838b", .42); K = steel("#e2e4e8", .18); t = .018; P = [box((w, t, h), (0, d, h / 2), IN, .002)]
    P += [box((t, d, h), (x * (w - t) / 2, d / 2, h / 2), S, .004) for x in (-1, 1)] + [box((w - 2 * t, d, t), (0, d / 2, z), S, .004) for z in (t / 2, h - t / 2)]
    D = [box((w - .01, .026, h - .01), (0, -.016, h / 2), S, .006), box((w - .10, .012, h - .09), (0, -.034, h / 2), IN, .004), tube(.036, .04, (w * .32, -.052, h / 2), K, "y", .004, 32)] + [tube(.02, .03, (w * (.14 - k * .11), -.048, h / 2), K, "y", .003, 24) for k in range(3)]
    bpy.context.view_layer.update(); p = Vector((-w / 2, -.016, 0)); M = Matrix.Translation(p) @ Matrix.Rotation(-swing, 4, "Z") @ Matrix.Translation(-p); G = Matrix.Translation(at) @ Matrix.Rotation(yaw, 4, "Z")
    for q in D: q.matrix_world = M @ q.matrix_world
    for q in P + D: q.matrix_world = G @ q.matrix_world
    return P + D


def shot_bag():
    """one rubbish bag, lit like a jewel; empty boxes on one side, a few stones on the other"""
    studio(110); floor("gloss", "#08090a"); b = load(BAG, height=1.15, yaw=.35)
    key(b, 120, -1, size=1.0); rim(b, 520, 1, size=.8); rim(b, 420, -1, size=.8); lamp((0, 1.6, 3.2), b, 260, 1.4)
    B = empty_box((-1.09, -.16, 0), -.34, 1.42) + empty_box((-1.09, .02, .30), .12, 1.72)
    for l in (lamp((-.7, -3.0, 1.5), (-1.15, 0, .3), 62, .35, "#e6eeff"), lamp((-1.5, -2.6, .45), (-1.05, .2, .14), 22, .2, "#dfe9ff"), lamp((-2.4, .9, 1.5), (-1.2, 0, .3), 120, .4, "#cfe0ff"), lamp((-1.1, .5, 1.7), (-1.1, .1, .3), 60, .5, "#e6eeff")): only(l, B)
    em = mat("em", "#06c257", .03, glass=.7, ior=1.58, glow=GREEN, power=.10, coat=1); di = mat("di", "#ffffff", 0., glass=1., ior=2.0, glow="#dcebff", power=.02)
    crumbs(3, (.84, -.90, 0), .09, em, .06, .085, seed=5); lamp((.88, -.9, .4), (.86, -.84, 0), 3, .1, GREEN)
    D = [stone(z, (x, y, z * .40), (r, t, q), di, "round") for z, x, y, r, t, q in [(.37, .90, -.20, 1.0, .25, .3), (.27, 1.24, .10, .85, -.5, 1.4), (.20, .63, -.62, 1.1, .5, 2.4), (.17, 1.08, -.66, .8, -.2, .9)]]
    for k in range(9): a = k * .7; only(lamp((.95 + 1.1 * math.cos(a), -.35 + 1.1 * math.sin(a), .35 + .22 * (k % 4)), (.95, -.25, .12), 44, None, shape=(.09, .5), color="#ffffff" if k % 3 else "#a9d0ff"), D)
    lamp((1.1, .7, 1.0), (1.1, -.4, 0), 14, .3, "#dbe8ff")
    camera((0, -5.8, .66), (0, 0, .87), 56); shoot("bag", [b, *B])


def shot_door():
    """the great door stands open; what lies in its light is a rubbish bag"""
    studio(110); floor("concrete", "#1b1d20"); wall = mat("wall", "#24272b", .8, bump=.3, scale=8); S = steel("#7d838b", .3); D = steel("#555b63", .36); B = steel("#c9cdd2", .18)
    W, HH, T = 1.5, 2.5, .42
    for x in (-1, 1): box((5, .7, 6), (x * (W / 2 + 2.5), .35, 3), wall, 0)
    box((W + .02, .7, 3.5), (0, .35, HH + 1.75), wall, 0)
    for x in (-1, 1): box((.16, .8, HH + .17), (x * (W / 2 + .08), .32, HH / 2 + .08), S, .02)
    box((W - .005, .8, .16), (0, .32, HH + .08), S, .02)
    hinge = Vector((W / 2 + .05, -.1, 0)); parts = [box((W + .1, T, HH), (0, -T / 2 - .1, HH / 2 + .02), D, .03), box((W - .2, .12, HH - .24), (0, .02, HH / 2 + .02), S, .03)]
    f = -T - .1
    parts += [box((W - .22, .05, HH - .3), (0, f - .02, HH / 2 + .02), S, .02), tube(.30, .06, (0, f - .07, 1.35), D, "y", .01), tube(.07, .26, (0, f - .16, 1.35), B, "y", .01), ring(.27, .022, (0, f - .24, 1.35), B, (math.pi / 2, 0, 0))]
    for k in range(5): a = k * 2 * math.pi / 5; s = box((.03, .03, .25), (math.sin(a) * .14, f - .24, 1.35 + math.cos(a) * .14), B, .01, (0, a, 0)); parts.append(s)
    parts += [tube(.10, .09, (0, f - .07, 1.85), B, "y", .01)] + [tube(.045, .2, (-W / 2 - .08, -T / 2 - .1, z), B, "x", .008) for z in (.35, .8, 1.25, 1.7, 2.15)]
    for z in (.4, 2.1): parts.append(tube(.09, .34, (hinge.x, f + .12, z), S, "z", .01))
    bpy.context.view_layer.update(); M = Matrix.Translation(hinge) @ Matrix.Rotation(math.radians(112), 4, "Z") @ Matrix.Translation(-hinge)
    for p in parts: p.matrix_world = M @ p.matrix_world
    b = load(BAG, height=.8, at=(-.3, -1.9, 0), yaw=.5)
    lamp((0, 3.2, 1.7), (-.15, -2, .2), 2200, .2, "#fff4e0", spot=70, soft=.4); deposit_wall(11, 11, y=3.4, torn=.6, seed=9); lamp((0, 1.4, 3.6), (0, 3.4, 1.2), 1500, 1.5, "#fff1d8"); box((6, .1, .1), (0, 2.2, 3.7), mat("glow", "#ffffff", glow="#fff1d8", power=12), 0)
    lamp((-3.2, -3.4, 3), (0, 0, 1.2), 110, 2, "#9fc0ff"); lamp((2.6, -4, 3.2), (1.2, -1, 1.2), 120, 1.6, "#bcd2ff"); fog(.012, (9, 9, 5), (0, -.4, 2.5))
    camera((-1.0, -7.4, .95), (-.12, 0, 1.12), 45); shoot("door", [b])


def shot_trail():
    """he walks away with the rubbish, and does not see what he leaves behind"""
    studio(110); floor("concrete", "#15181c"); em = mat("em", "#06c257", .03, glass=.7, ior=1.58, glow=GREEN, power=.10, coat=1)
    p = person("Male_Adult_18", at=(1.15, 2.1, 0), yaw=math.pi, m=mat("cloth", "#1c2027", .8, bump=.25, scale=40), act="all_animations_max_motextr_xy/m_walk_neutral_01", frame=WALK, aims={"R UpperArm": (.5, -.05, -1), "R Forearm": (.42, .12, -1), "L UpperArm": (-.22, .3, -1), "L Forearm": (-.12, .6, -1)})
    b = hold(p, load(BAG, height=.78, yaw=.4)); smooth(p, 1); print("bag bottom", bounds(b)[0].z)
    R = random.Random(12)
    for k in range(24):
        t = (k / 23) ** 1.15; y = -2.0 + t * 3.95; x = -1.25 + 2.3 * t + .42 * math.sin(t * 7.5) + R.uniform(-.07, .07); s = R.uniform(.055, .085); stone(s, (x, y, s * .32), (R.uniform(1.1, 1.9), R.uniform(-.4, .4), R.uniform(0, 6)), em, "step")
        if k % 2 == 0: lamp((x, y, .22), (x, y, 0), 2.4, .05, GREEN)
    lamp((-1.5, 6.4, 5.2), p, 1500, .5, "#dfe9ff", spot=40, soft=.8); lamp((4.2, 4.6, 3.6), p, 420, .8, "#cfe0ff"); lamp((-2.2, 3.7, 3.2), p, 360, .8, "#cfe0ff"); lamp((-1.5, -4, 3), (0, -1, 0), 50, 1.5, "#a9c4ff")
    fog(.004, (14, 16, 6), (0, 4, 3), "#dbe6ff"); camera((-.2, -4.3, 1.75), (.34, .85, .66), 44); shoot("trail", [p, b])


for n, f in list(globals().items()):
    if n.startswith("shot_") and want(n[5:]): f()
