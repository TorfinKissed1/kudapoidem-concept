/* Меню «Категории» из шапки. На компьютере панель под шапкой: слева категории, справа подкатегории наведённой
   и быстрые ссылки на её события сегодня, завтра, на выходных и бесплатные. До 1024 та же кнопка открывает лист,
   где категории раскрываются на месте. Панель и лист собираются из KP.data. Подкатегории в фильтрах афиши нет,
   поэтому её ссылка ведёт в афишу родителя с поиском по названию: поиск смотрит и в название категории события. */
(function (KP) {
  const NARROW = matchMedia('(max-width: 1024px)');
  const QUICK = [
    ['Сегодня', 'when=today'],
    ['Завтра', 'when=tomorrow'],
    ['На выходных', 'when=weekend'],
    ['Бесплатно', 'price=free'],
  ];

  function tree() {
    const { CATS, SUB } = KP.data;
    return CATS.map((cat) => ({
      ...cat,
      url: `afisha.html?cat=${cat.id}`,
      subs: Object.values(SUB)
        .filter(([, parent]) => parent === cat.id)
        .map(([name]) => ({ name, url: `afisha.html?cat=${cat.id}&q=${encodeURIComponent(name)}` })),
    }));
  }

  function panelHtml(ui, cats) {
    const { esc, icon } = ui;
    const list = cats.map((cat, index) => `<li>
        <a class="mega__cat ${index === 0 ? 'mega__cat--active' : ''}" href="${cat.url}" data-mega-cat="${cat.id}" style="--cat-color:${cat.c}">
          ${icon(cat.icon, 'mega__cat-icon')}<span class="mega__cat-name">${esc(cat.n)}</span>${icon('arrow-right', 'icon--size_s mega__cat-arrow')}
        </a>
      </li>`).join('');
    const panes = cats.map((cat, index) => `<div class="mega__pane" data-mega-pane="${cat.id}" ${index > 0 ? 'hidden' : ''}>
        <a class="mega__title" href="${cat.url}">${esc(cat.n)}${icon('arrow-right', 'icon--size_s')}</a>
        ${cat.subs.length ? `<ul class="mega__subs">${cat.subs.map((sub) => `<li><a class="mega__sub" href="${sub.url}">${esc(sub.name)}</a></li>`).join('')}</ul>` : ''}
        <div class="chips mega__quick">
          ${QUICK.map(([label, query]) => `<a class="chips__item chips__item--size_s" href="${cat.url}&${query}">${label}</a>`).join('')}
        </div>
      </div>`).join('');
    return `<div class="mega" id="mega" data-mega hidden>
      <div class="container"><div class="mega__inner"><ul class="mega__cats">${list}</ul>${panes}</div></div>
    </div>`;
  }

  function sheetHtml(ui, cats) {
    const { esc, icon } = ui;
    const items = cats.map((cat) => {
      const head = `${icon(cat.icon, 'mega-sheet__icon')}<span class="mega-sheet__name">${esc(cat.n)}</span>`;
      if (!cat.subs.length) {
        return `<li class="mega-sheet__item"><a class="mega-sheet__cat" href="${cat.url}" style="--cat-color:${cat.c}">${head}</a></li>`;
      }
      return `<li class="mega-sheet__item">
        <details class="mega-sheet__group" data-mega-group>
          <summary class="mega-sheet__cat" style="--cat-color:${cat.c}">${head}${icon('chevron-down', 'icon--size_s mega-sheet__chevron')}</summary>
          <ul class="mega-sheet__subs">
            <li><a class="mega-sheet__sub mega-sheet__sub--all" href="${cat.url}">Все события</a></li>
            ${cat.subs.map((sub) => `<li><a class="mega-sheet__sub" href="${sub.url}">${esc(sub.name)}</a></li>`).join('')}
          </ul>
        </details>
      </li>`;
    }).join('');
    const quick = QUICK.map(([label, query]) => `<a class="chips__item chips__item--size_s" href="afisha.html?${query}">${label}</a>`).join('');
    return `<dialog class="sheet mega-sheet" id="mega-sheet" aria-labelledby="mega-sheet-title">
      <div class="sheet__handle" data-sheet-handle></div>
      <p class="sheet__title" id="mega-sheet-title">Категории</p>
      <div class="sheet__body">
        <div class="chips mega-sheet__quick">${quick}</div>
        <ul class="mega-sheet__list">${items}</ul>
      </div>
    </dialog>`;
  }

  function initPanel(button, panel, reduceMotion) {
    const setOpen = (open) => {
      button.classList.toggle('header__cats--open', open);
      button.setAttribute('aria-expanded', String(open));
    };

    const open = () => {
      panel.hidden = false;
      // Класс ставится кадром позже: иначе браузер не увидит закрытого состояния и не проиграет переход.
      requestAnimationFrame(() => panel.classList.add('mega--open'));
      setOpen(true);
    };

    const close = () => {
      if (panel.hidden) return;
      setOpen(false);
      panel.classList.remove('mega--open');
      if (reduceMotion.matches) {
        panel.hidden = true;
        return;
      }
      // Повторное открытие во время перехода снимает скрытие: смотрим на класс, а не на событие.
      panel.addEventListener('transitionend', () => {
        if (!panel.classList.contains('mega--open')) panel.hidden = true;
      }, { once: true });
    };

    const activate = (cat) => {
      if (!cat || cat.classList.contains('mega__cat--active')) return;
      panel.querySelectorAll('.mega__cat--active').forEach((node) => node.classList.remove('mega__cat--active'));
      cat.classList.add('mega__cat--active');
      panel.querySelectorAll('[data-mega-pane]').forEach((pane) => {
        pane.hidden = pane.dataset.megaPane !== cat.dataset.megaCat;
      });
    };

    panel.addEventListener('mouseover', (event) => activate(event.target.closest('[data-mega-cat]')));
    panel.addEventListener('focusin', (event) => activate(event.target.closest('[data-mega-cat]')));

    document.addEventListener('pointerdown', (event) => {
      if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || panel.hidden) return;
      close();
      button.focus();
    });
    NARROW.addEventListener('change', close);

    return { open, close, isOpen: () => button.classList.contains('header__cats--open') };
  }

  // Закрытие раскрытой категории в листе: атрибут open снимается после анимации, иначе список пропадёт сразу.
  function initGroups(sheet, reduceMotion) {
    sheet.addEventListener('click', (event) => {
      const summary = event.target.closest('summary');
      const group = summary && summary.parentElement;
      if (!group || !group.open || !group.matches('[data-mega-group]')) return;
      event.preventDefault();
      if (reduceMotion.matches) {
        group.open = false;
        return;
      }
      group.classList.add('mega-sheet__group--closing');
      group.addEventListener('animationend', () => {
        group.classList.remove('mega-sheet__group--closing');
        group.open = false;
      }, { once: true });
    });
  }

  function init() {
    const ui = KP.ui;
    const button = document.querySelector('[data-mega-open]');
    const header = document.querySelector('.header');
    if (!ui || !button || !header) return;

    const cats = tree();
    header.insertAdjacentHTML('beforeend', panelHtml(ui, cats));
    const panel = header.querySelector('[data-mega]');
    const sheet = ui.mountDialog(sheetHtml(ui, cats));
    const panelApi = initPanel(button, panel, ui.reduceMotion);
    initGroups(sheet, ui.reduceMotion);

    button.addEventListener('click', () => {
      if (NARROW.matches) {
        button.setAttribute('aria-controls', 'mega-sheet');
        ui.openDialog(sheet);
        return;
      }
      button.setAttribute('aria-controls', 'mega');
      if (panelApi.isOpen()) panelApi.close();
      else panelApi.open();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})(window.KP = window.KP || {});
