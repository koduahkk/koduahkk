"""Prepare a downloaded garment model for lib/garments.js.

    python3 -I tools/garment_prep.py IN OUT.glb [--texture IMG] [--yaw DEG] [--size 1024] [--zup] [--flipv] [--subdivide N]

IN: .glb/.gltf/.obj/.dae (via trimesh) or .blend (via bpy, scripts never run). The result is ONE mesh, y up, facing
+z, its base-colour texture resized to --size and embedded, vertices welded, and centred on x/z with the lowest point
at y=0. lib/garments.js does the rest at run time (scale, pose match, fit to the body, skin weights).
"""
import sys, os, argparse, tempfile, io
import numpy as np, trimesh
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--texture'); ap.add_argument('--yaw', type=float, default=0); ap.add_argument('--size', type=int, default=1024)
ap.add_argument('--zup', action='store_true', help='source is z-up (rotate to y-up)')
ap.add_argument('--subdivide', type=int, default=0, help='split every triangle in 4, N times (low-poly models bend smoother)')
ap.add_argument('--flipv', action='store_true', help='the texture is upside down on the model (flip UV v)')
a = ap.parse_args()

src = a.src
if src.endswith('.blend'):
    import bpy
    bpy.context.preferences.filepaths.use_scripts_auto_execute = False
    bpy.ops.wm.open_mainfile(filepath=src, load_ui=False)
    for o in list(bpy.data.objects):
        if o.type != 'MESH': bpy.data.objects.remove(o)
    tmp = tempfile.mktemp(suffix='.glb')
    bpy.ops.export_scene.gltf(filepath=tmp, export_format='GLB', export_apply=True, export_image_format='NONE')
    src = tmp

scene = trimesh.load(src, force='scene')
meshes = []
for name, g in scene.geometry.items():
    for T in [scene.graph.get(n)[0] for n in scene.graph.nodes_geometry if scene.graph.get(n)[1] == name]:
        m = g.copy(); m.apply_transform(T); meshes.append(m)
print('parts', [(len(m.vertices), getattr(m.visual, 'kind', None)) for m in meshes])

# texture: explicit, else the first part's own
img = Image.open(a.texture) if a.texture else None
if img is None:
    for m in meshes:
        mat = getattr(m.visual, 'material', None)
        im = getattr(mat, 'baseColorTexture', None) or getattr(mat, 'image', None)
        if im is not None: img = im; break
uvs = []
for m in meshes:
    uv = getattr(m.visual, 'uv', None)
    uvs.append(np.zeros((len(m.vertices), 2)) if uv is None else np.asarray(uv))
V = np.vstack([m.vertices for m in meshes]); UV = np.vstack(uvs)
if a.flipv: UV = UV * [1, -1] + [0, 1]
F = []; o = 0
for m in meshes: F.append(m.faces + o); o += len(m.vertices)
F = np.vstack(F)

for _ in range(a.subdivide):
    V, F, attr = trimesh.remesh.subdivide(V, F, vertex_attributes={'uv': UV}); UV = attr['uv']
if a.zup: V = V[:, [0, 2, 1]] * [1, -1, 1]
if a.yaw:
    c, s = np.cos(np.radians(a.yaw)), np.sin(np.radians(a.yaw))
    V = V @ np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]).T
V[:, 0] -= (V[:, 0].min() + V[:, 0].max()) / 2; V[:, 2] -= (V[:, 2].min() + V[:, 2].max()) / 2; V[:, 1] -= V[:, 1].min()

def pad(img, uv, faces, rounds=24):
    """grow every UV island's colours outward into the unused texture, so shrinking it bleeds no background in"""
    from PIL import ImageDraw, ImageFilter
    W, H = img.size
    mask = Image.new('L', (W, H), 0); d = ImageDraw.Draw(mask)
    P = np.c_[uv[:, 0] % 1 * W, (1 - uv[:, 1] % 1) * H]
    for f in faces: d.polygon([tuple(P[i]) for i in f], fill=255)
    mask = mask.filter(ImageFilter.MaxFilter(3))
    col = np.asarray(img, dtype=np.float32); m = np.asarray(mask, dtype=np.float32)[..., None] / 255
    acc, wt = col * m, m.copy()
    for _ in range(rounds):   # each round spreads the island colours one more ring
        if wt.min() > 0: break
        sh = lambda x: (np.roll(x, 1, 0) + np.roll(x, -1, 0) + np.roll(x, 1, 1) + np.roll(x, -1, 1))
        a2, w2 = sh(acc), sh(wt)
        new = (wt == 0) & (w2 > 0)
        acc = np.where(new, a2, acc); wt = np.where(new, w2, wt)
    out = np.where(wt > 0, acc / np.maximum(wt, 1e-6), col)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))

if img is not None:
    img = img.convert('RGB')
    if max(img.size) > a.size: img = pad(img, UV, F, rounds=int(max(img.size) / a.size * 6))
    img.thumbnail((a.size, a.size), Image.LANCZOS)
    vis = trimesh.visual.TextureVisuals(uv=UV, material=trimesh.visual.material.PBRMaterial(baseColorTexture=img, roughnessFactor=0.9, metallicFactor=0))
else:
    vis = None
out = trimesh.Trimesh(V, F, visual=vis, process=False)
out.merge_vertices(merge_tex=False, merge_norm=True)
print('out verts', len(out.vertices), 'faces', len(out.faces), 'size', np.round(out.extents, 3).tolist(), 'texture', None if img is None else img.size)
out.export(a.out)
