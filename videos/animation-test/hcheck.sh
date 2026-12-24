# hcheck.sh what …: the movement check for several holds, three at a time
i=0; for w in "$@"; do (r=$(node ../../.claude/skills/3d-history-explainer/engine/render.mjs scenes/holds.js --check --params "{\"what\":\"$w\"}" 2>&1 | grep -v "GL\|^$" | cut -c1-170 | head -9); echo "== $w"$'\n'"$r") & i=$((i+1)); [ $((i%3)) = 0 ] && wait; done; wait
