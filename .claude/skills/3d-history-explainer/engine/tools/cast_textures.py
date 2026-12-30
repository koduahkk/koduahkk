#!/usr/bin/env python3
"""Pictures for engine/assets/cast: cast_textures.py <folder of avatars> <outdir> [ids…]
Skin loses its yellow; hands get a mask, so that lib/cast.js can give them the colour of whichever head is worn."""
import json, sys, glob, os, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
src, out, only = sys.argv[1], sys.argv[2], sys.argv[3:]
def calm(a, amt):
    l = (a*[.3,.55,.15]).sum(2,keepdims=True); mx=a.max(2,keepdims=True); mn=a.min(2,keepdims=True); s=(mx-mn)/(mx+1e-4); r,g,b=[a[...,i:i+1] for i in range(3)]
    k = ((r>=g)&(g>=b)).astype(float)*np.clip((s-.12)/.12,0,1)*np.clip((mx-.25)/.2,0,1)*amt; c = (l+(a-l)*.74)*[1.0,.985,1.05]
    return np.clip(a*(1-k)+c*k,0,1), k
for jf in sorted(glob.glob(out+'/[mfb]_*.json')):
    if jf.endswith('_rig.json'): continue
    J = json.load(open(jf)); id_ = J['id']
    if only and id_ not in only: continue
    B = open(jf[:-4]+'bin','rb').read(); rig = [b['n'] for b in json.load(open(f'{out}/{id_[0]}_rig.json'))]
    hand = {i for i,n in enumerate(rig) if n.endswith('_Hand') or '_Finger' in n or n.endswith('Forearm')}
    for p in J['parts']:
        c = [f for f in glob.glob(f"{src}/{J['from']}/{p['mat']}_color*") if not f.endswith('.orig')] or [f for f in glob.glob(f"{src}/{J['from']}/{p['mat'].replace('equpiment','equipment')}*color*") if not f.endswith('.orig')]
        if not c: print(id_, 'NO PICTURE for', p['mat'], os.listdir(f"{src}/{J['from']}")); continue
        f = c[0]+'.orig' if os.path.exists(c[0]+'.orig') else c[0]; im = Image.open(f); alpha = im.mode == 'RGBA' and im.getextrema()[3][0] < 250
        if p['part'] not in ('head','body'): im.thumbnail((1024,1024), Image.LANCZOS)
        rgba = np.asarray(im.convert('RGBA')).astype(float)/255; a, k = calm(rgba[...,:3], .85 if p['part']=='head' else .7)
        if alpha:
            l=(a*[.3,.55,.15]).sum(2,keepdims=True); a = l+(a-l)*.62; o = Image.fromarray((np.concatenate([a,rgba[...,3:]],2)*255).round().astype('uint8')); p['tex']=f"{id_}_{p['part']}.webp"; o.save(f"{out}/{p['tex']}", quality=88, method=5, exact=True); p['alpha']=True
        else: p['tex']=f"{id_}_{p['part']}.jpg"; Image.fromarray((a*255).round().astype('uint8')).save(f"{out}/{p['tex']}", quality=88)
        if p['part'] == 'body':
            n=p['n']; uv=np.frombuffer(B,'<f4',n*2,p['uv']).reshape(-1,2); si=np.frombuffer(B,'u1',n*4,p['si']).reshape(-1,4)[:,0]; ix=np.frombuffer(B,'<u2',p['tris']*3,p['idx']).reshape(-1,3); H=np.isin(si,list(hand)); S=a.shape[0]
            m=Image.new('L',(S,S)); d=ImageDraw.Draw(m)
            for t in ix[H[ix].all(1)]: d.polygon([(float(uv[v,0]%1.0001)*S,(1-float(uv[v,1]%1.0001))*S) for v in t], fill=255)
            M=np.asarray(m)/255*(k[...,0]>.3)
            if (M>.5).sum()>4000: l=(a*[.3,.55,.15]).sum(2,keepdims=True); a=np.clip(a+((l+(a-l)*.8)*[.99,1.0,1.03]-a)*M[...,None],0,1); Image.fromarray((a*255).round().astype('uint8')).save(f"{out}/{p['tex']}", quality=88)
            px=a[M>.5]
            if len(px)>4000:
                med=np.median(px,0); near=np.exp(-(((a-med)/.28)**2).sum(2)); M=np.asarray(m)/255*np.clip(near*2.2,0,1); p['skin']=[round(float(x),4) for x in med]; p['mask']=f'{id_}_skin.png'; Image.fromarray((M*255).astype('uint8')).resize((512,512),Image.LANCZOS).filter(ImageFilter.GaussianBlur(1)).save(f'{out}/{id_}_skin.png',optimize=True)
        print(id_, p['part'], im.size, 'alpha' if alpha else '', p.get('skin',''))
    json.dump(J, open(jf,'w'), separators=(',',':'))
# ---- flags, unit patches, ID photos off; her security jacket becomes a police one (numbers: 1/600 of the picture)
def region(b, k): return [round(v*k) for v in b]
def clone(id_, jobs):
    f=f'{out}/{id_}_body.jpg'
    if (only and id_ not in only) or not os.path.exists(f): return
    im=Image.open(f); k=im.width/600
    for b,(dx,dy) in jobs:
        x0,y0,x1,y1=region(b,k); w,h=x1-x0,y1-y0; m=Image.new('L',(w,h)); e=round(2.2*k); ImageDraw.Draw(m).rectangle([e,e,w-e,h-e],fill=255); im.paste(im.crop((x0+round(dx*k),y0+round(dy*k),x1+round(dx*k),y1+round(dy*k))),(x0,y0),m.filter(ImageFilter.GaussianBlur(e/2)))
    im.save(f,quality=90)
clone('m_soldier',[((79,313,126,381),(-1,68)),((479,313,526,381),(1,68)),((285,345,317,377),(33,30)),((239,327,268,341),(-1,17)),((331,327,360,341),(1,17))])
clone('f_soldier',[((79,313,124,384),(-1,70)),((476,310,526,384),(1,72))])
for id_,b in (('m_doctor',(405,573,447,598)),('f_doctor',(337,6,381,31))):
    f=f'{out}/{id_}_body.jpg'
    if os.path.exists(f) and (not only or id_ in only):
        im=Image.open(f); k=im.width/600; c=region(b,k); q=im.crop(c); im.paste(q.filter(ImageFilter.GaussianBlur(5*k)),c[:2]); im.save(f,quality=90)
if (not only or 'f_police' in only) and os.path.exists(f'{out}/m_police_body.jpg') and os.path.exists(f'{out}/f_police_body.jpg'):
    a=Image.open(f'{out}/m_police_body.jpg'); f=f'{out}/f_police_body.jpg'; im=Image.open(f); k=im.width/600
    t=a.crop(region((258,112,341,146),k)); im.paste(t.resize(region((88,30),k),Image.LANCZOS),region((256,137),k)); im.paste(a.crop(region((353,331,380,346),k)).rotate(-12,Image.BICUBIC,expand=True,fillcolor=(26,26,28)).resize(region((36,24),k),Image.LANCZOS),region((226,279),k)); im.save(f,quality=90)
# the dark top at the bottom of her neck becomes skin, for clothes that are open there
f=f'{out}/f_cardigan.json'
if (not only or 'f_cardigan' in only) and os.path.exists(f):
    J=json.load(open(f)); B=open(f[:-4]+'bin','rb').read(); p=[q for q in J['parts'] if q['part']=='head'][0]; n=p['n']; uv=np.frombuffer(B,'<f4',n*2,p['uv']).reshape(-1,2); y=np.frombuffer(B,'<i2',n*3,p['pos']).reshape(-1,3)[:,1]/150; ix=np.frombuffer(B,'<u2',p['tris']*3,p['idx']).reshape(-1,3)
    a=np.asarray(Image.open(f"{out}/{p['tex']}").convert('RGB')).astype(float)/255; S=a.shape[0]; m=Image.new('L',(S,S)); d=ImageDraw.Draw(m)
    for t in ix[(y[ix]<147).all(1)]: d.polygon([(float(uv[v,0]%1.0001)*S,(1-float(uv[v,1]%1.0001))*S) for v in t],fill=255)
    z=np.asarray(m)>0; l=a.mean(2); med=np.median(a[z&(l>.5)],0); dark=Image.fromarray(((z&(l<.55))*255).astype('uint8')).filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.GaussianBlur(8)); k=(np.asarray(dark)/255*z)[...,None]; print('bare neck: skin',med.round(2),'share',(z&(l<.55)).sum()/z.sum())
    Image.fromarray(((a*(1-k)+med*k)*255).round().astype('uint8')).save(f'{out}/f_cardigan_head_bare.jpg',quality=88); p['bare']='f_cardigan_head_bare.jpg'; json.dump(J,open(f,'w'),separators=(',',':'))
f=f'{out}/f_police_hat.jpg'
if os.path.exists(f) and (not only or 'f_police' in only):
    im=Image.open(f); a=np.asarray(im.convert('L')).astype(float); med=np.median(a[a>8]) if (a>8).any() else 20; k=Image.fromarray(((a>med+38)*255).astype('uint8')).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(3)); im.paste(im.filter(ImageFilter.MedianFilter(3)).point(lambda v:min(v,int(med+10))),(0,0),k); im.save(f,quality=90)
# people who only lend their clothes, or stand further off: smaller faces
for f in glob.glob(out+'/*_head.jpg'):
    if os.path.basename(f) not in ('m_shirt_head.jpg','f_cardigan_head.jpg'):
        im=Image.open(f)
        if im.width>1024: im.resize((1024,1024),Image.LANCZOS).save(f,quality=88)
