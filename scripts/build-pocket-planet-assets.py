"""Build the Pocket Planet HUD atlas and the shared, original GLB locator tower."""
import json
import math
import struct
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1] / "apps/pocket-planet/assets"
FONTS = Path("C:/Windows/Fonts")


def draw_label(image, label, rect, font, color):
    x, y, width, height = rect
    draw = ImageDraw.Draw(image)
    left, top, right, bottom = draw.textbbox((0, 0), label, font=font)
    draw.text((x + (width - right - left) / 2, y + (height - bottom - top) / 2),
              label, font=font, fill=color)


def make_atlas():
    image = Image.new("RGBA", (720, 212))
    display = ImageFont.truetype(FONTS / "impact.ttf", 90)
    chinese = ImageFont.truetype(FONTS / "msyhbd.ttc", 26)
    light, dark = "#fff1ce", "#18384b"
    draw_label(image, "POCKET PLANET", (0, 0, 720, 100), display, light)
    draw_label(image, "微缩星城", (0, 100, 360, 34), chinese, "#a4e3da")
    draw_label(image, "全景", (0, 134, 160, 44), chinese, dark)
    draw_label(image, "城区", (160, 134, 160, 44), chinese, dark)
    draw_label(image, "拖动旋转", (0, 178, 360, 34), chinese, light)
    path = ROOT / "packaged/ui/labels.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, optimize=True)


def make_landmark():
    positions, normals, colors = [], [], []

    def linear(value):
        value /= 255
        return value / 12.92 if value < 0.04045 else ((value + 0.055) / 1.055) ** 2.4

    def triangle(a, b, c, color):
        u, v = [[q - p for q, p in zip(point, a)] for point in (b, c)]
        normal = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
        length = math.sqrt(sum(value ** 2 for value in normal))
        for point in (a, b, c):
            positions.extend(point)
            normals.extend(value / length for value in normal)
            colors.extend(linear(value) for value in color)

    def frustum(bottom, top, lower, upper, sides, color):
        phase = math.pi / sides
        for side in range(sides):
            start = phase + side * math.tau / sides
            end = start + math.tau / sides
            low_a, low_b = [(lower * math.cos(a), bottom, lower * math.sin(a)) for a in (start, end)]
            top_a, top_b = [(upper * math.cos(a), top, upper * math.sin(a)) for a in (start, end)]
            triangle(low_a, top_a, top_b, color)
            triangle(low_a, top_b, low_b, color)
            triangle((0, bottom, 0), low_a, low_b, color)
            triangle((0, top, 0), top_b, top_a, color)

    frustum(0.0, 0.08, 0.35, 0.32, 8, (232, 190, 131))
    frustum(0.08, 0.51, 0.15, 0.11, 8, (246, 238, 207))
    frustum(0.48, 0.57, 0.21, 0.28, 8, (224, 112, 88))
    frustum(0.57, 0.75, 0.28, 0.24, 8, (43, 123, 145))
    frustum(0.75, 0.84, 0.30, 0.19, 8, (248, 217, 143))
    frustum(0.84, 1.04, 0.04, 0.023, 6, (247, 229, 188))
    frustum(1.04, 1.12, 0.063, 0.035, 8, (227, 94, 78))
    count = len(positions) // 3
    attributes = [positions, normals, colors]
    layout = []
    data = b""
    for attribute in attributes:
        payload = struct.pack(f"<{len(attribute)}f", *attribute)
        layout.append({"buffer": 0, "byteOffset": len(data), "byteLength": len(payload), "target": 34962})
        data += payload
    accessors = [{"bufferView": i, "componentType": 5126, "count": count, "type": "VEC3"} for i in range(3)]
    accessors[0].update(min=[min(positions[i::3]) for i in range(3)], max=[max(positions[i::3]) for i in range(3)])
    gltf = {
        "asset": {"version": "2.0", "generator": "Pocket Planet asset builder"},
        "scenes": [{"nodes": [0]}], "scene": 0, "nodes": [{"name": "City lookout", "mesh": 0}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "COLOR_0": 2}, "material": 0}]}],
        "materials": [{"pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.76}}],
        "buffers": [{"byteLength": len(data)}], "bufferViews": layout, "accessors": accessors
    }
    descriptor = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    descriptor += b" " * (-len(descriptor) % 4)
    chunks = struct.pack("<I4s", len(descriptor), b"JSON") + descriptor + struct.pack("<I4s", len(data), b"BIN\0") + data
    path = ROOT / "runtime/landmark.glb"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(struct.pack("<4sII", b"glTF", 2, 12 + len(chunks)) + chunks)


if __name__ == "__main__":
    make_atlas()
    make_landmark()
