"""Record the narration: Daniel (ElevenLabs), one request per passage, with the time of every character.

usage: build_voice.py [group ...]     no numbers = record what is missing; numbers = record those again
Writes assets/vo/gNN.mp3 and assets/vo/gNN.json ({"shots": {shot: [start, end]}, "words": [[word, start, end]]}).
The key is added by the environment's proxy; nothing secret is stored here.
"""
import base64, json, os, re, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
VOICE = "onwK4e9ZLuTAKqWW03F9"
GROUPS = [[2, 3], [4, 5], [6], [7, 8], [9], [10, 11], [12], [13], [14], [15, 16], [17], [18, 19], [20], [21], [22],
          [23, 24], [25, 26], [27, 28], [29], [30, 31], [32, 33], [34, 35, 36], [37], [38, 39, 40], [41], [42, 43, 44],
          [45, 46], [47], [48, 49], [50], [51, 52], [53, 54, 55], [56, 57], [58, 59], [60], [61], [62], [63], [64], [65],
          [66], [67], [68, 69], [70], [71, 72], [73], [74], [75, 76], [77], [78], [79], [80], [81], [82, 83],
          [84, 85, 86], [87], [88, 89], [90], [91], [92, 93], [94], [95], [96], [97], [98], [99, 100], [101], [102],
          [103, 104, 105]]
shots = json.load(open(os.path.join(HERE, "shots.json")))["shots"]
SAY = {i: re.sub(r"\s*\([^)]*\)\s*", " ", s["say"]).strip() for i, s in enumerate(shots, 1)}
SAY = {i: s.replace("K-129", "K one twenty-nine") for i, s in SAY.items()}   # said the way submariners say it
TEXT = [" ".join(SAY[i] for i in g) for g in GROUPS]


def record(k):
    body = {"text": TEXT[k], "model_id": "eleven_multilingual_v2", "seed": 1974 + int(os.environ.get("TAKE", 0)),
            "previous_text": TEXT[k - 1] if k else "", "next_text": TEXT[k + 1] if k + 1 < len(TEXT) else "",
            "voice_settings": {"stability": 0.55, "similarity_boost": 0.75, "style": 0.15, "use_speaker_boost": True}}
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps?output_format=mp3_44100_128"
    for n in range(5):
        try:
            rq = urllib.request.Request(url, json.dumps(body).encode(), {"content-type": "application/json"})
            d = json.load(urllib.request.urlopen(rq, timeout=90)); break
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503) or n == 4: raise SystemExit(f"group {k + 1}: {e.code} {e.read()[:300]}")
            time.sleep(3 * (n + 1))
    al = d["alignment"]; st, en = al["character_start_times_seconds"], al["character_end_times_seconds"]
    assert "".join(al["characters"]) == TEXT[k], f"group {k + 1}: text and timing differ"
    out = {"shots": {}, "words": [[m.group(), st[m.start()], en[m.end() - 1]] for m in re.finditer(r"\S+", TEXT[k])]}
    c = 0
    for i in GROUPS[k]:
        out["shots"][i] = [st[c], en[c + len(SAY[i]) - 1]]; c += len(SAY[i]) + 1
    base = os.path.join(HERE, "assets", "vo", f"g{k + 1:02d}")
    open(base + ".mp3", "wb").write(base64.b64decode(d["audio_base64"])); json.dump(out, open(base + ".json", "w"))


if __name__ == "__main__":
    pick = [int(a) - 1 for a in sys.argv[1:]] or [k for k in range(len(GROUPS))
                                                  if not os.path.exists(os.path.join(HERE, "assets", "vo", f"g{k + 1:02d}.json"))]
    assert [i for g in GROUPS for i in g] == list(range(2, len(shots))), "every spoken shot once, in order"
    with ThreadPoolExecutor(3) as ex: list(ex.map(record, pick))
    print(len(pick), "passages,", sum(len(TEXT[k]) for k in pick), "characters")
