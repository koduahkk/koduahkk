# drives.sh: the eight shots of "On the move", one after the other, joined with sound -> out/drives/on_the_move.mp4
for x in ${1:-cyclist:6.5 van:5.6 motorbike:5.2 heli:6.6 train:5.4 boat:4.6 ship:4.6 sea:7.6}; do bash film3.sh scenes/drives.js ${x#*:} out/drives/${x%:*} "{\"shot\":\"${x%:*}\"}"; done
cd out/drives; for s in cyclist van motorbike heli train boat ship sea; do echo "file '${s}_sound.mp4'"; done > all.txt; ffmpeg -nostdin -v error -y -f concat -safe 0 -i all.txt -c:v copy -c:a aac -b:a 192k -movflags +faststart on_the_move.mp4 && ls -la on_the_move.mp4
