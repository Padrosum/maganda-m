"""Blender vitrin renderlarından web simgeleri ve kapak: python3 tools/icons.py
Girdi: renders/simge_ham.png, renders/kapak.png (blender -b -P blender/scene.py)"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = Image.open(f"{ROOT}/renders/simge_ham.png").convert("RGB")
font = f"{ROOT}/web/fonts/BarlowCondensed-SemiBold.ttf"


def icon(size):
    im = src.resize((size, size), Image.LANCZOS).convert("RGBA")
    ov = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    h = int(size * 0.27)
    for y in range(h):
        d.line([(0, size - h + y), (size, size - h + y)], fill=(27, 22, 40, int(235 * min(1, y / h * 1.6))))
    im = Image.alpha_composite(im, ov)
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(font, int(size * 0.24))
    w = d.textlength("PMG", font=f)
    d.text(((size - w) / 2, size - h * 0.98), "PMG", font=f, fill=(255, 181, 71, 255))
    return im.convert("RGB")


for s in (192, 512):
    icon(s).save(f"{ROOT}/web/icon-{s}.png", optimize=True)
Image.open(f"{ROOT}/renders/kapak.png").convert("RGB").resize((1280, 720), Image.LANCZOS).save(f"{ROOT}/web/cover.jpg", quality=86)
print("simgeler ve kapak yazıldı")
