from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


def main():
    path = Path(__file__).resolve().parents[1] / "apps/framework-lab/assets/packaged/ui/labels.png"
    font_path = Path("C:/Windows/Fonts/msyhbd.ttc")
    image = Image.new("RGBA", (550, 254))
    draw = ImageDraw.Draw(image)

    def label(text, x, y, width, height, size):
        draw.text((x + width / 2, y + height / 2), text,
                  font=ImageFont.truetype(font_path, size), fill="#ffffff", anchor="mm")

    label("多米诺实验台", 0, 0, 300, 70, 44)
    for i, name in enumerate(("轨道", "绘制")):
        label(name, 300 + 110 * i, 0, 110, 46, 29)
    for i, name in enumerate(("直线", "弯道", "双轨", "逐件", "合批", "实例", "推倒", "重置", "碰撞体")):
        label(name, 110 * (i % 5), 70 + 46 * (i // 5), 110, 46, 28)
    for i, name in enumerate(("倒下", "绘制调用", "三角形")):
        label(name, 110 * i, 162, 110, 46, 24)
    for i, digit in enumerate("0123456789/"):
        label(digit, 32 * i, 208, 32, 46, 32)
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, optimize=True)


if __name__ == "__main__":
    main()
