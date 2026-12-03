/* Афиша: список событий по фильтрам и сортировке. */
(function (KP) {
  const { cardHtml, bindDialog, reveal } = KP.ui;
  const F = KP.filters;
  const SORTS = [
    { value: 'time', label: 'Сначала ближайшие' },
    { value: 'free', label: 'Сначала бесплатные' },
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
      : `<div class="empty">
          <p class="empty__title">Ничего не нашлось</p>
          <p class="empty__text">Попробуйте другую дату или уберите часть фильтров</p>
          <button class="button button--ghost" type="button" data-reset-all>Сбросить всё</button>
        </div>`;
  }

  // Поле, в котором сейчас печатают, не перерисовываем: иначе пропал бы курсор. Во второй панели обновляем только значение.
  function render(_, { typing } = {}) {
    document.querySelector('[data-when]').innerHTML = F.whenChipsHtml(state);
    document.querySelectorAll('[data-filters]').forEach((panel) => {
      if (typing && panel.contains(typing)) return;
      if (typing) {
        panel.querySelector('[data-f-q]').value = state.q;
        return;
      }
      panel.innerHTML = F.panelHtml(state);
    });
    renderList();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const page = document.querySelector('main');
    F.bind(page, state, render);
    bindDialog(document.getElementById('filters'));
    document.querySelector('[data-sort]').innerHTML = KP.select.html({ title: 'Сортировка', name: 'sort', value: sort, options: SORTS });
    document.querySelector('[data-sort]').addEventListener('kp:select', (event) => {
      event.stopPropagation();
      sort = event.detail.value;
      renderList();
    });
    page.addEventListener('click', (event) => {
      if (!event.target.closest('[data-reset-all]')) return;
      Object.assign(state, { when: 'all', cats: [], dist: '', price: 'any', age: 'any', q: '' });
      F.toUrl(state);
      render();
    });
    const headerSearch = document.querySelector('.header__search .search__input');
    if (headerSearch) headerSearch.value = state.q;
    render();
    reveal();
  });
})(window.KP = window.KP || {});
