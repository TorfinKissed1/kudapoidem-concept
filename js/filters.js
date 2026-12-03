/* Фильтры афиши и карты: состояние живёт в адресе страницы, чтобы подборку можно было переслать.
   Панель рисуется в несколько мест сразу (сбоку и в окне на телефоне) из одного состояния. */
(function (KP) {
  const { CATS, DISTS } = KP.data;
  const { esc, upcoming, whenRange, category, plural } = KP.ui;

  const WHEN = [
    { value: 'all', label: 'Все даты' },
    { value: 'now', label: 'Прямо сейчас' },
    { value: 'today', label: 'Сегодня' },
    { value: 'tomorrow', label: 'Завтра' },
    { value: 'weekend', label: 'На выходных' },
    { value: 'week', label: 'Неделя' },
  ];
  const PRICES = [
    { value: 'any', label: 'Любая' },
    { value: 'free', label: 'Бесплатно' },
    { value: 'paid', label: 'Платно' },
  ];
  const AGES = [
    { value: 'any', label: 'Любой возраст' },
    { value: '0', label: 'Для всех, 0+' },
    { value: '6', label: 'С детьми от 6 лет' },
    { value: '12', label: 'С 12 лет' },
    { value: '16', label: 'С 16 лет' },
  ];

  // Значения из адреса не доверяем: неизвестное заменяется значением по умолчанию.
  function fromUrl() {
    const params = new URLSearchParams(location.search);
    const known = (list, value, fallback) => (list.some((item) => item.value === value) ? value : fallback);
    const cats = (params.get('cat') || '').split(',').filter((id) => CATS.some((cat) => cat.id === id));
    return {
      when: known(WHEN, params.get('when'), 'all'),
      cats,
      dist: DISTS.includes(params.get('dist')) ? params.get('dist') : '',
      price: known(PRICES, params.get('price'), 'any'),
      age: known(AGES, params.get('age'), 'any'),
      q: (params.get('q') || '').trim().slice(0, 80),
    };
  }

  function toUrl(state) {
    const params = new URLSearchParams();
    if (state.when !== 'all') params.set('when', state.when);
    if (state.cats.length) params.set('cat', state.cats.join(','));
    if (state.dist) params.set('dist', state.dist);
    if (state.price !== 'any') params.set('price', state.price);
    if (state.age !== 'any') params.set('age', state.age);
    if (state.q) params.set('q', state.q);
    const query = params.toString();
    history.replaceState(null, '', query ? `?${query}` : location.pathname);
  }

  function matches(ev, state) {
    const range = whenRange(state.when);
    if (range && !(ev.e > range[0] && ev.s < range[1])) return false;
    if (state.cats.length && !state.cats.includes(category(ev.cat).id)) return false;
    if (state.dist && ev.dist !== state.dist) return false;
    if (state.price === 'free' && !ev.free) return false;
    if (state.price === 'paid' && ev.free) return false;
    if (state.age !== 'any' && ev.age > Number(state.age)) return false;
    if (state.q) {
      const text = `${ev.t} ${ev.place} ${ev.addr} ${ev.dist} ${(ev.tags || []).join(' ')} ${category(ev.cat).name}`.toLowerCase();
      if (!state.q.toLowerCase().split(/\s+/).every((word) => text.includes(word))) return false;
    }
    return true;
  }

  function apply(state) {
    return upcoming().filter((ev) => matches(ev, state));
  }

  // Сколько фильтров включено кроме даты: дата видна чипами над списком.
  function activeCount(state) {
    return state.cats.length + Number(!!state.dist) + Number(state.price !== 'any') + Number(state.age !== 'any') + Number(!!state.q);
  }

  function countText(count) {
    return `${count} ${plural(count, 'событие', 'события', 'событий')}`;
  }

  function whenChipsHtml(state) {
    return WHEN.map((item) => `<button class="chips__item ${item.value === state.when ? 'chips__item--active' : ''}" type="button"
      data-f-when="${item.value}" aria-pressed="${item.value === state.when}">${item.label}</button>`).join('');
  }

  function panelHtml(state) {
    const cats = CATS.map((cat) => `
      <label class="check">
        <input class="check__input" type="checkbox" data-f-cat="${cat.id}" ${state.cats.includes(cat.id) ? 'checked' : ''}>
        <span class="check__box">${KP.ui.icon('check', 'icon--size_s')}</span>
        <span class="check__text"><span class="check__dot" style="--tag-color:${cat.c}"></span>${esc(cat.n)}</span>
      </label>`).join('');
    const prices = PRICES.map((item) => `<button class="chips__item ${item.value === state.price ? 'chips__item--active' : ''}" type="button"
      data-f-price="${item.value}" aria-pressed="${item.value === state.price}">${item.label}</button>`).join('');
    const dists = [{ value: '', label: 'Все районы' }, ...DISTS.map((dist) => ({ value: dist, label: dist }))];
    return `
      <div class="filters__group">
        <p class="filters__title">Поиск</p>
        <div class="search">
          ${KP.ui.icon('search', 'search__icon')}
          <input class="search__input" type="search" data-f-q value="${esc(state.q)}" placeholder="Название или место" aria-label="Поиск по афише" autocomplete="off">
        </div>
      </div>
      <fieldset class="filters__group">
        <legend class="filters__title">Категория</legend>
        ${cats}
      </fieldset>
      <div class="filters__group">
        <p class="filters__title">Район</p>
        ${KP.select.html({ title: 'Район', name: 'dist', value: state.dist, options: dists })}
      </div>
      <div class="filters__group">
        <p class="filters__title">Цена</p>
        <div class="chips">${prices}</div>
      </div>
      <div class="filters__group">
        <p class="filters__title">Возраст</p>
        ${KP.select.html({ title: 'Возраст', name: 'age', value: state.age, options: AGES })}
      </div>
      <button class="link-arrow filters__reset" type="button" data-reset>Сбросить фильтры</button>`;
  }

  /* Подключение: onChange получает новое состояние после каждого изменения. */
  function bind(root, state, onChange) {
    const change = (patch) => {
      Object.assign(state, patch);
      toUrl(state);
      onChange(state);
    };
    root.addEventListener('click', (event) => {
      const when = event.target.closest('[data-f-when]');
      if (when) return change({ when: when.dataset.fWhen });
      const price = event.target.closest('[data-f-price]');
      if (price) return change({ price: price.dataset.fPrice });
      if (event.target.closest('[data-reset]')) change({ cats: [], dist: '', price: 'any', age: 'any', q: '' });
    });
    root.addEventListener('change', (event) => {
      const box = event.target.closest('[data-f-cat]');
      if (!box) return;
      const id = box.dataset.fCat;
      change({ cats: box.checked ? [...state.cats, id] : state.cats.filter((item) => item !== id) });
    });
    // Поиск применяется по мере набора; панель при этом не перерисовывается, иначе поле теряло бы курсор.
    root.addEventListener('input', (event) => {
      if (!event.target.matches('[data-f-q]')) return;
      Object.assign(state, { q: event.target.value.trim().slice(0, 80) });
      toUrl(state);
      onChange(state, { typing: event.target });
    });
    root.addEventListener('kp:select', (event) => {
      const name = event.target.dataset.name;
      if (name === 'dist') change({ dist: event.detail.value });
      if (name === 'age') change({ age: event.detail.value });
    });
  }

  KP.filters = { WHEN, fromUrl, toUrl, apply, matches, activeCount, countText, whenChipsHtml, panelHtml, bind };
})(window.KP = window.KP || {});
