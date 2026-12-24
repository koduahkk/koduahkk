# the whole cast test: movement, feelings, actions, with captions: bash film.sh (about 15 minutes; result out/cast_test.mp4)
S=acting N=1560 bash draft.sh acting 1280x720 4
S=actions N=$(node --input-type=module -e "import('./scenes/actions.js').then(m => console.log(Math.round(m.meta.dur * 30)))") bash draft.sh actions 1280x720 4
S=reel N=810 bash draft.sh reel 1280x720 4
node --input-type=module -e "
const a = await import('./scenes/acting.js'), b = await import('./scenes/actions.js'), fs = await import('fs'); const f = (o) => fs.writeFileSync('out/' + o[0] + '.srt.json', JSON.stringify(o[1]));
f(['reel', [[0, 27, '']]]); f(['acting', a.LIST.map((n, i) => [i * a.STEP, (i + 1) * a.STEP, n])]); let t = 0; f(['actions', b.SHOTS.map((s) => [t, (t += s[1]), s[0]])]);"
for n in reel acting actions; do F=$(python3 -c "
import json; print(','.join(\"drawtext=fontfile=/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf:text='%s':fontsize=34:fontcolor=white:box=1:boxcolor=0x14181f@0.82:boxborderw=14:x=(w-tw)/2:y=h-72:enable='gte(t,%.3f)*lt(t,%.3f)'\" % (c.upper().replace(',', '\\\\,'), a, b) for a, b, c in json.load(open('out/$n.srt.json')) if c) or 'null')"); ffmpeg -y -v error -i out/$n.mp4 -vf "$F" -c:v libx264 -crf 19 -preset fast -pix_fmt yuv420p out/$n.cap.mp4; done
printf "file 'reel.cap.mp4'\nfile 'acting.cap.mp4'\nfile 'actions.cap.mp4'\n" > out/film.list; ffmpeg -y -v error -f concat -i out/film.list -c copy -movflags +faststart out/cast_test.mp4; ffprobe -v error -show_entries format=duration,size -of csv out/cast_test.mp4
