from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


CASES = [
    ("火焰", "锥形连续发射 · 火焰与烟雾叠加"),
    ("雨滴", "矩形发射 · 速度拉伸 · 重力"),
    ("晶片", "一次性爆发 · 网格实例 · 地面反弹"),
    ("拖尾", "移动发射器 · 按距离发射 · 世界与局部"),
    ("光环", "水平与垂直 Billboard · 环形发射"),
    ("图集", "四帧纹理序列 · 帧混合 · JSON 往返"),
    ("子发射", "母粒子消亡后触发子系统 · 自动移除"),
    ("软粒子", "场景深度采样 · 雾与地面交界渐隐"),
    ("合批", "八个曲面发射器 · 共享材质 · 高粒子数"),
]


def main():
    path = Path(__file__).resolve().parents[1] / "apps/quark-test/assets/packaged/ui/labels.png"
    font_path = Path("C:/Windows/Fonts/msyhbd.ttc")
    image = Image.new("RGBA", (600, 642))
    draw = ImageDraw.Draw(image)

    def label(text, x, y, w, h, size):
        draw.text((x + w / 2, y + h / 2), text, font=ImageFont.truetype(font_path, size),
                  fill="#ffffff", anchor="mm")

    label("粒子实验室", 0, 0, 300, 74, 48)
    for row, (name, note) in enumerate(CASES):
        label(name, 0, 74 + row * 48, 136, 48, 29)
        label(note, 136, 74 + row * 48, 464, 48, 24)
    for i, text in enumerate(("暂停", "继续", "重播", "粒子", "批次", "绘制")):
        label(text, i * 100, 506, 100, 44, 26)
    for i in range(10):
        label(str(i), i * 30, 550, 30, 42, 29)
    label("拖动旋转", 0, 592, 160, 50, 24)
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, optimize=True)


if __name__ == "__main__":
    main()
