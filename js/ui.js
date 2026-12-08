/* Общий интерфейс всех страниц: даты по Новосибирску, карточки, «Мой план», окна, листы, сообщения. */
(function (KP) {
  const { CATS, SUB, DAY, OFF, nsk, dayStart, EVENTS } = KP.data;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const BOT = 'https://t.me/kudapoidembot';
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

  function esc(text) {
    return String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
  }

  function icon(name, modifier = '') {
    return `<svg class="icon ${modifier}" aria-hidden="true"><use href="#${name}"></use></svg>`;
  }

  function plural(count, one, few, many) {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  /* Даты. Все времена в данных в миллисекундах UTC, показываем по Новосибирску. */

  function fmtTime(ms) {
    const date = nsk(ms);
    return `${date.getUTCHours()}:${String(date.getUTCMinutes()).padStart(2, '0')}`;
  }

  function dayOffset(ms) {
    return Math.floor((ms - dayStart(0)) / DAY);
  }

  function fmtDate(ms, short = false) {
    const date = nsk(ms);
    return `${date.getUTCDate()} ${(short ? MONTHS_SHORT : MONTHS)[date.getUTCMonth()]}`;
  }

  function dayName(ms) {
    const offset = dayOffset(ms);
    if (offset === 0) return 'Сегодня';
    if (offset === 1) return 'Завтра';
    return `${WEEKDAYS[nsk(ms).getUTCDay()]}, ${fmtDate(ms, true)}`;
  }

  // «Прямо сейчас» как в прототипе: идёт или начнётся в ближайшие 2 часа.
  const NOW_AHEAD = 2 * 3600000;

  /* Часы работы долгого события, минуты от полуночи [from, to): каждый день с часа начала до часа конца.
     Конец раньше начала значит работу через полночь (to больше 1440), одинаковые часы значат весь день. */
  function dayWindow(ev) {
    const start = nsk(ev.s);
    const end = nsk(ev.e);
    const from = start.getUTCHours() * 60 + start.getUTCMinutes();
    // 23:59:59 это конец дня: окно до полуночи, а не до 23:59.
    const to = end.getUTCHours() * 60 + end.getUTCMinutes() + (end.getUTCSeconds() ? 1 : 0);
    if (to === from) return [0, 1440];
    return [from, to < from ? to + 1440 : to];
  }

  // Долгое событие в «Сейчас» только в свои часы работы или за 2 часа до открытия.
  function openSoon(ev) {
    if (!ev.long) return true;
    const [from, to] = dayWindow(ev);
    const now = nsk(Date.now());
    const start = now.getUTCHours() * 60 + now.getUTCMinutes();
    const end = start + NOW_AHEAD / 60000;
    return [0, 1440, -1440].some((shift) => from < end + shift && to > start + shift);
  }

  function isNow(ev) {
    const now = Date.now();
    return ev.s <= now && ev.e > now;
  }

  function whenText(ev) {
    if (ev.long) return `до ${fmtDate(ev.e)}`;
    return `${dayName(ev.s)}, ${fmtTime(ev.s)}`;
  }

  function badge(ev) {
    if (ev.long) return { text: `До ${fmtDate(ev.e, true)}`, modifier: 'tag--light' };
    if (isNow(ev)) return { text: 'Сейчас', modifier: 'tag--accent' };
    const offset = dayOffset(ev.s);
    if (offset === 0) return { text: 'Сегодня', modifier: 'tag--accent' };
    if (offset === 1) return { text: 'Завтра', modifier: 'tag--dark' };
    return { text: fmtDate(ev.s, true), modifier: 'tag--light' };
  }

  // Выходные этой недели; в субботу и воскресенье считаются от сегодняшнего дня.
  function weekendRange() {
    const weekday = nsk(Date.now()).getUTCDay();
    if (weekday === 0) return [dayStart(0), dayStart(1)];
    if (weekday === 6) return [dayStart(0), dayStart(2)];
    return [dayStart(6 - weekday), dayStart(8 - weekday)];
  }

  // День по Новосибирску из записи ГГГГ-ММ-ДД: так дата приходит из адреса страницы и из списка дат.
  const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

  function isoDate(ms) {
    return nsk(ms).toISOString().slice(0, 10);
  }

  function whenRange(when) {
    const now = Date.now();
    if (ISO_DATE.test(when)) {
      const [year, month, day] = when.split('-').map(Number);
      const start = Date.UTC(year, month - 1, day) - OFF;
      return [Math.max(start, now), start + DAY];
    }
    if (when === 'now') return [now, now + NOW_AHEAD];
    if (when === 'today') return [now, dayStart(1)];
    if (when === 'tomorrow') return [dayStart(1), dayStart(2)];
    if (when === 'weekend') return weekendRange();
    if (when === 'week') return [now, dayStart(7)];
    return null;
  }

  /* Категории: у подкатегории свой текст, но цвет и картинка родителя. */

  function category(id) {
    const sub = SUB[id];
    const parent = CATS.find((cat) => cat.id === (sub ? sub[1] : id)) || CATS[CATS.length - 1];
    return { id: parent.id, name: sub ? sub[0] : parent.n, parentName: parent.n, color: parent.c, icon: parent.icon };
  }

  function eventImage(ev) {
    return `img/gen/cat-${category(ev.cat).id}.webp`;
  }

  // Прошедшие события не показываем нигде: реальные события из канала идут с фиксированными датами.
  function upcoming() {
    const now = Date.now();
    return EVENTS.filter((ev) => ev.e > now).sort((a, b) => a.s - b.s);
  }

  function findEvent(id) {
    return EVENTS.find((ev) => ev.id === id) || null;
  }

  function priceText(ev) {
    return ev.free ? 'Бесплатно' : ev.price || 'Цена у организатора';
  }

  /* «Мой план» и отметки «Иду»: только в этой вкладке браузера, на сервер ничего не уходит. */

  function readList(key) {
    try {
      const list = JSON.parse(sessionStorage.getItem(key) || '[]');
      return Array.isArray(list) ? list.filter((item) => typeof item === 'string') : [];
    } catch {
      return [];
    }
  }

  function writeList(key, list) {
    try {
      sessionStorage.setItem(key, JSON.stringify(list));
    } catch {
      // Приватный режим Safari без хранилища: отметка живёт до перезагрузки страницы.
    }
  }

  const plan = {
    KEY: 'kp-plan',
    ids() { return readList(this.KEY); },
    has(id) { return this.ids().includes(id); },
    toggle(id) {
      const ids = this.ids();
      const active = !ids.includes(id);
      writeList(this.KEY, active ? [...ids, id] : ids.filter((item) => item !== id));
      document.dispatchEvent(new CustomEvent('kp:plan', { detail: { id, active } }));
      return active;
    },
    remove(id) { if (this.has(id)) this.toggle(id); },
    clear() {
      writeList(this.KEY, []);
      document.dispatchEvent(new CustomEvent('kp:plan', { detail: { id: null, active: false } }));
    },
  };

  const going = {
    KEY: 'kp-going',
    has(id) { return readList(this.KEY).includes(id); },
    toggle(id) {
      const ids = readList(this.KEY);
      const active = !ids.includes(id);
      writeList(this.KEY, active ? [...ids, id] : ids.filter((item) => item !== id));
      return active;
    },
  };

  /* Карточки */

  function likeHtml(id, modifier = '') {
    const active = plan.has(id);
    return `<button class="like ${active ? 'like--active' : ''} ${modifier}" type="button" data-like="${esc(id)}"
      aria-pressed="${active}" aria-label="В мой план">${icon('heart', 'like__icon')}</button>`;
  }

  function catTagHtml(ev) {
    const cat = category(ev.cat);
    return `<span class="tag" style="--tag-color:${cat.color}"><span class="tag__dot"></span>${esc(cat.name)}</span>`;
  }

  function metaHtml(name, text, modifier = '') {
    return `<p class="card__meta">${icon(name, `icon--size_s card__meta-icon ${modifier}`)}<span class="card__meta-text">${esc(text)}</span></p>`;
  }

  // «Подробнее» здесь рисунок кнопки: вся карточка и так ссылка, вторая ссылка внутри была бы лишней остановкой для клавиатуры.
  function cardHtml(ev, modifier = '', extraMeta = '') {
    const mark = badge(ev);
    return `
      <article class="card ${modifier}" data-event="${esc(ev.id)}">
        <div class="card__media">
          <img class="card__image" src="${eventImage(ev)}" alt="" width="1200" height="800" loading="lazy">
          <span class="tag tag--badge ${mark.modifier} card__badge">${esc(mark.text)}</span>
          <span class="tag tag--light card__cat">${esc(category(ev.cat).name)}</span>
          ${likeHtml(ev.id, 'card__like')}
          ${ev.age !== undefined ? `<span class="card__age">${Number(ev.age)}+</span>` : ''}
        </div>
        <div class="card__body">
          <h3 class="card__title"><a class="card__link" href="sobytie.html?id=${encodeURIComponent(ev.id)}">${esc(ev.t)}</a></h3>
          ${metaHtml('pin', ev.place)}
          ${metaHtml('clock', whenText(ev), 'card__meta-icon--muted')}
          ${extraMeta}
          <div class="card__foot">
            <span class="card__price">${esc(ev.free ? 'Бесплатно' : ev.price || '')}</span>
            <span class="button button--size_xs card__more" aria-hidden="true">Подробнее${icon('arrow-right', 'icon--size_s')}</span>
          </div>
        </div>
      </article>`;
  }

  function gatherLeft(gather) {
    return Math.max(0, gather.spots - gather.base - (going.has(gather.id) ? 1 : 0));
  }

  function gatherHtml(gather) {
    const cat = category(gather.cat);
    const joined = going.has(gather.id);
    const left = gatherLeft(gather);
    return `
      <article class="gather" data-gather="${esc(gather.id)}">
        <div class="gather__head">
          <span class="avatar" style="--avatar-color:${gather.c}">${esc(gather.ini)}</span>
          <div class="gather__who">
            <p class="gather__host">${esc(gather.host)} собирает</p>
            <p class="gather__when">${icon('clock', 'icon--size_s gather__icon')}${esc(dayName(gather.when))}, ${esc(fmtTime(gather.when))}</p>
          </div>
        </div>
        <span class="tag gather__tag">${esc(cat.name)}</span>
        <h3 class="gather__title">${esc(gather.t)}</h3>
        <p class="gather__text">${esc(gather.cm)}</p>
        <p class="gather__place">${icon('pin', 'icon--size_s gather__icon')}${esc(gather.place)}</p>
        <div class="gather__foot">
          <span class="gather__spots" data-gather-left>${spotsText(left)}</span>
          <button class="button button--size_s ${joined ? 'button--done' : ''}" type="button" data-going="${esc(gather.id)}"
            aria-pressed="${joined}" ${!joined && left === 0 ? 'disabled' : ''}>${joined ? `${icon('check', 'icon--size_s')}Вы идёте` : 'Иду'}</button>
        </div>
      </article>`;
  }

  function spotsText(left) {
    return left ? `Осталось ${left} ${plural(left, 'место', 'места', 'мест')}` : 'Мест нет';
  }

  /* Окна и листы. Открытие ключевыми кадрами, закрытие классом: на iPhone переходы на [open] не идут. */

  // animationend приходит не всегда (iPhone, свёрнутая вкладка): без запасного таймера окно осталось бы открытым.
  const CLOSE_FALLBACK = 500;
  const SWIPE_CLOSE = 60;

  function closingClass(dialog) {
    return dialog.classList.contains('sheet') ? 'sheet--closing' : 'dialog--closing';
  }

  // Ждёт конца анимации самого окна: animationend всплывает от вложенных элементов и приходит от ::backdrop.
  function afterAnimation(node, done) {
    const finish = () => {
      node.removeEventListener('animationend', onEnd);
      clearTimeout(timer);
      done();
    };
    const onEnd = (event) => {
      if (event.target === node && !event.pseudoElement) finish();
    };
    const timer = setTimeout(finish, CLOSE_FALLBACK);
    node.addEventListener('animationend', onEnd);
  }

  // Браузер ставит фокус на первую кнопку окна и рисует вокруг неё кольцо: переносим фокус на само окно.
  function openDialog(dialog) {
    dialog.classList.remove(closingClass(dialog));
    if (dialog.open) return;
    dialog.showModal();
    if (!dialog.querySelector('[autofocus]')) {
      dialog.tabIndex = -1;
      dialog.focus({ preventScroll: true });
    }
  }

  function closeDialog(dialog) {
    const closing = closingClass(dialog);
    if (!dialog.open || dialog.classList.contains(closing)) return;
    const finish = () => {
      dialog.classList.remove(closing);
      dialog.style.transform = '';
      dialog.close();
    };
    if (reduceMotion.matches) return finish(); // без анимации animationend не придёт
    dialog.classList.add(closing);
    afterAnimation(dialog, () => {
      if (dialog.classList.contains(closing)) finish();
    });
  }

  function mountDialog(html) {
    document.body.insertAdjacentHTML('beforeend', html);
    return bindDialog(document.body.lastElementChild);
  }

  function bindDialog(dialog) {
    // Выделение текста, отпущенное за краем окна, тоже даёт click по фону: закрываем, только если нажатие началось на фоне.
    let pressedBackdrop = false;
    dialog.addEventListener('pointerdown', (event) => { pressedBackdrop = event.target === dialog; });
    dialog.addEventListener('click', (event) => {
      if ((event.target === dialog && pressedBackdrop) || event.target.closest('[data-close]')) closeDialog(dialog);
    });
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeDialog(dialog);
    });
    return dialog;
  }

  function dialogHead(title, id) {
    return `<div class="dialog__head">
      <h2 class="title title--size_h3" id="${id}">${title}</h2>
      <button class="icon-button" type="button" data-close aria-label="Закрыть">${icon('close')}</button>
    </div>`;
  }

  function sheetHtml(id, title, body) {
    return `<dialog class="sheet" id="${id}" aria-labelledby="${id}-title">
      <div class="sheet__handle" data-sheet-handle></div>
      <p class="sheet__title" id="${id}-title">${title}</p>
      <div class="sheet__body">${body}</div>
    </dialog>`;
  }

  // Лист тянется за ручку; отпущенный ниже порога уезжает вниз от того места, где его отпустили.
  function initSheetDrag() {
    let drag = null;
    document.addEventListener('pointerdown', (event) => {
      const handle = event.target.closest('[data-sheet-handle]');
      if (!handle) return;
      drag = { sheet: handle.closest('.sheet'), startY: event.clientY };
      drag.sheet.style.transition = '';
      handle.setPointerCapture(event.pointerId);
    });
    document.addEventListener('pointermove', (event) => {
      if (!drag) return;
      drag.sheet.style.transform = `translateY(${Math.max(0, event.clientY - drag.startY)}px)`;
    });
    const release = (event, cancelled) => {
      if (!drag) return;
      const { sheet, startY } = drag;
      drag = null;
      if (!cancelled && event.clientY - startY > SWIPE_CLOSE) {
        closeDialog(sheet);
        return;
      }
      sheet.style.transition = 'transform 0.25s var(--ease-out)';
      sheet.style.transform = '';
      setTimeout(() => { sheet.style.transition = ''; }, 260);
    };
    document.addEventListener('pointerup', (event) => release(event, false));
    document.addEventListener('pointercancel', (event) => release(event, true));
  }

  /* Верхний слой для выпадающих панелей. Панель внутри блока с z-index (подбор на первом экране) иначе
     уходила под соседний блок с z-index побольше (плашку категорий), а внутри окна с прокруткой обрезалась
     бы его краем. Браузер без popover оставляет панель с position: fixed. */

  function raiseLayer(node) {
    if (!node.showPopover) return;
    if (!node.popover) node.popover = 'manual';
    if (!node.matches(':popover-open')) node.showPopover();
  }

  function lowerLayer(node) {
    if (node.hidePopover && node.matches(':popover-open')) node.hidePopover();
  }

  /* Сообщения внизу экрана */

  let toastTimer;

  function hideToast(node) {
    if (node.classList.contains('toast--closing')) return;
    if (reduceMotion.matches) return node.remove();
    node.classList.add('toast--closing');
    afterAnimation(node, () => node.remove());
  }

  // Открытое окно лежит в верхнем слое: сообщение кладём внутрь него, иначе его не видно.
  function toast(text) {
    document.querySelectorAll('.toast').forEach(hideToast);
    clearTimeout(toastTimer);
    const layer = document.querySelector('dialog[open]') || document.body;
    layer.insertAdjacentHTML('beforeend', `<div class="toast" role="status">${esc(text)}</div>`);
    const node = layer.lastElementChild;
    toastTimer = setTimeout(() => hideToast(node), 3500);
  }

  /* «Позвать друга»: системное меню там, где оно есть, иначе Telegram и копирование ссылки. */

  let shareSheet = null;

  function share({ title, text, url }) {
    if (!shareSheet) {
      shareSheet = mountDialog(sheetHtml('share-sheet', 'Позвать друга', `
        <p class="share__text" data-share-text></p>
        <div class="share__actions">
          <a class="button button--sky button--wide" data-share-telegram target="_blank" rel="noopener">${icon('send', 'icon--size_s')}Отправить в Telegram</a>
          <button class="button button--ghost button--wide" type="button" data-share-copy>${icon('link', 'icon--size_s')}Скопировать ссылку</button>
          <button class="button button--ghost button--wide" type="button" data-share-native hidden>${icon('share', 'icon--size_s')}Другие приложения</button>
        </div>`));
    }
    shareSheet.querySelector('[data-share-text]').textContent = text;
    shareSheet.querySelector('[data-share-telegram]').href =
      `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
    shareSheet.querySelector('[data-share-copy]').onclick = () => {
      navigator.clipboard.writeText(`${text}\n${url}`).then(() => toast('Ссылка скопирована'), () => toast('Не удалось скопировать'));
    };
    const native = shareSheet.querySelector('[data-share-native]');
    native.hidden = !navigator.share;
    native.onclick = () => navigator.share({ title, text, url }).catch(() => {});
    openDialog(shareSheet);
  }

  /* Отметки и счётчики */

  function updateCounters() {
    const count = plan.ids().filter((id) => findEvent(id)).length;
    document.querySelectorAll('[data-plan-count]').forEach((node) => {
      const changed = node.textContent !== String(count);
      node.textContent = count;
      node.hidden = count === 0;
      if (changed && count) {
        node.classList.remove('icon-button__count--bump');
        void node.offsetWidth; // перезапуск анимации на том же элементе
        node.classList.add('icon-button__count--bump');
      }
    });
  }

  function handleLike(like) {
    const active = plan.toggle(like.dataset.like);
    document.querySelectorAll(`[data-like="${CSS.escape(like.dataset.like)}"]`).forEach((node) => {
      node.classList.toggle('like--active', active);
      node.setAttribute('aria-pressed', active);
    });
    toast(active ? 'Добавлено в «Мой план»' : 'Убрано из плана');
  }

  function handleGoing(button) {
    const id = button.dataset.going;
    const card = button.closest('[data-gather]');
    const gather = KP.data.GATHER.find((item) => item.id === id);
    if (!gather || !card) return;
    going.toggle(id);
    card.outerHTML = gatherHtml(gather);
  }

  /* Появление блоков, ленты, шапка */

  function reveal(root = document) {
    const nodes = root.querySelectorAll('[data-reveal]:not(.reveal)');
    if (reduceMotion.matches || !nodes.length) return;
    const observer = new IntersectionObserver((entries) => {
      entries.filter((entry) => entry.isIntersecting).forEach((entry) => {
        entry.target.classList.add('reveal--visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    nodes.forEach((node) => {
      node.classList.add('reveal');
      node.style.setProperty('--reveal-delay', `${Number(node.dataset.reveal) * 0.08}s`);
      observer.observe(node);
    });
  }

  // Ленты листаются перетаскиванием мышью; пальцем их и так прокручивает браузер.
  // После перетаскивания клик гасится, иначе отпущенная мышь открыла бы событие.
  function initRailDrag() {
    const DRAG_START = 6;
    let drag = null;
    document.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      const rail = event.target.closest('.rail');
      if (!rail || event.target.closest('button, input')) return;
      drag = { rail, x: event.clientX, left: rail.scrollLeft, moved: false };
    });
    document.addEventListener('pointermove', (event) => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < DRAG_START) return;
      drag.moved = true;
      drag.rail.classList.add('rail--dragging');
      drag.rail.scrollLeft = drag.left - dx;
    });
    document.addEventListener('pointerup', () => {
      if (!drag) return;
      const { rail, moved } = drag;
      drag = null;
      rail.classList.remove('rail--dragging');
      if (!moved) return;
      const swallow = (click) => {
        click.preventDefault();
        click.stopPropagation();
      };
      rail.addEventListener('click', swallow, { capture: true, once: true });
      // Клик приходит сразу за отпусканием; если мышь отпустили мимо ленты, его не будет вовсе.
      setTimeout(() => rail.removeEventListener('click', swallow, { capture: true }), 0);
    });
    document.addEventListener('dragstart', (event) => {
      if (event.target.closest('.rail')) event.preventDefault();
    });
  }

  // Шапку и навигацию сборка копирует во все страницы одинаково: текущий раздел отмечаем здесь.
  function markCurrent() {
    const page = (location.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index';
    const section = page === 'sobytie' ? 'afisha' : page;
    document.querySelectorAll(`.header__link[href="${section}.html"]`).forEach((link) => {
      link.classList.add('header__link--active');
      link.setAttribute('aria-current', 'page');
    });
    const tab = document.querySelector(`.tabbar [data-tab="${section}"]`);
    if (tab) tab.classList.add('tabbar__item--active');
  }

  function initScroll() {
    const header = document.querySelector('.header');
    let stuck = null;
    // Прокрутка шлёт событие на каждый кадр, а состояние меняется редко: в DOM пишем только смену.
    const sync = () => {
      const nextStuck = window.scrollY > 8;
      if (nextStuck !== stuck) header.classList.toggle('header--stuck', (stuck = nextStuck));
    };
    window.addEventListener('scroll', sync, { passive: true });
    sync();
  }

  // Длина пунктов шапки зависит от языка: казахский на 1440 не влезает, русский влезает и на 1240. Поэтому
  // шапка ужимается по шагам, пока не поместится: подписи «Мой план» и «Категории», второстепенные пункты,
  // последним «Мои заявки» в две строки.
  const HEADER_STEPS = ['header--compact-plan', 'header--compact-cats', 'header--compact-nav', 'header--compact-requests'];

  function initHeaderFit() {
    const header = document.querySelector('.header');
    const inner = header && header.querySelector('.header__inner');
    if (!inner) return;
    // scrollWidth не видит пункты, заехавшие в правый отступ контейнера: сверяем правый край пунктов с краем содержимого.
    const overflows = () => {
      const edge = inner.getBoundingClientRect().right - parseFloat(getComputedStyle(inner).paddingRight);
      const right = Math.max(...[...inner.children].map((node) => node.getBoundingClientRect().right));
      return inner.scrollWidth > inner.clientWidth || right > edge + 0.5;
    };
    const fit = () => {
      header.classList.remove(...HEADER_STEPS);
      for (const step of HEADER_STEPS) {
        if (!overflows()) break;
        header.classList.add(step);
      }
    };
    // Ширину шапки меняет только окно: смена классов внутри не зовёт наблюдателя снова.
    new ResizeObserver(fit).observe(inner);
    document.fonts.ready.then(fit);
  }

  function init() {
    markCurrent();
    initScroll();
    initHeaderFit();
    initRailDrag();
    initSheetDrag();
    updateCounters();
    document.addEventListener('kp:plan', updateCounters);
    // Вкладку вернули кнопкой «Назад» из кеша: отметки могли поменяться на другой странице.
    window.addEventListener('pageshow', (event) => {
      if (!event.persisted) return;
      updateCounters();
      document.querySelectorAll('[data-like]').forEach((node) => {
        const active = plan.has(node.dataset.like);
        node.classList.toggle('like--active', active);
        node.setAttribute('aria-pressed', active);
      });
    });
    document.addEventListener('click', (event) => {
      const like = event.target.closest('[data-like]');
      if (like) return handleLike(like);
      const goingButton = event.target.closest('[data-going]');
      if (goingButton) return handleGoing(goingButton);
      const opener = event.target.closest('[data-open]');
      if (opener) {
        const target = document.getElementById(opener.dataset.open);
        if (target) openDialog(target);
      }
    });
    reveal();
  }

  KP.ui = {
    BOT, esc, icon, plural, fmtTime, fmtDate, dayName, dayOffset, whenText, isNow, openSoon, whenRange, category, eventImage,
    upcoming, findEvent, priceText, plan, going, cardHtml, metaHtml, gatherHtml, likeHtml, catTagHtml,
    ISO_DATE, isoDate, openDialog, closeDialog, mountDialog, bindDialog, dialogHead, sheetHtml, toast, share, reveal, reduceMotion, raiseLayer, lowerLayer,
  };

  document.addEventListener('DOMContentLoaded', init);
})(window.KP = window.KP || {});
