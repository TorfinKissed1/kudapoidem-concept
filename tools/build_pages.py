"""Собирает страницы прототипа: шапка, подвал и нижняя навигация берутся из index.html, середина из tools/pages/.

index.html это образец: всё до <main> и после </main> переносится в остальные страницы, вместо js/home.js
подключается скрипт страницы js/<имя>.js, если он есть. Спрайт иконок (tools/partials/sprite.svg) и форма
заявки (tools/partials/org-form.html) вставляются между своими метками: спрайт во все страницы, форма в окно
заявки каркаса и на место метки <!-- org-form --> в середине страницы. Страница, у которой форма стоит в
середине, окна заявки не получает.
Запуск из корня concept: python -X utf8 tools/build_pages.py
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
PARTS = ROOT / "tools" / "pages"
PARTIALS = ROOT / "tools" / "partials"
MAIN = '<main class="page">'
SPRITE = re.compile(r"<!-- sprite -->.*?<!-- /sprite -->", re.S)
FORM = re.compile(r"<!-- org-form -->.*?<!-- /org-form -->", re.S)
FORM_MARK = "<!-- org-form -->"
DIALOG = re.compile(r"\n\s*<!-- org-dialog -->.*?<!-- /org-dialog -->\n", re.S)
PAGE_SCRIPT = re.compile(r'[ \t]*<script src="js/home\.js\?v=\d+"></script>\n')
# API Яндекс Карт 2.1. Без ключа карта рисуется, но пишет предупреждение в консоль: для боевого сайта нужен ключ на домен.
YANDEX_MAPS = '  <script src="https://api-maps.yandex.ru/2.1/?lang=ru_RU"></script>\n'

# имя страницы: (заголовок, нужна ли карта)
PAGES = {
    "afisha": ("Афиша Новосибирска: все события", False),
    "karta": ("Карта событий Новосибирска", True),
    "sobytie": ("Событие: Куда пойдём?", True),
    "sobiraemsya": ("Собираемся: компании на вечер и выходные", False),
    "soobshchestva": ("Сообщества жителей Новосибирска", False),
    "organizatoram": ("Организаторам: как попасть в афишу", False),
    "plan": ("Мой план: Куда пойдём?", False),
    "moi-zayavki": ("Мои заявки: Куда пойдём?", False),
    "o-proekte": ("О проекте: Куда пойдём?", False),
    "dokumenty": ("Документы: Куда пойдём?", False),
}


def main():
    sprite = "<!-- sprite -->\n  " + (PARTIALS / "sprite.svg").read_text(encoding="utf-8").strip() + "\n  <!-- /sprite -->"
    form = (PARTIALS / "org-form.html").read_text(encoding="utf-8").strip()
    index_path = ROOT / "index.html"
    source = index_path.read_text(encoding="utf-8")
    if not SPRITE.search(source) or not FORM.search(source):
        raise SystemExit("в index.html нет меток спрайта или формы заявки")
    source = SPRITE.sub(lambda _: sprite, source)
    source = FORM.sub(lambda _: f"{FORM_MARK}\n      {form}\n      <!-- /org-form -->", source)
    index_path.write_text(source, encoding="utf-8", newline="\n")
    print("index.html: спрайт и форма заявки обновлены")

    if MAIN not in source:
        raise SystemExit(f"в index.html не нашёлся {MAIN}")
    head, rest = source.split(MAIN, 1)
    tail = rest.split("</main>", 1)[1]
    if not PAGE_SCRIPT.search(tail):
        raise SystemExit("в index.html не нашлась ссылка на js/home.js")
    for name, (title, needs_map) in PAGES.items():
        part = PARTS / f"{name}.html"
        if not part.exists():
            print(f"{name}.html пропущена: нет tools/pages/{part.name}")
            continue
        page_head = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", head)
        page_head = re.sub(r'\s*<meta name="description"[^>]*>', "", page_head)
        if (ROOT / "js" / f"{name}.js").exists():
            page_tail = tail.replace("js/home.js", f"js/{name}.js")
        else:
            page_tail = PAGE_SCRIPT.sub("", tail)
        if needs_map:
            page_tail = page_tail.replace('  <script src="js/data.js', YANDEX_MAPS + '  <script src="js/data.js')
        body = part.read_text(encoding="utf-8").strip("\n")
        if FORM_MARK in body:
            body = body.replace(FORM_MARK, form)
            page_tail = DIALOG.sub("\n", page_tail)
        (ROOT / f"{name}.html").write_text(f"{page_head}{MAIN}\n{body}\n  </main>{page_tail}", encoding="utf-8", newline="\n")
        print(f"{name}.html собрана")


if __name__ == "__main__":
    main()
