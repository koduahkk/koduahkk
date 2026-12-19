# bake the hand's texture into vertex colours, recoloured exactly like the arm scan (arm_write.py), so hand and
# forearm are one skin. args: male_hand.glb male_hand_skin.jpg out.glb
import sys, numpy as np, trimesh
from PIL import Image, ImageFilter
src, tex, out = sys.argv[1:4]
m = trimesh.load(src, force='mesh', process=False)
uv = m.visual.uv
im = Image.open(tex).convert('RGB').filter(ImageFilter.GaussianBlur(3))
A = np.asarray(im).astype(float); H, W = A.shape[:2]
px = np.clip((uv[:, 0] % 1) * (W - 1), 0, W - 1).astype(int); py = np.clip((1 - (uv[:, 1] % 1)) * (H - 1), 0, H - 1).astype(int)
C = A[py, px]
L = C @ [0.299, 0.587, 0.114]; Lm = np.median(L)
tgt = np.array([200, 158, 140.0])
rel = np.clip(L / Lm, 0.75, 1.3) ** 0.5; rel /= rel.mean()
C3 = 0.45 * np.clip(tgt[None] * rel[:, None], 0, 255) + 0.55 * tgt
# weld the texture's seams (vertices split by UV at one position): one vertex, one colour, smooth normals
key = np.round(m.vertices / 1e-5).astype(np.int64)
_, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
V = m.vertices[first]; F = inv[m.faces]
Cw = np.zeros((len(V), 3)); np.add.at(Cw, inv, C3); Cw /= np.bincount(inv, minlength=len(V))[:, None]
# then smooth the colour over the mesh (a few neighbour passes), so no patch keeps a sharp edge
E = np.r_[F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]; E = np.r_[E, E[:, ::-1]]
deg = np.bincount(E[:, 0], minlength=len(V)).astype(float)
for _ in range(6):
    S = np.zeros_like(Cw); np.add.at(S, E[:, 0], Cw[E[:, 1]]); Cw = 0.5 * Cw + 0.5 * S / np.maximum(deg, 1)[:, None]
F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0])]
o = trimesh.Trimesh(V, F, vertex_colors=np.c_[Cw, np.full(len(Cw), 255)].astype(np.uint8), process=False)
o.export(out)
print('verts', len(o.vertices), 'mean', C3.mean(0).round(1))
