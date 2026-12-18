#!/usr/bin/env bash
# Narrate a script with ElevenLabs in the calm documentary voice.
# usage: voiceover.sh script.md out/vo.mp3 [voice_id]
# Markdown headings/blank lines are stripped; paragraphs are sent one by one and joined,
# with a 0.35 s breath between paragraphs.
# Needs ELEVENLABS_API_KEY, unless a proxy injects the key (as in Claude Code cloud sessions).
set -euo pipefail
src=$1; out=$2; voice=${3:-JBFqnCBsd6RMkjVDRZzb}   # default: George (best match to the reference narrator)
key=${ELEVENLABS_API_KEY:-proxy-injected}
tmp=$(mktemp -d); i=0
grep -v '^#' "$src" | awk 'BEGIN{RS=""} {gsub(/\n/," "); print}' | while IFS= read -r para; do
  [ -z "$para" ] && continue
  i=$((i+1)); f=$(printf "%s/p%03d.mp3" "$tmp" "$i")
  jq -n --arg t "$para" '{text:$t, model_id:"eleven_multilingual_v2",
     voice_settings:{stability:0.55, similarity_boost:0.75, style:0.15, use_speaker_boost:true}}' |
  curl -sf -X POST "https://api.elevenlabs.io/v1/text-to-speech/$voice?output_format=mp3_44100_128" \
       -H "xi-api-key: $key" -H "Content-Type: application/json" --data-binary @- -o "$f"
  ffmpeg -v error -y -f lavfi -i anullsrc=r=44100:cl=mono -t 0.35 -c:a libmp3lame "$f.gap.mp3"
  printf "file '%s'\nfile '%s'\n" "$f" "$f.gap.mp3" >> "$tmp/list.txt"
done
mkdir -p "$(dirname "$out")"
ffmpeg -v error -y -f concat -safe 0 -i "$tmp/list.txt" -ac 1 -ar 44100 -c:a libmp3lame -b:a 192k "$out"
rm -rf "$tmp"; echo "wrote $out"
