# film3.sh scene seconds out [params]: renders a scene in three parts at the same time, joins them and puts the sound under it
E=../../.claude/skills/3d-history-explainer; S=$1; D=$2; O=$3; P=${4:-{\}}; L=$(python3 -c "import math;print(math.ceil($D*30/3)/30)")
for i in 0 1 2; do a=$(python3 -c "print($i*$L)"); d=$(python3 -c "print(round(min($L,$D-$i*$L),4))"); node $E/engine/render.mjs $S --size 1280x720 --look flat --dur $d --params "$P" --warp "[[0,$a],[1,$(python3 -c "print($a+1)")]]" -o $O.$i.mp4 > $O.$i.log 2>&1 & done
node $E/engine/render.mjs $S --check --params "$P" --dur $D --cues $O.cues.json 2>&1 | grep -v GL > $O.check.txt; wait
b=$(basename $O); printf "file '%s'\n" $b.0.mp4 $b.1.mp4 $b.2.mp4 > $O.list; ffmpeg -nostdin -v error -y -f concat -safe 0 -i $O.list -c copy $O.mp4 && python3 $E/scripts/foley.py make $O.cues.json -o $O.wav --video $O.mp4 -v ${O}_sound.mp4 && rm $O.[012].mp4 $O.[012].log $O.list; cat $O.check.txt
