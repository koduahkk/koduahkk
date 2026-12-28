"""Pictures for the thumbnails of The Hunt for Bin Laden (2). /opt/bpy/bin/python scenes.py [--draft] [--only yard,rhino,tape]"""
import os, sys, math
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H + "/../../../.claude/skills/youtube-thumbnails/scripts")
from stage import *
R = H + "/../../bin-laden-raid/assets/"; A = R + "models/"; STAT = "all_animations_max_motextr_static/"; WALK = "all_animations_max_motextr_xy/m_walk_neutral_01"; FONT = H + "/../../../.claude/skills/youtube-thumbnails/assets/fonts/Inter-Bold.otf"
E = lambda k, d: float(os.environ.get(k, d))


def only(l, objs):
    c = bpy.data.collections.new("lit"); [c.objects.link(x) for o in objs for x in [o, *o.children_recursive]]; l.light_linking.receiver_collection = c; return l


ARMS = {"L UpperArm": (.17, .02, -1), "R UpperArm": (-.17, .02, -1), "L Forearm": (.05, -.12, -1), "R Forearm": (-.05, -.12, -1)}


ARMS2 = {"L UpperArm": (-.1, .5, -1), "R UpperArm": (.2, -.3, -1), "L Forearm": (-.05, .5, -1), "R Forearm": (.1, -.5, -1)}


def robe(at, top, low, m, w=.25, d=.15, flare=1.35, yaw=0, folds=9):
    """a long loose shirt that falls from the shoulders: rings of points, with folds that grow towards the hem"""
    n, k = 72, 16; V = []
    for i in range(k):
        t = i / (k - 1); s = (.62 + .38 * min(1, t * 5)) * (1 + (flare - 1) * t)
        for j in range(n):
            a = 2 * math.pi * j / n; f = 1 + .05 * t * math.sin(folds * a + 1.3) + .02 * t * math.sin(5 * a + t * 3); V.append((w * s * f * math.cos(a), d * s * f * math.sin(a), top + (low - top) * t))
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k - 1) for j in range(n)]; o = mesh("robe", V, F, m, True); o.location = at; o.rotation_euler = (0, 0, yaw); return o


def shot_yard():
    """a walled yard from above: one man, a path he has worn in a circle, and a shadow twice as long as he is"""
    studio(110); T = 5.5; W = mat("wall", "#a9a49a", .85, bump=.35, scale=5, vary=.25); top = mat("top", "#c9c3b6", .8, bump=.2, scale=9)
    mesh("ground", [(-60, -60, -.02), (60, -60, -.02), (60, 60, -.02), (-60, 60, -.02)], [(0, 1, 2, 3)], mat("out", "#1a1d18", .95, bump=.4, scale=1.5, vary=.5))
    g = mat("grass", "#5d6a35", .95, bump=.6, scale=3.2, vary=.45); mesh("yard", [(-7, -4.6, 0), (7, -4.6, 0), (7, 4.6, 0), (-7, 4.6, 0)], [(0, 1, 2, 3)], g)
    for (x, y, a, b) in ((0, 4.8, 14.8, .4), (0, -4.8, 14.8, .4), (-7.2, 0, .4, 10), (7.2, 0, .4, 10)):
        box((a, b, T), (x, y, T / 2), W, .03); box((a + .14, b + .14, .16), (x, y, T + .08), top, .02)
        for k in range(-8, 9):
            u = k * (max(a, b) / 16); box((.12, .5, T) if a > b else (.5, .12, T), (x + u, y, T / 2) if a > b else (x, y + u, T / 2), W, .02) if abs(u) < max(a, b) / 2 else None
    n = 160; V = []; import random; q = random.Random(4)
    for i in range(n):
        t = 2 * math.pi * i / n; w = .3 + .07 * math.sin(5 * t + 1) + .05 * math.sin(11 * t) + q.uniform(-.03, .03); r = 2.35 + .1 * math.sin(3 * t); V += [((r - w) * 1.35 * math.cos(t), (r - w) * math.sin(t), .012), ((r + w) * 1.35 * math.cos(t), (r + w) * math.sin(t), .012)]
    mesh("path", V, [(2 * i, 2 * i + 1, (2 * i + 3) % (2 * n), (2 * i + 2) % (2 * n)) for i in range(n)], mat("path", "#c2a878", .95, bump=.4, scale=6, vary=.2))
    S = 1.45; P = (2.75, -1.35, 0); w = mat("cloth", "#f1ece0", .85, bump=.2, scale=30); p = person("Male_Adult_18", height=1.93 * S, at=P, yaw=2.5, act=WALK, frame=10, m=w, aims=ARMS2); rb = robe(P, 1.56 * S, .5 * S, w, .27 * S, .19 * S, 1.25, 2.5); hat = tube(.27 * S, .025, (P[0], P[1], 1.8 * S), mat("hat", "#15130f", .9), "z", .01); hat2 = tube(.13 * S, .2, (P[0], P[1], 1.87 * S), mat("hat", "#15130f", .9), "z", .05)
    sun = lamp((26, -9, 13.5), (0, 0, 0), 62000, .15, "#ffd49a", spot=34, soft=.15); c = bpy.data.collections.new("cast"); [c.objects.link(x) for o in (p, rb, hat, hat2) for x in [o, *o.children_recursive]]; sun.light_linking.blocker_collection = c; lamp((-4, 6, 26), (0, 0, 0), 1500, 8, "#7fa3dc")
    camera((.0, -7, 18.5), (.0, .1, 0), 46); shoot("yard", [p, rb, hat, hat2])


def slab(root, z):
    """take away the piece of road that was scanned together with the car"""
    import bmesh
    for o in root.children_recursive:
        if o.type != "MESH": continue
        b = bmesh.new(); b.from_mesh(o.data); b.transform(o.matrix_world); b.normal_update(); bmesh.ops.delete(b, geom=[f for f in b.faces if max(v.co.z for v in f.verts) < z or (max(v.co.z for v in f.verts) < z + .18 and abs(f.normal.z) > .55)], context="FACES"); b.transform(o.matrix_world.inverted()); b.to_mesh(o.data); b.free()


def patch(px, py, size, m, turn=0):
    """a plain piece over a sign, a sticker or a number plate, laid on whatever the camera sees at that point (0-1, from the top left)"""
    sc = bpy.context.scene; bpy.context.view_layer.update(); c = sc.camera; f = c.data.view_frame(scene=sc); a, b, d, e = f; o = c.matrix_world.translation; q = c.matrix_world @ Vector((d.x + (a.x - d.x) * px, a.y + (b.y - a.y) * py, a.z)); hit, at, n, *_ = sc.ray_cast(bpy.context.evaluated_depsgraph_get(), o, (q - o).normalized()); assert hit
    return box(size, at + Vector((0, -.018, 0)), m, .004, (0, turn, 0))


def cover(at, r, yaw=0):
    """the cover of a spare wheel, with the rhinoceros printed on it"""
    c = mat("cover", "#f4efe2", .75, coat=0, bump=.05, scale=6); t = tube(r, r * .55, at, c, "y", r * .09); t.rotation_euler.z = 0
    blk = mat("ringk", "#141414", .5, coat=.3); k = ring(r * .86, r * .022, (at[0], at[1] - r * .285, at[2]), blk, (math.pi / 2, 0, 0)); k.scale = (1, 1, .3)
    im = bpy.data.images.load(R + "img/rhino.png"); w, h = im.size; W = r * 1.5; hh = W * h / w; y = at[1] - r * .285
    m = bpy.data.materials.new("print"); m.use_nodes = True; N = m.node_tree; x = N.nodes.new("ShaderNodeTexImage"); x.image = im; b = N.nodes["Principled BSDF"]; g = N.nodes.new("ShaderNodeGamma"); g.inputs["Gamma"].default_value = 2.1; N.links.new(x.outputs["Color"], g.inputs["Color"]); N.links.new(g.outputs["Color"], b.inputs["Base Color"]); N.links.new(x.outputs["Alpha"], b.inputs["Alpha"]); b.inputs["Roughness"].default_value = .8
    d = mesh("print", [(at[0] - W / 2, y, at[2] - hh / 2), (at[0] + W / 2, y, at[2] - hh / 2), (at[0] + W / 2, y, at[2] + hh / 2), (at[0] - W / 2, y, at[2] + hh / 2)], [(0, 1, 2, 3)], m); u = d.data.uv_layers.new()
    for l, c2 in zip(u.data, ((0, 0), (1, 0), (1, 1), (0, 1))): l.uv = c2
    return [t, k, d]


def shot_rhino():
    """the back of a white jeep, caught in the headlights of the car that follows it"""
    studio(120); floor("concrete", "#16130f"); j = load(A + "jimny/scene.gltf", length=4.32, at=(0, 2.2, -.42), yaw=E("YAW", -math.pi / 2)); slab(j, .06); a, b = bounds(j); print("jeep", a, b)
    X = cover((.33, a.y - .02, 1.06), .43)
    for x in (-.43, .52): box((.13, .03, .085), (x, a.y + .1, .645), neon("#ff1208", 3.2), .012); lamp((x, a.y - .05, .645), (x, a.y - 2, .4), 9, .12, "#ff2010")
    lamp((-1.2, -9, 1.3), (0, a.y, .9), 2600, .2, "#fff0cf", spot=26, soft=.5); lamp((1.6, -9, 1.2), (0, a.y, .9), 1200, .2, "#fff0cf", spot=26, soft=.5); lamp((-3, 7, 3), (0, 1, 1.4), 900, 1.2, "#5d86d6"); lamp((3, 7, 3), (0, 1, 1.4), 900, 1.2, "#5d86d6")
    fog(.018, (20, 24, 8), (0, 5, 4.02), "#d8c6a4"); camera((E("PX", -.35), a.y - 3.1, 1.0), (.14, a.y, 1.03), 50); W = mat("panel", "#c9cac4", .6); D = mat("pane", "#071318", .6); X += [patch(.314, .652, (.35, .02, .2), mat("plate", "#26282b", .6, bump=.1)), patch(.283, .348, (.15, .012, .11), D), patch(.319, .358, (.05, .012, .05), D), patch(.258, .438, (.15, .012, .05), W), patch(.413, .872, (.17, .02, .09), mat("rubber", "#0d0d0e", .7))]; shoot("rhino", [j, *X])


def shot_tape():
    """a very tall man in a bright doorway, and a tape measure beside him"""
    studio(110); fl = floor("concrete", "#1b1a18"); wall = mat("wall", "#6d675c", .9, bump=.3, scale=5, vary=.2); w, h = 1.12, 2.16
    for (s, at) in (((6, .2, 5), (-w / 2 - 3, 0, 2.5)), ((6, .2, 5), (w / 2 + 3, 0, 2.5)), ((w, .2, 5 - h), (0, 0, h + (5 - h) / 2))): box(s, at, wall, 0)
    fr = mat("frame", "#2b1a10", .5, coat=.3); [box((.1, .28, h + .1), (x * (w / 2 + .05), 0, h / 2), fr, .012) for x in (-1, 1)]; box((w + .2, .28, .1), (0, 0, h + .05), fr, .012)
    box((8, .1, 5), (0, 4.5, 2.5), mat("light", "#ffe9bd", .9, glow="#ffae45", power=1.7), 0)
    K = mat("dark", "#0b0b0c", .9); P = (0, .12, 0); p = person(os.environ.get("MAN", "Male_Adult_05"), height=1.95, at=P, yaw=0, act=STAT + "m_idle_neutral_01", frame=12, m=K, aims=ARMS); smooth(p, 1); rb = robe(P, 1.5, .5, K, .235, .165, 1.16)
    Y = mat("blade", "#ffc400", .38, coat=.4); ink = mat("ink", "#0c0c0c", .5); red = mat("redink", "#c81408", .5); bx, by = .82, -.13; bl = box((.24, .008, 2.5), (bx, by, 1.4), Y, .002); X = [bl]
    for i in range(1, 94):
        z = i * .3048 / 12; L = .24 if i % 12 == 0 else .1 if i % 3 == 0 else .06; X.append(box((L, .004, .006 if i % 12 else .012), (bx - .12 + L / 2, by - .006, z), red if i % 12 == 0 else ink, 0))
        if i % 12 == 0 and i < 84:
            bpy.ops.object.text_add(location=(bx + .045, by - .008, z + .035), rotation=(math.pi / 2, 0, 0)); t = bpy.context.object; t.data.body = str(i // 12); t.data.size = .24; t.data.align_x = "CENTER"; t.data.extrude = .001; t.data.font = bpy.data.fonts.load(FONT); t.data.materials.append(ink); X.append(t)
    c = load(A + "tapemeasure/scene.gltf", height=.42, at=(bx + .05, by - .16, 0), yaw=E("CY", .5), keep=lambda o: not any(k in o.name for k in ("Blade", "Tip"))); X.append(c)
    only(lamp((1.9, -3.2, 2.6), (bx, by, 1.2), 170, .8, "#fff3d6"), X); only(lamp((2.4, .1 - 1.2, 1.4), (bx, by, 1.2), 60, .5, "#ffffff"), X); lamp((-3.5, -3, 3.4), (0, 0, 1.4), 60, 2.5, "#6f92cf")
    fog(.03, (10, 12, 4.9), (0, 0, 2.48), "#ffe6b8"); camera((.14, -4.3, 1.45), (.14, 0, 1.4), 58); shoot("tape", [p, rb, *X])


for n, f in list(globals().items()):
    if n.startswith("shot_") and want(n[5:]): f()
