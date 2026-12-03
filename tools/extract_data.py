"""Переносит события, сборы и сообщества из исходного HTML заказчика в js/data.js.
Запуск из корня concept: python -X utf8 tools/extract_data.py ../docs/ishodnik/afisha-gotovaya-kopiya.html
Массивы берутся как есть (это JS-литералы), длинное тире в текстах заменяется запятой."""
import pathlib
import re
import sys

source = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")


def block(name):
    match = re.search(rf"var {name}=\[(.*?)\n\];", source, re.S)
    if not match:
        sys.exit(f"не нашёл массив {name}")
    body = match.group(1)
    body = body.replace(" \u2014 ", ", ").replace("\u2014", "-")
    # Комментарии-разделители внутри массива исходника в прототипе не нужны.
    body = re.sub(r"/\*.*?\*/", "", body)
    return f"[{body}\n]"


HEAD = '''/* Данные прототипа: категории из листа «Категории», события, сборы и сообщества.
   Перенесены из исходного HTML скриптом tools/extract_data.py, руками не править.
   Демо-события считаются от сегодняшнего дня, чтобы «Сегодня» и «На выходных» не пустели. */
(function (KP) {
  const OFF = 7 * 3600000; // Новосибирск, UTC+7, без перехода на летнее время
  const DAY = 86400000;

  function nsk(ms) { return new Date(ms + OFF); }
  function dayStart(off = 0) {
    const n = nsk(Date.now());
    return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + off) - OFF;
  }
  function at(off, h = 0, m = 0) { return dayStart(off) + (h * 60 + m) * 60000; }
  function mkFixed(y, mo, d, h = 0, m = 0) { return Date.UTC(y, mo - 1, d, h, m) - OFF; }

  const CATS = [
    { id: '1', n: 'Авто и спорт', c: '#E30611', icon: 'car' },
    { id: '2', n: 'Концерты и музыка', c: '#E5259B', icon: 'music' },
    { id: '3', n: 'Фестивали и шоу', c: '#7C5CFF', icon: 'star' },
    { id: '4', n: 'Театр и кино', c: '#FFB020', icon: 'masks' },
    { id: '5', n: 'Активный отдых', c: '#8FD62B', icon: 'mountain' },
    { id: '6', n: 'Соревнования', c: '#00B8D4', icon: 'trophy' },
    { id: '7', n: 'Еда и маркеты', c: '#FF7A1A', icon: 'food' },
    { id: '8', n: 'Выставки и события', c: '#4C8DFF', icon: 'frame' },
    { id: '9', n: 'Другое', c: '#7A8AA8', icon: 'dots' },
  ];
  const SUB = {
    11: ['Дрифт', '1'], 12: ['Автозвук', '1'], 13: ['Автоспорт', '1'], 21: ['Рок', '2'], 22: ['Джаз', '2'],
    23: ['Электроника', '2'], 51: ['Рыбалка', '5'], 52: ['Походы', '5'], 53: ['Велопрогулки', '5'],
    71: ['Фудфесты', '7'], 91: ['Квизы и настолки', '9'], 92: ['Сообщества', '9'],
  };
  const DISTS = ['Центральный', 'Железнодорожный', 'Заельцовский', 'Калининский', 'Октябрьский', 'Ленинский',
    'Кировский', 'Советский', 'Первомайский', 'Новосибирский район'];
'''

TAIL = '''
  KP.data = { OFF, DAY, nsk, dayStart, at, mkFixed, CATS, SUB, DISTS, EVENTS, GATHER, COMM };
})(window.KP = window.KP || {});
'''

out = (
    HEAD
    + "\n  const EVENTS = " + block("SEED") + ";\n"
    + "\n  const GATHER = " + block("GSEED") + ";\n"
    + "\n  const COMM = " + block("COMM") + ";\n"
    + TAIL
)
target = pathlib.Path(__file__).resolve().parent.parent / "js" / "data.js"
target.write_text(out, encoding="utf-8", newline="\n")
print("data.js:", len(out) // 1024, "КБ")
