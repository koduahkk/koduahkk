"""Pictures for the thumbnails of The Night They Took the President. /opt/bpy/bin/python scenes.py [--draft] [--only chair,bet,walk]"""
import os, sys, math
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H + "/../../../.claude/skills/youtube-thumbnails/scripts")
from stage import *
A = H + "/../assets/models/"; HELI = H + "/../../bin-laden-raid/assets/models/blackhawk/scene.gltf"; STAT = "all_animations_max_motextr_static/"; WALK = "all_animations_max_motextr_xy/m_walk_neutral_01"
RED = "#ff2a1c"; GREEN = "#1dff77"


def only(l, objs):
    c = bpy.data.collections.new("lit"); [c.objects.link(x) for o in objs for x in [o, *o.children_recursive]]; l.light_linking.receiver_collection = c


def heli_dark(at, yaw, length=16, tilt=(0, 0)):
    return load(HELI, length=length, at=at, yaw=yaw, tilt=tilt, m=mat("heli", "#15181c", .45, .3))


def shot_chair():
    """the president's chair in the searchlight of a helicopter, and nobody in it"""
    studio(110); floor("gloss", "#0a0b0d"); h = heli_dark((3.1, 11, 2.35), float(os.environ.get("HYAW", -.75)), 9.5, (0, 0))
    c = load(A + "chair/scene.gltf", height=1.75, at=(-.6, 0, 0), yaw=.42)
    only(lamp((1.9, 9.2, 2.6), (-.55, .1, .75), 9000, .08, "#f3f7ff", spot=11, soft=.3), [o for o in bpy.data.objects if o.name.startswith("floor")] + [c]); lamp((1.9, 9.2, 2.6), (-.55, .1, .75), 5000, .08, "#f3f7ff", spot=11, soft=.3); lamp((3, 20, 5), (3, 11, 3.6), 2600, 3, "#6d93cf")
    [only(l, [c]) for l in (key(c, 210, -1, size=1, color="#ffdcb4"), rim(c, 420, 1, size=.7, color="#e6eeff"), rim(c, 330, -1, size=.6, color="#cfe0ff"))]
    fog(.012, (16, 24, 9), (0, 5, 4.52), "#cfdcf5"); camera((0, -5.4, .75), (.05, 0, 1.14), 42); shoot("chair", [c, h])


def shot_bet():
    """a soldier's helmet, and beside it the phone that already knows"""
    studio(110); floor("gloss", "#0a0b0a")
    h = load(A + "helmet_nvg/scene.gltf", height=1.0, at=(-.48, .25, 0), yaw=float(os.environ.get("YAW", .45)))
    lamp((-2.4, -2.2, 2.4), h, 110, 1); rim(h, 420, -1, size=.7, color="#cfe0ff"); rim(h, 420, 1, size=.7, color="#cfe0ff")
    body = box((.56, .06, 1.12), (0, 0, .56), mat("body", "#0c0d0f", .25, .6, coat=1), .035); scr = box((.51, .01, 1.06), (0, -.033, .56), mat("scr", "#07140c", .2, glow="#0a5a2a", power=1.1, coat=1), .004)
    bpy.ops.object.text_add(location=(0, -.045, .56), rotation=(math.pi / 2, 0, 0)); t = bpy.context.object; t.data.body = "YES"; t.data.align_x = "CENTER"; t.data.align_y = "CENTER"; t.data.size = .29; t.data.extrude = .002; t.data.font = bpy.data.fonts.load(H + "/../../../.claude/skills/youtube-thumbnails/assets/fonts/Inter-Bold.otf"); t.data.materials.append(neon(GREEN, 5))
    G = Matrix.Translation((.52, -.38, .0)) @ Matrix.Rotation(-.22, 4, "Z") @ Matrix.Rotation(-.16, 4, "X"); bpy.context.view_layer.update()
    for o in (body, scr, t): o.matrix_world = G @ o.matrix_world
    only(lamp((.3, -.9, .7), h, 16, .4, GREEN), [h]); lamp((1.9, .9, 1.4), body, 90, .5, "#cfe0ff")
    camera((0, -4.3, .75), (.0, 0, .56), 56); shoot("bet", [h, body, scr])


def head_and_hands(p):
    """hair and skin in place of cloth, then headphones and the strap of a blindfold, as in the photograph the film tells of"""
    hair = mat("hair", "#1a1512", 1., bump=.5, scale=60); skin = mat("skin", "#a87450", .55, sub=.1); arm = next(o for o in p.children_recursive if o.type == "ARMATURE")
    for o in p.children_recursive:
        if o.type != "MESH": continue
        n = {g.index: g.name for g in o.vertex_groups}; o.data.materials.append(hair); o.data.materials.append(skin); base = len(o.data.materials) - 2; best = [n[max(v.groups, key=lambda g: g.weight).group] if v.groups else "" for v in o.data.vertices]
        Z = [(o.matrix_world @ v.co).z for v in o.data.vertices]; hz = [z for z, b in zip(Z, best) if b.endswith("Head")]
        if not hz: continue
        lo, hi = min(hz), max(hz); cut = lo + (hi - lo) * .34
        for f in o.data.polygons:
            b = [best[v] for v in f.vertices]; z = sum(Z[v] for v in f.vertices) / len(f.vertices)
            if sum(x.endswith("Head") for x in b) * 2 > len(b): f.material_index = base + (0 if z > cut else 1)
            elif sum(("Hand" in x or "Finger" in x) for x in b) * 2 > len(b): f.material_index = base + 1
    dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in p.children_recursive:
        if o.type == "MESH":
            n = {g.index: g.name for g in o.vertex_groups}; e = o.evaluated_get(dg); P += [e.matrix_world @ e.data.vertices[v.index].co for v in o.data.vertices if v.groups and n[max(v.groups, key=lambda g: g.weight).group].endswith("Head")]
    a = Vector([min(q[i] for q in P) for i in range(3)]); b = Vector([max(q[i] for q in P) for i in range(3)]); c = (a + b) / 2; w = (b.x - a.x) / 2; print("head", a, b); K = mat("phones", "#0c0d0f", .35, coat=.6); zc = a.z + (b.z - a.z) * .52; out = []
    for x in (-1, 1): out += [tube(.047, .042, (c.x + x * (w + .012), c.y + .01, zc), K, "x", .012), tube(.034, .02, (c.x + x * (w + .036), c.y + .01, zc), mat("cup", "#3a3e44", .3, .8), "x", .006)]
    band = ring(1, .1, (c.x, c.y + .01, zc), K, (math.pi / 2, 0, 0)); R = w + .02; band.scale = (R, (b.z - zc) + .012, .16); out.append(band)
    import bmesh; m = bmesh.new(); m.from_mesh(band.data); bmesh.ops.delete(m, geom=[v for v in m.verts if v.co.y < -.02], context="VERTS"); m.to_mesh(band.data); m.free()
    st = ring(1, .06, (c.x, c.y, zc + .015), mat("strap", "#050506", .8)); st.scale = (w + .004, (b.y - a.y) / 2 + .002, .32); out.append(st); bpy.context.view_layer.update()
    ends = []
    for s in "LR":      # ties round the wrists, joined
        h, e = (arm.matrix_world @ next(q for q in arm.pose.bones if q.name.endswith(f"{s} {q_}")).head for q_ in ("Hand", "Forearm")); t = tube(.037, .034, h + (e - h).normalized() * .012, mat("tie", "#08090a", .4), "z", .006); t.rotation_euler = (e - h).to_track_quat("Z", "Y").to_euler(); out.append(t); ends.append(h)
    u, v = ends; link = tube(.009, (u - v).length - .05, (u + v) / 2 + Vector((0, -.012, 0)), mat("tie", "#08090a", .4), "z", .002); link.rotation_euler = (u - v).to_track_quat("Z", "Y").to_euler(); out.append(link)
    bpy.context.view_layer.update(); smooth(p, 1); return out


def shot_walk():
    """from behind: a man in grey between two soldiers, on the way to a helicopter"""
    studio(110); floor("concrete", "#14171a"); h = heli_dark((0, 10, 0), float(os.environ.get("HYAW", 1.0)), 13)
    G = mat("grey", "#989289", .85, bump=.25, scale=40); K = mat("kit", "#23271f", .8, bump=.3, scale=40)
    p = person(os.environ.get("MAN", "Male_Adult_20"), height=1.85, yaw=math.pi, act=WALK, frame=19, m=G, aims={"L UpperArm": (-.12, -.45, -1), "R UpperArm": (.12, -.45, -1), "L Forearm": (.42, -.3, -.75), "R Forearm": (-.42, -.3, -.75)})
    X = head_and_hands(p)
    a = person("Military_Male_01", height=1.86, at=(-.92, .12, 0), yaw=math.pi, act=WALK, frame=10, m=K, aims={"R UpperArm": (.35, -.05, -1), "R Forearm": (.95, -.15, .12), "L UpperArm": (-.25, 0, -1), "L Forearm": (-.05, .5, -1)})
    b = person("Military_Male_01", height=1.86, at=(.92, .2, 0), yaw=math.pi, act=WALK, frame=28, m=K, aims={"L UpperArm": (-.35, -.05, -1), "L Forearm": (-.95, -.15, .12), "R UpperArm": (.25, 0, -1), "R Forearm": (.05, .5, -1)})
    lamp((0, 17, 2.6), (0, 6, 1.2), 3600, 1.6, "#ffc98a"); lamp((0, 7.4, 1.5), (0, 0, 1), 260, 1, RED); only(lamp((-1.5, -3.6, 3.2), p, 150, .8, "#fff6ea"), [p, *X]); only(lamp((1, -4, 3), p, 30, 1, "#a9c4ff"), [a, b])
    for x in (-1, 1): only(lamp((x * 3, 3, 3), p, 260, .6, "#ffe2bd"), [p, a, b, *X])
    fog(.012, (24, 30, 9), (0, 8, 4.52), "#ffe0bd"); camera((0, -5.6, 1.0), (0, 0, 1.27), 62); shoot("walk", [p, a, b, *X])


for n, f in list(globals().items()):
    if n.startswith("shot_") and want(n[5:]): f()
