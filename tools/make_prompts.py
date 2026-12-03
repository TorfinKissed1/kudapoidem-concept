"""Тексты запросов для картинок прототипа: по одной на категорию событий и декор.
Запуск: python -X utf8 tools/make_prompts.py, файлы ложатся в tools/prompts/<имя>.txt."""
import pathlib

PROMPTS = pathlib.Path(__file__).resolve().parent / "prompts"

PHOTO = (
    "Matte editorial photograph, natural light, realistic, slightly muted colors, fine film grain, "
    "Novosibirsk, Siberia, no text, no letters, no logos, no watermarks, no frames."
)

LINE = (
    "Minimal line-art illustration, single color deep red #c8261d thin even strokes on a plain pure white "
    "background, no fill, no shading, no text, no letters, flat, clean vector look."
)

ITEMS = {
    # Категории событий из листа «Категории»: одна картинка на категорию, подкатегории берут картинку родителя.
    "cat-1": f"Winter drift show on a frozen lake: a sports car sliding sideways in a cloud of snow, spectators far behind, low sun at sunset, pine forest. {PHOTO}",
    "cat-2": f"Concert in a large arena seen from the crowd: raised hands in silhouette, warm stage lights, haze, evening. {PHOTO}",
    "cat-3": f"Winter city festival at dusk: rows of small market stalls with warm string lights, people walking in winter coats, light snow. {PHOTO}",
    "cat-4": f"Interior of a classical opera theater auditorium with red velvet seats and a lit stage, audience taking seats, warm light. {PHOTO}",
    "cat-5": f"Group of four hikers in winter gear standing on a snowy rocky hill above a wide frozen river valley with pine forest, clear blue sky. {PHOTO}",
    "cat-6": f"Ice hockey match in an arena, players on the ice in motion, view from the stands, bright rink lights, crowd blurred. {PHOTO}",
    "cat-7": f"Indoor craft and food fair: wooden tables with handmade ceramics, knitted goods, pastries and jars of honey, warm light, people browsing. {PHOTO}",
    "cat-8": f"Contemporary art exhibition in a bright gallery hall: large framed graphic artworks on white walls and a sculpture on a plinth, a few small visitors in long winter coats far in the background, wide shot, calm light. {PHOTO}",
    "cat-9": f"Top-down view of a board game evening on a wooden cafe table: cards, dice, colorful game pieces, a game board and cups of tea, only hands in knitted sweater sleeves visible, warm lamp light. {PHOTO}",
    # Первый экран: небо и город отдельно, мост отдельно, между ними огромное название.
    "hero-sky": (
        "Wide panoramic view of Novosibirsk across the wide Ob river at blue hour in early winter: low skyline of the city "
        "with a few high-rise towers and the silver dome of the opera theater along the far bank, city lights reflected "
        "in calm dark water, the upper two thirds of the frame is clear evening sky going from deep blue to soft peach "
        f"near the horizon, no bridge in the frame. {PHOTO}"
    ),
    # Фон вырезает tools/cutout.py: модель не умеет прозрачный фон, поэтому мост на зелёном, декор на белом.
    "src-hero-bridge": (
        "The Bugrinsky bridge in Novosibirsk: a single large red steel arch with thin white diagonal hangers holding a long "
        "straight road deck, side view, the arch spans most of the width, soft even daylight, isolated on a flat solid pure chroma green #00FF00 "
        "background, nothing else in the frame, no water, no sky, no buildings. Realistic, matte, no text."
    ),
    # Декор плашек: городок линиями и организаторы.
    "src-deco-city": (
        "Wide horizontal skyline of Novosibirsk drawn as line art: opera theater with its large dome, several apartment "
        f"towers, a church with onion domes, the red arch bridge on the right, trees, all on one ground line. {LINE}"
    ),
    "src-deco-people": (
        "Three cheerful young people side by side waving, waist up: a girl with glasses, a guy with curly hair, a guy in "
        f"sunglasses raising his hand, friendly, simple. {LINE}"
    ),
}

PROMPTS.mkdir(parents=True, exist_ok=True)
for name, text in ITEMS.items():
    (PROMPTS / f"{name}.txt").write_text(text + "\n", encoding="utf-8")
print("запросов:", len(ITEMS))
