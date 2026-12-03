"""Собирает страницы прототипа: шапка, подвал и нижняя навигация берутся из index.html, середина из tools/pages/.

index.html это образец: всё до <main> и после </main> переносится в остальные страницы, вместо js/home.js
подключается скрипт страницы. Спрайт иконок живёт в tools/partials/sprite.svg и вставляется во все страницы,
включая index.html, между метками <!-- sprite --> и <!-- /sprite -->.
Запуск из корня concept: python -X utf8 tools/build_pages.py
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
PARTS = ROOT / "tools" / "pages"
SPRITE = re.compile(r"<!-- sprite -->.*?<!-- /sprite -->", re.S)
LEAFLET = (
    '  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" '
    'integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">\n'
)
LEAFLET_JS = (
    '  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" '
    'integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>\n'
)

# имя страницы: (заголовок, нужна ли карта, общие скрипты перед скриптом страницы)
PAGES = {
    "afisha": ("Афиша Новосибирска: все события", False, ["filters"]),
    "karta": ("Карта событий Новосибирска", True, ["filters"]),
    "sobytie": ("Событие: Куда пойдём?", True, []),
    "sobiraemsya": ("Собираемся: компании на вечер и выходные", False, ["forms"]),
    "soobshchestva": ("Сообщества жителей Новосибирска", False, []),
    "organizatoram": ("Организаторам: как попасть в афишу", False, ["forms"]),
    "plan": ("Мой план: Куда пойдём?", False, []),
    "o-proekte": ("О проекте: Куда пойдём?", False, []),
}


def main():
    sprite = "<!-- sprite -->\n  " + (ROOT / "tools" / "partials" / "sprite.svg").read_text(encoding="utf-8").strip() + "\n  <!-- /sprite -->"
    index_path = ROOT / "index.html"
    source = index_path.read_text(encoding="utf-8")
    if not SPRITE.search(source):
        raise SystemExit("в index.html нет меток спрайта")
    source = SPRITE.sub(lambda _: sprite, source)
    index_path.write_text(source, encoding="utf-8", newline="\n")
    print("index.html: спрайт обновлён")

    head, rest = source.split("<main>", 1)
    tail = rest.split("</main>", 1)[1]
    if "js/home.js" not in tail:
        raise SystemExit("в index.html не нашлась ссылка на js/home.js")
    for name, (title, needs_map, shared) in PAGES.items():
        part = PARTS / f"{name}.html"
        if not part.exists():
            print(f"{name}.html пропущена: нет tools/pages/{part.name}")
            continue
        page_head = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", head)
        page_head = re.sub(r'\s*<meta name="description"[^>]*>', "", page_head)
        version = re.search(r'js/home\.js\?v=(\d+)', tail).group(1)
        extra = "".join(f'<script src="js/{script}.js?v={version}"></script>\n  ' for script in shared)
        page_tail = tail.replace('<script src="js/home.js', extra + '<script src="js/home.js').replace("js/home.js", f"js/{name}.js")
        if needs_map:
            page_head = page_head.replace("</head>", LEAFLET + "</head>")
            page_tail = page_tail.replace('  <script src="js/data.js', LEAFLET_JS + '  <script src="js/data.js')
        body = part.read_text(encoding="utf-8").strip("\n")
        (ROOT / f"{name}.html").write_text(f"{page_head}<main>\n{body}\n  </main>{page_tail}", encoding="utf-8", newline="\n")
        print(f"{name}.html собрана")


if __name__ == "__main__":
    main()
