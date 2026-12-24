# sol.sh: the soldiers from the front, close and from behind, in one picture
(S=soldier C=1 bash r.sh sa 1 '{}' 1280x900 & S=soldier C=1 bash r.sh sb 1 '{"view":"close"}' 1280x900 & S=soldier C=1 bash r.sh sc 1 '{"turn":2.6}' 1280x900 & wait)
ffmpeg -nostdin -v error -y -i out/sa_0.jpg -i out/sb_0.jpg -i out/sc_0.jpg -filter_complex hstack=3,scale=2400:-2 out/soldiers.jpg
