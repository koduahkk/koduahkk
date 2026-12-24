node ../../.claude/skills/3d-history-explainer/engine/render.mjs scenes/rooffall.js --stills 1 --size 320x180 --look flat --params '{"probe":1}' -o out/x.jpg 2>&1 | grep -v "GL Dr" | cut -c1-1900
