"""Генерирует картинку через OpenAI-совместимый шлюз и сохраняет webp и исходный png.

Запуск из корня проекта:
  python -X utf8 tools/gen_image.py <имя> [--size 1536x1024] [--ref путь ...] [--width 1920]

Текст запроса берётся из tools/prompts/<имя>.txt, результат кладётся в img/gen/<имя>.webp.
Ключ и адрес шлюза читаются из файла окружения (--env), в проект они не копируются.
"""
import argparse
import base64
import io
import pathlib
import sys
import urllib.request

from openai import OpenAI
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
PROMPTS = ROOT / "tools" / "prompts"
OUT = ROOT / "img" / "gen"
RAW = ROOT / "data" / "gen"


def read_env(path):
    values = {}
    for line in pathlib.Path(path).read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip().strip('"').strip("'")
    for key in ("ROUTER_CHEAP_BASE_URL", "ROUTER_CHEAP_API_KEY"):
        if not values.get(key):
            sys.exit(f"в {path} нет {key}")
    return values


def image_bytes(item):
    if getattr(item, "b64_json", None):
        return base64.b64decode(item.b64_json)
    if getattr(item, "url", None):
        with urllib.request.urlopen(item.url, timeout=120) as response:
            return response.read()
    sys.exit("шлюз не вернул картинку")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("name")
    parser.add_argument("--size", default="1536x1024")
    parser.add_argument("--model", default="gpt-image-2")
    parser.add_argument("--ref", nargs="*", default=[])
    parser.add_argument("--width", type=int, default=1920)
    parser.add_argument("--env", default="D:/white/.env")
    parser.add_argument("--transparent", action="store_true", help="предмет без фона, обрезанный по краям")
    parser.add_argument("--quality", choices=["low", "medium", "high"], help="low в разы дешевле, для фоновых картинок хватает")
    args = parser.parse_args()

    target = OUT / f"{args.name}.webp"
    if target.exists():
        print(f"{args.name}: уже есть, пропускаю")
        return

    env = read_env(args.env)
    client = OpenAI(base_url=env["ROUTER_CHEAP_BASE_URL"], api_key=env["ROUTER_CHEAP_API_KEY"], timeout=600)
    prompt = (PROMPTS / f"{args.name}.txt").read_text(encoding="utf-8").strip()

    extra = {"background": "transparent", "output_format": "png"} if args.transparent else {}
    if args.quality:
        extra["quality"] = args.quality
    if args.ref:
        files = [open(path, "rb") for path in args.ref]
        try:
            result = client.images.edit(model=args.model, image=files, prompt=prompt, size=args.size, extra_body=extra)
        finally:
            for handle in files:
                handle.close()
    else:
        result = client.images.generate(model=args.model, prompt=prompt, size=args.size, extra_body=extra)

    body = image_bytes(result.data[0])
    RAW.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    (RAW / f"{args.name}.png").write_bytes(body)
    with Image.open(io.BytesIO(body)) as image:
        if args.transparent:
            image = image.convert("RGBA")
            if image.getextrema()[3][0] == 255:
                sys.exit(f"{args.name}: шлюз вернул картинку без прозрачности, исходник в data/gen/")
            image = image.crop(image.getbbox())
        else:
            image = image.convert("RGB")
        image.thumbnail((args.width, args.width))
        temp = target.with_suffix(".part")
        image.save(temp, "WEBP", quality=84)
    temp.replace(target)
    print(f"{args.name}: готово, {target.stat().st_size // 1024} КБ")


if __name__ == "__main__":
    main()
