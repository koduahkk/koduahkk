# Prepares engine/assets/people/arms from the arm scan (run: python3 -I tools/arm_prep.py <scan.obj> <work dir>; then arm_write.py <work dir>/straight.npz engine/assets/people/arms)
# arm scan -> straightened arm (x = arc length along the centreline, 0 at the wrist, + toward the shoulder; y,z = offset in
# a parallel-transported frame), vertex colours baked from the texture. args: obj out_dir
import sys, json, numpy as np, trimesh, fast_simplification
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
src, out = sys.argv[1], sys.argv[2]
m = trimesh.load(src, process=False, force='mesh')
col = m.visual.to_color().vertex_colors[:, :3].astype(float)
V0 = m.vertices.copy()
mm = trimesh.Trimesh(m.vertices, m.faces, process=True)   # merge UV-seam duplicates
mm.merge_vertices()
v, f = fast_simplification.simplify(mm.vertices.astype(np.float32), mm.faces.astype(np.int32), target_count=16000)
dm = trimesh.Trimesh(v, f, process=True)
trimesh.repair.fix_normals(dm)
v, f = dm.vertices, dm.faces
print('decimated', len(v), len(f))
# colours: mean of the source vertices within 4 mm
tr = cKDTree(V0); idx = tr.query_ball_point(v, 4.0)
C = np.array([col[i].mean(0) if len(i) else col[tr.query(p)[1]] for p, i in zip(v, idx)])
# centreline: PCA slices, iterate once with local tangents
c0 = v.mean(0); _, _, vt = np.linalg.svd(v - c0, full_matrices=False); ax = vt[0]
t = (v - c0) @ ax
step = 6.0; bins = np.arange(t.min(), t.max() + step, step); mids = (bins[:-1] + bins[1:]) / 2
cen = np.array([v[(t >= a) & (t < b)].mean(0) if ((t >= a) & (t < b)).sum() > 10 else np.full(3, np.nan) for a, b in zip(bins[:-1], bins[1:])])
ok = ~np.isnan(cen[:, 0]); cen = cen[ok]; mids = mids[ok]
cen = gaussian_filter1d(cen, 2.5, axis=0, mode='nearest')
# drop the ends of the centreline where slices are partial (fist tip / open shoulder) - keep inner part, extend straight
seg = np.diff(cen, axis=0); L = np.linalg.norm(seg, axis=1); arc = np.concatenate([[0], np.cumsum(L)])
tan = np.gradient(cen, axis=0); tan /= np.linalg.norm(tan, axis=1)[:, None]
# parallel transport frame
n0 = vt[1] - (vt[1] @ tan[0]) * tan[0]; n0 /= np.linalg.norm(n0); N = [n0]
for k in range(1, len(tan)):
    n = N[-1] - (N[-1] @ tan[k]) * tan[k]; N.append(n / np.linalg.norm(n))
N = np.array(N); B = np.cross(tan, N)
# assign each vertex to nearest centreline point (by projection onto local tangent)
kd = cKDTree(cen)
_, j = kd.query(v, k=3)
best = np.zeros(len(v), int)
for i in range(len(v)):
    js = j[i]; d = [abs((v[i] - cen[q]) @ tan[q]) for q in js]; best[i] = js[int(np.argmin(d))]
d = v - cen[best]; along = np.einsum('ij,ij->i', d, tan[best])
S = arc[best] + along; Y = np.einsum('ij,ij->i', d, N[best]); Z = np.einsum('ij,ij->i', d, B[best])
R = np.hypot(Y, Z)
# radius profile along S (mean radius per 5 mm)
sb = np.arange(S.min(), S.max() + 5, 5); prof = []
for a in sb:
    s = (S >= a) & (S < a + 5)
    prof.append(float(R[s].mean()) if s.sum() > 8 else None)
prof = np.array([p if p is not None else np.nan for p in prof])
print('S range', S.min(), S.max())
for a, p in zip(sb, prof): print(f'{a:7.1f} {p:6.1f}')
np.savez(out + '/straight.npz', v=np.c_[S, Y, Z], f=f, C=C, sb=sb, prof=prof)
