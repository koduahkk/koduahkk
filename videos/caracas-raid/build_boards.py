#!/usr/bin/env python3
"""Approval sheets of one part: build_boards.py <part> <folder with N_0.jpg> -> out/boards/part<P>_<a|b>.jpg (three pictures a row, the spoken words below)."""
import json, os, sys, textwrap
from PIL import Image, ImageDraw, ImageFont
H = os.path.dirname(os.path.abspath(__file__)); part, src = int(sys.argv[1]), sys.argv[2]
S = [s for s in json.load(open(f"{H}/plan.json"))["shots"] if s["part"] == part]; W, C = 860, 3; PH = W * 9 // 16; RH = PH + 92
f = lambda n, b="": ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{b}.ttf", n)
half = -(-len(S) // 2); half += -half % C
for k, L in enumerate((S[:half], S[half:])):
    im = Image.new("RGB", (C * (W + 16) + 16, -(-len(L) // C) * RH + 90), "#14161a"); d = ImageDraw.Draw(im)
    d.text((18, 22), f"THE NIGHT THEY TOOK THE PRESIDENT   Part {part}, pictures {L[0]['id']} to {L[-1]['id']}", font=f(34, "-Bold"), fill="#f3ead2")
    for i, s in enumerate(L):
        x, y = 16 + i % C * (W + 16), 86 + i // C * RH; im.paste(Image.open(f"{src}/{s['id']}_0.jpg").convert("RGB").resize((W, PH), 1), (x, y))
        d.rectangle((x, y, x + 62, y + 40), fill="#c0392b"); d.text((x + 31, y + 20), str(s["id"]), font=f(26, "-Bold"), fill="white", anchor="mm")
        d.multiline_text((x + 2, y + PH + 8), "\n".join(textwrap.wrap(s["say"] or "(no words)", 66)[:3]), font=f(22), fill="#d8d4c8", spacing=4)
    im.save(f"{H}/out/boards/part{part}_{'ab'[k]}.jpg", quality=88)
