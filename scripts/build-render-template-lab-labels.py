from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


def draw_label(image, text, center, size):
    font = ImageFont.truetype("C:/Windows/Fonts/msyhbd.ttc", size)
    ImageDraw.Draw(image).text(center, text, font=font, fill="#ffffff", anchor="mm")


def main():
    output = Path(__file__).resolve().parents[1] / "apps/render-template-lab/assets/packaged/art"
    output.mkdir(parents=True, exist_ok=True)

    hud = Image.new("RGBA", (336, 176))
    draw_label(hud, "渲染样板台", (168, 36), 48)
    for row, states in enumerate((("暮色", "有风", "标准"), ("日景", "静风", "轻量"))):
        for column, label in enumerate(states):
            draw_label(hud, label, (56 + column * 112, 98 + row * 52), 25)
    hud.save(output / "hud.png", optimize=True)

    sign = Image.new("RGBA", (384, 80))
    draw_label(sign, "河 湾 观 测 站", (192, 40), 48)
    backing = Image.new("L", sign.size)
    ImageDraw.Draw(backing).rounded_rectangle((13, 10, 371, 68), radius=6, fill=255)
    # R 描述字形，G 描述底色的可见范围。用不透明 PNG 保留独立遮罩的采样值。
    mask = Image.merge("RGB", (sign.getchannel("A"), backing, Image.new("L", sign.size)))
    mask.save(output / "station-sign.png", optimize=True)


if __name__ == "__main__":
    main()
