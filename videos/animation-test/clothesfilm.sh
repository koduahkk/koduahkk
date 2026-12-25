# takes about 12 minutes: run it in the background
# clothesfilm.sh outdir: the film that shows moving clothes and hair (shots three at a time, the beach alone), with the sound of the steps
E=../../.claude/skills/3d-history-explainer; O=$1; mkdir -p $O; F=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
shot() { n=$1; s=$2; d=$3; p=$4; x=$5; node $E/engine/render.mjs $s --check --params "$p" --dur $d --cues $O/$n.json 2>&1 | grep -v "GL " > $O/$n.txt; node $E/engine/render.mjs $s --size 1280x720 --look flat --fps 30 --dur $d --params "$p" -o $O/$n.raw.mp4 > $O/$n.log 2>&1; python3 $E/scripts/foley.py make $O/$n.json -o $O/$n.wav --video $O/$n.raw.mp4 -v $O/$n.snd.mp4 >> $O/$n.log 2>&1; ffmpeg -nostdin -v error -y -i $O/$n.snd.mp4 -vf "$x" -af apad -t $d -c:v libx264 -crf 17 -pix_fmt yuv420p -c:a aac -ar 48000 -ac 2 $O/$n.mp4; echo "$n: $(tail -1 $O/$n.txt)"; }
T() { echo "drawtext=fontfile=$F:text='$1':x=$2:y=h-70:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=12"; }
shot a scenes/sway.js 5 '{"outfit":"detective_1940s","clip":"m_walk","view":0.6,"twin":1.5,"h":2.2}' "$(T BEFORE 'w*0.29-tw/2'),$(T NOW 'w*0.71-tw/2')" &
shot b scenes/sway.js 3.5 '{"who":"f_casual","clip":"f_run","view":1.9,"h":0.9,"y":1.35}' "$(T 'Hair' 60)" &
shot c scenes/sway.js 4 '{"who":"rose","outfit":"secretary_1950s","clip":"f_run","view":0.9}' "$(T 'Skirt, running' 60)" & wait
shot d scenes/sway.js 5 '{"outfit":"detective_1940s","segs":[{"clip":"m_sit_down","at":0},{"clip":"m_sit","at":2.4}],"view":0.7,"fix":1}' "$(T 'Sitting down' 60)" &
shot e scenes/sway.js 5 '{"outfit":"detective_1940s","clip":"m_idle","wind":13,"gust":0.9,"dir":[1,-0.3],"view":0.4}' "$(T 'Standing in the wind' 60)" &
shot f scenes/sway.js 3.5 '{"outfit":"greatcoat","clip":"m_run","view":0.8}' "$(T 'Army coat, running' 60)" & wait
shot g scenes/beach.js 6 '{"outfit":"detective_1940s"}' "$(T 'In a real place' 60)"
for i in a c b e d f g; do echo "file '$i.mp4'"; done > $O/list; ffmpeg -nostdin -v error -y -f concat -safe 0 -i $O/list -c copy $O/moving_clothes.mp4; ffprobe -v error -show_entries format=duration -of csv=p=0 $O/moving_clothes.mp4
