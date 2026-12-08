/* Афиша: список событий по фильтрам и сортировке. */
(function (KP) {
  const { cardHtml, bindDialog, reveal } = KP.ui;
  const F = KP.filters;
  const SORTS = [
    { value: 'time', label: 'Ближайшие' },
    { value: 'free', label: 'Бесплатные' },
    { value: 'name', label: 'По названию' },
  ];

  const state = F.fromUrl();
  let sort = 'time';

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
    document.querySelector('[data-list]').innerHTML = list.length
      ? list.map((ev) => cardHtml(ev)).join('')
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

  document.addEventListener('DOMContentLoaded', () => {
    const page = document.querySelector('main');
    initView(document.querySelector('[data-afisha]'));
    F.bind(page, state, render);
    bindDialog(document.getElementById('filters'));
    document.querySelector('[data-sort]').innerHTML = KP.select.html({ title: 'Сортировка', name: 'sort', value: sort, options: SORTS, iconName: 'sort' });
    document.querySelector('[data-sort]').addEventListener('kp:select', (event) => {
      event.stopPropagation();
      sort = event.detail.value;
      renderList();
    });
    page.addEventListener('click', (event) => {
      if (!event.target.closest('[data-reset-all]')) return;
      Object.assign(state, { ...F.EMPTY, when: 'all' });
      F.toUrl(state);
      render();
    });
    render();
    reveal();
  });
})(window.KP = window.KP || {});
