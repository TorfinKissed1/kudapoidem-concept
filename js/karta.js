/* Карта событий на API Яндекс Карт 2.1. Метки красятся цветом категории, карточки под картой повторяют фильтры.
   «Рядом со мной» спрашивает место у браузера и сортирует карточки по расстоянию по прямой. Радиус оставляет
   события не дальше выбранных километров; без места выбор радиуса сначала спрашивает место.
   Без карты (API не загрузился) фильтры и карточки работают как обычно. */
(function (KP) {
  const { CATS, DISTS } = KP.data;
  const { esc, icon, cardHtml, metaHtml, category, eventImage, whenText, fmtDate, whenRange, toast, reveal, bindDialog, ISO_DATE } = KP.ui;
  const F = KP.filters;
  const CENTER = [55.03, 82.92];
  const EARTH_KM = 6371;
  const MAX_FIT_ZOOM = 14;
  // Бегунок радиуса от 1 до RADIUS_MAX км, крайнее правое положение (RADIUS_MAX + 1) значит «любой».
  const RADIUS_MAX = 10;
  const MAP_WHEN = ['now', 'today', 'tomorrow', 'weekend', 'week'];
  const LIST_TITLES = { all: 'События на карте', now: 'Прямо сейчас в Новосибирске', today: 'Сегодня в Новосибирске',
    tomorrow: 'Завтра в Новосибирске', weekend: 'На выходных', week: 'На этой неделе' };

  const state = F.fromUrl();
  let map = null;
  let marks = null;
  let markerLayout = null;
  let me = null;
  let meMark = null;
  // Радиус в км, 0 значит любой.
  let radius = 0;
  const byId = new Map();

  // Гаверсинус: расстояние по прямой, дорог и мостов не знает, поэтому подписано «по прямой».
  function distanceKm(a, b) {
    const rad = (deg) => (deg * Math.PI) / 180;
    const dLat = rad(b.lat - a.lat);
    const dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
  }

  function kmText(km) {
    return km < 1 ? `${Math.round(km * 1000)} м` : `${km.toFixed(1).replace('.', ',')} км`;
  }

  function popupHtml(ev) {
    return `
      <div class="map-popup">
        <img class="map-popup__image" src="${eventImage(ev)}" alt="" width="1200" height="800">
        <div class="map-popup__body">
          <p class="map-popup__title">${esc(ev.t)}</p>
          <p class="map-popup__meta">${icon('calendar', 'map-popup__icon')}${esc(whenText(ev))}</p>
          <p class="map-popup__meta">${icon('pin', 'map-popup__icon')}${esc(ev.place)}</p>
          <div class="map-popup__foot">
            <span class="tag">${esc(category(ev.cat).name)}</span>
            <a class="button button--size_xs" href="sobytie.html?id=${encodeURIComponent(ev.id)}">Подробнее${icon('arrow-right', 'icon--size_s')}</a>
          </div>
        </div>
      </div>`;
  }

  function catChipsHtml() {
    const all = `<button class="chips__item ${state.cats.length ? '' : 'chips__item--active'}" type="button" data-map-cat="">${icon('grid', 'icon--size_s')}Все события</button>`;
    return all + CATS.map((cat) => {
      const active = state.cats.includes(cat.id);
      return `<button class="chips__item ${active ? 'chips__item--active' : ''}" type="button" data-map-cat="${cat.id}" aria-pressed="${active}"
        style="--cat-color:${cat.c}">${icon(cat.icon, 'icon--size_s map-cats__icon')}${esc(cat.n)}</button>`;
    }).join('');
  }

  function checkHtml(value, label) {
    return `
      <label class="check">
        <input class="check__input" type="checkbox" data-map-price="${value}" ${state.price === value ? 'checked' : ''}>
        <span class="check__box">${icon('check', 'icon--size_s')}</span>
        <span class="check__text">${label}</span>
      </label>`;
  }

  function radiusText() {
    return radius ? `${radius} км` : 'Любой';
  }

  function radiusFill() {
    return `${(((radius || RADIUS_MAX + 1) - 1) / RADIUS_MAX) * 100}%`;
  }

  // Бегунки в боковой панели и в окне фильтров показывают один радиус. Во время перетаскивания панели не
  // перерисовываются (иначе бегунок пропал бы из-под пальца), поэтому значение и подпись меняются на месте.
  function paintRadius() {
    document.querySelectorAll('[data-map-radius]').forEach((input) => {
      input.value = String(radius || RADIUS_MAX + 1);
      input.style.setProperty('--range-fill', radiusFill());
      input.setAttribute('aria-valuetext', radiusText());
      input.closest('[data-range]').querySelector('[data-range-value]').textContent = radiusText();
    });
  }

  // Панель выводится дважды, сбоку и в окне, одной разметкой: категории в ней видны только в окне, кнопка
  // «Сбросить фильтры» стоит вне панели у боковой копии (karta.html), в окне сброс в нижней строке.
  function panelHtml() {
    const dists = [{ value: '', label: 'Все районы' }, ...DISTS.map((dist) => ({ value: dist, label: dist }))];
    const { main, extra, open } = F.catsSplit(state.cats);
    const catHtml = (cat, isExtra) => {
      const active = state.cats.includes(cat.id);
      return `<button class="chips__item chips__item--size_s ${active ? 'chips__item--active' : ''}" type="button" data-map-cat="${cat.id}" aria-pressed="${active}"
        style="--cat-color:${cat.c}" ${isExtra ? `data-cat-extra ${open ? '' : 'hidden'}` : ''}>${icon(cat.icon, 'icon--size_s map-cats__icon')}${esc(cat.n)}</button>`;
    };
    const cats = main.map((cat) => catHtml(cat, false)).join('') + extra.map((cat) => catHtml(cat, true)).join('');
    return `
      <div class="filters__group filters__group--cats">
        <p class="filters__title">Категории</p>
        <div class="chips">
          <button class="chips__item chips__item--size_s ${state.cats.length ? '' : 'chips__item--active'}" type="button" data-map-cat="" aria-pressed="${!state.cats.length}">Все события</button>${cats}
        </div>
        ${F.catsMoreHtml(extra, open)}
      </div>
      <div class="filters__group">
        <p class="filters__title">Дата</p>
        <div class="chips">${F.whenChipsHtml(state, MAP_WHEN, 'chips__item--size_s')}</div>
        ${F.dateSelectHtml(state)}
      </div>
      <fieldset class="filters__group filters__group--checks">
        <legend class="filters__title">Формат</legend>
        ${checkHtml('free', 'Бесплатно')}
        ${checkHtml('paid', 'Платно')}
      </fieldset>
      <div class="filters__group">
        <p class="filters__title">Место</p>
        ${KP.select.html({ title: 'Район', name: 'dist', value: state.dist, options: dists })}
        <button class="switch ${me ? 'switch--on' : ''}" type="button" data-near aria-pressed="${!!me}">
          <span class="switch__label">${icon('navigate', 'icon--size_s')}Рядом со мной</span><span class="switch__track"></span>
        </button>
      </div>
      <div class="filters__group">
        <label class="range" data-range>
          <span class="range__head"><span class="filters__title">Радиус</span><output class="range__value" data-range-value>${radiusText()}</output></span>
          <input class="range__input" type="range" min="1" max="${RADIUS_MAX + 1}" step="1" value="${radius || RADIUS_MAX + 1}"
            aria-label="Радиус" aria-valuetext="${radiusText()}" style="--range-fill:${radiusFill()}" data-map-radius>
          <span class="range__scale" aria-hidden="true"><span>1 км</span><span>Любой</span></span>
        </label>
      </div>`;
  }

  function listTitle() {
    if (!ISO_DATE.test(state.when)) return LIST_TITLES[state.when];
    return `События ${fmtDate(whenRange(state.when)[1] - 1)}`;
  }

  function events() {
    const list = F.apply(state).filter((ev) => Number.isFinite(ev.lat) && Number.isFinite(ev.lng));
    if (!me) return list.map((ev) => ({ ev, km: null }));
    return list.map((ev) => ({ ev, km: distanceKm(me, ev) }))
      .filter(({ km }) => !radius || km <= radius)
      .sort((a, b) => a.km - b.km);
  }

  function renderMarks(list) {
    if (!map) return;
    marks.removeAll();
    byId.clear();
    list.forEach(({ ev }) => {
      const cat = category(ev.cat);
      const mark = new ymaps.Placemark([ev.lat, ev.lng], {
        color: cat.color, iconName: cat.icon, active: false, hintContent: esc(ev.t), balloonContent: popupHtml(ev),
      }, {
        iconLayout: markerLayout,
        // Область нажатия: круг на месте капли, точка события у её острия.
        iconShape: { type: 'Circle', coordinates: [0, -26], radius: 20 },
        balloonOffset: [0, -40],
        balloonMaxWidth: 340,
        hideIconOnBalloonOpen: false,
      });
      mark.events.add('click', () => highlight(ev.id));
      marks.add(mark);
      byId.set(ev.id, mark);
    });
  }

  // Пока в поиске печатают, поле и панели не перерисовываются: иначе пропал бы курсор.
  function render({ typing = false } = {}) {
    const list = events();
    if (!typing) {
      document.querySelector('[data-f-q]').value = state.q;
      document.querySelector('[data-map-cats]').innerHTML = catChipsHtml();
      document.querySelectorAll('[data-map-filters]').forEach((panel) => { panel.innerHTML = panelHtml(); });
      document.querySelector('.map-controls [data-near]').classList.toggle('map-controls__button--active', !!me);
    }
    const count = F.countText(list.length);
    document.querySelector('[data-show]').textContent = list.length ? `Показать ${count}` : 'Ничего не нашлось';
    const active = Number(state.when !== 'all') + Number(!!state.dist) + Number(state.price !== 'any') + Number(!!me);
    document.querySelector('[data-filters-count]').textContent = active ? ` · ${active}` : '';
    document.querySelector('[data-list-title]').textContent = listTitle();
    document.querySelector('[data-list]').innerHTML = list.length
      ? list.map(({ ev, km }) => cardHtml(ev, '', km === null ? '' : metaHtml('navigate', `${kmText(km)} по прямой`))).join('')
      : `<div class="empty"><p class="empty__title">Ничего не нашлось</p><p class="empty__text">Выберите другую дату или категорию</p></div>`;
    renderMarks(list);
  }

  // Метка и карточка подсвечиваются вместе.
  function highlight(id) {
    byId.forEach((mark, key) => mark.properties.set('active', key === id));
    document.querySelectorAll('[data-list] .card').forEach((card) => card.classList.toggle('card--active', card.dataset.event === id));
  }

  function fit() {
    const bounds = map && marks.getBounds();
    if (!bounds) return;
    map.setBounds(bounds, { checkZoomRange: true, zoomMargin: 50 }).then(() => {
      if (map.getZoom() > MAX_FIT_ZOOM) map.setZoom(MAX_FIT_ZOOM);
    });
  }

  function showMe() {
    if (!map) return;
    if (meMark) map.geoObjects.remove(meMark);
    meMark = me ? new ymaps.Placemark([me.lat, me.lng], { hintContent: 'Вы здесь' }, { preset: 'islands#geolocationIcon' }) : null;
    if (!meMark) return;
    map.geoObjects.add(meMark);
    map.setCenter([me.lat, me.lng], 13, { duration: 300 });
  }

  // С радиусом карта показывает всё, что в него вошло, а не центр на посетителе.
  function renderNearby() {
    render();
    if (radius) fit();
  }

  function toggleNear() {
    if (me) {
      me = null;
      radius = 0;
      showMe();
      return render();
    }
    if (!navigator.geolocation) {
      radius = 0;
      render();
      return toast('Браузер не определяет местоположение');
    }
    navigator.geolocation.getCurrentPosition((position) => {
      me = { lat: position.coords.latitude, lng: position.coords.longitude };
      showMe();
      renderNearby();
      toast('Сначала ближайшие к вам');
    }, () => {
      radius = 0;
      render();
      toast('Не удалось определить место');
    }, { timeout: 10000, maximumAge: 60000 });
  }

  function toggleFull(box, on = !box.classList.contains('map-layout__map--full')) {
    box.classList.toggle('map-layout__map--full', on);
    document.querySelector('[data-map-full-text]').textContent = on ? 'Свернуть карту' : 'Открыть карту в полный экран';
    if (map) map.container.fitToViewport();
  }

  function change(patch) {
    Object.assign(state, patch);
    F.toUrl(state);
    render();
  }

  function initMap() {
    map = new ymaps.Map('map-canvas', { center: CENTER, zoom: 12, controls: [] }, { yandexMapDisablePoiInteractivity: true });
    markerLayout = ymaps.templateLayoutFactory.createClass(
      '<span class="marker {% if properties.active %}marker--active{% endif %}" style="--marker-color:{{ properties.color }}">'
      + '<svg class="icon marker__icon" aria-hidden="true"><use href="#{{ properties.iconName }}"></use></svg></span>');
    marks = new ymaps.GeoObjectCollection();
    map.geoObjects.add(marks);
    render();
    fit();
    showMe();
  }

  function bindPage() {
    const page = document.querySelector('main');
    const box = document.querySelector('[data-map-box]');
    bindDialog(document.getElementById('map-filters'));
    page.addEventListener('click', (event) => {
      const when = event.target.closest('[data-f-when]');
      if (when) return change({ when: state.when === when.dataset.fWhen ? 'all' : when.dataset.fWhen });
      const cat = event.target.closest('[data-map-cat]');
      if (cat) {
        const id = cat.dataset.mapCat;
        if (!id) return change({ cats: [] });
        return change({ cats: state.cats.includes(id) ? state.cats.filter((item) => item !== id) : [...state.cats, id] });
      }
      const more = event.target.closest('[data-cats-more]');
      if (more) return F.toggleCats(more);
      if (event.target.closest('[data-near]')) return toggleNear();
      if (event.target.closest('[data-reset]')) {
        me = null;
        radius = 0;
        showMe();
        return change({ ...F.EMPTY, when: 'all' });
      }
      if (event.target.closest('[data-map-full]')) return toggleFull(box);
      const zoom = event.target.closest('[data-zoom]');
      if (zoom && map) map.setZoom(map.getZoom() + Number(zoom.dataset.zoom), { duration: 200, checkZoomRange: true });
    });
    // Радиус без места бесполезен: место спрашиваем, когда бегунок отпустили, а не на каждом шаге.
    page.addEventListener('change', (event) => {
      const price = event.target.closest('[data-map-price]');
      if (price) change({ price: price.checked ? price.dataset.mapPrice : 'any' });
      if (!event.target.matches('[data-map-radius]')) return;
      if (radius && !me) toggleNear();
      else if (radius) fit();
    });
    page.addEventListener('input', (event) => {
      if (event.target.matches('[data-map-radius]')) {
        const value = Number(event.target.value);
        radius = value > RADIUS_MAX ? 0 : value;
        paintRadius();
        if (me) render({ typing: true });
        return;
      }
      if (!event.target.matches('[data-f-q]')) return;
      Object.assign(state, { q: event.target.value.trim().slice(0, 80) });
      F.toUrl(state);
      render({ typing: true });
    });
    page.addEventListener('kp:select', (event) => {
      const name = event.target.dataset.name;
      if (name === 'dist') change({ dist: event.detail.value });
      if (name === 'date') change({ when: event.detail.value || 'all' });
    });
    document.querySelector('[data-list]').addEventListener('mouseover', (event) => {
      const card = event.target.closest('[data-event]');
      if (card && !card.classList.contains('card--active')) highlight(card.dataset.event);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && box.classList.contains('map-layout__map--full')) toggleFull(box, false);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindPage();
    render();
    reveal();
    // С главной «Рядом со мной» приходит с пометкой в адресе: место спрашиваем сразу.
    if (new URLSearchParams(location.search).get('near') === '1') toggleNear();
    if (!window.ymaps) {
      document.getElementById('map-canvas').innerHTML = '<div class="empty"><p class="empty__text">Карта не загрузилась. Проверьте интернет и обновите страницу</p></div>';
      return;
    }
    ymaps.ready(initMap);
  });
})(window.KP = window.KP || {});
