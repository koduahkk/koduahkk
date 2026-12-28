#!/usr/bin/env python3
"""Approval sheets of people and places: build_sheets.py <folder with the pictures> -> out/boards/{cast,ground,places}.jpg"""
import os, sys
from PIL import Image, ImageDraw, ImageFont
H = os.path.dirname(os.path.abspath(__file__)); S = sys.argv[1]; INK, PAPER, GOLD = "#14161a", "#d8d4c8", "#f3ead2"
f = lambda n, b="": ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{b}.ttf", n)
def sheet(name, title, rows, w=1180):
    h = w * 9 // 16; im = Image.new("RGB", (2 * w + 48, 96 + len(rows) * (h + 80)), INK); d = ImageDraw.Draw(im); d.text((18, 24), title, font=f(36, "-Bold"), fill=GOLD)
    for r, row in enumerate(rows):
        for c, (p, t) in enumerate(row):
            x, y = 16 + c * (w + 16), 90 + r * (h + 80); im.paste(Image.open(f"{S}/{p}_0.jpg").convert("RGB").resize((w, h), 1), (x, y)); d.text((x + 4, y + h + 14), t, font=f(27), fill=PAPER)
    im.save(f"{H}/out/boards/{name}.jpg", quality=89)
sheet("ground", "THE HOUSE: which ground?", [[("f_od", "A  dry and sandy, as you asked for in the first film"), ("f_og", "B  green hill town, as the place really was")], [("f_ld", "A  from the road"), ("f_lg", "B  from the road")], [("f_yd", "A  the garden: he walks"), ("f_yg", "B  the garden: he walks")]])
sheet("places", "THE PLACES", [[("f_desk", "The man at the computer, 1 a.m."), ("f_small", "The small room in Washington")], [("f_n", "The yard after the crash"), ("f_stairs", "The stairs, through night goggles")]])
a, b = Image.open(f"{S}/c1/cast_sheet.jpg"), Image.open(f"{S}/c2/cast_sheet.jpg"); im = Image.new("RGB", (a.width + b.width, a.height), "#f2efe8"); im.paste(a, (0, 0)); im.paste(b, (a.width, 0)); im.crop((0, 0, im.width, 1540)).save(f"{H}/out/boards/cast.jpg", quality=90)
