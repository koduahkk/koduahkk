# holdsfilm.sh: one short clip of every hold (three at a time), with sound, a label on each, joined to out/holds_reel.mp4
E=../../.claude/skills/3d-history-explainer; R=out/reel; ONLY=${1:-.}   # ONLY: a pattern of the numbers to film again, such as '05|06'
mkdir -p $R
one() { IFS='|' read n w t v kg size label <<< "$1"; P="{\"what\":\"$w\",\"view\":\"$v\"${kg:+,\"kg\":$kg}}"; o=$R/$n
  node $E/engine/render.mjs scenes/holds.js --check --params "$P" --dur $t --cues $o.json 2>&1 | grep -v GL > $o.txt
  node $E/engine/render.mjs scenes/holds.js --size $size --look flat --dur $t --params "$P" -o $o.raw.mp4 > $o.log 2>&1
  python3 $E/scripts/foley.py make $o.json -o $o.wav --video $o.raw.mp4 -v $o.s.mp4 >> $o.log 2>&1
  ffmpeg -nostdin -v error -y -i $o.s.mp4 -vf "drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='$label':fontsize=26:fontcolor=white:borderw=3:bordercolor=black:x=28:y=h-52" -r 30 -c:v libx264 -crf 17 -pix_fmt yuv420p -ar 48000 -ac 2 -c:a aac -t $t $o.mp4; }
export -f one; export E R
grep -E "^($ONLY)" <<'L' | xargs -P 3 -d '\n' -I{} bash -c 'one "$1"' _ {}
01a|suitcase|7|full|3|640x720|empty
01b|suitcase|7|full|24|640x720|heavy
02|crate|7|full||1280x720|A crate, two hands
03|tray|4|bust||1280x720|A tray
04|stretcher|4.5|full||1280x720|A stretcher, two people
05|garand|7.4|bust||1280x720|Rifle - port, ready, aim
06|pistol|6.4|bust||1280x720|Pistol
07|binoculars|5|bust||1280x720|Binoculars
08|torch|5.5|night||1280x720|Torch
09|write|6|desk||1280x720|Writing
10|key|5|lock||1280x720|Unlocking a door
11|cigarette|6|bust||1280x720|Smoking
12|glass|5.5|bust||1280x720|Drinking
13|letter|5|over||1280x720|Letter, turned to the camera
14|folder|4.5|over||1280x720|Folder, turned to the camera
L
ffmpeg -nostdin -v error -y -i $R/01a.mp4 -i $R/01b.mp4 -filter_complex "[0:v][1:v]hstack[v];[0:a][1:a]amix=2[a]" -map "[v]" -map "[a]" -r 30 -c:v libx264 -crf 17 -pix_fmt yuv420p -ar 48000 -ac 2 -c:a aac $R/01.mp4
for f in $R/??.mp4; do echo "file '$(basename $f)'"; done > $R/list; ffmpeg -nostdin -v error -y -f concat -safe 0 -i $R/list -c copy out/holds_reel.mp4; grep -H . $R/*.txt; ffprobe -v error -show_entries format=duration out/holds_reel.mp4
