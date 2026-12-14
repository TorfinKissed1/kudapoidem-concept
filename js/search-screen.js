/* Поиск на весь экран на телефоне. Нажатие на поле поиска по афише (главная, афиша, карта) открывает экран
   со своим полем: по мере набора ниже появляются категории, места и события карточками с картинкой. Ищет по
   data.js, как поле афиши: все слова запроса должны найтись. «Все результаты» и Enter отдают запрос исходному
   полю: на афише и карте он фильтрует список, на главной форма уходит в афишу. На компьютере экрана нет. */
(function (KP) {
  const PHONE = matchMedia('(max-width: 768px)');
  const FIELDS = '[data-f-q], [data-finder-q]';
  const MIN = 2;
  const MAX = 80;
  const LIMIT = 8;
  const CATS_LIMIT = 2;
  const PLACES_LIMIT = 2;

  function screenHtml(ui) {
    const { icon } = ui;
    return `<dialog class="dialog search-screen" id="search-screen" aria-label="Поиск по афише">
      <div class="search-screen__head">
        <button class="icon-button" type="button" data-close aria-label="Назад">${icon('arrow-left')}</button>
        <div class="search search-screen__field" role="search">
          ${icon('search', 'search__icon')}
          <input class="search__input" type="search" maxlength="${MAX}" enterkeyhint="search" autocomplete="off" aria-label="Поиск по афише" data-screen-q>
        </div>
      </div>
      <div class="search-screen__body" data-screen-results></div>
      <span class="visually-hidden" role="status" aria-live="polite" data-screen-status></span>
    </dialog>`;
  }

  function find(ui, q) {
    const { CATS, SUB } = KP.data;
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hasWords = (text) => words.every((word) => text.toLowerCase().includes(word));
    const events = KP.filters.apply({ ...KP.filters.EMPTY, when: 'all', q });

    const cats = [
      ...CATS.map((cat) => ({ name: cat.n, url: `afisha.html?cat=${cat.id}` })),
      ...Object.values(SUB).map(([name, parent]) => ({ name, url: `afisha.html?cat=${parent}&q=${encodeURIComponent(name)}` })),
    ].filter((cat) => hasWords(cat.name)).slice(0, CATS_LIMIT)
      .map((cat) => ({ type: 'category', title: cat.name, sub: 'Категория', url: cat.url }));

    const places = new Map();
    events.forEach((ev) => {
      const key = ev.place.toLowerCase();
      if (places.has(key) || !hasWords(`${ev.place} ${ev.addr}`)) return;
      places.set(key, { type: 'place', title: ev.place, sub: ev.addr || 'Место', url: `afisha.html?q=${encodeURIComponent(ev.place)}` });
    });

    const found = [...cats, ...[...places.values()].slice(0, PLACES_LIMIT)];
    return found.concat(events.slice(0, LIMIT - found.length).map((ev) => ({
      type: 'event',
      title: ev.t,
      sub: [ui.whenText(ev), ev.place].filter(Boolean).join(', '),
      url: `sobytie.html?id=${encodeURIComponent(ev.id)}`,
      image: ui.eventImage(ev),
      price: ui.priceText(ev),
    })));
  }

  function itemHtml(ui, item) {
    const { esc, icon } = ui;
    if (item.type !== 'event') {
      return `<a class="search-screen__row" href="${esc(item.url)}">
        ${icon(item.type === 'place' ? 'pin' : 'grid', 'search-screen__icon')}
        <span class="search-screen__text"><span class="search-screen__title">${esc(item.title)}</span><span class="search-screen__sub">${esc(item.sub)}</span></span>
      </a>`;
    }
    return `<a class="search-screen__event" href="${esc(item.url)}">
      <img class="search-screen__image" src="${esc(item.image)}" alt="" width="72" height="72" loading="lazy">
      <span class="search-screen__text">
        <span class="search-screen__title search-screen__title--event">${esc(item.title)}</span>
        <span class="search-screen__sub">${esc(item.sub)}</span>
        <span class="search-screen__price">${esc(item.price)}</span>
      </span>
    </a>`;
  }

  function init() {
    const ui = KP.ui;
    const fields = [...document.querySelectorAll(FIELDS)];
    if (!ui || !KP.filters || !fields.length) return;

    const screen = ui.mountDialog(screenHtml(ui));
    const input = screen.querySelector('[data-screen-q]');
    const results = screen.querySelector('[data-screen-results]');
    const status = screen.querySelector('[data-screen-status]');
    let origin = null;

    const query = () => input.value.trim().slice(0, MAX);

    const search = () => {
      const q = query();
      if (q.length < MIN) {
        results.innerHTML = '';
        status.textContent = '';
        return;
      }
      const items = find(ui, q);
      if (!items.length) {
        results.innerHTML = '<p class="search-screen__empty">Ничего не нашлось</p>';
        status.textContent = 'Ничего не нашлось';
        return;
      }
      results.innerHTML = items.map((item) => itemHtml(ui, item)).join('')
        + `<button class="button button--ghost search-screen__all" type="button" data-screen-all>Все результаты${ui.icon('arrow-right', 'icon--size_s')}</button>`;
      status.textContent = `Подсказок: ${items.length}`;
    };

    // Запрос уходит в исходное поле, и страница сама решает, что с ним делать: форму отправляем, поле без формы
    // (афиша, карта) получает ввод, как от клавиатуры.
    const apply = () => {
      const target = origin;
      ui.closeDialog(screen);
      if (!target) return;
      target.value = query();
      if (target.form) target.form.requestSubmit();
      else target.dispatchEvent(new Event('input', { bubbles: true }));
    };

    const open = (field) => {
      origin = field;
      input.placeholder = field.placeholder;
      input.value = field.value;
      // Без этого после «Назад» фокус вернулся бы в поле страницы, и на телефоне снова выехала бы клавиатура.
      field.blur();
      ui.openDialog(screen);
      input.focus({ preventScroll: true });
      search();
    };

    // Экран открывает касание или клик. Фокус с клавиатуры (Tab в узком окне, масштаб 200%) оставляет обычное
    // поле с подсказками, иначе обход страницы Tab'ом выбрасывал бы в окно на весь экран.
    let pressed = null;
    fields.forEach((field) => {
      field.addEventListener('pointerdown', (event) => {
        // Правая кнопка открывает меню вставки, а не экран.
        if (event.button === 0) pressed = field;
      });
      // Касание ушло в прокрутку страницы: focus не придёт, а следующий фокус с клавиатуры не должен открыть экран.
      field.addEventListener('pointercancel', () => {
        pressed = null;
      });
      field.addEventListener('focus', () => {
        const tap = pressed === field;
        pressed = null;
        if (tap && PHONE.matches) open(field);
      });
      // Поле уже в фокусе с клавиатуры: касание не даёт нового focus, экран открывает click.
      field.addEventListener('click', () => {
        // Касание поля, которое уже в фокусе, не даёт focus: отметку снимает click, иначе следующий фокус с
        // клавиатуры принял бы её за касание.
        pressed = null;
        if (PHONE.matches && !screen.open) open(field);
      });
    });

    input.addEventListener('input', search);
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      apply();
    });
    results.addEventListener('click', (event) => {
      if (event.target.closest('[data-screen-all]')) apply();
    });
    PHONE.addEventListener('change', () => ui.closeDialog(screen));
  }

  document.addEventListener('DOMContentLoaded', init);
})(window.KP = window.KP || {});
