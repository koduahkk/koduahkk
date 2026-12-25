# moments of moving clothes: bash ss.sh out/name.jpg 'params' [seconds] …   (several pairs of params, seconds → one sheet, a row each)
out=$1; shift; i=0; T=${TMPDIR:-/tmp}/ss_$$; mkdir -p $T; E=$(dirname $0)/../../.claude/skills/3d-history-explainer/engine
while [ $# -gt 0 ]; do node $E/render.mjs $(dirname $0)/scenes/sway.js --look flat --size ${SIZE:-420x560} --params "$1" --stills "$2" -o $T/r$i.jpg 2>&1 | grep -v "ReadPix\|wrote" & i=$((i+1)); [ $((i%3)) = 0 ] && wait; shift 2; done; wait
python3 - "$T" "$i" "$out" <<'P'
import sys,glob,re
from PIL import Image
T,n,o=sys.argv[1],int(sys.argv[2]),sys.argv[3];R=[[Image.open(f) for f in sorted(glob.glob(f'{T}/r{i}_*.jpg'),key=lambda f:int(re.findall(r'_(\d+)\.jpg',f)[0]))] for i in range(n)];w,h=R[0][0].size
s=Image.new('RGB',(max(map(len,R))*w,n*h));[s.paste(p,(c*w,r*h)) for r,q in enumerate(R) for c,p in enumerate(q)];s.save(o,quality=90)
P
rm -r $T
