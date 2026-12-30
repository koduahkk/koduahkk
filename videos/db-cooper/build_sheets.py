#!/usr/bin/env python3
"""Approval sheets of people and places: build_sheets.py <folder with the pictures> -> out/boards/{cast,places}.jpg"""
import os, sys
from PIL import Image, ImageDraw, ImageFont
H = os.path.dirname(os.path.abspath(__file__)); S = sys.argv[1]; INK, PAPER, GOLD = "#14161a", "#d8d4c8", "#f3ead2"
f = lambda n, b="": ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{b}.ttf", n); os.makedirs(f"{H}/out/boards", exist_ok=True)
def sheet(name, title, rows, w=1180):
    h = w * 9 // 16; W = 2 * w + 48; full = (W - 32) * 9 // 16; hs = [full if len(r) == 1 else h for r in rows]
    im = Image.new("RGB", (W, 96 + sum(hs) + 80 * len(rows)), INK); d = ImageDraw.Draw(im); d.text((18, 24), title, font=f(36, "-Bold"), fill=GOLD); y = 90
    for r, hh in zip(rows, hs):
        for c, (p, t) in enumerate(r):
            x = 16 + c * (w + 16); im.paste(Image.open(f"{S}/{p}_0.jpg").convert("RGB").resize((hh * 16 // 9, hh), 1), (x, y)); d.text((x + 4, y + hh + 14), t, font=f(27), fill=PAPER)
        y += hh + 80
    im.save(f"{H}/out/boards/{name}.jpg", quality=90)
sheet("places", "THE PLACES", [[("leave", "Seattle, after dark: she walks out alone")], [("cabin", "The cabin in the afternoon"), ("row", "Row 18: she sits beside him")], [("tail", "Later that night: the stairs in the tail are open"), ("plain", "The plane by day, in the rain (no airline name)")]])
Image.open(f"{S}/../cs/cast_sheet.jpg").convert("RGB").crop((0, 0, 1920, 1540)).save(f"{H}/out/boards/cast.jpg", quality=92)
