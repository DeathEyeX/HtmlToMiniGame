"""Bake the Palm Junction HUD labels. Requires Pillow and the Windows Impact and Segoe UI Bold fonts."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parent.parent
FONTS = Path("C:/Windows/Fonts")
INK = "#283137"


def draw_label(image, text, box, font, *, centered=False, italic=False):
    x, y, width, height = box
    tile = Image.new("RGBA", (width, height))
    draw = ImageDraw.Draw(tile)
    left, top, right, bottom = draw.textbbox((0, 0), text, font=font)
    anchor_x = (width - (right - left)) // 2 if centered else 6
    anchor_y = (height - (bottom - top)) // 2
    draw.text((anchor_x - left, anchor_y - top), text, fill=INK, font=font)
    if italic:
        tile = tile.transform(tile.size, Image.Transform.AFFINE, (1, 0.20, -height * 0.20, 0, 1, 0),
                              resample=Image.Resampling.BICUBIC)
    image.alpha_composite(tile, (x, y))


def main():
    image = Image.new("RGBA", (720, 360))
    display = ImageFont.truetype(FONTS / "impact.ttf", 95)
    caption = ImageFont.truetype(FONTS / "segoeuib.ttf", 24)
    button = ImageFont.truetype(FONTS / "segoeuib.ttf", 28)
    draw_label(image, "PALM JUNCTION", (0, 0, 720, 104), display, italic=True)
    draw_label(image, "SCENE STUDY", (0, 104, 232, 38), caption, centered=True)
    for index, text in enumerate(("CORNER", "BLOCK", "TOWN", "DISTRICT")):
        draw_label(image, text, (index * 180, 142, 180, 46), button, centered=True)
    captions = ("Diner & Main Street", "Crossroads & shops", "Water tower & plaza", "Bus loop & depot")
    for index, text in enumerate(captions):
        draw_label(image, text, (0, 188 + index * 32, 360, 32), caption)
    for index, text in enumerate(("DEPOT VIEW", "OVERVIEW")):
        draw_label(image, text, (index * 220, 320, 220, 40), button, centered=True)
    destination = ROOT / "apps/comic-town/assets/packaged/ui/labels.png"
    destination.parent.mkdir(parents=True, exist_ok=True)
    image.save(destination, optimize=True)


if __name__ == "__main__":
    main()
