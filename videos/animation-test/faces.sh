# close-ups of the feelings, six a row: bash faces.sh out-name [t]
r(){ S=parade bash r.sh $1 $T "{\"feel\":[$3],\"who\":\"$2\",\"wear\":\"$4\",\"gap\":0.42,\"y\":$5,\"up\":0,\"fov\":2.7,\"turn\":0.2,\"d\":14}" 2000x480 | cut -c1-300; }
T=${2:-1.3}; A='"happy","laugh","proud","surprised","shocked","worried"'; B='"terrified","sad","crying","angry","furious","disgusted"'
r f1 dan "$A" shirt 1.6 & r f2 dan "$B" shirt 1.6 & r f3 rose "$A" cardigan 1.53 & r f4 rose "$B" cardigan 1.53 & wait
ffmpeg -y -v error -i out/f1s.jpg -i out/f2s.jpg -i out/f3s.jpg -i out/f4s.jpg -filter_complex vstack=4 out/$1.jpg
