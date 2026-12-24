# fleet.sh: the approval sheet of the whole fleet with names, real length and years -> out/fleet.jpg
C='"cam"'; COL=1 SZ=800x450 bash vs.sh '{"name":"van","get":{"dirt":0.4,"mirror":true,"paint":"#84907f"},"rider":1,"cam":[-4.2,1.9,5.4],"look":[0,1.1,0.3]}' '{"name":"car","get":{"dirt":0.3,"mirror":true},"cam":[4,1.8,4.8],"look":[0,0.8,0]}' '{"name":"truck","get":{"dirt":0.6},"cam":[5.2,2.1,6],"look":[0,1.2,0]}' '{"name":"jeep","get":{"dirt":0.5},"cam":[3,1.7,3.6],"look":[0,0.75,0]}' \
 '{"name":"bicycle","get":{"dirt":0.2},"rider":1,"go":4.4,"cam":[3.7,1.5,2],"look":[0,1.02,0]}' '{"name":"motorbike","get":{"dirt":0.3},"rider":1,"go":12,"cam":[3.2,1.4,2.2],"look":[0,0.85,0]}' '{"name":"dakota","get":{"tint":"#7d8262"},"go":1,"cam":[15,4,22],"look":[1,2.6,0]}' '{"name":"lysander","go":1,"cam":[9,2.6,12],"look":[0,2.2,0]}' \
 '{"name":"huey","go":1,"cam":[11,3,14],"look":[0,2,-1]}' '{"name":"locomotive","go":10,"cam":[15,3.6,19],"look":[0,1.6,1]}' '{"name":"uboat","cam":[44,14,56],"look":[0,4,0]}' '{"name":"cargo_ship","cam":[80,24,105],"look":[0,14,0]}' '{"name":"fishing_boat","cam":[11,5,14],"look":[0,3.4,0]}' '{"name":"sail_boat","get":{"mirror":true},"cam":[4.4,2.6,4.2],"look":[0,1.7,0]}'
python3 - <<'P'
import json
from PIL import Image,ImageDraw,ImageFont
K=json.load(open('../../.claude/skills/3d-history-explainer/engine/assets/vehicles/vehicles.json')); N='van car truck jeep bicycle motorbike dakota lysander huey locomotive uboat cargo_ship fishing_boat sail_boat'.split(); w,h,b=600,338,58; f=lambda z,q:ImageFont.truetype(f'/usr/share/fonts/truetype/liberation/LiberationSans-{q}.ttf',z)
im=Image.new('RGB',(w*4,(h+b)*4),'#14181f'); d=ImageDraw.Draw(im)
for i,n in enumerate(N):
    x,y=(i%4)*w+(w if i>=12 else 0),(i//4)*(h+b); v=K[n]; im.paste(Image.open(f'out/vs{i}_0.jpg').resize((w,h),1),(x,y)); d.text((x+12,y+h+6),v['name'],font=f(21,'Bold'),fill='#f3ead7'); d.text((x+12,y+h+32),f"{v['size']} m long, {v['years'][0]} to {v['years'][1]}",font=f(17,'Regular'),fill='#b9b3a4')
im.save('out/fleet.jpg',quality=90)
P
