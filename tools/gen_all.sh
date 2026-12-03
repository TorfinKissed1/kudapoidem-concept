#!/usr/bin/env bash
# Генерирует все картинки прототипа по очереди. Уже готовые gen_image.py пропускает,
# поэтому повторный запуск доделывает только упавшие.
cd "$(dirname "$0")/.." || exit 1
for n in 1 2 3 4 5 6 7 8 9; do
  python -X utf8 tools/gen_image.py "cat-$n" --size 1536x1024 --width 1200 || echo "СБОЙ cat-$n"
done
python -X utf8 tools/gen_image.py hero-sky --size 1536x1024 --width 1536 || echo "СБОЙ hero-sky"
# Без прозрачности: фон вырезает cutout.py.
for n in src-hero-bridge src-deco-city src-deco-people; do
  [ -f "img/gen/${n#src-}.webp" ] || python -X utf8 tools/gen_image.py "$n" --size 1536x1024 --width 1536 || echo "СБОЙ $n"
done
python -X utf8 tools/cutout.py
echo "ГОТОВО"
