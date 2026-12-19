import sys, json, numpy as np, trimesh
d = np.load(sys.argv[1]); out = sys.argv[2]
v, f, C, sb, prof = d['v'], d['f'], d['C'], d['sb'], d['prof']
def amin(a, b):
    s = (sb >= a) & (sb <= b); i = np.nanargmin(np.where(s, prof, np.nan)); return float(sb[i] + 2.5)
wr, el = amin(90, 160), amin(300, 370); top = 600.0
# drop the ragged open end
keepv = v[:, 0] < top + 8
fk = f[keepv[f].all(1)]
used = np.unique(fk); remap = -np.ones(len(v), int); remap[used] = np.arange(len(used))
v2, f2, C2 = v[used], remap[fk], C[used]
# recolour to the face's skin, keeping the scan's light and dark (muscle shading, knuckles, creases)
L = C2 @ [0.299, 0.587, 0.114]; Lm = np.median(L)
tgt = np.array([200, 158, 140.0])   # the body's neck colour (heads.js HEAD.neckColor)
rel = np.clip(L / Lm, 0.75, 1.3) ** 0.5; rel /= rel.mean()
C3 = np.clip(tgt[None] * rel[:, None], 0, 255)
# fine detail only: blend 70 % of the relative shading into a flat tone so it reads clean in the comic look
C3 = 0.45 * C3 + 0.55 * tgt
sm = trimesh.Trimesh(v2.copy(), f2, process=False); trimesh.smoothing.filter_taubin(sm, lamb=0.5, nu=-0.53, iterations=12)
v2 = np.asarray(sm.vertices)
mesh = trimesh.Trimesh(v2 / 1000.0, f2, vertex_colors=np.c_[C3, np.full(len(C3), 255)].astype(np.uint8), process=False)
mesh.export(out + '/male_arm.glb')
p = [None if np.isnan(x) else round(float(x) / 1000, 5) for x in prof]
json.dump({'units': 'm', 'axis': 'x = arc length along the arm (0 = fist end), y/z = offset from the centreline',
           'wrist': wr / 1000, 'elbow': el / 1000, 'top': top / 1000, 'fistEnd': float(v2[:, 0].min()) / 1000,
           'profileStart': float(sb[0]) / 1000, 'profileStep': 0.005, 'profile': p}, open(out + '/male_arm.json', 'w'))
print('wrist', wr, 'elbow', el, 'verts', len(v2), 'faces', len(f2))
