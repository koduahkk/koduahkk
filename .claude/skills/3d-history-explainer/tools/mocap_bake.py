#!/usr/bin/env python3
"""Recorded human movement → small clips for engine/lib/motion.js, and contact sheets for choosing them.

  mocap_bake.py sheet in.glb out.jpg [t0 t1 [n]]        stick figures, n moments between t0 and t1
  mocap_bake.py bake clips.json outdir                  clips.json: {"name": {"src": "file.glb", "t0": 2, "t1": 5, "credit": "cmu", ...}}
      "pair": true keeps where he stood and which way he faced (x, z, yaw, hip height): two recorded together stay together (lib/together.js)

Source: GLB files whose skeleton uses UE bone names (pelvis, spine_01, thigh_l …) or Quaternius' DEF- names, in a rest
T-pose. A clip stores, for each bone, how far it has turned from the rest pose in world space (x left, y up, z forward),
and the hips' path in units of hip height, so it fits any body. 30 frames a second, 16-bit.
"""
import json, struct, sys, os
import numpy as np
BONES = ['pelvis','spine_01','spine_02','spine_03','neck_01','Head','clavicle_l','upperarm_l','lowerarm_l','hand_l','clavicle_r','upperarm_r','lowerarm_r','hand_r','thigh_l','calf_l','foot_l','ball_l','thigh_r','calf_r','foot_r','ball_r']
DEF = {'pelvis':'DEF-hips','spine_01':'DEF-spine.001','spine_02':'DEF-spine.002','spine_03':'DEF-spine.003','neck_01':'DEF-neck','Head':'DEF-head'}
for s, S in (('l','L'),('r','R')):
    DEF.update({f'clavicle_{s}':f'DEF-shoulder.{S}',f'upperarm_{s}':f'DEF-upper_arm.{S}',f'lowerarm_{s}':f'DEF-forearm.{S}',f'hand_{s}':f'DEF-hand.{S}',f'thigh_{s}':f'DEF-thigh.{S}',f'calf_{s}':f'DEF-shin.{S}',f'foot_{s}':f'DEF-foot.{S}',f'ball_{s}':f'DEF-toe.{S}'})
NEXT = {'pelvis':'spine_01','spine_01':'spine_02','spine_02':'spine_03','spine_03':'neck_01','neck_01':'Head','upperarm_l':'lowerarm_l','lowerarm_l':'hand_l','upperarm_r':'lowerarm_r','lowerarm_r':'hand_r','thigh_l':'calf_l','calf_l':'foot_l','foot_l':'ball_l','thigh_r':'calf_r','calf_r':'foot_r','foot_r':'ball_r','clavicle_l':'upperarm_l','clavicle_r':'upperarm_r'}

def load(f):
    b = open(f,'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n]); bd = b[28+n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]; t = {5126:'<f4',5122:'<i2'}[a['componentType']]
        x = np.frombuffer(bd, t, a['count']*c, v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c).astype(float)
        return x/32767 if t == '<i2' else x
    return j, acc
def qm(a, b):
    ax,ay,az,aw = np.moveaxis(a,-1,0); bx,by,bz,bw = np.moveaxis(b,-1,0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz],-1)
def qr(q, v): return qm(qm(q, np.concatenate([v, np.zeros(v.shape[:-1]+(1,))],-1)), q*np.array([-1,-1,-1,1]))[...,:3]

def world(f, times=None, anim=None):
    """→ bone world quaternions and positions at `times`, and in the rest pose"""
    j, acc = load(f); N = j['nodes']; par = {c:i for i,n in enumerate(N) for c in n.get('children',[])}; name = {n.get('name'):i for i,n in enumerate(N)}
    A = next((a for a in j['animations'] if anim in (None, a['name']))); dur = max(j['accessors'][s['input']]['max'][0] for s in A['samplers'])
    times = np.arange(0, dur, 1/30) if times is None else np.asarray(times, float); K = len(times); ch = {}
    for c in A['channels']:
        s = A['samplers'][c['sampler']]; T = acc(s['input']).ravel(); Y = acc(s['output']); p = c['target']['path']
        if s.get('interpolation') == 'CUBICSPLINE': Y = Y.reshape(-1,3,Y.shape[1])[:,1]
        if s.get('interpolation') == 'STEP': ix = np.clip(np.searchsorted(T, times, 'right')-1, 0, len(T)-1); ch[c['target']['node'],p] = Y[ix]; continue
        ix = np.clip(np.searchsorted(T, times, 'right')-1, 0, max(0,len(T)-2)); i2 = np.minimum(ix+1, len(T)-1); u = np.clip((times-T[ix])/np.maximum(T[i2]-T[ix],1e-9),0,1)[:,None]; a, b = Y[ix], Y[i2]
        if p == 'rotation': b = np.where((a*b).sum(1,keepdims=True)<0,-b,b); r = a+(b-a)*u; r /= np.linalg.norm(r,axis=1,keepdims=True)
        else: r = a+(b-a)*u
        ch[c['target']['node'],p] = r
    def solve(k, use):
        Q, P, S = {}, {}, {}
        def go(i):
            if i in Q: return
            n = N[i]; t = ch.get((i,'translation')) if use else None; r = ch.get((i,'rotation')) if use else None
            t = np.tile(n.get('translation',[0,0,0]),(k,1)).astype(float) if t is None else t; r = np.tile(n.get('rotation',[0,0,0,1]),(k,1)).astype(float) if r is None else r; s = float(n.get('scale',[1,1,1])[0])
            if i in par: go(par[i]); p = par[i]; Q[i] = qm(Q[p], r); P[i] = P[p]+qr(Q[p], t*S[p]); S[i] = S[p]*s
            else: Q[i], P[i], S[i] = r, t, s
        for i in range(len(N)): go(i)
        nm = lambda b: name.get(b, name.get(DEF[b]))
        return {b: Q[nm(b)] for b in BONES}, {b: P[nm(b)] for b in BONES}
    q, p = solve(K, True)
    if anim and 'A_TPose' in [a['name'] for a in j['animations']] and anim != 'A_TPose': _, _, q0, p0, _ = world(f, [0], 'A_TPose')
    else: q0, p0 = solve(1, False) if anim != 'A_TPose' else (q, p)
    return q, p, q0, p0, dur

def sheet(f, out, t0=0, t1=None, n=24, anim=None):
    import cv2
    dur = world(f, [0], anim)[4]; t1 = t1 or dur; T = np.linspace(t0, min(t1,dur), n); q, p, *_ = world(f, T, anim); cols = 8; W, H = 230, 270; im = np.full((((n+cols-1)//cols)*H, cols*W, 3), 255, np.uint8)
    for k in range(n):
        ox, oy = (k%cols)*W, (k//cols)*H; c = p['pelvis'][k]
        for view, dx in ((0,58),(2,172)):       # front view (x), side view (z)
            pt = lambda b: (int(ox+dx+(p[b][k][view]-c[view])*(-85 if view == 0 else 85)*(1)), int(oy+225-p[b][k][1]*85))
            for a, b in NEXT.items(): cv2.line(im, pt(a), pt(b), (40,40,220) if a.endswith('_l') else (200,90,30) if a.endswith('_r') else (30,30,30), 2, cv2.LINE_AA)
            cv2.circle(im, pt('Head'), 7, (30,30,30), 2, cv2.LINE_AA)
        cv2.line(im,(ox,oy+225),(ox+W,oy+225),(190,190,190),1); cv2.putText(im, f'{T[k]:.2f} h{c[1]:.2f} x{c[0]:.1f} z{c[2]:.1f}', (ox+6,oy+H-14), 0, .42, (0,0,0), 1, cv2.LINE_AA)
    cv2.imwrite(out, im); print(out, 'dur', round(dur,2))

def bake(spec, outdir):
    os.makedirs(outdir, exist_ok=True); C = json.load(open(spec)); base = os.path.dirname(os.path.abspath(spec)); ixf = os.path.join(outdir,'index.json'); idx = json.load(open(ixf)) if os.path.exists(ixf) else {}
    for name, c in C.items():
        f = os.path.join(base, c['src']); dur = world(f,[0],c.get('anim'))[4]; t0, t1 = c.get('t0',0), min(c.get('t1',dur),dur); n = int(round((t1-t0)*30))+1; T = t0+np.arange(n)/30; q, p, q0, p0, _ = world(f, T, c.get('anim')); hip = p0['pelvis'][0][1]-min(p0['ball_l'][0][1],p0['ball_r'][0][1])
        D = np.stack([qm(q[b], np.tile(q0[b]*np.array([-1,-1,-1,1]),(n,1))) for b in BONES],1); sg = np.sign((D[1:]*D[:-1]).sum(-1,keepdims=True)+1e-9); D[1:] *= np.cumprod(sg,0)   # no sign flips from frame to frame
        # the clip starts at the origin facing +z
        f0 = qr(D[0,0], np.array([0,0,1.])); yaw = np.arctan2(f0[0], f0[2]) if c.get('face', True) else 0; qy = np.array([0,np.sin(-yaw/2),0,np.cos(-yaw/2)]); D = qm(np.broadcast_to(qy, D.shape), D)
        R = p['pelvis'].copy(); R[:,[0,2]] -= R[0,[0,2]]; R = qr(np.tile(qy,(n,1)), R); R /= hip
        if c.get('smooth',1):
            for _ in range(int(c.get('smooth',1))): D[1:-1] = (D[:-2]+2*D[1:-1]+D[2:])/4; R[1:-1] = (R[:-2]+2*R[1:-1]+R[2:])/4
        D /= np.linalg.norm(D,axis=-1,keepdims=True)
        with open(os.path.join(outdir,name+'.bin'),'wb') as o: o.write(np.round(R*4096).astype('<i2').tobytes()); o.write(np.round(D*32767).astype('<i2').tobytes())
        rd = {b: [round(float(x),4) for x in ((p0[NEXT[b]][0]-p0[b][0])/np.linalg.norm(p0[NEXT[b]][0]-p0[b][0]))] for b in BONES if b in NEXT}
        idx[name] = {k: v for k, v in dict(frames=n, fps=30, dur=round((n-1)/30,3), loop=c.get('loop',False), credit=c.get('credit','cmu'), what=c.get('what',''), pair=([round(float(p['pelvis'][0][0]),4), round(float(p['pelvis'][0][2]),4), round(float(yaw),4), round(float(hip),4)] if c.get('pair') else ''), source=c['src'].split('/')[-1]+(f"#{c['anim']}" if c.get('anim') else '')+f" {t0}-{round(t1,2)} s", rest=rd, foot=round(float(p0['foot_l'][0][1]/hip),4)).items() if v not in ('',False)}; print(name, n)
    json.dump(idx, open(ixf,'w'), indent=0, sort_keys=True)
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'sheet': nums = [x for x in a[3:] if x.replace('.','',1).isdigit()]; an = next((x for x in a[3:] if x not in nums), None); sheet(a[1], a[2], *[float(x) for x in nums[:2]], **({'n': int(nums[2])} if len(nums) > 2 else {}), anim=an)
    else: bake(a[1], a[2])
