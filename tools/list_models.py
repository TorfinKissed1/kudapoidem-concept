"""Печатает названия моделей шлюза, в которых есть заданные слова. Ключ берётся из файла окружения и не печатается.

Запуск: python -X utf8 tools/list_models.py image upscal 4k
"""
import sys

from openai import OpenAI

from gen_image import read_env

env = read_env("D:/white/.env")
client = OpenAI(base_url=env["ROUTER_CHEAP_BASE_URL"], api_key=env["ROUTER_CHEAP_API_KEY"], timeout=60)
words = [word.lower() for word in sys.argv[1:]]
names = sorted(model.id for model in client.models.list())
print(f"всего моделей: {len(names)}")
for name in names:
    if not words or any(word in name.lower() for word in words):
        print(name)
