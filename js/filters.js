/* Фильтры афиши, карты и подбора на главной: состояние живёт в адресе страницы, чтобы подборку можно было переслать.
   Панель рисуется в несколько мест сразу (сбоку и в окне на телефоне) из одного состояния. */
(function (KP) {
  const { CATS, DISTS } = KP.data;
  const { esc, upcoming, whenRange, openSoon, category, plural, ISO_DATE, isoDate, dayName } = KP.ui;
  const { nsk, dayStart } = KP.data;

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
  // Время суток по часу начала в Новосибирске. Долгие выставки открыты весь день и подходят под любое.
  const TIMES = [
    { value: 'any', label: 'Любое время', from: 0, to: 24 },
    { value: 'morning', label: 'Утро, до 12:00', from: 0, to: 12 },
    { value: 'day', label: 'День, 12:00-18:00', from: 12, to: 18 },
    { value: 'evening', label: 'Вечер, после 18:00', from: 18, to: 24 },
  ];
  const DATE_DAYS = 14;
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
    const when = params.get('when') || '';
    return {
      when: ISO_DATE.test(when) && !Number.isNaN(Date.parse(when)) ? when : known(WHEN, when, 'all'),
      time: known(TIMES, params.get('time'), 'any'),
      cats,
      dist: DISTS.includes(params.get('dist')) ? params.get('dist') : '',
      price: known(PRICES, params.get('price'), 'any'),
      age: known(AGES, params.get('age'), 'any'),
      q: (params.get('q') || '').trim().slice(0, 80),
    };
  }

  function query(state) {
    const params = new URLSearchParams();
    if (state.when !== 'all') params.set('when', state.when);
    if (state.time !== 'any') params.set('time', state.time);
    if (state.cats.length) params.set('cat', state.cats.join(','));
    if (state.dist) params.set('dist', state.dist);
    if (state.price !== 'any') params.set('price', state.price);
    if (state.age !== 'any') params.set('age', state.age);
    if (state.q) params.set('q', state.q);
    return params.toString();
  }

  function toUrl(state) {
    const search = query(state);
    history.replaceState(null, '', search ? `?${search}` : location.pathname);
  }

  function matchesTime(ev, time) {
    if (time === 'any' || ev.long) return true;
    const { from, to } = TIMES.find((item) => item.value === time);
    const hour = nsk(ev.s).getUTCHours();
    return hour >= from && hour < to;
  }

  function matches(ev, state) {
    const range = whenRange(state.when);
    if (range && !(ev.e > range[0] && ev.s < range[1])) return false;
    if (state.when === 'now' && !openSoon(ev)) return false;
    if (!matchesTime(ev, state.time)) return false;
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

  // Сколько фильтров включено кроме даты и поиска: они видны над списком.
  function activeCount(state) {
    return state.cats.length + Number(!!state.dist) + Number(state.price !== 'any') + Number(state.age !== 'any') + Number(state.time !== 'any');
  }

  function countText(count) {
    return `${count} ${plural(count, 'событие', 'события', 'событий')}`;
  }

  function whenChipsHtml(state, values = WHEN.map((item) => item.value), modifier = '') {
    return WHEN.filter((item) => values.includes(item.value)).map((item) => `<button class="chips__item ${modifier} ${item.value === state.when ? 'chips__item--active' : ''}" type="button"
      data-f-when="${item.value}" aria-pressed="${item.value === state.when}">${item.label}</button>`).join('');
  }

  // Ближайшие две недели списком: свой список на телефоне открывается окном, системный календарь выглядел бы чужим.
  function dateSelectHtml(state) {
    const days = Array.from({ length: DATE_DAYS }, (_, index) => {
      const ms = dayStart(index);
      return { value: isoDate(ms), label: dayName(ms) };
    });
    const picked = ISO_DATE.test(state.when) ? state.when : '';
    const options = [{ value: '', label: 'Выбрать дату' }, ...days];
    // Дата из адреса может быть дальше двух недель: показываем её отдельной строкой, а не сбрасываем.
    if (picked && !days.some((day) => day.value === picked)) options.push({ value: picked, label: picked.split('-').reverse().join('.') });
    return KP.select.html({ title: 'Дата', name: 'date', value: picked, options, iconName: 'calendar' });
  }

  function timeSelectHtml(state) {
    return KP.select.html({ title: 'Время', name: 'time', value: state.time, options: TIMES, iconName: 'clock' });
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
        <p class="filters__title">Дата и время</p>
        ${dateSelectHtml(state)}
        ${timeSelectHtml(state)}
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
      <button class="button button--ghost button--size_s filters__reset" type="button" data-reset>${KP.ui.icon('refresh', 'icon--size_s')}Сбросить фильтры</button>`;
  }

  // Сброс не трогает день: он выбран чипами над списком и виден без панели.
  const EMPTY = { time: 'any', cats: [], dist: '', price: 'any', age: 'any', q: '' };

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
      if (event.target.closest('[data-reset]')) change({ ...EMPTY });
    });
    root.addEventListener('change', (event) => {
      const box = event.target.closest('[data-f-cat]');
      if (!box) return;
      const id = box.dataset.fCat;
      change({ cats: box.checked ? [...state.cats, id] : state.cats.filter((item) => item !== id) });
    });
    // Поиск применяется по мере набора; поле при этом не перерисовывается, иначе оно теряло бы курсор.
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
      if (name === 'date') change({ when: event.detail.value || 'all' });
      if (name === 'time') change({ time: event.detail.value });
    });
  }

  KP.filters = { WHEN, EMPTY, fromUrl, query, toUrl, apply, matches, activeCount, countText, whenChipsHtml, dateSelectHtml, timeSelectHtml, panelHtml, bind };
})(window.KP = window.KP || {});
