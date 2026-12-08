/* Страница события: одна на все события, текст подставляется по ?id= из адреса. */
(function (KP) {
  const { esc, icon, findEvent, upcoming, category, eventImage, whenText, priceText, cardHtml, plan, share, toast, reveal, BOT } = KP.ui;
  const SIMILAR = 8;
  // Ник Telegram: 5-32 знака, латиница, цифры и подчёркивание. Только такой контакт превращается в ссылку.
  const TG_NICK = /^@?([A-Za-z0-9_]{5,32})$/;

  /* Демо-данные прототипа. На сайте программа и организатор приходят из таблицы событий:
     программа отдельной колонкой, контакт организатора из колонки «Контакт». */
  const DEMO = {
    d02: {
      org: { name: 'Театр оперы и балета', link: 'https://example.org/novat-demo', contact: '@novat_demo' },
      program: [['18:00', 'Сбор гостей, фойе открыто'], ['19:00', 'Первое действие'], ['20:00', 'Антракт'], ['20:25', 'Второе действие']],
    },
    d12: {
      org: { name: 'Автоклуб «Сибирь»', contact: '@avtoklub_demo' },
      program: [['12:00', 'Сбор участников и техосмотр'], ['13:00', 'Открытые заезды'], ['15:00', 'Парные заезды'], ['16:30', 'Награждение']],
    },
    d17: {
      org: { name: 'Пространство «Крыша»', contact: 'Касса площадки, ежедневно с 12:00' },
      program: [['18:00', 'Открытие дверей'], ['19:00', 'Локальные группы'], ['21:00', 'Хедлайнер'], ['23:00', 'Диджей-сет']],
    },
    d20: {
      program: [['12:00', 'Открытие фудкорта'], ['14:00', 'Мастер-класс от шефа'], ['17:00', 'Дегустации'], ['20:00', 'Живая музыка']],
    },
  };

  function setText(selector, text) {
    document.querySelector(selector).textContent = text;
  }

  function similar(ev) {
    const parent = category(ev.cat).id;
    const others = upcoming().filter((item) => item.id !== ev.id);
    const same = others.filter((item) => category(item.cat).id === parent);
    return [...same, ...others.filter((item) => !same.includes(item))].slice(0, SIMILAR);
  }

  function syncPlanButton(ev) {
    const active = plan.has(ev.id);
    const button = document.querySelector('[data-ev-plan]');
    button.classList.toggle('button--ghost', !active);
    button.classList.toggle('button--done', active);
    button.setAttribute('aria-pressed', active);
    setText('[data-ev-plan-text]', active ? 'В плане' : 'Добавить в план');
  }

  // Контакт из данных не обязан быть ником: ссылка в Telegram строится только из проверенного ника, остальное идёт текстом.
  function orgHtml(org) {
    const nick = TG_NICK.exec(org.contact || '');
    const link = org.link && /^https?:\/\//.test(org.link)
      ? `<a class="side-card__link" href="${esc(org.link)}" target="_blank" rel="noopener">${esc(org.link.replace(/^https?:\/\//, ''))}</a>` : '';
    const contact = nick
      ? `<a class="button button--outline button--size_s button--wide" href="https://t.me/${nick[1]}" target="_blank" rel="noopener">${icon('send', 'icon--size_s')}Написать организатору</a>`
      : (org.contact ? `<p class="side-card__row">${esc(org.contact)}</p>` : '');
    return `<h2 class="side-card__title">Организатор</h2><p class="side-card__name">${esc(org.name)}</p>${link}${contact}`;
  }

  function fillDemo(ev) {
    const demo = DEMO[ev.id] || {};
    if (demo.org) {
      const card = document.querySelector('[data-ev-org]');
      card.innerHTML = orgHtml(demo.org);
      card.hidden = false;
    }
    if (demo.program) {
      document.querySelector('[data-ev-program]').innerHTML = demo.program.map(([time, text]) => `
        <li class="program__item"><span class="program__time">${esc(time)}</span><span class="program__text">${esc(text)}</span></li>`).join('');
      document.querySelector('[data-tab="program"]').hidden = false;
    }
  }

  function initTabs(onShow) {
    const root = document.querySelector('[data-tabs]');
    root.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-tab]');
      if (!tab) return;
      root.querySelectorAll('[data-tab]').forEach((node) => {
        const active = node === tab;
        node.classList.toggle('tabs__tab--active', active);
        node.setAttribute('aria-selected', active);
      });
      root.querySelectorAll('[data-panel]').forEach((panel) => { panel.hidden = panel.dataset.panel !== tab.dataset.tab; });
      onShow(tab.dataset.tab);
    });
  }

  function fill(ev) {
    const cat = category(ev.cat);
    document.title = `${ev.t}: Куда пойдём?`;
    document.querySelector('[data-ev-image]').src = eventImage(ev);
    document.querySelector('[data-ev-tags]').innerHTML = `<span class="tag tag--accent">${esc(cat.name)}</span>${ev.free ? '<span class="tag">Бесплатно</span>' : ''}`;
    setText('[data-ev-title]', ev.t);
    setText('[data-ev-when]', whenText(ev));
    setText('[data-ev-place]', ev.place);
    setText('[data-ev-price]', priceText(ev));
    setText('[data-ev-age]', `${ev.age}+`);
    setText('[data-ev-desc]', ev.desc || 'Описание появится позже.');
    setText('[data-ev-place-name]', ev.place);
    setText('[data-ev-when-side]', whenText(ev));
    setText('[data-ev-place-side]', [ev.place, ev.addr].filter(Boolean).join(', '));
    // Маршрут по координатам, а не поиском по названию: площадку вроде «Сбор у метро» поиск не находит.
    // Точку «откуда» оставляем пустой, её подставляет сама карта по местоположению. Событие без точки
    // на карте ведём по адресу.
    const hasPoint = Number.isFinite(ev.lat) && Number.isFinite(ev.lng);
    const yandexTo = hasPoint ? `${ev.lat},${ev.lng}` : encodeURIComponent(`Новосибирск, ${ev.addr || ev.place}`);
    document.querySelectorAll('[data-ev-route]').forEach((link) => { link.href = `https://yandex.ru/maps/?rtext=~${yandexTo}&rtt=auto`; });
    document.querySelector('[data-ev-bot]').href = BOT;
    setText('[data-ev-addr]', [ev.addr, ev.dist].filter(Boolean).join(', '));
    document.querySelector('[data-ev-hashtags]').innerHTML = (ev.tags || []).map((tag) => `<span class="tag">#${esc(tag)}</span>`).join('');
    document.querySelector('[data-ev-2gis]').href = hasPoint
      ? `https://2gis.ru/novosibirsk/directions/points/%7C${ev.lng}%2C${ev.lat}`
      : `https://2gis.ru/novosibirsk/search/${encodeURIComponent(`${ev.place}, ${ev.addr}`)}`;
    document.querySelector('[data-ev-more]').href = `afisha.html?cat=${cat.id}`;
    // Ссылка события из заявки организатора это «Ссылка на билеты»: у платного будущего события по ней покупают билет.
    if (ev.src) {
      const sells = !ev.free && ev.e > Date.now();
      const source = document.querySelector('[data-ev-source]');
      source.innerHTML = `<a class="button event__tickets" href="${esc(ev.src)}" target="_blank" rel="noopener">${icon(sells ? 'ticket' : 'arrow-right', 'icon--size_s')}${sells ? 'Билеты' : 'Подробнее'}</a>
        <p class="event__source">Источник: пост НГС Афиши в Telegram</p>`;
      source.hidden = false;
    }
    document.querySelector('[data-similar]').innerHTML = similar(ev).map((item) => cardHtml(item)).join('');
    fillDemo(ev);
    syncPlanButton(ev);
  }

  function initMap(ev) {
    if (!window.ymaps || !Number.isFinite(ev.lat)) return null;
    const cat = category(ev.cat);
    const map = new ymaps.Map('event-map', { center: [ev.lat, ev.lng], zoom: 15, controls: ['zoomControl'] },
      { yandexMapDisablePoiInteractivity: true });
    // Прокрутка страницы колесом не должна приближать маленькую карту под курсором.
    map.behaviors.disable('scrollZoom');
    const layout = ymaps.templateLayoutFactory.createClass(
      `<span class="marker marker--active" style="--marker-color:${cat.color}">${icon(cat.icon, 'marker__icon')}</span>`);
    map.geoObjects.add(new ymaps.Placemark([ev.lat, ev.lng], { hintContent: esc(ev.place) }, { iconLayout: layout, iconShape: { type: 'Circle', coordinates: [0, -26], radius: 20 } }));
    return map;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const id = new URLSearchParams(location.search).get('id') || '';
    const ev = findEvent(id);
    if (!ev) {
      document.querySelector('[data-event-page]').hidden = true;
      const missing = document.querySelector('[data-event-missing]');
      missing.hidden = false;
      // Модификатор ставится только при показе: на обычной странице события скрытый блок не должен тянуть её на экран.
      missing.querySelector('.empty').classList.add('empty--page');
      return;
    }
    fill(ev);
    let map = null;
    if (window.ymaps) ymaps.ready(() => { map = initMap(ev); });
    // Карта стоит во вкладке «О событии»: пока вкладка была скрыта, размер блока мог измениться.
    initTabs((name) => { if (name === 'about' && map) map.container.fitToViewport(); });

    document.querySelector('[data-ev-plan]').addEventListener('click', () => {
      const active = plan.toggle(ev.id);
      toast(active ? 'Добавлено в «Мой план»' : 'Убрано из плана');
    });
    document.addEventListener('kp:plan', () => syncPlanButton(ev));
    document.querySelector('[data-ev-share]').addEventListener('click', () => {
      share({ title: ev.t, text: `${ev.t}\n${whenText(ev)}, ${ev.place}`, url: location.href });
    });
    // Пришли из афиши или карты: «назад» возвращает туда же, с теми же фильтрами.
    document.querySelector('[data-back]').addEventListener('click', (event) => {
      if (document.referrer.startsWith(location.origin) && history.length > 1) {
        event.preventDefault();
        history.back();
      }
    });
    reveal();
  });
})(window.KP = window.KP || {});
