/* Свой выпадающий список для всех страниц. На компьютере панель под кнопкой, на телефоне выбор
   открывается окном на весь экран. Работает через делегирование, поэтому годится и для разметки,
   которую рисует скрипт. Выбор сообщается событием kp:select на корневом .select, в detail лежит value. */
(function (KP) {
  const { esc, icon, mountDialog, dialogHead, openDialog, closeDialog, raiseLayer, lowerLayer } = KP.ui;
  // animationend приходит не всегда (iPhone, свёрнутая вкладка): без таймера список застрял бы закрывающимся.
  const CLOSE_FALLBACK = 500;
  const phone = matchMedia('(max-width: 768px)');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // options: [{ value, label }]; iconName ставит иконку перед подписью кнопки
  function html({ title, value, options, name = '', modifier = '', iconName = '' }) {
    const current = options.find((option) => option.value === value) || options[0];
    const rows = options.map((option) => {
      const active = option.value === current.value;
      return `<button class="select__option${active ? ' select__option--active' : ''}" type="button" role="option"
        aria-selected="${active}" data-value="${esc(option.value)}">${esc(option.label)}</button>`;
    }).join('');
    return `
      <div class="select ${modifier}" data-select data-name="${esc(name)}" data-title="${esc(title)}" data-value="${esc(current.value)}">
        <button class="select__button" type="button" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(title)}" data-select-button>
          ${iconName ? icon(iconName, 'icon--size_s select__icon') : ''}
          <span class="select__label" data-select-label>${esc(current.label)}</span>
          ${icon('chevron-down', 'icon--size_s select__arrow')}
        </button>
        <div class="select__panel" role="listbox" aria-label="${esc(title)}">${rows}</div>
      </div>`;
  }

  let opened = null;

  // Панель ставится по месту кнопки поверх страницы: внутри окна фильтров обычная панель обрезалась бы краем.
  function place(select) {
    const panel = select.querySelector('.select__panel');
    const box = select.querySelector('[data-select-button]').getBoundingClientRect();
    const below = window.innerHeight - box.bottom;
    panel.style.left = `${box.left}px`;
    panel.style.minWidth = `${Math.max(box.width, 200)}px`;
    if (below < 260 && box.top > below) {
      panel.style.top = 'auto';
      panel.style.bottom = `${window.innerHeight - box.top + 4}px`;
    } else {
      panel.style.top = `${box.bottom + 4}px`;
      panel.style.bottom = 'auto';
    }
  }

  function open(select) {
    if (opened && opened !== select) close(opened, true);
    select.classList.remove('select--closing');
    place(select);
    select.classList.add('select--open');
    raiseLayer(select.querySelector('.select__panel'));
    select.querySelector('[data-select-button]').setAttribute('aria-expanded', 'true');
    opened = select;
  }

  function close(select, instant = false) {
    if (!select.classList.contains('select--open') || select.classList.contains('select--closing')) return;
    select.querySelector('[data-select-button]').setAttribute('aria-expanded', 'false');
    if (opened === select) opened = null;
    const panel = select.querySelector('.select__panel');
    // Скрытая панель роняет фокус на body, и Tab начинает с начала страницы: возвращаем его на кнопку.
    if (panel.contains(document.activeElement)) select.querySelector('[data-select-button]').focus();
    const finish = () => {
      select.classList.remove('select--open', 'select--closing');
      lowerLayer(panel);
    };
    if (instant || reduceMotion.matches) return finish();
    select.classList.add('select--closing');
    const done = () => {
      panel.removeEventListener('animationend', done);
      clearTimeout(timer);
      // Список успели открыть снова, пока он закрывался: закрывать уже нечего.
      if (select.classList.contains('select--closing')) finish();
    };
    const timer = setTimeout(done, CLOSE_FALLBACK);
    panel.addEventListener('animationend', done);
  }

  // Ставит значение без события kp:select: скрипт страницы меняет список сам (сброс, соседний чип).
  function set(select, value) {
    const option = select.querySelector(`.select__option[data-value="${CSS.escape(value)}"]`);
    if (!option) return false;
    select.querySelectorAll('.select__option').forEach((node) => {
      const active = node === option;
      node.classList.toggle('select__option--active', active);
      node.setAttribute('aria-selected', active);
    });
    select.dataset.value = value;
    select.querySelector('[data-select-label]').textContent = option.textContent;
    return true;
  }

  function choose(select, value) {
    if (!set(select, value)) return;
    select.dispatchEvent(new CustomEvent('kp:select', { bubbles: true, detail: { value } }));
  }

  /* Телефон: одно окно выбора на всю страницу, заполняется под нажатый список */

  let choice = null;
  let choiceFor = null;

  function openChoice(select) {
    if (!choice) {
      choice = mountDialog(`
        <dialog class="dialog choice" id="choice" aria-labelledby="choice-title">
          ${dialogHead('', 'choice-title')}
          <div class="dialog__body"><div class="choice__list" role="listbox" data-choice-list></div></div>
        </dialog>`);
      choice.addEventListener('click', (event) => {
        const option = event.target.closest('.choice__option');
        if (!option || !choiceFor) return;
        choose(choiceFor, option.dataset.value);
        closeDialog(choice);
      });
    }
    choiceFor = select;
    choice.querySelector('#choice-title').textContent = select.dataset.title;
    choice.querySelector('[data-choice-list]').innerHTML = [...select.querySelectorAll('.select__option')].map((option) => {
      const active = option.dataset.value === select.dataset.value;
      return `<button class="choice__option${active ? ' choice__option--active' : ''}" type="button" role="option"
        aria-selected="${active}" data-value="${esc(option.dataset.value)}">${esc(option.textContent)}</button>`;
    }).join('');
    openDialog(choice);
  }

  document.addEventListener('click', (event) => {
    const select = event.target.closest('[data-select]');
    if (!select) {
      if (opened) close(opened);
      return;
    }
    if (event.target.closest('[data-select-button]')) {
      if (phone.matches) return openChoice(select);
      if (select.classList.contains('select--open')) close(select);
      else open(select);
      return;
    }
    const option = event.target.closest('.select__option');
    if (option) {
      choose(select, option.dataset.value);
      close(select);
    }
  });

  /* Клавиатура по образцу WAI-ARIA для кнопки со списком. Enter и пробел на пункте не перехватываются:
     пункт это кнопка, и браузер нажимает её так же, как мышь. */

  const OPEN_KEYS = ['ArrowDown', 'ArrowUp', 'Enter', ' '];
  // Пробел нажимает кнопку на отпускании, а к отпусканию фокус уже на пункте: без этой пометки
  // браузер мог бы выбрать пункт сразу после открытия.
  let spaceOpened = false;

  function focusOption(options, index) {
    const option = options[Math.max(0, Math.min(index, options.length - 1))];
    if (option) option.focus();
  }

  function openByKey(select) {
    if (phone.matches) {
      openChoice(select);
      const options = [...choice.querySelectorAll('.choice__option')];
      return focusOption(options, options.findIndex((option) => option.classList.contains('choice__option--active')));
    }
    if (!select.classList.contains('select--open')) open(select);
    const options = [...select.querySelectorAll('.select__option')];
    focusOption(options, options.findIndex((option) => option.classList.contains('select__option--active')));
  }

  function moveInList(event, list) {
    const options = [...list.querySelectorAll('[role="option"]')];
    const index = options.indexOf(document.activeElement);
    const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: options.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    focusOption(options, next);
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!opened) return;
      // Список в окне: Esc закрывает только список, а не окно под ним.
      event.preventDefault();
      return close(opened);
    }
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest('[data-select-button]');
    if (button && OPEN_KEYS.includes(event.key)) {
      event.preventDefault();
      spaceOpened = event.key === ' ';
      return openByKey(button.closest('[data-select]'));
    }
    const list = event.target.closest('.select__panel, [data-choice-list]');
    if (!list) return;
    // Без мгновенного закрытия Tab ушёл бы с кнопки в пункты ещё видимой закрывающейся панели.
    if (event.key === 'Tab') return opened && close(opened, true);
    moveInList(event, list);
  });

  document.addEventListener('keyup', (event) => {
    if (event.key !== ' ' || !spaceOpened) return;
    spaceOpened = false;
    event.preventDefault();
  });

  // При прокрутке панель идёт за кнопкой и закрывается, только когда кнопка ушла с экрана. Закрытие на любую
  // прокрутку гасило список сразу после открытия, если страница ещё докручивалась (возврат «Назад», инерция).
  document.addEventListener('scroll', (event) => {
    if (!opened) return;
    if (event.target instanceof Element && event.target.closest('.select__panel')) return;
    const box = opened.querySelector('[data-select-button]').getBoundingClientRect();
    if (box.bottom < 0 || box.top > window.innerHeight) close(opened, true);
    else place(opened);
  }, true);
  window.addEventListener('resize', () => { if (opened) close(opened, true); });

  KP.select = { html, close, set };
})(window.KP = window.KP || {});
