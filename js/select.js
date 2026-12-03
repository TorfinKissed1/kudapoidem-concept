/* Свой выпадающий список для всех страниц. На компьютере панель под кнопкой, на телефоне выбор
   открывается окном на весь экран. Работает через делегирование, поэтому годится и для разметки,
   которую рисует скрипт. Выбор сообщается событием kp:select на корневом .select, в detail лежит value. */
(function (KP) {
  const { esc, icon, mountDialog, dialogHead, openDialog, closeDialog } = KP.ui;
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
    select.querySelector('[data-select-button]').setAttribute('aria-expanded', 'true');
    opened = select;
  }

  function close(select, instant = false) {
    if (!select.classList.contains('select--open') || select.classList.contains('select--closing')) return;
    select.querySelector('[data-select-button]').setAttribute('aria-expanded', 'false');
    if (opened === select) opened = null;
    const panel = select.querySelector('.select__panel');
    const finish = () => select.classList.remove('select--open', 'select--closing');
    if (instant || reduceMotion.matches) return finish();
    select.classList.add('select--closing');
    const done = () => {
      panel.removeEventListener('animationend', done);
      clearTimeout(timer);
      finish();
    };
    const timer = setTimeout(done, CLOSE_FALLBACK);
    panel.addEventListener('animationend', done);
  }

  function choose(select, value) {
    const option = select.querySelector(`.select__option[data-value="${CSS.escape(value)}"]`);
    if (!option) return;
    select.querySelectorAll('.select__option').forEach((node) => {
      const active = node === option;
      node.classList.toggle('select__option--active', active);
      node.setAttribute('aria-selected', active);
    });
    select.dataset.value = value;
    select.querySelector('[data-select-label]').textContent = option.textContent;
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

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && opened) close(opened);
  });

  // Прокрутка уводит кнопку из-под панели: панель закрывается.
  document.addEventListener('scroll', (event) => {
    if (!opened) return;
    if (event.target instanceof Element && event.target.closest('.select__panel')) return;
    close(opened, true);
  }, true);
  window.addEventListener('resize', () => { if (opened) close(opened, true); });

  KP.select = { html, close };
})(window.KP = window.KP || {});
