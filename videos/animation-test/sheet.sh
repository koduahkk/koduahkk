# sheet.sh name times(16) size : split over 3 processes
IFS=, read -ra T <<< "$2"; n=${#T[@]}; rm -f out/$1p*_*.jpg
for p in 0 1 2; do L=""; for ((i=p*(n+2)/3;i<(p+1)*(n+2)/3&&i<n;i++)); do L+=",${T[i]}"; done
node ../../.claude/skills/3d-history-explainer/engine/render.mjs scenes/${S:-rooffall}.js --stills ${L#,} --size ${3:-640x360} --look flat -o out/$1p$p.jpg --params "${P:-{\}}" 2>&1 | grep -iE "error|fail" | grep -v GL & done; wait
ls out/$1p*_*.jpg | sort -V | sed "s/.*/file '&'/;s/out\///" > out/$1.txt; ffmpeg -y -v error -f concat -safe 0 -i out/$1.txt -vf tile=${C:-4}x$(( (n+${C:-4}-1)/${C:-4} )) -frames:v 1 out/$1.jpg
