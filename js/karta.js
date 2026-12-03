/* Карта событий на Leaflet. Метки красятся цветом категории, список рядом повторяет фильтры карты.
   «Рядом со мной» спрашивает место у браузера и сортирует список по расстоянию по прямой. */
(function (KP) {
  const { CATS } = KP.data;
  const { esc, icon, cardHtml, category, eventImage, whenText, priceText, toast, reveal } = KP.ui;
  const F = KP.filters;
  const CENTER = [55.03, 82.92];
  const EARTH_KM = 6371;

  const state = F.fromUrl();
  let map = null;
  let layer = null;
  let me = null;
  const markers = new Map();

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

  function markerIcon(ev, active = false) {
    const cat = category(ev.cat);
    return L.divIcon({
      className: '',
      html: `<span class="marker ${active ? 'marker--active' : ''}" style="--marker-color:${cat.color}">${icon(cat.icon)}</span>`,
      iconSize: [36, 36],
      // Острый угол метки после поворота на 45 градусов смотрит вниз из центра: 18 + 18·√2 ≈ 43.
      iconAnchor: [18, 43],
      popupAnchor: [0, -44],
    });
  }

  function popupHtml(ev) {
    return `
      <img class="map-popup__image" src="${eventImage(ev)}" alt="" width="1200" height="800">
      <div class="map-popup__body">
        <p class="map-popup__title">${esc(ev.t)}</p>
        <p class="map-popup__meta">${esc(whenText(ev))} · ${esc(ev.place)}</p>
        <p class="map-popup__meta">${esc(priceText(ev))}</p>
        <a class="map-popup__link" href="sobytie.html?id=${encodeURIComponent(ev.id)}">Подробнее</a>
      </div>`;
  }

  function catChipsHtml() {
    const all = `<button class="chips__item ${state.cats.length ? '' : 'chips__item--active'}" type="button" data-map-cat="">Все</button>`;
    return all + CATS.map((cat) => {
      const active = state.cats.includes(cat.id);
      return `<button class="chips__item ${active ? 'chips__item--active' : ''}" type="button" data-map-cat="${cat.id}" aria-pressed="${active}">
        <span class="check__dot" style="--tag-color:${cat.c}"></span>${esc(cat.n)}</button>`;
    }).join('');
  }

  function render() {
    document.querySelector('[data-when]').innerHTML = F.whenChipsHtml(state);
    document.querySelector('[data-map-cats]').innerHTML = catChipsHtml();
    let list = F.apply(state).filter((ev) => Number.isFinite(ev.lat) && Number.isFinite(ev.lng));
    if (me) list = list.map((ev) => ({ ev, km: distanceKm(me, ev) })).sort((a, b) => a.km - b.km).map(({ ev, km }) => Object.assign(Object.create(ev), { km }));

    layer.clearLayers();
    markers.clear();
    list.forEach((ev) => {
      const marker = L.marker([ev.lat, ev.lng], { icon: markerIcon(ev), title: ev.t })
        .bindPopup(popupHtml(ev), { className: 'map-popup', closeButton: true, maxWidth: 260 });
      marker.on('click', () => highlight(ev.id, true));
      layer.addLayer(marker);
      markers.set(ev.id, { marker, ev });
    });

    document.querySelector('[data-list]').innerHTML = list.length
      ? list.map((ev) => {
        const html = cardHtml(ev, 'card--row');
        return ev.km === undefined ? html : html.replace('</h3>', `</h3><p class="card__meta">${icon('navigate', 'icon--size_s')}<span>${kmText(ev.km)} по прямой</span></p>`);
      }).join('')
      : `<div class="empty"><p class="empty__title">Здесь пусто</p><p class="empty__text">На эту дату в выбранных категориях событий нет</p></div>`;
  }

  // Метка и строка списка подсвечиваются вместе; по нажатию на метку строка прокручивается в видимую часть списка.
  function highlight(id, scroll = false) {
    markers.forEach(({ marker, ev }, key) => marker.setIcon(markerIcon(ev, key === id)));
    document.querySelectorAll('[data-list] .card').forEach((card) => card.classList.toggle('card--active', card.dataset.event === id));
    if (!scroll) return;
    const card = document.querySelector(`[data-list] [data-event="${CSS.escape(id)}"]`);
    const list = document.querySelector('[data-list]');
    if (card && getComputedStyle(list).overflowY === 'auto') list.scrollTo({ top: card.offsetTop - list.offsetTop, behavior: 'smooth' });
  }

  function locate(button) {
    if (!navigator.geolocation) return toast('Браузер не умеет определять место');
    button.disabled = true;
    navigator.geolocation.getCurrentPosition((position) => {
      button.disabled = false;
      me = { lat: position.coords.latitude, lng: position.coords.longitude };
      L.circleMarker([me.lat, me.lng], { radius: 8, color: '#fbfaf7', weight: 3, fillColor: '#1f3a5f', fillOpacity: 1 }).addTo(map);
      map.setView([me.lat, me.lng], 13);
      render();
      toast('Список отсортирован по расстоянию');
    }, () => {
      button.disabled = false;
      toast('Не удалось определить место');
    }, { timeout: 10000, maximumAge: 60000 });
  }

  function change(patch) {
    Object.assign(state, patch);
    F.toUrl(state);
    render();
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!window.L) {
      document.getElementById('map-canvas').innerHTML = '<div class="empty"><p class="empty__text">Карта не загрузилась. Проверьте интернет и обновите страницу</p></div>';
      return;
    }
    map = L.map('map-canvas', { zoomControl: true, scrollWheelZoom: true }).setView(CENTER, 12);
    KP.ui.tiles(map);
    layer = L.layerGroup().addTo(map);
    render();
    if (markers.size) map.fitBounds(L.featureGroup([...markers.values()].map(({ marker }) => marker)).getBounds(), { padding: [40, 40], maxZoom: 14 });

    document.querySelector('main').addEventListener('click', (event) => {
      const when = event.target.closest('[data-f-when]');
      if (when) return change({ when: when.dataset.fWhen });
      const cat = event.target.closest('[data-map-cat]');
      if (cat) {
        const id = cat.dataset.mapCat;
        if (!id) return change({ cats: [] });
        return change({ cats: state.cats.includes(id) ? state.cats.filter((item) => item !== id) : [...state.cats, id] });
      }
      const near = event.target.closest('[data-near]');
      if (near) locate(near);
    });
    document.querySelector('[data-list]').addEventListener('mouseover', (event) => {
      const card = event.target.closest('[data-event]');
      if (card && !card.classList.contains('card--active')) highlight(card.dataset.event);
    });
    reveal();
  });
})(window.KP = window.KP || {});
