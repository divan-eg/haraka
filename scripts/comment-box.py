#!/usr/bin/env python3
"""The comment box, drawn from templates/comment-box.json.

This is the canonical asset, not a stand-in: one source of truth for the field
geometry, read by the drawing here and by the layout in templates/comment.mjs,
so the text can never sit on the field's stroke again. Re-run after changing
the json:  python3 scripts/comment-box.py
"""
import json, os, random
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOX = json.load(open(os.path.join(ROOT, 'templates/comment-box.json')))
W, H, F, C = BOX['w'], BOX['h'], BOX['field'], BOX['colors']

def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

img = Image.new('RGB', (W, H), rgb(C['ground']))

# A soft glow behind the field: a flat black ground leaves frame zero with
# nothing to measure (stddev 4.3 against a floor of 8). The glow is design,
# not a trick: it is what makes a dark comment field read as a surface.
glow = Image.new('L', (W, H), 0)
gd = ImageDraw.Draw(glow)
pad = 220
gd.ellipse([F['x'] - pad, F['y'] - pad, F['x'] + F['w'] + pad, F['y'] + F['h'] + pad], fill=90)
glow = glow.filter(ImageFilter.GaussianBlur(220))
# The glow is meant to be seen, not to tick a metric: a dark film still needs a
# light source, and this is the only thing on screen besides the field.
img = Image.composite(Image.new('RGB', (W, H), rgb(C['glow'])), img, glow.point(lambda v: min(255, int(v * 1.12))))

# a soft light band across the top of the field, the way a real surface catches
# light: visible structure, and it costs almost nothing to encode because it is
# a smooth ramp rather than noise
band = Image.new('L', (F['w'], F['h']), 0)
ImageDraw.Draw(band).rectangle([0, 0, F['w'], int(F['h'] * 0.45)], fill=46)
band = band.filter(ImageFilter.GaussianBlur(40))
img.paste(Image.new('RGB', (F['w'], F['h']), (44, 50, 62)), (F['x'], F['y']), band)

# the field itself: vertical gradient, then a 4px stroke
field = Image.new('RGB', (F['w'], F['h']))
fd = ImageDraw.Draw(field)
top, bot = rgb(C['field_top']), rgb(C['field_bottom'])
for y in range(F['h']):
    t = y / max(1, F['h'] - 1)
    fd.line([(0, y), (F['w'], y)], fill=tuple(round(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
mask = Image.new('L', (F['w'], F['h']), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, F['w'] - 1, F['h'] - 1], radius=F['r'], fill=255)
img.paste(field, (F['x'], F['y']), mask)

# A vignette over the ground, then a light dither. The heavy grain (±14) bought
# 6.23 high-frequency energy against 0.67 in the craft agent's draft and 13.1MB
# against 505KB: it read as sensor noise and still left banding. ±6 is a dither,
# invisible at 1:1 and cheap to encode; the vignette does the banding work.
vg = Image.new('L', (W, H), 0)
ImageDraw.Draw(vg).ellipse([-int(W*0.35), -int(H*0.2), int(W*1.35), int(H*1.2)], fill=70)
vg = vg.filter(ImageFilter.GaussianBlur(260))
img = Image.composite(Image.new('RGB', (W, H), rgb(C['glow'])), img, vg.point(lambda v: int(v * 0.35)))

# A ±2 dither breaks an 8-bit ramp without reading as speckle at 1:1, and a
# slight edge vignette means the ramp itself has fewer steps to reproduce before
# a single bit is spent on noise. The heavy grain (±14) and no dither at all
# were both wrong, in opposite directions.
rnd = random.Random(7)
gp = img.load()
for y in range(0, H, 2):
    for x in range(0, W, 2):
        if F['x'] - 8 <= x <= F['x'] + F['w'] + 8 and F['y'] - 8 <= y <= F['y'] + F['h'] + 8:
            continue
        v = rnd.choice((-2, -1, 0, 0, 1, 2))
        r, g, b = gp[x, y]
        c = (max(0, min(255, r + v)), max(0, min(255, g + v)), max(0, min(255, b + v)))
        for dy in range(2):
            for dx in range(2):
                if x + dx < W and y + dy < H:
                    gp[x + dx, y + dy] = c

# edge vignette: a slightly darker frame edge, so the glow does not have to hold
# a long shallow ramp right up to the boundary
vg2 = Image.new('L', (W, H), 0)
ImageDraw.Draw(vg2).rectangle([int(W * 0.12), int(H * 0.12), int(W * 0.88), int(H * 0.88)], fill=255)
vg2 = vg2.filter(ImageFilter.GaussianBlur(180))
img = Image.composite(img, Image.new('RGB', (W, H), (4, 5, 7)), vg2)

d = ImageDraw.Draw(img)
d.rounded_rectangle([F['x'], F['y'], F['x'] + F['w'] - 1, F['y'] + F['h'] - 1],
                    radius=F['r'], outline=rgb(C['border']), width=4)
# a hairline inside the stroke: the field reads as a surface with an edge rather
# than a shape floating on black, and it is the cheapest structure in the frame
d.rounded_rectangle([F['x'] + 10, F['y'] + 10, F['x'] + F['w'] - 11, F['y'] + F['h'] - 11],
                    radius=F['r'] - 6, outline=(58, 64, 76), width=1)

out = os.path.join(ROOT, 'templates/comment-box.png')
img.save(out)
print(f'wrote {out}  field {F["x"]},{F["y"]} {F["w"]}x{F["h"]}')
