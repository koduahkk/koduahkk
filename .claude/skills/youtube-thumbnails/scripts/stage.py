"""A small photo studio in Blender (Cycles) for thumbnails. Import it in a scene file:

    import sys; sys.path.insert(0, "<skill>/scripts"); from stage import *
    studio(); floor("gloss"); bag = load("bag/scene.gltf", height=1.2)
    key(bag); rim(bag); camera((0, -5, 1), look=(0, 0, .6)); shoot("name", subject=[bag])

Run: /opt/bpy/bin/python scene.py [--draft] [--only a,b]     (setup.sh installs it). Metres, z is up, the camera usually looks along +y.
shoot() writes name.png (the picture) and name_mask.png (the subject alone, so that words can stand BEHIND it).
"""
import math, os, random, sys, time
import bpy
from mathutils import Matrix, Vector
DRAFT = "--draft" in sys.argv; ONLY = sys.argv[sys.argv.index("--only") + 1].split(",") if "--only" in sys.argv else None
OUT = os.environ.get("THUMB_OUT", os.path.join(os.path.dirname(os.path.abspath(sys.argv[0])), "out")); os.makedirs(OUT, exist_ok=True)
def want(name): return ONLY is None or name in ONLY
def rgb(h): h = h.lstrip("#"); return tuple(((c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)))


def studio(samples=160, bg="#000000", strength=1.0, exposure=0.0):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; c = s.cycles
    c.samples = 24 if DRAFT else samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.max_bounces = 10; c.transmission_bounces = 10; c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 6
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = 1920, 1080, 34 if DRAFT else 100
    s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"; s.view_settings.exposure = exposure
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; b = w.node_tree.nodes["Background"]; b.inputs[0].default_value = (*rgb(bg), 1); b.inputs[1].default_value = strength; return s


# ---------- materials
def mat(name="m", color="#808080", rough=.5, metal=0., glow=None, power=0., coat=0., bump=0., scale=20., glass=0., ior=1.45, sub=0., vary=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree; p = N.nodes["Principled BSDF"]; I = p.inputs
    I["Base Color"].default_value = (*rgb(color), 1); I["Roughness"].default_value = rough; I["Metallic"].default_value = metal; I["Coat Weight"].default_value = coat; I["Transmission Weight"].default_value = glass; I["IOR"].default_value = ior; I["Subsurface Weight"].default_value = sub
    if glow: I["Emission Color"].default_value = (*rgb(glow), 1); I["Emission Strength"].default_value = power
    if bump:
        t = N.nodes.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = scale; t.inputs["Detail"].default_value = 8; co = N.nodes.new("ShaderNodeTexCoord"); N.links.new(co.outputs["Object"], t.inputs["Vector"])
        b = N.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = bump; N.links.new(t.outputs["Fac"], b.inputs["Height"]); N.links.new(b.outputs["Normal"], I["Normal"])
        r = N.nodes.new("ShaderNodeMapRange"); r.inputs["To Min"].default_value = max(0, rough - .12); r.inputs["To Max"].default_value = min(1, rough + .15); N.links.new(t.outputs["Fac"], r.inputs["Value"]); N.links.new(r.outputs["Result"], I["Roughness"])
        if vary:      # patches of darker and lighter, for ground, stone and old paint
            k = N.nodes.new("ShaderNodeMix"); k.data_type = "RGBA"; c = rgb(color); k.inputs[6].default_value = (*[v * (1 - vary) for v in c], 1); k.inputs[7].default_value = (*[min(1, v * (1 + vary)) for v in c], 1); N.links.new(t.outputs["Fac"], k.inputs[0]); N.links.new(k.outputs[2], I["Base Color"])
    return m
def steel(color="#8d9299", rough=.32): return mat("steel", color, rough, 1., bump=.06, scale=9)
def clay(color="#b9bcc2"): return mat("clay", color, .55, sub=.05)
def neon(color="#ff2418", power=6): return mat("neon", color, .4, glow=color, power=power)
def gem(color="#ffffff", ior=2.2): return mat("gem", color, 0., glass=1., ior=ior)
def paint(o, m):
    for x in [o, *o.children_recursive]:
        if x.type == "MESH": x.data.materials.clear(); x.data.materials.append(m)
    return o


# ---------- things
def mesh(name, verts, faces, m=None, smooth=False):
    d = bpy.data.meshes.new(name); d.from_pydata(verts, [], faces); d.update(); o = bpy.data.objects.new(name, d); bpy.context.collection.objects.link(o)
    if m: d.materials.append(m)
    for p in d.polygons: p.use_smooth = smooth
    return o
def round_off(o, bevel):
    if bevel: b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 3; b.limit_method = "ANGLE"
    return o
def box(size, at=(0, 0, 0), m=None, bevel=.01, rot=(0, 0, 0)):
    """at = middle of the box"""
    x, y, z = (v / 2 for v in size); o = mesh("box", [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m); o.location = at; o.rotation_euler = rot; return round_off(o, bevel)
def tube(r, length, at=(0, 0, 0), m=None, axis="z", bevel=.01, n=64):
    h = length / 2; V = [(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z) for z in (-h, h) for k in range(n)]; o = mesh("tube", V, [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], m); o.location = at; o.rotation_euler = {"z": (0, 0, 0), "x": (0, math.pi / 2, 0), "y": (math.pi / 2, 0, 0)}[axis]
    for p in o.data.polygons: p.use_smooth = len(p.vertices) == 4
    return round_off(o, bevel)
def ring(R, r, at=(0, 0, 0), m=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=at, rotation=rot, major_segments=96, minor_segments=16); o = bpy.context.object; bpy.ops.object.shade_smooth()
    if m: o.data.materials.append(m)
    return o
def floor(kind="gloss", color="#0b0c0e", size=60, z=0):
    m = {"gloss": lambda: mat("floor", color, .22, bump=.02, scale=3), "matte": lambda: mat("floor", color, .75, bump=.25, scale=14), "concrete": lambda: mat("floor", color, .55, bump=.2, scale=6)}[kind](); return mesh("floor", [(-size, -size, z), (size, -size, z), (size, size, z), (-size, size, z)], [(0, 1, 2, 3)], m)
def stone(size, at=(0, 0, 0), rot=(0, 0, 0), m=None, cut="round"):
    """a cut gem, lying on its side when rot says so: cut round (brilliant) or step (emerald)"""
    if cut == "round": V = [(.53 / 2 * math.cos(a), .53 / 2 * math.sin(a), .16) for a in [k * math.pi / 4 + math.pi / 8 for k in range(8)]] + [(.40 * math.cos(a), .40 * math.sin(a), .10) for a in [k * math.pi / 4 for k in range(8)]] + [(.5 * math.cos(a), .5 * math.sin(a), z) for z in (.012, -.012) for a in [k * math.pi / 8 for k in range(16)]] + [(.23 * math.cos(a), .23 * math.sin(a), -.24) for a in [k * math.pi / 4 + math.pi / 8 for k in range(8)]] + [(0, 0, -.43)]
    else:
        def lay(x, y, c, z): return [(sx * a, sy * b, z) for sx, sy, a, b in [(1, 1, x, y - c), (1, 1, x - c, y), (-1, 1, x - c, y), (-1, 1, x, y - c), (-1, -1, x, y - c), (-1, -1, x - c, y), (1, -1, x - c, y), (1, -1, x, y - c)]]
        V = lay(.24, .36, .07, .17) + lay(.31, .43, .10, .11) + lay(.37, .50, .13, .03) + lay(.37, .50, .13, 0) + lay(.27, .39, .09, -.16) + lay(.12, .24, .04, -.30)
    import bmesh; b = bmesh.new(); [b.verts.new(Vector(v) * size) for v in V]; bmesh.ops.convex_hull(b, input=b.verts); bmesh.ops.dissolve_limit(b, angle_limit=.03, verts=b.verts, edges=b.edges); d = bpy.data.meshes.new("stone"); b.to_mesh(d); b.free()
    o = bpy.data.objects.new("stone", d); bpy.context.collection.objects.link(o); o.location = at; o.rotation_euler = rot; d.materials.append(m or gem()); return o


def bounds(objs):
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in ([objs] if not isinstance(objs, (list, tuple)) else objs):
        for x in [o, *o.children_recursive]:
            if x.type == "MESH": e = x.evaluated_get(dg); P += [e.matrix_world @ Vector(c) for c in e.bound_box]
    return Vector([min(p[i] for p in P) for i in range(3)]), Vector([max(p[i] for p in P) for i in range(3)])
def load(path, height=None, length=None, at=(0, 0, 0), yaw=0, tilt=(0, 0), m=None, keep=None):
    """a found model (glTF, FBX, OBJ), scaled to a true size, standing on `at`"""
    old = set(bpy.data.objects); e = path.lower().rsplit(".", 1)[-1]
    if e in ("gltf", "glb"): bpy.ops.import_scene.gltf(filepath=path)
    elif e == "fbx": bpy.ops.import_scene.fbx(filepath=path)
    else: bpy.ops.wm.obj_import(filepath=path)
    new = [o for o in bpy.data.objects if o not in old]
    if keep:
        for o in [o for o in new if o.type == "MESH" and not keep(o)]: new.remove(o); bpy.data.objects.remove(o)
    root = bpy.data.objects.new("root", None); bpy.context.collection.objects.link(root)
    for o in new:
        if o.parent is None: w = o.matrix_world.copy(); o.parent = root; o.matrix_world = w
    a, b = bounds(root); s = height / (b.z - a.z) if height else length / max(b.x - a.x, b.y - a.y) if length else 1; c = (a + b) / 2
    root.matrix_world = Matrix.Translation(at) @ Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(tilt[0], 4, "X") @ Matrix.Rotation(tilt[1], 4, "Y") @ Matrix.Scale(s, 4) @ Matrix.Translation((-c.x, -c.y, -a.z))
    if m: paint(root, m)
    bpy.context.view_layer.update(); return root


ROCKET = os.environ.get("ROCKETBOX", "/home/user/microsoft/microsoft-rocketbox")
def rocket(path):
    """one file of Microsoft Rocketbox (MIT): people under Avatars/, recorded movements under Animations/; fetched once from the clone"""
    import subprocess; f = os.path.expanduser("~/.cache/thumbs/" + os.path.basename(path))
    if not os.path.exists(f): os.makedirs(os.path.dirname(f), exist_ok=True); b = subprocess.run(["git", "-C", ROCKET, "show", "HEAD:Assets/" + path], capture_output=True, check=True).stdout; open(f, "wb").write(b)
    return f
def person(name="Male_Adult_18", height=1.8, at=(0, 0, 0), yaw=0, m=None, act=None, frame=1, aims=None):
    """yaw 0 looks at the camera (-y), pi walks away from it. act = a recorded movement, frame = the moment that reads best"""
    old = set(bpy.data.objects); p = load(rocket(f"Avatars/{'Adults' if 'Adult' in name else 'Professions'}/{name}/Export/{name}.fbx"), height=height, at=at, yaw=yaw)
    if m: paint(p, m)
    arm = next(o for o in p.children_recursive if o.type == "ARMATURE")
    if act:
        have = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=rocket(f"Animations/{act}.max.fbx")); new = [o for o in bpy.data.objects if o not in have]; src = next(o for o in new if o.type == "ARMATURE"); bpy.context.scene.frame_set(int(frame)); bpy.context.view_layer.update()
        top = next(b for b in arm.pose.bones if b.name.endswith("Pelvis"))
        for b in arm.pose.bones:
            q = src.pose.bones.get(b.name)
            if q: b.rotation_mode = "QUATERNION"; b.matrix_basis = Matrix.Translation(b.matrix_basis.translation) @ q.matrix_basis.to_quaternion().to_matrix().to_4x4()
        for o in new: bpy.data.objects.remove(o)
        bpy.context.view_layer.update()
    return pose(p, aims or {}, at=at)


def pose(root, aims, sink=True, at=None):
    """point the bones of a person: {"L UpperArm": (x, y, z), ...}, in the room, parents first. Then stand him on the ground."""
    arm = next(o for o in root.children_recursive if o.type == "ARMATURE")
    for n, d in aims.items():
        b = next(p for p in arm.pose.bones if p.name.endswith(n)); bpy.context.view_layer.update(); W = arm.matrix_world; nx = {"UpperArm": "Forearm", "Forearm": "Hand", "Thigh": "Calf", "Calf": "Foot", "Spine": "Neck", "Neck": "Head"}.get(n.split(" ")[-1]); c = next((p for p in arm.pose.bones if nx and p.name.endswith(" ".join(n.split(" ")[:-1] + [nx]))), None); have = ((W @ c.head if c else W @ b.tail) - W @ b.head).normalized(); q = have.rotation_difference(Vector(d).normalized())
        h = W @ b.head; M = Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h); b.matrix = W.inverted() @ M @ W @ b.matrix
    bpy.context.view_layer.update()
    if sink: root.location.z -= bounds(root)[0].z - (at or (0, 0, 0))[2]; bpy.context.view_layer.update()
    return root


def curl(root, side="R", bend=70):
    """close a hand round something thin"""
    arm = next(o for o in root.children_recursive if o.type == "ARMATURE"); W = arm.matrix_world; P = arm.pose.bones; hand = next(b for b in P if b.name.endswith(side + " Hand")); fs = [b for b in P if f"{side} Finger" in b.name and not b.name.split("Finger")[1].startswith("0")]
    at = lambda b: W @ b.head; base = [b for b in fs if len(b.name.split("Finger")[1]) == 1]; row = (at(base[-1]) - at(base[0])).normalized(); th = next(b for b in P if b.name.endswith(side + " Finger0")); out = (sum((at(b) for b in base), Vector()) / len(base) - at(hand)).normalized(); palm = row.cross(out).normalized()
    if palm.dot(at(th) - at(hand)) < 0 and abs(palm.dot(at(th) - at(hand))) > .004: palm = -palm
    sgn = 1 if (Matrix.Rotation(.3, 3, row) @ out).dot(palm) > 0 else -1
    for b in fs: bpy.context.view_layer.update(); h = at(b); b.matrix = W.inverted() @ Matrix.Translation(h) @ Matrix.Rotation(sgn * math.radians(bend), 4, row) @ Matrix.Translation(-h) @ W @ b.matrix
    bpy.context.view_layer.update(); return sum((at(b) for b in base), Vector()) / len(base) + palm * .025
def hold(root, thing, side="R", down=.05, bend=70):
    """hang a thing by its top from the closed hand"""
    p = curl(root, side, bend); a, b = bounds(thing); top = [o.evaluated_get(bpy.context.evaluated_depsgraph_get()) for o in thing.children_recursive if o.type == "MESH"]; V = [o.matrix_world @ v.co for o in top for v in o.data.vertices]; z = b.z - down; N = [v for v in V if abs(v.z - z) < .03] or [v for v in V if v.z > b.z - .06]; c = sum(N, Vector()) / len(N)
    thing.location += p - Vector((c.x, c.y, z)); bpy.context.view_layer.update(); return thing
def smooth(root, levels=2):
    for o in root.children_recursive:
        if o.type == "MESH":
            m = o.modifiers.new("s", "SUBSURF"); m.levels = m.render_levels = levels
            for p in o.data.polygons: p.use_smooth = True
    return root


# ---------- light and camera
def aimed(o, target): o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()
def middle(t): a, b = bounds(t) if not isinstance(t, (tuple, Vector)) else (Vector(t), Vector(t)); return (a + b) / 2
def lamp(at, target, power=300, size=1., color="#ffffff", spot=None, soft=.3, shape=None):
    d = bpy.data.lights.new("l", "SPOT" if spot else "AREA"); d.energy = power; d.color = rgb(color)
    if spot: d.spot_size = math.radians(spot); d.spot_blend = soft; d.shadow_soft_size = size
    elif shape: d.shape = "RECTANGLE"; d.size, d.size_y = shape
    else: d.shape = "DISK"; d.size = size
    o = bpy.data.objects.new("l", d); bpy.context.collection.objects.link(o); o.location = at; aimed(o, middle(target)); return o
def key(t, power=260, side=-1, color="#ffffff", size=1.6, far=3.2): c = middle(t); return lamp(c + Vector((side * far * .75, -far * .7, far * .8)), t, power, size, color)
def rim(t, power=500, side=1, color="#ffffff", size=1.2, far=3.2, high=.6): c = middle(t); return lamp(c + Vector((side * far * .7, far * .8, far * high)), t, power, size, color)
def fog(density=.02, size=(14, 14, 6), at=(0, 0, 3), color="#ffffff", aniso=.35):
    """air that shows the beams of light; keep the camera inside the box or well outside it; its underside stays off the floor, or dark wedges appear"""
    o = box(size, (at[0], at[1], at[2] + .013), bevel=0); m = bpy.data.materials.new("fog"); m.use_nodes = True; N = m.node_tree; N.nodes.clear(); v = N.nodes.new("ShaderNodeVolumePrincipled"); v.inputs["Density"].default_value = density; v.inputs["Color"].default_value = (*rgb(color), 1); v.inputs["Anisotropy"].default_value = aniso; u = N.nodes.new("ShaderNodeOutputMaterial"); N.links.new(v.outputs[0], u.inputs["Volume"]); o.data.materials.append(m); o["fog"] = 1; return o
def camera(at, look, lens=50, blur=None, focus=None, roll=0):
    d = bpy.data.cameras.new("c"); d.lens = lens; o = bpy.data.objects.new("c", d); bpy.context.collection.objects.link(o); o.location = at; aimed(o, look); o.rotation_euler.rotate_axis("Z", roll); bpy.context.scene.camera = o
    if blur: d.dof.use_dof = True; d.dof.aperture_fstop = blur; d.dof.focus_distance = (Vector(focus or look) - Vector(at)).length
    return o


def shoot(name, subject=None):
    """the picture, and the subject cut out"""
    s = bpy.context.scene; t = time.time(); s.render.image_settings.file_format = "PNG"; s.render.filepath = f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True)
    if subject:
        own = {x for o in subject for x in [o, *o.children_recursive]}; back = []
        for o in bpy.data.objects:
            if o.type == "MESH" and o not in own:
                back.append((o, o.is_holdout, o.hide_render)); o.is_holdout = True
                if o.get("fog"): o.hide_render = True
        n = s.cycles.samples; s.cycles.samples = 16; s.render.film_transparent = True; s.render.image_settings.color_mode = "RGBA"; s.render.filepath = f"{OUT}/{name}_mask.png"; bpy.ops.render.render(write_still=True)
        s.cycles.samples = n; s.render.film_transparent = False; s.render.image_settings.color_mode = "RGB"
        for o, h, r in back: o.is_holdout = h; o.hide_render = r
    print(f"shot {name}: {time.time() - t:.0f} s", flush=True)
