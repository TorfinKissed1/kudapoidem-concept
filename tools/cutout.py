"""Вырезает фон у картинок, которые модель рисует только на сплошном фоне.

Запуск из корня concept: python -X utf8 tools/cutout.py
Берёт сырые PNG из data/gen/src-*.png, кладёт img/gen/<имя без src->.webp с прозрачностью.
  line:  красные линии на белом. Прозрачность считается по зелёному каналу (у красного он низкий,
         у белого высокий), цвет линий ставится ровно фирменный: так нет серой каймы от сглаживания.
  green: предмет на хромакее. Прозрачность по тому, насколько зелёный перевешивает красный и синий,
         с краёв снимается зелёный отсвет.
"""
import pathlib

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "gen"
OUT = ROOT / "img" / "gen"
BRAND = (200, 38, 29)

JOBS = {
    "src-deco-city": ("line", 1536),
    "src-deco-people": ("line", 1200),
    "src-hero-bridge": ("green", 1536),
}


def line_art(rgb):
    green = rgb[..., 1]
    alpha = np.clip((245.0 - green) / (245.0 - BRAND[1]), 0, 1)
    out = np.empty(rgb.shape[:2] + (4,), dtype=np.uint8)
    out[..., :3] = BRAND
    out[..., 3] = (alpha * 255).round()
    return out


def chroma(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    excess = g - np.maximum(r, b)
    alpha = np.clip(1 - (excess - 20) / 80, 0, 1)
    fixed = rgb.copy()
    fixed[..., 1] = np.minimum(g, np.maximum(r, b))
    out = np.empty(rgb.shape[:2] + (4,), dtype=np.uint8)
    out[..., :3] = fixed.round().astype(np.uint8)
    out[..., 3] = (alpha * 255).round()
    return out


def main():
    for name, (mode, width) in JOBS.items():
        source = RAW / f"{name}.png"
        if not source.exists():
            print(f"{name}: нет {source.name}, сначала gen_image.py")
            continue
        rgb = np.asarray(Image.open(source).convert("RGB"), dtype=np.float32)
        image = Image.fromarray(line_art(rgb) if mode == "line" else chroma(rgb), "RGBA")
        image = image.crop(image.getbbox())
        image.thumbnail((width, width))
        target = OUT / f"{name.removeprefix('src-')}.webp"
        image.save(target, "WEBP", quality=88)
        (OUT / f"{name}.webp").unlink(missing_ok=True)
        print(f"{target.name}: {image.size[0]}x{image.size[1]}, {target.stat().st_size // 1024} КБ")


if __name__ == "__main__":
    main()
