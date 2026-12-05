/* Переключатель языка в полосе над шапкой. Открывает и закрывает список сам браузер (popover), пункты это
   ссылки на эту же страницу с ?lang=код; язык выбирает и запоминает js/i18n.js. Здесь отметка текущего языка,
   место списка под кнопкой на компьютере, стрелка кнопки и закрытие листа свайпом вниз на телефоне. */
(function (KP) {
  const button = document.querySelector('[data-lang-button]');
  const list = document.querySelector('[data-lang-list]');
  if (!button || !list) return;

  const { code, NAMES } = KP.lang;
  button.querySelector('[data-lang-code]').textContent = code.toUpperCase();
  button.setAttribute('aria-label', `Язык: ${NAMES[code]}`);
  list.querySelectorAll('[data-lang]').forEach((item) => {
    // Остальные параметры адреса (событие, фильтры) при смене языка остаются.
    const url = new URL(location.href);
    url.searchParams.set('lang', item.dataset.lang);
    item.href = url.href;
    const active = item.dataset.lang === code;
    item.classList.toggle('lang-switch__item--active', active);
    if (active) item.setAttribute('aria-current', 'true');
  });
  if (!list.showPopover) return;

  const phone = matchMedia('(max-width: 768px)');
  const GAP = 4;
  const SWIPE_CLOSE = 60;

  // Список выравнивается по правому краю кнопки: переключатель стоит у правого края полосы.
  function place() {
    if (phone.matches) {
      list.classList.remove('lang-switch__list--placed');
      list.style.top = list.style.right = '';
      return;
    }
    const box = button.getBoundingClientRect();
    list.classList.add('lang-switch__list--placed');
    list.style.top = `${box.bottom + GAP}px`;
    list.style.right = `${Math.max(GAP, document.documentElement.clientWidth - box.right)}px`;
  }

  list.addEventListener('beforetoggle', (event) => {
    if (event.newState === 'open') place();
    button.classList.toggle('lang-switch__button--open', event.newState === 'open');
  });

  // Прокрутка и смена размера увели бы кнопку из-под списка: список закрывается, как у выпадашек сайта.
  const closeOnMove = () => {
    if (!phone.matches && list.matches(':popover-open')) list.hidePopover();
  };
  window.addEventListener('scroll', closeOnMove, { passive: true });
  window.addEventListener('resize', closeOnMove);

  let startY = null;
  list.addEventListener('touchstart', (event) => {
    startY = phone.matches && list.scrollTop === 0 ? event.touches[0].clientY : null;
  }, { passive: true });
  list.addEventListener('touchmove', (event) => {
    if (startY === null) return;
    const shift = Math.max(0, event.touches[0].clientY - startY);
    list.classList.add('lang-switch__list--dragging');
    list.style.transform = `translateY(${shift}px)`;
  }, { passive: true });
  list.addEventListener('touchend', (event) => {
    if (startY === null) return;
    const shift = event.changedTouches[0].clientY - startY;
    startY = null;
    list.classList.remove('lang-switch__list--dragging');
    list.style.transform = '';
    if (shift > SWIPE_CLOSE) list.hidePopover();
  });
})(window.KP = window.KP || {});
