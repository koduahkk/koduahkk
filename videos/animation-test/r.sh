# r.sh name t1,t2,t3 '{params}' [size]
node ../../.claude/skills/3d-history-explainer/engine/render.mjs scenes/${S:-clip}.js --stills $2 --size ${4:-600x600} --look flat -o out/$1.jpg --params "${3:-{\}}" 2>&1 | grep -v GL | grep -v wrote; n=$(echo $2 | tr ',' '\n' | wc -l); c=${C:-$n}; ffmpeg -y -v error -i out/$1_%d.jpg -vf tile=${c}x$(( (n+c-1)/c )) -frames:v 1 out/$1s.jpg
