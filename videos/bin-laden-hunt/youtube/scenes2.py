"""Second set of thumbnail pictures for The Hunt for Bin Laden. /opt/bpy/bin/python scenes2.py [--draft] [--only eyes,window,crash]"""
import os, sys, math, random
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H + "/../../../.claude/skills/youtube-thumbnails/scripts")
from stage import *
import numpy as np
C = H + "/../../caracas-raid/assets/models/"; A = H + "/../../bin-laden-raid/assets/models/"; STAT = "all_animations_max_motextr_static/m_idle_neutral_01"; RUN = "all_animations_max_motextr_xy/m_walk_neutral_01"
E = lambda k, d: float(os.environ.get(k, d))


def only(l, objs):
    """this lamp lights only these objects"""
    c = bpy.data.collections.new("lit"); [c.objects.link(x) for x in {x for o in objs for x in [o, *o.children_recursive]}]; l.light_linking.receiver_collection = c; return l


def robe(at, top, low, m, w=.25, d=.15, flare=1.2, yaw=0):
    n, k = 72, 16; V = []
    for i in range(k):
        t = i / (k - 1); s = (.62 + .38 * min(1, t * 5)) * (1 + (flare - 1) * t)
        for j in range(n): a = 2 * math.pi * j / n; f = 1 + .05 * t * math.sin(9 * a + 1.3); V.append((w * s * f * math.cos(a), d * s * f * math.sin(a), top + (low - top) * t))
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k - 1) for j in range(n)]; o = mesh("robe", V, F, m, True); o.location = at; o.rotation_euler = (0, 0, yaw); return o


def picture(px):
    """a picture made of numbers (rows from the bottom) as a glowing material"""
    h, w, _ = px.shape; im = bpy.data.images.new("px", w, h, float_buffer=True); im.pixels = np.dstack([px, np.ones((h, w))]).astype(np.float32).ravel().tolist(); im.pack(); return im


def shot_eyes():
    """a soldier with night-vision goggles; in both lenses stands the same tall man in a doorway"""
    studio(130); h = load(C + "helmet_nvg/scene.gltf", height=1)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=64, ring_count=32, location=(0, .14, .30)); hd = bpy.context.object; hd.scale = (.32, .42, .42); bpy.ops.object.shade_smooth(); K = mat("balaclava", "#0d0e0d", .95, bump=.5, scale=60); hd.data.materials.append(K)
    nk = tube(.24, .6, (0, .22, -.22), K, "z", .05); sh = box((2.1, .7, .7), (0, .3, -.62), mat("coat", "#23261c", .9, bump=.4, scale=20), .3)
    src = bpy.data.images.load(H + "/out/tape.png"); w0, h0 = src.size; P = np.array(src.pixels[:], np.float32).reshape(h0, w0, 4)[:, :, :3].mean(2)      # the man in the doorway of scenes.py (run "tape" first)
    n = 520; y, x = np.mgrid[0:n, 0:n] / (n / 2) - 1; r = np.hypot(x, y); g = P[np.clip((h0 * .5 + y * h0 * .62).astype(int), 0, h0 - 1), np.clip((862 + x * h0 * .62).astype(int), 0, 1360)]; g = np.where(abs(862 + x * h0 * .62 - 862) > 455, .05, g); g = np.where(h0 * .5 + y * h0 * .62 > h0 - 8, .05, g); g = np.clip(g * 1.25, 0, 1) ** 1.8 + .006
    g = g * (1 + np.random.default_rng(3).normal(0, .13, g.shape)) * np.clip((1.02 - r) * 7, 0, 1) * (1 - .45 * r ** 2); im = picture(np.dstack([g * .08, g * 1.0, g * .20]))
    m = bpy.data.materials.new("lens"); m.use_nodes = True; N = m.node_tree; t = N.nodes.new("ShaderNodeTexImage"); t.image = im; p = N.nodes["Principled BSDF"]; p.inputs["Base Color"].default_value = (0, 0, 0, 1); p.inputs["Roughness"].default_value = .08; p.inputs["Emission Strength"].default_value = 3.2; N.links.new(t.outputs["Color"], p.inputs["Emission Color"]); X = []
    for cx in (-.1245, .1265):
        V, U = [(0, 0, 0)], [(.5, .5)]; R = E("R", .062)
        for k in range(64): a = 2 * math.pi * k / 64; V.append((R * math.cos(a), 0, R * math.sin(a))); U.append((.5 + .5 * math.cos(a), .5 + .5 * math.sin(a)))
        d = mesh("lens", V, [(0, k + 1, (k + 1) % 64 + 1) for k in range(64)], m); u = d.data.uv_layers.new(); [setattr(u.data[l.index], "uv", U[l.vertex_index]) for l in d.data.loops]; d.location = (cx, E("LY", -.672), .4015); X.append(d); only(lamp((cx, -.75, .40), (cx * 1.6, .2, .1), 1.1, .1, "#2bff6a"), [h, hd, nk, sh])
    lamp((-2.6, .9, 1.9), (0, 0, .5), 260, .6, "#9fc2ff"); lamp((2.6, .9, 1.9), (0, 0, .5), 260, .6, "#9fc2ff"); lamp((-1.4, -3, 2.6), (0, 0, .5), 60, 1.2, "#ffffff")
    camera((0, -3.2, .42), (0, 0, .47), E("LENS", 97)); shoot("eyes", [h, hd, nk, sh, *X])


def soldier(at, yaw=math.pi, frame=10, m=None, aim=True, height=1.86, act=STAT, gun=True):
    """seen from behind, with a rifle at the shoulder"""
    R = Matrix.Rotation(yaw - math.pi, 3, "Z"); T = lambda v: tuple(R @ Vector(v))
    p = person("Military_Male_01", height=height, at=at, yaw=yaw, act=act, frame=frame, m=m, aims={"R UpperArm": T((.55, .25, -.8)), "R Forearm": T((-.35, .8, .45)), "L UpperArm": T((-.45, .55, -.7)), "L Forearm": T((.3, .9, .35))}); out = [p]
    if gun:
        g = load(C + "m4/scene.gltf", length=.92, m=mat("gun", "#0b0c0d", .35, .6)); q = Matrix.Translation(at) @ Matrix.Rotation(yaw - math.pi, 4, "Z") @ Matrix.Translation((.1, .55, 1.33)) @ Matrix.Rotation(E("GR", .12), 4, "X") @ Matrix.Rotation(math.pi / 2 * E("GY", -1), 4, "Z"); g.matrix_world = q @ g.matrix_world; out.append(g)
    bpy.context.view_layer.update(); smooth(p, 1); return out


def shot_window():
    """three soldiers before a dark house; one window is lit, and somebody tall stands in it"""
    studio(110); floor("matte", "#15180f"); W = mat("house", "#7d7a72", .9, bump=.3, scale=3, vary=.2); D = mat("glass", "#05070a", .12, coat=.6); F = mat("frame", "#23252a", .6); y = 13.
    wx, wz, ww, wh = E("WX", 0), 8.75, 2.7, 3.1; hw = 7.2; top = 11.9
    for (a, b, c, d) in ((-hw, wx - ww / 2, 0, top), (wx + ww / 2, hw, 0, top), (wx - ww / 2, wx + ww / 2, 0, wz - wh / 2), (wx - ww / 2, wx + ww / 2, wz + wh / 2, top)): box((b - a, .5, d - c), ((a + b) / 2, y, (c + d) / 2), W, 0)
    for z in (3.9, 7.0, top): box((2 * hw + 1.4, 2.2, .28), (0, y - .6, z), W, .04)
    for z in (2.0, 5.4):
        for x in (-4.6, 0, 4.6): box((1.7, .1, 1.5), (x, y - .27, z), D, .02); box((1.95, .08, 1.75), (x, y - .24, z), F, .02); box((.08, .14, 1.5), (x, y - .3, z), F, .01)
    for x in (-4.6, 4.6): box((1.7, .1, 1.9), (x, y - .27, 8.7), D, .02); box((1.95, .08, 2.15), (x, y - .24, 8.7), F, .02)
    box((8, .1, 10), (wx, y + 3, wz + 1.5), mat("lit", "#ffc873", .9, glow="#ffb24d", power=2.2), 0); [box((.12, .6, wh + .2), (wx + s * (ww / 2 + .03), y - .05, wz), F, .02) for s in (-1, 1)]; [box((ww + .3, .6, .12), (wx, y - .05, wz + s * (wh / 2 + .03)), F, .02) for s in (-1, 1)]
    K = mat("dark", "#050505", .95); P = (wx, y + .7, wz - wh / 2 - .55); p = person("Male_Adult_05", height=3.05, at=P, yaw=0, act=STAT, frame=12, m=K, aims={"L UpperArm": (.17, .02, -1), "R UpperArm": (-.17, .02, -1), "L Forearm": (.05, -.12, -1), "R Forearm": (-.05, -.12, -1)}); rb = robe(P, 2.36, .5, K, .37, .26, 1.1)
    L = lamp((wx, y - .6, wz), (wx * .3, 0, 0), 90, 1.4, "#ffb45a"); S = []; k = mat("kit", "#2b2f24", .8, bump=.3, scale=40)
    for at, yw, fr in (((-1.55, .35, 0), math.pi - .1, 10), ((0, -.35, 0), math.pi, 24), ((1.55, .35, 0), math.pi + .1, 40)): S += soldier(at, yw, fr, k)
    lamp((-9, 6, 9), (0, 0, 1.2), 1500, 1.5, "#6f9dff"); lamp((9, 6, 9), (0, 0, 1.2), 1500, 1.5, "#6f9dff"); lamp((-12, 2, 16), (0, y, 7), 1500, 5, "#4d77c9"); lamp((0, -5, 4), (0, 0, 1.2), 26, 2, "#8fb0ff")
    fog(.007, (34, 18.2, 17), (0, 3.6, 8.52), "#9db9ee"); man = {p, rb, *p.children_recursive}; only(L, [o for o in bpy.data.objects if o.type == "MESH" and o not in man]); camera((0, -5.6, 1.25), (0, 0, E("LZ", 2.42)), E("LENS", 36.5)); shoot("window", S)


def shot_crash():
    """the helicopter lies with its nose in the yard and its tail on the wall"""
    studio(110); floor("matte", "#17130e"); W = mat("wall", "#a39c8d", .9, bump=.35, scale=4, vary=.25); T = 4.4; wx = -5.4
    for k in range(-4, 14): box((.35, 2.02, T), (wx, k * 2.04, T / 2), W, .03); box((.5, .22, T + .1), (wx, k * 2.04 - 1.02, T / 2), W, .03)
    h = load(A + "blackhawk/scene.gltf", length=17, at=(1.6, 5, E("HZ", -.6)), yaw=E("HYAW", math.pi / 2), tilt=(E("TX", .3), 0), m=mat("heli", "#20242a", .38, .4)); print("heli", bounds(h))
    lamp((3, 26, 3), (0, 8, 4), 15000, 3, "#ff6a1c"); lamp((-16, 4, 16), h, 3000, 2, "#7fa6ea"); lamp((10, -8, 11), h, 2600, 2, "#a9c4ff"); lamp((1, 9, 1), (1, 5, 3), 900, 1.5, "#ff6a20")
    k = mat("kit", "#14160f", .85, bump=.3, scale=40); S = soldier((-2.3, -5.6, 0), math.pi - .45, 10, k)
    fog(.012, (50, 44, 17), (0, 10, 8.52), "#ffb27a"); camera((.6, -12.5, 1.5), (1., 5, 3.7), E("LENS", 36)); shoot("crash", [h, *S])


for n, f in list(globals().items()):
    if n.startswith("shot_") and want(n[5:]): f()
