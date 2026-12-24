# every movement as its own 4 s clip with its name on it: bash library.sh [size] (about an hour with 4 at a time)
# result: out/library/<kind>/<nn>_<movement>.mp4 and one film per kind, out/library/<kind>.mp4. Runs again only what is missing.
SZ=${1:-1280x720}; E=../../.claude/skills/3d-history-explainer/engine; mkdir -p out/library/raw
node --input-type=module -e "
import fs0 from 'fs';
const CAP = JSON.parse(fs0.readFileSync('captions.json')), m = await import('./scenes/library.js'), fs = await import('fs'), d = JSON.parse(fs.readFileSync('$E/assets/motion/index.json')), jobs = [], cuts = []; let i = 0, k = 0;
for (const [g, L] of Object.entries(m.GROUPS)) { k++; const dir = k + '_' + g.toLowerCase().replace(/ /g, '_'); for (let a = 0; a < L.length; a += 7) { const part = L.slice(a, a + 7), raw = dir + '.' + a; jobs.push([raw, i + a, i + a + part.length, part.length * m.LEN].join(' ')); part.forEach((n, q) => cuts.push([dir, raw, q * m.LEN, String(a + q + 1).padStart(2, '0') + '_' + n, CAP[n] || (n.startsWith('f_') || n === 'scared' ? 'she ' : 'he ') + d[n].what.replace(/ *\(.*?\)/g, '').replace(/[:;,'].*/, '')].join('|'))); } i += L.length; }
fs.writeFileSync('out/library/jobs', jobs.join('\n') + '\n'); fs.writeFileSync('out/library/cuts', cuts.join('\n') + '\n');"
one() { [ -s out/library/raw/$1.mp4 ] || { node $E/render.mjs scenes/library.js --size $SZ --look flat --params "{\"a\":$2,\"b\":$3}" --dur $4 -o out/library/raw/$1.tmp.mp4 > out/library/raw/$1.log 2>&1 && mv out/library/raw/$1.tmp.mp4 out/library/raw/$1.mp4; }; grep "|$1|" out/library/cuts | while IFS='|' read -r dir raw at name cap; do mkdir -p out/library/$dir; ffmpeg -nostdin -y -v error -ss $at -t 4 -i out/library/raw/$raw.mp4 -vf "drawtext=fontfile=/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf:text='${cap^^}':fontsize=h/22:fontcolor=white:box=1:boxcolor=0x14181f@0.82:boxborderw=14:x=(w-tw)/2:y=h-h/9" -frames:v 120 -c:v libx264 -crf 20 -preset fast -pix_fmt yuv420p out/library/$dir/$name.mp4; done; }
export -f one; export E SZ; xargs -P 4 -L 1 bash -c 'one $0 $1 $2 $3' < out/library/jobs
for d in out/library/[0-9]_*/; do n=$(basename $d); ls $d | sed "s#^#file '$n/#; s#\$#'#" > out/library/$n.list; ffmpeg -nostdin -y -v error -f concat -safe 0 -i out/library/$n.list -c copy -movflags +faststart out/library/$n.mp4; done
ls out/library/*/*.mp4 | grep -vc raw/
