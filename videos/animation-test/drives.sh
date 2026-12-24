# drives.sh: the eight shots of "On the move", one after the other, joined with sound -> out/on_the_move.mp4 (a shot that exists already is kept)
for x in ${1:-van:5.6 motorbike:5.2 heli:6.6 train:5.4 boat:4.6 ship:4.6 sea:7.6 cyclist:5.8}; do [ -s out/drives/${x%:*}_sound.mp4 ] && continue; bash film3.sh scenes/drives.js ${x#*:} out/drives/${x%:*} "{\"shot\":\"${x%:*}\"}"; done
cd out/drives; python3 - <<'P'
# joined, with the empty beginnings cut off -> out/on_the_move.mp4
import subprocess
S = [('cyclist', .2), ('van', .8), ('motorbike', 1.3), ('heli', .9), ('train', .4), ('boat', 0), ('ship', 0), ('sea', 0)]; n = len(S); I = []
for s, a in S: I += ['-ss', str(a), '-i', f'{s}_sound.mp4']
L = [float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{s}_sound.mp4'], capture_output=True, text=True).stdout) - a for s, a in S]
F = ''.join(f'[{i}:v]fps=30,setpts=PTS-STARTPTS[v{i}];[{i}:a]atrim=0:{L[i]:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.12,afade=t=out:st={L[i]-.15:.3f}:d=0.15[a{i}];' for i in range(n)) + ''.join(f'[v{i}][a{i}]' for i in range(n)) + f'concat=n={n}:v=1:a=1[v][a]'
subprocess.run(['ffmpeg', '-y', '-v', 'error', *I, '-filter_complex', F, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '../on_the_move.mp4'], check=True)
P
