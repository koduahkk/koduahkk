from PIL import Image,ImageDraw,ImageFont
import glob
F=lambda s:ImageFont.truetype(sorted(glob.glob('/usr/share/fonts/**/*Bold.ttf',recursive=True))[0],s)
R='/home/user/microsoft/microsoft-rocketbox/'; W=1800; rows=[]
def bar(t):
    b=Image.new('RGB',(W,58),'#16181c'); ImageDraw.Draw(b).text((20,12),t,font=F(28),fill='white'); return b
def pic(f,h=None,top=0):
    i=Image.open(f).convert('RGB'); i=i.resize((W,i.height*W//i.width)); return i.crop((0,top,W,h or i.height))
def ward():
    N='Police_Male_01 Police_Male_03 Police_Male_06 Police_Male_02 Military_Male_02 Military_Female_01 Pilot_Male_01 Pilot_Female_02 Medical_Female_02 Medical_Male_04 Fire_Male_06 Business_Male_03 Business_Female_02 Male_Adult_18 Male_Adult_19'.split()
    s=Image.new('RGB',(W,480),'white'); w=W//len(N)
    for i,n in enumerate(N):
        a=Image.open(glob.glob(R+f'Assets/Avatars/*/{n}/{n}.png')[0]).convert('RGBA'); a=a.crop(a.convert('RGB').point(lambda v:255-v).convert('L').point(lambda v:255*(v>12)).getbbox() if a.getextrema()[3][0]==255 else a.getbbox()); a.thumbnail((235,430)); s.paste(a,(int((i+.5)*w-a.width/2),25+430-a.height),a)
    return s
def save(o,rows):
    S=Image.new('RGB',(W,sum(r.height for r in rows))); y=0
    for r in rows: S.paste(r,(0,y)); y+=r.height
    S.save(o,quality=92)
save('out/cast_main.jpg',[bar('CHOICE A (my pick)'),pic('out/p1s.jpg'),bar('Full body, front and back'),pic('out/p2s.jpg'),bar('His face: calm, side, shocked, angry, eyes closed'),pic('out/e1s.jpg',552,90),bar('Her face: calm, side, shocked, angry, eyes closed'),pic('out/p5s.jpg',552,90)])
save('out/cast_more.jpg',[bar('CHOICE B: scanned from real people. Very real look, but stiffer faces'),pic('out/p3s.jpg'),bar('Choice A comes with these clothes on the same skeleton (maker\'s own pictures)'),ward()])
