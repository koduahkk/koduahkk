#!/usr/bin/env python3
"""Contact sheet of a panorama as the engine's camera would see it, one view per yaw.

Look at it BEFORE building a scene on a found panorama: pick the yaw that frames what you want, and check every
view for anything that breaks the period (cars, road signs, street lamps, satellite dishes, solar panels, posters,
neon, Christmas lights, modern shop fronts, people in modern clothes). Pass the chosen yaw straight to
found.sky(world, path, { yaw }) — the labels use the engine's convention (camera looking down -z).

usage: sky_sheet.py sky.jpg [-o sheet.jpg] [--fov 50] [--pitch 0] [--views 8]
"""
import argparse, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont


def view(pano, yaw, fov, pitch, W=640, H=360):
    ph, pw = pano.shape[:2]
    f = (W / 2) / math.tan(math.radians(fov) / 2)
    xs, ys = np.meshgrid(np.arange(W) - W / 2 + 0.5, H / 2 - np.arange(H) - 0.5)
    # camera looks down -z; tilt by pitch
    dx, dy, dz = xs, ys, -np.full_like(xs, f)
    cp, sp = math.cos(pitch), math.sin(pitch)
    dy, dz = dy * cp - dz * sp, dy * sp + dz * cp
    lon = np.arctan2(dx, -dz)                     # 0 = straight ahead, + = right
    lat = np.arctan2(dy, np.hypot(dx, dz))
    u = (0.25 + yaw / (2 * math.pi) + lon / (2 * math.pi)) % 1.0
    v = np.clip(0.5 - lat / math.pi, 0, 0.9999)
    return pano[(v * ph).astype(int), (u * pw).astype(int) % pw]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("sky"); ap.add_argument("-o", default=None)
    ap.add_argument("--fov", type=float, default=50); ap.add_argument("--pitch", type=float, default=0)
    ap.add_argument("--views", type=int, default=8)
    a = ap.parse_args()
    im = Image.open(a.sky).convert("RGB")
    if im.width > 4096: im = im.resize((4096, 2048))
    pano = np.asarray(im)
    n, cols = a.views, 4
    rows = math.ceil(n / cols)
    sheet = Image.new("RGB", (cols * 640, rows * 360), (0, 0, 0))
    d = ImageDraw.Draw(sheet)
    try: font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 30)
    except OSError: font = ImageFont.load_default()
    for k in range(n):
        yaw = -math.pi + k * 2 * math.pi / n
        tile = Image.fromarray(view(pano, yaw, a.fov, math.radians(a.pitch)))
        x, y = (k % cols) * 640, (k // cols) * 360
        sheet.paste(tile, (x, y))
        d.rectangle((x, y, x + 200, y + 44), fill=(0, 0, 0))
        d.text((x + 10, y + 6), f"yaw {yaw:+.2f}", fill=(255, 255, 255), font=font)
    out = a.o or os.path.splitext(a.sky)[0] + "_sheet.jpg"
    sheet.save(out, quality=85)
    print("wrote", out)


if __name__ == "__main__":
    main()
