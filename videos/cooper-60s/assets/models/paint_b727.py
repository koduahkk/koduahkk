"""Paint the airline livery (names, fin logo) out of the Sketchfab Boeing 727 texture. The models folder is not
committed: after `find_models.py restore assets/models`, run  python3 assets/models/paint_b727.py  once.
Regions were found with a numbered grid texture (see SKILL.md, Rules: liveries)."""
import os
from PIL import Image, ImageDraw

P = os.path.join(os.path.dirname(os.path.abspath(__file__)), "b727", "textures", "Material__129_baseColor.jpeg")
im = Image.open(P).convert("RGB"); d = ImageDraw.Draw(im)
k = im.width / 1024                                    # regions below in 1024-px texture coordinates
S = lambda pts: [(x * k, y * k) for x, y in pts]
WHITE, BLUE = im.getpixel((int(700 * k), int(560 * k))), (40, 72, 128)
for box in [(665, 645, 765, 700), (885, 645, 980, 700), (140, 745, 250, 780), (160, 930, 265, 960)]:   # titles
    d.rectangle([v * k for v in box], fill=WHITE)
d.polygon(S([(302, 628), (493, 621), (499, 640), (605, 797), (560, 795), (500, 780), (440, 752), (385, 712), (340, 672)]), fill=BLUE)  # fin
d.rectangle([v * k for v in (520, 795, 600, 800)], fill=WHITE)
d.polygon(S([(907.5, 296.25), (942.5, 322.5), (960, 303.75), (947.5, 290), (925, 292.5)]), fill=BLUE)           # rudder logo notch
d.polygon(S([(706.25, 438.75), (755, 450), (755, 460), (705, 460)]), fill=BLUE)                                  # dorsal stripe gap
im.save(P, quality=95)
print("painted", P)
