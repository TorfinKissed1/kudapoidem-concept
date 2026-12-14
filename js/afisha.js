/* Афиша: список событий по фильтрам и сортировке. */
(function (KP) {
  const { cardHtml, bindDialog, reveal, icon } = KP.ui;
  const F = KP.filters;
  const SORTS = [
    { value: 'time', label: 'Ближайшие' },
    { value: 'free', label: 'Бесплатные' },
    { value: 'name', label: 'По названию' },
  ];

  // 12 карточек это ровные ряды и при трёх колонках, и при четырёх.
  const PAGE_SIZE = 12;

  const state = F.fromUrl();
  let sort = 'time';
  let page = pageFromUrl();

  function pageFromUrl() {
    const value = Number(new URLSearchParams(location.search).get('page'));
    return Number.isInteger(value) && value > 1 ? value : 1;
  }

  function pageHref(number) {
    const params = new URLSearchParams(F.query(state));
    if (number > 1) params.set('page', number);
    const search = params.toString();
    return search ? `?${search}` : location.pathname;
  }

  // Первая, последняя и соседи текущей; пропуск в одну страницу показывается номером, а не многоточием.
  function pageNumbers(total) {
    const numbers = [];
    for (let number = 1; number <= total; number += 1) {
      const near = Math.abs(number - page) <= 1 || (number === 2 && page === 4) || (number === total - 1 && page === total - 3);
      if (number === 1 || number === total || near) numbers.push(number);
      else if (numbers[numbers.length - 1] !== 0) numbers.push(0);
    }
    return numbers;
  }

  // Соседи текущей помечены «дальними»: на узком телефоне они прячутся, остаются первая, текущая и последняя.
  // Где между ними спрятались номера, а пропуска нет, стоит многоточие только для телефона.
  function pagerHtml(total) {
    if (total < 2) return '';
    const arrow = (number, dir, label) => (number < 1 || number > total
      ? `<span class="pager__item pager__item--disabled" aria-hidden="true">${icon(`arrow-${dir}`, 'icon--size_s')}</span>`
      : `<a class="pager__item" href="${pageHref(number)}" data-page="${number}" aria-label="${label}">${icon(`arrow-${dir}`, 'icon--size_s')}</a>`);
    const numbers = pageNumbers(total);
    const at = numbers.indexOf(page);
    const phoneGap = '<span class="pager__gap pager__gap--phone" aria-hidden="true">…</span>';
    const before = page > 2 && !numbers.slice(0, at).includes(0) ? phoneGap : '';
    const after = total - page > 1 && !numbers.slice(at + 1).includes(0) ? phoneGap : '';
    const items = numbers.map((number) => {
      if (!number) return '<span class="pager__gap" aria-hidden="true">…</span>';
      if (number === page) return `${before}<span class="pager__item pager__item--current" aria-current="page">${number}</span>${after}`;
      const far = number !== 1 && number !== total ? 'pager__item--far' : '';
      return `<a class="pager__item ${far}" href="${pageHref(number)}" data-page="${number}">${number}</a>`;
    }).join('');
    return `<nav class="pager catalog__pager" aria-label="Страницы">
      ${arrow(page - 1, 'left', 'Предыдущая страница')}${items}${arrow(page + 1, 'right', 'Следующая страница')}</nav>`;
  }

  function sorted(list) {
    if (sort === 'free') return [...list].sort((a, b) => Number(b.free) - Number(a.free) || a.s - b.s);
    if (sort === 'name') return [...list].sort((a, b) => a.t.localeCompare(b.t, 'ru'));
    // Долгие выставки идут каждый день: в списке «ближайших» они после разовых событий.
    return [...list].sort((a, b) => Number(!!a.long) - Number(!!b.long));
  }

  function renderList() {
    const list = sorted(F.apply(state));
    const count = F.countText(list.length);
    document.querySelector('[data-count]').textContent = list.length ? `Найдено ${count}` : '';
    document.querySelector('[data-show]').textContent = list.length ? `Показать ${count}` : 'Ничего не нашлось';
    const active = F.activeCount(state);
    document.querySelector('[data-filters-count]').textContent = active ? ` · ${active}` : '';
    // Номер из адреса может оказаться за концом выдачи: показываем последнюю страницу и правим адрес.
    const total = Math.ceil(list.length / PAGE_SIZE);
    if (page > Math.max(total, 1)) {
      page = Math.max(total, 1);
      history.replaceState(null, '', pageHref(page));
    }
    document.querySelector('[data-pager]').innerHTML = pagerHtml(total);
    document.querySelector('[data-list]').innerHTML = list.length
      ? list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((ev) => cardHtml(ev)).join('')
      : `<div class="empty empty--page">
          <p class="empty__title">Ничего не нашлось</p>
          <p class="empty__text">Выберите другую дату или сбросьте фильтры</p>
          <button class="button button--ghost" type="button" data-reset-all>Сбросить всё</button>
        </div>`;
  }

  // Пока в поиске печатают, панели не трогаем: от поиска в них ничего не зависит.
  function render(_, { typing } = {}) {
    document.querySelector('[data-when]').innerHTML = F.whenChipsHtml(state);
    if (!typing) {
      document.querySelector('[data-f-q]').value = state.q;
      document.querySelectorAll('[data-filters]').forEach((panel) => { panel.innerHTML = F.panelHtml(state); });
    }
    renderList();
  }

  // Вид списка: карточки или строки. Класс стоит на .afisha, который перерисовка списка не трогает, поэтому
  // карточки после фильтра сразу в нужном виде. Выбор помнит браузер.
  const VIEW_KEY = 'kp-view';

  function initView(root) {
    const buttons = root.querySelectorAll('[data-view]');
    const show = (view) => {
      root.classList.toggle('afisha--list', view === 'list');
      buttons.forEach((button) => {
        button.classList.toggle('view-switch__button--active', button.dataset.view === view);
        button.setAttribute('aria-pressed', String(button.dataset.view === view));
      });
    };
    show(root.classList.contains('afisha--list') ? 'list' : 'cards');
    buttons.forEach((button) => button.addEventListener('click', () => {
      show(button.dataset.view);
      try { localStorage.setItem(VIEW_KEY, button.dataset.view); } catch (e) { /* приватный режим: вид не запомнится */ }
    }));
  }

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  document.addEventListener('DOMContentLoaded', () => {
    const main = document.querySelector('main');
    initView(document.querySelector('[data-afisha]'));
    // Новый фильтр или сортировка дают другую выдачу: листать её начинаем с первой страницы.
    F.bind(main, state, (...args) => {
      page = 1;
      render(...args);
    });
    bindDialog(document.getElementById('filters'));
    document.querySelector('[data-sort]').innerHTML = KP.select.html({ title: 'Сортировка', name: 'sort', value: sort, options: SORTS, iconName: 'sort' });
    document.querySelector('[data-sort]').addEventListener('kp:select', (event) => {
      event.stopPropagation();
      sort = event.detail.value;
      page = 1;
      history.replaceState(null, '', pageHref(page));
      renderList();
    });
    main.addEventListener('click', (event) => {
      const link = event.target.closest('[data-page]');
      if (link) {
        event.preventDefault();
        page = Number(link.dataset.page);
        history.pushState(null, '', pageHref(page));
        renderList();
        document.querySelector('.catalog__main').scrollIntoView({ block: 'start', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        return;
      }
      if (!event.target.closest('[data-reset-all]')) return;
      Object.assign(state, { ...F.EMPTY, when: 'all' });
      page = 1;
      F.toUrl(state);
      render();
    });
    // Страницы листаются записями истории: «Назад» в браузере возвращает на прошлую страницу выдачи.
    window.addEventListener('popstate', () => {
      Object.assign(state, F.fromUrl());
      page = pageFromUrl();
      render();
    });
    render();
    reveal();
  });
})(window.KP = window.KP || {});
