# about 10 minutes: run it in the background
# crowdfilm.sh outdir: the film that shows crowds (scenes/crowds.js, two shots at a time), with voices, cheering and steps
E=../../.claude/skills/3d-history-explainer; O=$1; mkdir -p $O; F=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
shot() { n=$1; d=$2; p="{\"shot\":\"$n\",\"dur\":$d}"; node $E/engine/render.mjs scenes/crowds.js --check --params "$p" --dur $d --cues $O/$n.json 2>&1 | grep -v "GL " > $O/$n.txt; node $E/engine/render.mjs scenes/crowds.js --size 1280x720 --look flat --fps 30 --dur $d --params "$p" -o $O/$n.raw.mp4 > $O/$n.log 2>&1; python3 $E/scripts/foley.py make $O/$n.json -o $O/$n.wav --video $O/$n.raw.mp4 -v $O/$n.snd.mp4 >> $O/$n.log 2>&1; ffmpeg -nostdin -v error -y -i $O/$n.snd.mp4 -vf "drawtext=fontfile=$F:text='$3':x=60:y=h-70:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=12" -af apad -t $d -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -ar 48000 -ac 2 $O/$n.mp4; echo "$n: $(tail -1 $O/$n.txt)"; }
A=(street 8 'London 1943' march 7 'Soldiers march, people cheer' shelter 6 'The alarm' square 7 '560 people' today 7 'Today')
[ -n "$ONLY" ] && A=("$ONLY" 7 "${NAME:-Today}")
for ((i = 0; i < ${#A[@]}; i += 3)); do shot "${A[i]}" "${A[i+1]}" "${A[i+2]}" & [ $(jobs -r | wc -l) -ge 2 ] && wait -n; done; wait
for i in street march shelter square today; do echo "file '$i.mp4'"; done > $O/list; ffmpeg -nostdin -v error -y -f concat -safe 0 -i $O/list -c copy $O/crowds.mp4; ffprobe -v error -show_entries format=duration -of csv=p=0 $O/crowds.mp4
