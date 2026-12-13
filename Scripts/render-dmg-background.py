#!/usr/bin/env python3
"""生成 DMG 安装窗口背景（580×380 pt，附 2x）。

布局与 Packaging/DS_Store 对齐：窗口 580×380，图标 64pt，
App 图标中心约 (140,135)，Applications 替身中心约 (420,135)。
箭头与文案都放在两个图标列之间的空档，避免压到图标和 Finder 标签。

用法：python3 Scripts/render-dmg-background.py [输出目录]
依赖：Pillow（pip install pillow）。
"""

import pathlib
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

POINT_WIDTH = 580
POINT_HEIGHT = 380
SCALE = 2
FONT_PATH = "/System/Library/Fonts/PingFang.ttc"
STUDIO_MARK = pathlib.Path(__file__).resolve().parent.parent / "Packaging" / "studio-flower.png"

INK = (31, 41, 55)
SECONDARY = (100, 116, 139)
FAINT = (148, 163, 184)
BLUE = (35, 146, 255)


def font(size_pt, index=0):
    return ImageFont.truetype(FONT_PATH, size_pt * SCALE, index=index)


def vertical_gradient(width, height, top, bottom):
    image = Image.new("RGB", (width, height))
    draw = ImageDraw.Draw(image)
    for y in range(height):
        ratio = y / max(1, height - 1)
        color = tuple(round(top[i] + (bottom[i] - top[i]) * ratio) for i in range(3))
        draw.line([(0, y), (width, y)], fill=color)
    return image


def rounded_card(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def stem_point(t, origin_x, origin_y, scale):
    x = origin_x + (18 * t + 26 * t * t) * scale
    y = origin_y + 66 * t * scale
    return x, y


def lily_sprig(draw, origin_x, origin_y, scale, color):
    points = [stem_point(t / 24, origin_x, origin_y, scale) for t in range(25)]
    draw.line(points, fill=color, width=max(1, round(2.4 * scale)), joint="curve")
    for t in (0.22, 0.44, 0.66, 0.88):
        sx, sy = stem_point(t, origin_x, origin_y, scale)
        drop = 9 * scale
        cx = sx + 5 * scale
        cy = sy + drop
        draw.line([(sx, sy), (cx, cy - 6 * scale)], fill=color, width=max(1, round(1.6 * scale)))
        radius = 7.5 * scale
        draw.pieslice([cx - radius, cy - radius, cx + radius, cy + radius], start=180, end=360, fill=color)
        draw.rectangle([cx - radius, cy - 1 * scale, cx + radius, cy + 2 * scale], fill=color)
        for tooth in (-1, 0, 1):
            tx = cx + tooth * radius * 0.62
            draw.pieslice(
                [tx - radius * 0.30, cy - radius * 0.10, tx + radius * 0.30, cy + radius * 0.55],
                start=0, end=180, fill=color,
            )


def arrow(draw, x0, x1, y, color):
    width = max(2, round(5 * SCALE))
    draw.line([(x0, y), (x1 - 14 * SCALE, y)], fill=color, width=width)
    head = 16 * SCALE
    draw.polygon(
        [(x1, y), (x1 - head, y - head * 0.62), (x1 - head, y + head * 0.62)],
        fill=color,
    )


def center_text(draw, text, y, size_pt, color, index=0):
    face = font(size_pt, index)
    box = draw.textbbox((0, 0), text, font=face)
    width = box[2] - box[0]
    draw.text(((POINT_WIDTH * SCALE - width) / 2, y), text, font=face, fill=color)


def render():
    width = POINT_WIDTH * SCALE
    height = POINT_HEIGHT * SCALE
    image = vertical_gradient(width, height, (251, 253, 254), (236, 244, 249))
    draw = ImageDraw.Draw(image, "RGBA")

    water = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    water_draw = ImageDraw.Draw(water)
    for offset, alpha in ((0.60, 34), (0.72, 26), (0.85, 18)):
        y = round(height * offset)
        water_draw.ellipse([-width * 0.2, y - 22 * SCALE, width * 1.2, y + 22 * SCALE], fill=(203, 222, 236, alpha))
    water = water.filter(ImageFilter.GaussianBlur(16 * SCALE))
    image = Image.alpha_composite(image.convert("RGBA"), water)
    draw = ImageDraw.Draw(image, "RGBA")

    lily_sprig(draw, 26 * SCALE, 296 * SCALE, SCALE, (158, 188, 209, 165))

    card_top = 96 * SCALE
    card_bottom = 232 * SCALE
    rounded_card(draw, [76 * SCALE, card_top, 236 * SCALE, card_bottom], 18 * SCALE, (255, 255, 255, 150), (226, 232, 240, 220), SCALE)
    rounded_card(draw, [356 * SCALE, card_top, 516 * SCALE, card_bottom], 18 * SCALE, (255, 255, 255, 110), (191, 214, 232, 230), SCALE)

    arrow(draw, 246 * SCALE, 346 * SCALE, 164 * SCALE, BLUE + (210,))

    if STUDIO_MARK.exists():
        mark = Image.open(STUDIO_MARK).convert("RGBA").resize((34 * SCALE, 34 * SCALE), Image.LANCZOS)
        image.paste(mark, (24 * SCALE, 20 * SCALE), mark)
        draw.text((66 * SCALE, 27 * SCALE), "Lakelight Lily · 湖光铃兰工作室", font=font(12), fill=SECONDARY)
    else:
        draw.text((24 * SCALE, 27 * SCALE), "Lakelight Lily · 湖光铃兰工作室", font=font(12), fill=SECONDARY)

    center_text(draw, "安装 PCL.Swift", 52 * SCALE, 24, INK)
    center_text(draw, "把左边的 App 拖进右边的 Applications", 252 * SCALE, 13, SECONDARY)
    center_text(draw, "拖好后从启动台或 Applications 打开；首次打开若被拦截，到系统设置里允许一次", 278 * SCALE, 11, FAINT)

    face = font(10)
    text = "PCL.Swift · 非官方 macOS 重构版"
    box = draw.textbbox((0, 0), text, font=face)
    draw.text((width - (box[2] - box[0]) - 24 * SCALE, height - 30 * SCALE), text, font=face, fill=FAINT)

    return image


def main():
    out_dir = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent / "Packaging"
    out_dir.mkdir(parents=True, exist_ok=True)
    image = render()
    image.save(out_dir / "background@2x.png")
    image.resize((POINT_WIDTH, POINT_HEIGHT), Image.LANCZOS).save(out_dir / "background.png")
    print(f"写入 {out_dir / 'background.png'} 与 background@2x.png")


if __name__ == "__main__":
    main()
