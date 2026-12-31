"""Second set of thumbnail pictures for The Man in the Last Row. /opt/bpy/bin/python scenes2.py [--draft] [--only fall,aisle,runway]"""
import os, sys, math, random
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from scenes import *
SIT = lambda w: {"L Thigh": (w, -1, -.02), "R Thigh": (-w, -1, -.02), "L Calf": (0, .06, -1), "R Calf": (0, .06, -1)}
LAP = {"L UpperArm": (.16, -.2, -1), "L Forearm": (-.35, -1, -.1), "R UpperArm": (-.16, -.2, -1), "R Forearm": (.35, -1, -.1)}


def soft(o, n=2):
    m = o.modifiers.new("s", "SUBSURF"); m.levels = m.render_levels = n
    for p in o.data.polygons: p.use_smooth = True
    return o


def chute(Q):
    """the parachute on the back of somebody who stands at Q and looks along -y"""
    K = mat("pack", "#6d6c48", .92, bump=.6, scale=45); T = mat("strap", "#d8d2b4", .9, bump=.3, scale=60); Q = Vector(Q); X = [soft(box((.37, .20, .50), Q + Vector((0, .20, 1.22)), K, .05)), soft(box((.27, .05, .30), Q + Vector((0, .30, 1.22)), K, .015))]
    X += [box((.36, .008, .035), Q + Vector((0, .327, z)), T, .002) for z in (1.14, 1.30)]; X.append(box((.03, .02, .32), Q + Vector((0, .325, 1.22)), mat("flap", "#4a4a30", .9), .004))
    for q in (-1, 1): X.append(box((.05, .24, .014), Q + Vector((q * .115, .06, 1.485)), T, .004, (-.1, 0, 0))); X.append(box((.045, .012, .34), Q + Vector((q * .165, .16, .92)), T, .003, (.35, 0, 0)))
    return X


def bill():
    """a plain twenty: numbers and frames, not a copy of real money"""
    from PIL import Image, ImageDraw, ImageFont; im = Image.new("RGB", (600, 256), "#b9c4a0"); q = ImageDraw.Draw(im); T = ImageFont.truetype(os.path.join(H, "../../../.claude/skills/youtube-thumbnails/assets/fonts/Inter-Bold.otf"), 62); q.rectangle((14, 14, 586, 242), outline="#2f4a2c", width=8); q.ellipse((215, 38, 385, 218), fill="#7f9270", outline="#2f4a2c", width=6)
    for p in ((30, 18), (492, 18), (30, 166), (492, 166)): q.text(p, "20", font=T, fill="#2f4a2c")
    a = np.asarray(im, np.float32)[::-1] / 255; pic = bpy.data.images.new("bill", 600, 256); pic.pixels = np.dstack([a, np.ones((256, 600))]).astype(np.float32).ravel().tolist(); pic.pack(); m = mat("bill", "#ffffff", .8); t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = pic; m.node_tree.links.new(t.outputs["Color"], m.node_tree.nodes["Principled BSDF"].inputs["Base Color"]); return m


def moneybag(at, w=.40, h=.40, d=.27, full=True):
    """a limp canvas bag, open at the top, full of bundles of twenties"""
    n, k = 96, 34; V = []; R = random.Random(6); P = [(R.uniform(0, 6.28), R.randint(3, 13)) for _ in range(7)]
    for i in range(k):
        t = i / (k - 1); s2 = (math.sin(min(1, t * 3.2) * math.pi / 2) ** .7) * (1.0 - .16 * t) if i else .02      # round at the bottom, a little narrower at the top
        for j in range(n):
            a = 2 * math.pi * j / n; f = 1 + sum(.016 * math.sin(m * a + p + 3 * t * (1 if m % 2 else -1)) for p, m in P) * (.5 + t); sq = 1 / max(abs(math.cos(a)) ** 3 + abs(math.sin(a)) ** 3, 1e-6) ** (1 / 3); V.append((w / 2 * s2 * f * math.cos(a) * sq, d / 2 * s2 * f * math.sin(a) * sq, h * (t + .03 * math.sin(3 * a + 1) * t - .02 * math.sin(math.pi * t) * math.sin(5 * a))))
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k - 1) for j in range(n)]; c = mat("canvas", "#cfc8b4", .95, bump=.5, scale=45, vary=.12); o = mesh("bag", V, F, c, True); so = o.modifiers.new("t", "SOLIDIFY"); so.thickness = .008; o.location = at; X = [o]; B = bill(); e = mat("sides", "#8f9a7c", .9, bump=.6, scale=200); bd = mat("band", "#e9e2cc", .7)
    for i in range(13 if full else 0):
        x, y = ((i % 5) - 2) * w * .112 + R.uniform(-.012, .012), (i // 5 - 1) * d * .25; z = h * (1.02 - .10 * (i // 5 == 0)) + R.uniform(-.02, .035); G = bpy.data.objects.new("g", None); bpy.context.collection.objects.link(G); L, W, T = .156, .066, .022
        b = box((W, T, L), (0, 0, 0), e, 0); pl = mesh("face", [(-W / 2, -T / 2 - .0006, -L / 2), (W / 2, -T / 2 - .0006, -L / 2), (W / 2, -T / 2 - .0006, L / 2), (-W / 2, -T / 2 - .0006, L / 2)], [(0, 1, 2, 3)], B); u = pl.data.uv_layers.new(); [setattr(u.data[q], "uv", v) for q, v in enumerate(((0, 1), (0, 0), (1, 0), (1, 1)))]; bb = box((W + .002, T + .003, .026), (0, 0, .012), bd, 0)
        for q in (b, pl, bb): q.parent = G; X.append(q)
        G.location = Vector(at) + Vector((x, y, z)); G.rotation_euler = (R.uniform(-.25, .12), R.uniform(-.3, .3), R.uniform(-.5, .5))
    bpy.context.view_layer.update(); return X


def dull(p, col=None):
    """hair that does not shine"""
    for o in p.children_recursive:
        for t in (o.material_slots if o.type == "MESH" else []):
            if t.material.name.startswith(("skinopacity", "skinhead")): B = t.material.node_tree.nodes["Principled BSDF"]; B.inputs["Roughness"].default_value = .95; B.inputs["Specular IOR Level"].default_value = .02


def shot_fall():
    """from the last step of the open stairs: he has just let go; forest and a river far below"""
    studio(130, "#24406e", E("AIR", 4.5)); g = E("G", -170); R = random.Random(11); riv = lambda y: 26 * math.sin(y * .021 + .6) + 9 * math.sin(y * .05)
    mesh("ground", [(-500, -500, g), (500, -500, g), (500, 500, g), (-500, 500, g)], [(0, 1, 2, 3)], mat("ground", "#13283a", 1.))
    ys = [y for y in range(-260, 300, 6)]; V = [(riv(y) + q * (9 + 2.5 * math.sin(y * .09)), y, g + 1.5) for y in ys for q in (-1, 1)]; mesh("river", V, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(ys) - 1)], mat("river", "#7fa6dc", .35, bump=.4, scale=.05, vary=.3, glow="#5f8fd6", power=E("RIV", .15)))
    t = mesh("tree", [(0, 0, 1), *[((.21 if k % 2 else .13) * math.cos(k * math.pi / 8), (.21 if k % 2 else .13) * math.sin(k * math.pi / 8), 0) for k in range(16)]], [(0, k + 1, (k + 1) % 16 + 1) for k in range(16)], mat("tree", "#2f5a55", .95)); t.location = (0, 0, g - 90)
    for _ in range(int(E("TREES", 6000))):
        x, y = R.uniform(-150, 150), R.uniform(-110, 190)
        if abs(x - riv(y)) < 13: continue
        h = R.uniform(14, 27); o = bpy.data.objects.new("t", t.data); bpy.context.collection.objects.link(o); o.location = (x, y, g); o.scale = (h * 1.1, h * 1.1, h); o.rotation_euler = (0, 0, R.uniform(0, 6))
    d = bpy.data.lights.new("moon", "SUN"); d.energy = E("MOON", 4); d.angle = .02; d.color = rgb("#9dc0ff"); o = bpy.data.objects.new("moon", d); bpy.context.collection.objects.link(o); aimed(o, Vector((1.1, -.5, -2.6)))
    p = dressed("Business_Male_01", dark=1.5, height=1.81, aims={"L UpperArm": (.8, .1, .55), "L Forearm": (.45, .25, .9), "R UpperArm": (-.95, .15, .2), "R Forearm": (-.6, .2, .8), "L Thigh": (.42, .1, -1), "L Calf": (.15, .75, -.7), "R Thigh": (-.35, -.1, -1), "R Calf": (-.2, .45, -.9)})
    dull(p); X = chute((0, 0, 0)); m = soft(sack((.30, .10, .82), .36, mat("canvas", "#d8cba4", .9, bump=.5, scale=26)), 1); X.append(m); M = Matrix.Translation((E("PX", .25), E("PY", 2.25), E("PZ", -2.75))) @ Matrix.Rotation(E("RZ", 2.55), 4, "Z") @ Matrix.Rotation(E("RX", 1.35), 4, "X") @ Matrix.Rotation(E("RY", .22), 4, "Y") @ Matrix.Translation((0, 0, -1.0)); bpy.context.view_layer.update()
    for q in [p, *X]: q.matrix_world = M @ q.matrix_world
    S = mat("step", "#6d7278", .4, .6, bump=.2, scale=40); Y = mat("edge", "#ffcc33", .5); W = []      # the last steps, warm light from the cabin
    for i in range(4): W.append(box((1.3, .27, .04), (0, -.95 + i * .29, -.55 - i * .21), S, .01)); W.append(box((1.3, .03, .012), (0, -.83 + i * .29, -.525 - i * .21), Y, .002))
    for q in (-1, 1): W.append(box((.05, 1.5, .16), (q * .67, -.45, -.86), S, .01, (-.63, 0, 0)))
    only(lamp((0, -1.2, 1.4), (0, 0, -1), 50, .5, "#ffb458"), W); c = M @ Vector((0, 0, 1)); only(lamp(c + Vector((-.6, -2.6, 3.0)), c, E("WARM", 170), .5, "#ffbd70"), [p, *X]); only(lamp(c + Vector((2.6, 2.2, .8)), c, E("COLD", 260), .8, "#7fb0ff"), [p, *X]); only(lamp(c + Vector((.6, 1.5, 2.2)), c, 40, .6, "#dfe9ff"), [p, *X])
    camera((E("CX", 0), E("CY", -.15), E("CZ", 1.0)), (E("LX", .1), E("LY", 1.75), E("LZ", -3)), E("LENS", 25)); shoot("fall", [p, *X])


def seat(x, y, m, c):
    soft(box((.50, .50, .16), (x, y, .42), m, .04), 1); soft(box((.50, .15, .84), (x, y + .30, .85), m, .05, (-.14, 0, 0)), 1); box((.40, .02, .22), (x, y + .218, 1.16), c, .008, (-.14, 0, 0)); [box((.05, .42, .05), (x + q * .28, y + .02, .62), mat("arm", "#22252b", .5), .015) for q in (-1, 1)]


def shot_aisle():
    """the empty plane at night: she turns round one last time, and he stands at the end of the aisle with the money"""
    studio(140, "#04060b", .4); m = mat("seat", "#1f4c72", .85, bump=.3, scale=60); c = mat("cloth", "#d8d2c0", .9, bump=.2); w = mat("wall", "#8d8a80", .6); n = 8; end = n * .92 + .5
    for i in range(n):
        for q in (-1, 1): [seat(q * x, i * .92, m, c) for x in (.64, 1.20, 1.76)]
    for q in (-1, 1): box((.06, 14, 2.6), (q * 2.08, 3, 1.3), w, 0); soft(box((.62, 14, .34), (q * 1.72, 3, 1.92), mat("rack", "#a7a498", .5), .08), 1); [box((.02, .26, .36), (q * 2.04, i * .92 - .25, 1.30), mat("window", "#0c1a34", .1, glow="#27457e", power=.9), .06) for i in range(n)]
    box((4.4, 14, .06), (0, 3, 2.28), w, 0); box((4.4, 14, .04), (0, 3, -.02), mat("carpet", "#101a2a", .95, bump=.3, scale=60), 0); o = E("OW", .50)
    for q in (-1, 1): box((2.1 - o, .08, 2.6), (q * (2.1 + o) / 2, end, 1.3), mat("bulk", "#4b4740", .8), 0)
    box((2 * o, .08, .28), (0, end, 2.14), mat("bulk2", "#4b4740", .8), 0); box((2.2, .05, 3), (0, end + 1.5, 1.4), mat("light", "#ffbf70", 1., glow="#ffb050", power=E("DOOR", 7)), 0)
    y = E("MY", 5.6); k = mat("dark", "#050505", .9); man = dressed("Business_Male_01", dark=.05, height=1.83, at=(E("MX", 0), y, 0), yaw=E("MW", .1), aims={"L UpperArm": (.18, -.03, -1), "L Forearm": (.10, -.10, -1), "R UpperArm": (-.22, -.03, -1), "R Forearm": (-.12, -.08, -1), "L Thigh": (.10, 0, -1), "R Thigh": (-.10, 0, -1)}); paint(man, k); bag = soft(sack((E("MX", 0) - .30, y - .05, .60), .36, k), 1)
    f = dressed(os.environ.get("WHO", "Female_Adult_15"), dye=(.72, .03, .06), height=1.68, at=(E("FX", -.30), E("FY", -.75), 0), yaw=math.pi + E("FW", -.25), aims={"L UpperArm": (-.18, .05, -1), "L Forearm": (-.05, .4, -1), "R UpperArm": (.18, .05, -1), "R Forearm": (.05, .4, -1), "Neck": (.05, .05, 1)})
    for o in f.children_recursive:
        for t in (o.material_slots if o.type == "MESH" else []):
            if t.material.name.startswith(("skinopacity", "skinhead")): B = t.material.node_tree.nodes["Principled BSDF"]; B.inputs["Roughness"].default_value = .9; B.inputs["Specular IOR Level"].default_value = .08
    fog(E("FOG", .035), (4.0, 9.4, 2.1), (0, 4.9, 1.08), "#ffd2a0", .5); lamp((0, end + .9, 2.0), (0, 2, .3), E("BACK", 420), .7, "#ffb050"); lamp((0, end - .6, 2.15), (0, end - 2, 0), 30, .4, "#ffb050")
    only(lamp((1.3, .6, 2.1), (-.3, -.75, 1.4), E("RIM", 60), .4, "#ffb765"), [f]); only(lamp((-1.6, -1.9, 2.0), (-.3, -.75, 1.3), E("KEY", 14), 1.4, "#c9b8b0"), [f]); lamp((0, -2.2, 2.1), (0, 3, .8), E("FILL", 26), 1, "#6f98e8")
    camera((E("CX", .26), E("CY", -2.35), E("CZ", 1.50)), (E("LX", .10), 5, E("LZ", 1.02)), E("LENS", 38)); shoot("aisle", [man, bag, f])


def shot_runway():
    """she stands alone on the wet runway with the bag of money; behind her the plane, and somebody in the lit door"""
    studio(130); sky("#13294e", "#03060e", "#33527f", .7, .55, 2.4); mesh("ground", [(-80, -30, 0), (80, -30, 0), (80, 120, 0), (-80, 120, 0)], [(0, 1, 2, 3)], mat("wet", "#0a0d12", .16, bump=.10, scale=1.3)); yaw = E("YAW", 2.35); at = Vector((E("JX", 4), E("JY", 23), 0))
    j = load(A + "jet727/scene.gltf", length=46.7, m=mat("hull", "#c6cace", .34, .25)); glow = mat("window", "#ffd08a", .9, glow="#ffbe68", power=4)
    for o in list(j.children_recursive):
        q = o
        while q and q != j:
            if q.name.startswith("D1"): o.hide_render = True
            q = q.parent
    a = [box((.02, 21, .42), (q * E("WX", 1.36), 1.5, E("WZ", 3.72)), glow, 0) for q in (-1, 1)]; a.append(box((.02, .95, 1.75), (-1.12, 12.86, 3.55), glow, 0)); k = mat("dark", "#040404", .95); man = dressed("Business_Male_01", dark=.02, height=1.72, at=(-1.32, 12.86, 2.72), yaw=-math.pi / 2, aims={"L UpperArm": (-.05, -.12, -1), "R UpperArm": (-.05, .12, -1), "L Forearm": (-.1, -.05, -1), "R Forearm": (-.1, .05, -1)}); paint(man, k); a.append(man)
    st = mat("stairs", "#8d9298", .5, .4); n = 11
    for i in range(n): a.append(box((.30, 1.0, .05), (-1.75 - i * .29, 12.86, 2.62 - i * .245), st, .005))
    for q in (-1, 1): box_ = box((4.0, .06, .22), (-3.2, 12.86 + q * .50, 1.38), st, .01); box_.rotation_euler = (0, -.70, 0); a.append(box_)
    for q in (-1, 1): r = tube(.025, 4.1, (-3.2, 12.86 + q * .52, 2.35), st, "z"); r.rotation_euler = (0, .87, 0); a.append(r)
    M = Matrix.Translation(at) @ Matrix.Rotation(yaw, 4, "Z"); bpy.context.view_layer.update()
    for q in [j, *a]: q.matrix_world = M @ q.matrix_world
    door = M @ Vector((-2.2, 12.86, 3.6)); print("sit door", door); lamp(door, door + (M.to_3x3() @ Vector((-1, 0, -.8))) * 3, 260, .8, "#ffbe68")
    P = (E("TX", .42), 0, 0); f = dressed("Female_Adult_15", dye=(.66, .03, .06), height=1.68, at=P, yaw=E("TW", .10), face={"AU_01_InnerBrowRaiser": 1.2, "AU_05_UpperLidRaiser": .7, "AK_25_JawOpen": .2, "AK_46_MouthStretchLeft": .4, "AK_47_MouthStretchRight": .4, "AK_13_EyeLookInLeft": .9, "AK_16_EyeLookOutRight": .9}, aims={"L UpperArm": (.20, -.12, -1), "L Forearm": (-.02, -1, -.12), "R UpperArm": (-.20, -.12, -1), "R Forearm": (.02, -1, -.12), "Neck": (.0, -.1, 1)})
    b = moneybag(Vector(P) + Vector((E("BX", .02), E("BY", -.31), E("BZ", .90))), E("BW", .365), .30, .25)
    only(lamp((-1.6, -2.4, 2.4), (.6, 0, 1.4), E("KEY", 95), .5, "#ffe6c8"), [f, *b]); lamp((2.8, 2.0, 2.6), (.6, 0, 1.4), 160, .5, "#6f9dff"); lamp((-2.0, 2.4, 2.3), (.6, 0, 1.4), 150, .5, "#ffae58"); only(lamp((-22, 0, 14), at, 9000, 5, "#6f98e8"), [j, *a]); lamp((20, 34, 16), at, 9000, 5, "#4f7ad0"); R = random.Random(3); rn = mat("rain", "#bcd4ff", .3, glow="#9dbcf0", power=.6)
    for _ in range(int(E("RAIN", 330))): y = R.uniform(-1.2, 12); w = (y + 3.2) * .7; h = R.uniform(.10, .22); box((.0016 * (1 + y * .25), .002, h * (1 + y * .1)), (R.uniform(-w, w), y, R.uniform(.1, 1.4 + w * .7)), rn, 0, (0, .07, 0))
    camera((E("CX", 0), E("CY", -1.95), E("CZ", 1.40)), (E("LX", .36), 3, E("LZ", 1.58)), E("LENS", 34)); shoot("runway", [f, *b])


for n in ("fall", "aisle", "runway"):
    if want(n): globals()["shot_" + n]()
