"""Thumbnail pictures for The Man in the Last Row. /opt/bpy/bin/python scenes.py [--draft] [--only jump,row,sand]"""
import os, sys, math, random, subprocess
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H + "/../../../.claude/skills/youtube-thumbnails/scripts")
from stage import *
import stage
import numpy as np
A = H + "/../assets/models/"; IDLE = "all_animations_max_motextr_static/m_idle_neutral_01"
E = lambda k, d: float(os.environ.get(k, d))


def only(l, objs):
    """this lamp lights only these objects"""
    c = bpy.data.collections.new("lit"); [c.objects.link(x) for x in {x for o in objs for x in [o, *o.children_recursive]}]; l.light_linking.receiver_collection = c; return l


def dressed(name, dye=None, dark=1., face=None, **o):
    """a Rocketbox person with his own clothes and skin; dye = (r, g, b) colours the clothes (skin stays), dark < 1 makes them darker"""
    fold = f"Assets/Avatars/{'Adults' if 'Adult' in name else 'Children' if 'Child' in name else 'Professions'}/{name}/Textures"; ls = subprocess.run(["git", "-C", stage.ROCKET, "ls-tree", "--name-only", "HEAD", fold + "/"], capture_output=True, text=True, check=True).stdout.split()
    get = lambda q: keep(q.replace("/Professions/", "/Children/") if "Child" in name else q); keep = stage.rocket; stage.rocket = get
    if face: stage.rocket = lambda q: get(q.replace(f"/{name}.fbx", f"/{name}_facial.fbx"))      # the same person with movable face
    p = person(name, **o); stage.rocket = keep; pics = {}
    for x in p.children_recursive:
        if face and x.type == "MESH" and x.data.shape_keys:
            for k, v in face.items(): x.data.shape_keys.key_blocks[k].slider_max = 2; x.data.shape_keys.key_blocks[k].value = v
    for part in ("body", "head", "opacity"):
        f = next((x for x in ls if x.endswith(part + "_color.tga")), None)
        if f: im = bpy.data.images.load(rocket(f[7:])); im.colorspace_settings.name = "sRGB"; pics[part] = im
    if dye is not None or dark != 1:
        im = pics["body"]; w, h = im.size; a = np.array(im.pixels[:], np.float32).reshape(h, w, 4)
        if name == "Business_Male_01": t = a[..., 0] > 1.75 * a[..., 1] + .03; a[..., :3] = np.where(t[..., None], .05, a[..., :3])      # the thin black tie
        r, g, b = a[..., 0], a[..., 1], a[..., 2]; skin = (r > .42) & (r - b > .12) & (r > g) & (r - g < .35); L = a[..., :3].mean(2, keepdims=True); c = a.copy()
        c[..., :3] = np.clip((.35 + .9 * L) * np.array(dye), 0, 1) if dye is not None else a[..., :3] * dark; a = np.where(skin[..., None], a, c); im.pixels = a.ravel().tolist(); im.pack()
    for o2 in p.children_recursive:
        if o2.type != "MESH": continue
        for s in o2.material_slots:
            n = (s.material.name if s.material else "").lower(); k = next((q for q in pics if q in n), "body"); m = mat("skin" + k, "#808080", .62); N = m.node_tree; t = N.nodes.new("ShaderNodeTexImage"); t.image = pics[k]; P = N.nodes["Principled BSDF"]; N.links.new(t.outputs["Color"], P.inputs["Base Color"])
            if k == "opacity": N.links.new(t.outputs["Alpha"], P.inputs["Alpha"])
            s.material = m
    return p


def sky(low="#16305e", high="#02050d", cloud="#3d5f9a", much=.5, power=1., scale=2.2, band=.0):
    """night sky with torn clouds, as the world behind everything"""
    w = bpy.context.scene.world; N = w.node_tree; B = N.nodes["Background"]; co = N.nodes.new("ShaderNodeTexCoord"); mp = N.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1, 1, 2.6); n = N.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = 9; n.inputs["Roughness"].default_value = .58; n.inputs["Distortion"].default_value = .4
    r = N.nodes.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position = .62 - much * .3; r.color_ramp.elements[1].position = .80; r.color_ramp.elements[0].color = (0, 0, 0, 1); r.color_ramp.elements[1].color = (1, 1, 1, 1)
    sep = N.nodes.new("ShaderNodeSeparateXYZ"); g = N.nodes.new("ShaderNodeMapRange"); g.inputs["From Min"].default_value = -.25 + band; g.inputs["From Max"].default_value = .6 + band; a = N.nodes.new("ShaderNodeMix"); a.data_type = "RGBA"; a.inputs[6].default_value = (*rgb(low), 1); a.inputs[7].default_value = (*rgb(high), 1); b = N.nodes.new("ShaderNodeMix"); b.data_type = "RGBA"; b.inputs[7].default_value = (*rgb(cloud), 1)
    L = N.links.new; L(co.outputs["Generated"], mp.inputs[0]); L(mp.outputs[0], n.inputs["Vector"]); L(n.outputs["Fac"], r.inputs[0]); L(co.outputs["Generated"], sep.inputs[0]); L(sep.outputs["Z"], g.inputs["Value"]); L(g.outputs[0], a.inputs[0]); L(a.outputs[2], b.inputs[6]); L(r.outputs[0], b.inputs[0]); L(b.outputs[2], B.inputs[0]); B.inputs[1].default_value = power


def sack(at, size=.34, m=None):
    """the canvas bag with the money"""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=1); o = bpy.context.object
    for v in o.data.vertices:
        z = v.co.z; k = 1 if z < .1 else max(.24, 1 - (z - .1) * 1.05) if z < .82 else .24 + (z - .82) * 2.2; f = 1 + .05 * math.sin(7 * math.atan2(v.co.y, v.co.x) + 2 * z); q = max(.02, math.hypot(v.co.x, v.co.y)); b = (1 if z < .1 and z > -.5 else max(q, .9 if z > .1 else q)) / q if q > .05 else 1; v.co = (v.co.x * b * k * f, v.co.y * b * k * f * .8, z * 1.2)
    o.scale = (size * .5,) * 3; o.location = at; bpy.ops.object.shade_smooth(); o.data.materials.append(m or mat("canvas", "#d9cfb4", .9, bump=.4, scale=30)); return o


def shot_jump():
    """from inside, behind him: a man in a business suit with a parachute on his back, on the open stairs, and the night below"""
    studio(130); sky("#132c5c", "#081633", "#8fb4ee", E("MUCH", .8), E("AIR", .9), E("SC", 4.5)); M = mat("cabin", "#5d5a52", .6, bump=.05, scale=8); S = mat("step", "#4c5056", .45, .5, bump=.2, scale=40); D = mat("rail", "#9aa0a6", .3, .8); w = E("W", .80); sl = .80; Y0 = .2
    for i in range(12): y = Y0 + i * .27; box((2 * w - .1, .25, .035), (0, y, -i * .27 * sl), S, .008); box((2 * w - .1, .02, .012), (0, y + .115, -i * .27 * sl + .02), mat("edge", "#e8c23a", .5), .002)
    box((3, 2.0, .05), (0, -.93, .0), mat("carpet", "#1b2a3c", .95, bump=.3, scale=80), 0)
    for q in (-1, 1): box((.08, 3.4, 5.0), (q * (w + .36), -.45, .7), M, 0); box((.34, .12, 4.6), (q * (w + .2), 1.2, .6), M, .03); tube(.018, 3.6, (q * .60, 1.75, -.30), D, "y").rotation_euler = (-math.atan(sl), 0, 0)
    box((2.4, 3.4, .08), (0, -.45, 2.25), M, 0); box((2.2, .12, .5), (0, 1.2, 2.0), M, .04)
    n = E("N", 4); P = (E("PX", 0), Y0 + n * .27, -n * .27 * sl + .02); d = dressed("Business_Male_01", dark=E("DARK", .9), height=1.81, at=P, yaw=math.pi + E("YAW", 0), aims={"L UpperArm": (-.55, .25, -.62), "L Forearm": (-.28, .8, -.35), "R UpperArm": (.55, .25, -.62), "R Forearm": (.28, .8, -.35), "Neck": (0, .5, 1), "L Thigh": (-.06, .0, -1), "R Thigh": (.06, .28, -1), "R Calf": (.02, -.22, -1)})
    K = mat("pack", "#6b6a45", .9, bump=.5, scale=45); T = mat("strap", "#c9c3a2", .9, bump=.3, scale=60); Q = Vector(P); X = [d]; o = box((.36, .17, .50), Q + Vector((0, -.225, 1.22)), K, .06); X.append(o); X.append(box((.30, .03, .16), Q + Vector((0, -.315, 1.32)), K, .012))
    for q in (-1, 1): X.append(box((.045, .012, .50), Q + Vector((q * .10, -.318, 1.22)), T, .003)); X.append(box((.05, .17, .014), Q + Vector((q * .115, -.135, 1.462)), K, .004, (.22, 0, 0))); X.append(tube(.012, .3, Q + Vector((q * .15, -.17, .93)), T))
    X.append(sack(Q + Vector((-.25, -.12, .74)), .34, mat("canvas", "#cfc29c", .9, bump=.5, scale=26))); X.append(box((.46, .30, .03), Q + Vector((0, .0, 1.02)), T, .01)) if E("BELT", 0) else 0
    lamp((0, -.9, 2.1), (0, .8, 0), E("IN", 32), .6, "#ffc078"); lamp((0, .4, 2.1), Q + Vector((0, 0, 1)), 38, .4, "#ffc078"); lamp((0, 6, 1), Q + Vector((0, 0, 1)), 200, 3, "#6d9cff")
    camera((E("CX", .0), E("CY", -1.55), E("CZ", 1.95)), (0, 1.3, E("LZ", .06)), E("LENS", 33)); shoot("jump", X)


def seats(x, m, w=.5):
    """one old airliner seat with its white cloth, looking towards the camera"""
    box((w, .5, .16), (x, .0, .42), m, .05); box((w, .15, .82), (x, .30, .84), m, .06, (-.16, 0, 0)); box((w * .8, .02, .24), (x, .262, 1.14), mat("cloth", "#d8d2c2", .9, bump=.2), .008, (-.16, 0, 0))


def shot_row():
    """the last row: he has opened the case a hand wide, and she sees what is in it"""
    studio(130); m = mat("seat", "#1c4468", .85, bump=.3, scale=60); [seats(x, m) for x in (-.66, -.04, .58)]; box((6, .1, 3), (0, .62, 1.5), mat("wall", "#57554e", .8, bump=.05), 0); floor("matte", "#0b0c10"); ey = E("EYE", 1)
    sit = lambda w: {"L Thigh": (w, -1, -.02), "R Thigh": (-w, -1, -.02), "L Calf": (0, .06, -1), "R Calf": (0, .06, -1)}
    d = dressed("Business_Male_01", dark=.8, height=1.81, at=(-.66, .10, 0), yaw=0, aims={**sit(.12), "L UpperArm": (.22, -.32, -1), "L Forearm": (-.22, -1, -.02), "R UpperArm": (-.22, -.32, -1), "R Forearm": (.22, -1, -.02), "Neck": (.0, -.25, 1)})
    f = dressed(os.environ.get("WHO", "Female_Adult_15"), dye=(.62, .03, .06), height=1.66, at=(-.02, .10, 0), yaw=0, face={"AU_01_InnerBrowRaiser": 1.25, "AU_05_UpperLidRaiser": .9, "AK_25_JawOpen": .22, "AK_46_MouthStretchLeft": .5, "AK_47_MouthStretchRight": .5, "AK_13_EyeLookInLeft": 1.0 * ey, "AK_16_EyeLookOutRight": 1.0 * ey, "AU_64_EyesDown": .45 * ey}, aims={**sit(.05), "L UpperArm": (.16, -.12, -1), "L Forearm": (-.35, -1, .0), "R UpperArm": (-.16, -.12, -1), "R Forearm": (.35, -1, .0), "Neck": (E("NK", .10), -.12, 1)}); print("sit", bounds(d), bounds(f))
    d.location.z += E("UPD", .07); f.location.z += E("UP", .03)
    L = mat("leather", "#5c3018", .42, bump=.25, scale=30); G = mat("brass", "#c79a4a", .3, .9); cx, cy, cz = -.60, -.36, E("CASE", .64); X = [box((.46, .32, .015), (cx, cy, cz), L, .004), box((.46, .015, .09), (cx, cy - .16, cz + .045), L, .004), box((.46, .015, .09), (cx, cy + .16, cz + .045), L, .004), *[box((.015, .32, .09), (cx + q * .225, cy, cz + .045), L, .004) for q in (-1, 1)]]
    a = E("OPEN", .75); y0, z0 = cy - .16, cz + .10; ld = box((.47, .33, .045), (cx, y0 + math.cos(a) * .165, z0 + math.sin(a) * .165), L, .012, (a, 0, 0)); X.append(ld); X += [box((.05, .012, .03), (cx + q * .14, cy - .172, cz + .085), G, .003) for q in (-1, 1)]
    U, W = Vector((0, math.cos(a), math.sin(a))), Vector((0, -math.sin(a), math.cos(a))); C = Vector((cx, y0, z0)); trim = []      # brass corners and a seam on the outside of the lid
    for q in (-1, 1): trim.append(box((.05, .05, .052), C + Vector((q * .212, 0, 0)) + U * .307, G, .01, (a, 0, 0))); trim.append(box((.012, .30, .049), C + Vector((q * .165, 0, 0)) + U * .165, mat("belt", "#2c150b", .5), .002, (a, 0, 0)))
    X += trim; only(lamp((cx + .5, cy - 1.1, 1.5), (cx, cy - .1, .85), E("LID", 7), .5, "#ffd9b0"), [ld, *trim]); only(lamp((cx + .7, cy + .25, 1.25), (cx, cy, .9), E("EDGE", 4), .2, "#ff3018"), [ld, *trim])
    r = mat("red", "#b01010", .5, glow="#ff1a08", power=E("GLOW", 2)); X += [tube(.017, .28, (cx + q * .04 - .06, cy, cz + .03), r, "x") for q in (0,)]; X += [tube(.017, .30, (cx, cy + q * .037, cz + .035), r, "x") for q in range(-3, 4)]
    only(lamp((cx + .05, cy + .06, cz + .16), (-.02, .0, 1.15), E("RED", 6.5), .22, "#ff4a28"), [f, ld]); only(lamp((cx, cy + .06, cz + .16), (cx, .1, 1.2), 3, .22, "#ff2410"), [d])
    lamp((1.5, -1.5, 2.1), (-.02, 0, 1.2), E("KEY", 30), .5, "#ffd9b0"); lamp((-1.9, .35, 1.9), (-.66, .1, 1.1), 38, .4, "#7fa6ff"); lamp((.5, .5, 2.3), (0, 0, 1.1), 12, .4, "#ffd9b0"); camera((E("CX", -.30), E("CY", -1.72), E("CZ", 1.04)), (E("LX", -.33), 0, E("LZ", 1.015)), E("LENS", 62)); shoot("row", [d, f, *X])


def shot_sand():
    """the black rotten bundle of twenty-dollar bills in the sand of the river"""
    studio(140); R = random.Random(5); n = 220; V = []; r2 = np.random.default_rng(2); w = [(r2.uniform(-9, 9), r2.uniform(-9, 9), r2.uniform(0, 6)) for _ in range(26)]
    for i in range(n + 1):
        for k in range(n + 1):
            x, y = (i / n - .5) * 2.4, (k / n - .5) * 2.4; r = math.hypot(x / .30, y / .21); z = -.055 * math.exp(-r * r) + .022 * math.exp(-(r - 1.35) ** 2 * 5) + sum(.0016 * math.sin(a * x * 2 + b * y * 2 + c) for a, b, c in w); V.append((x, y, z))
    F = [(i * (n + 1) + k, (i + 1) * (n + 1) + k, (i + 1) * (n + 1) + k + 1, i * (n + 1) + k + 1) for i in range(n) for k in range(n)]; mesh("sand", V, F, mat("sand", "#a8895c", .95, bump=.55, scale=260, vary=.3), True)
    from PIL import Image, ImageDraw, ImageFont; f = os.path.join(H, "../../../.claude/skills/youtube-thumbnails/assets/fonts/Inter-Bold.otf"); im = Image.new("RGB", (1200, 512), "#6d6a48"); q = ImageDraw.Draw(im); T = ImageFont.truetype(f, 120); q.rectangle((26, 26, 1174, 486), outline="#1d2413", width=12); q.ellipse((430, 80, 770, 432), outline="#1d2413", width=12)
    for p in ((60, 40), (985, 40), (60, 335), (985, 335)): q.text(p, "20", font=T, fill="#1d2413")
    a = np.asarray(im, np.float32) / 255; h0, w0 = a.shape[:2]; N = lambda k: np.asarray(Image.fromarray((r2.random((k, 2 * k)) * 255).astype(np.uint8)).resize((w0, h0), Image.BICUBIC), np.float32) / 255; B0 = .5 * N(5) + .28 * N(13) + .22 * N(60); yy, xx = np.mgrid[0:h0, 0:w0]; e = np.minimum(np.minimum(xx, w0 - xx) / 230, np.minimum(yy, h0 - yy) / 150).clip(0, 1); a = a * np.array([1.12, 1.02, .82]) * (.30 + 1.5 * np.clip((B0 - .32) * 2.2, 0, 1) * (.35 + .65 * e))[..., None]; a = a.clip(0, 1); pic = bpy.data.images.new("bill", w0, h0); pic.pixels = np.dstack([a[::-1], np.ones((h0, w0))]).astype(np.float32).ravel().tolist(); pic.pack()
    top = mat("bill", "#ffffff", .8); t = top.node_tree.nodes.new("ShaderNodeTexImage"); t.image = pic; top.node_tree.links.new(t.outputs["Color"], top.node_tree.nodes["Principled BSDF"].inputs["Base Color"]); G = bpy.data.objects.new("pack", None); bpy.context.collection.objects.link(G); X = []
    for s in range(26):
        W, D, m = .156, .066, 34; bx = [R.uniform(.0, .006) for _ in range(4 * m)]; P = []; U = []
        for e in range(4):
            for q2 in range(m):
                u = q2 / m; x, y = ((-W / 2 + W * u, -D / 2), (W / 2, -D / 2 + D * u), (W / 2 - W * u, D / 2), (-W / 2, D / 2 - D * u))[e]; b = (bx[e * m + q2] + bx[(e * m + q2 + 1) % (4 * m)] + bx[(e * m + q2 + 2) % (4 * m)]) / 3 + (.012 * max(0, 1 - 9 * min(u, 1 - u)) * (s % 3) / 2); k = 1 - b / math.hypot(x, y); P.append((x * k, y * k, 0)); U.append((x * k / W + .5, y * k / D + .5))
        z = s * .00115; o = mesh("bill", [(x, y, z) if s == 25 else (x, y, z + .0012 * math.sin(x * 60 + s) + .003 * (x / W * 2) ** 2 * (s / 26)) for x, y, _ in P], [tuple(range(len(P)))], top if s == 25 else mat("edge", R.choice(["#1c1a10", "#2a2616", "#121109", "#3a3520"]), .95)); uv = o.data.uv_layers.new(); [setattr(uv.data[l.index], "uv", U[l.vertex_index]) for l in o.data.loops]; o.location = (R.uniform(-.002, .002), R.uniform(-.002, .002), .0050 if s == 25 else 0); o.rotation_euler = (0, 0, R.uniform(-.03, .03)); o.parent = G; X.append(o)
    B = mat("band", "#b0502a", .6)
    for x in (-.03, .035): o = box((.004, .0705, .042), (x, 0, .0165), B, .001); o.parent = G; X.append(o)
    G.location = (E("GX", -.012), .0, E("BZ", -.026)); G.rotation_euler = (E("BX", .46), E("BY", -.26), E("BR", .30)); bpy.context.view_layer.update(); L = random.Random(3); grit = mat("grit", "#8f7348", .95); peb = mat("pebble", "#5a4a36", .7)
    for k in range(150):      # loose grains and a few small stones, so that it lies IN the sand
        a, q = L.uniform(0, 6.283), L.uniform(.075, .30); w = L.choice([.0012, .0018, .0026, .0045 if k % 6 == 0 else .0015]); x, y = q * math.cos(a), q * math.sin(a) * .75; r = math.hypot(x / .30, y / .21); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=w, location=(x, y, -.055 * math.exp(-r * r) + .022 * math.exp(-(r - 1.35) ** 2 * 5) + w * .4)); bpy.context.object.scale = (1, L.uniform(.6, 1), .7); bpy.context.object.data.materials.append(peb if w > .002 else grit); bpy.ops.object.shade_smooth()
    lamp((-.9, .75, E("LAMP", .42)), (0, 0, 0), E("SUN", 26), .12, "#ffc078"); lamp((.9, -.7, 1.1), (0, 0, 0), E("FILL", 12), .8, "#a9c4ff"); lamp((.1, -.9, .8), (0, 0, 0), 4, .4, "#ffffff"); camera((E("CX", .02), E("CY", -.34), E("CZ", .27)), (E("LX", .0), E("LY", -.008), -.01), E("LENS", 60)); shoot("sand", X)


if __name__ == "__main__":
    for n, f in list(globals().items()):
        if n.startswith("shot_") and want(n[5:]): f()
