#!/usr/bin/env python3
"""A line that somebody in the picture says, spoken, with the second of every word, so that the lips fit (lib/faces.js).
  lines.py say "Nobody must know about this." -o dir/name      → name.wav and name.json: { text, dur, words: [seconds] }
In the scene:  const L = await fetch('/fs/…/name.json').then((r) => r.json());
               faces.ready(man); man.userData.live.set({ say: [{ at: 2, ...L, words: L.words.map((w) => w + 2) }] });
In the mix the wav starts at the same second. Only real, sourced quotes in a film. Same narrator voice as the films; the key stays in the
environment (network secret for api.elevenlabs.io)."""
import argparse, base64, json, os, subprocess, urllib.request
VOICE = "onwK4e9ZLuTAKqWW03F9"
def words(text, chars, starts):
    out, new = [], True
    for c, s in zip(chars, starts):
        if c.isspace(): new = True
        elif new: out.append(round(s, 3)); new = False
    assert len(out) == len(text.split()), (len(out), text); return out
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sp = ap.add_subparsers(dest="c", required=True); p = sp.add_parser("say"); p.add_argument("text"); p.add_argument("-o", required=True); p.add_argument("--style", type=float, default=0.15); p.add_argument("--stability", type=float, default=0.55); a = ap.parse_args()
body = {"text": a.text, "model_id": "eleven_multilingual_v2", "seed": 2024, "voice_settings": {"stability": a.stability, "similarity_boost": 0.75, "style": a.style, "use_speaker_boost": True}}
d = json.load(urllib.request.urlopen(urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps?output_format=mp3_44100_128", json.dumps(body).encode(), {"content-type": "application/json"}), timeout=90)); al = d["alignment"]
os.makedirs(os.path.dirname(os.path.abspath(a.o)), exist_ok=True); subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", "-", "-ar", "48000", "-ac", "1", a.o + ".wav"], input=base64.b64decode(d["audio_base64"]), check=True)
w = words(a.text, al["characters"], al["character_start_times_seconds"]); end = al["character_end_times_seconds"][-1]
json.dump({"text": a.text, "dur": round(end, 3), "words": w}, open(a.o + ".json", "w"), indent=1); print(a.o, end, w)
