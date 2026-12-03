/* Страница события: одна на все события, текст подставляется по ?id= из адреса. */
(function (KP) {
  const { esc, findEvent, upcoming, category, eventImage, whenText, priceText, catTagHtml, cardHtml, plan, share, toast, reveal } = KP.ui;
  const SIMILAR = 8;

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
    setText('[data-ev-plan-text]', active ? 'В плане' : 'В мой план');
  }

  function fill(ev) {
    const cat = category(ev.cat);
    document.title = `${ev.t}: Куда пойдём?`;
    document.querySelector('[data-ev-image]').src = eventImage(ev);
    document.querySelector('[data-ev-tags]').innerHTML = catTagHtml(ev) + (ev.free ? '<span class="tag tag--accent">Бесплатно</span>' : '');
    setText('[data-ev-title]', ev.t);
    setText('[data-ev-when]', whenText(ev));
    setText('[data-ev-place]', ev.place);
    setText('[data-ev-price]', priceText(ev));
    setText('[data-ev-age]', `${ev.age}+`);
    setText('[data-ev-desc]', ev.desc || 'Описание появится позже.');
    setText('[data-ev-place-name]', ev.place);
    setText('[data-ev-addr]', [ev.addr, ev.dist].filter(Boolean).join(', '));
    document.querySelector('[data-ev-hashtags]').innerHTML = (ev.tags || []).map((tag) => `<span class="tag">#${esc(tag)}</span>`).join('');
    document.querySelector('[data-ev-2gis]').href = `https://2gis.ru/novosibirsk/search/${encodeURIComponent(`${ev.place}, ${ev.addr}`)}`;
    document.querySelector('[data-ev-yandex]').href = `https://yandex.ru/maps/?pt=${ev.lng},${ev.lat}&z=16&l=map`;
    document.querySelector('[data-ev-more]').href = `afisha.html?cat=${cat.id}`;
    if (ev.src) {
      const source = document.querySelector('[data-ev-source]');
      source.innerHTML = `Источник: <a href="${esc(ev.src)}" target="_blank" rel="noopener">пост НГС Афиши в Telegram</a>`;
      source.hidden = false;
    }
    document.querySelector('[data-similar]').innerHTML = similar(ev).map((item) => cardHtml(item)).join('');
    syncPlanButton(ev);
  }

  function initMap(ev) {
    if (!window.L || !Number.isFinite(ev.lat)) return;
    // Прокрутка страницы колесом не должна приближать маленькую карту под курсором.
    const map = L.map('event-map', { scrollWheelZoom: false, attributionControl: true }).setView([ev.lat, ev.lng], 15);
    KP.ui.tiles(map);
    const cat = category(ev.cat);
    L.marker([ev.lat, ev.lng], {
      icon: L.divIcon({
        className: '',
        html: `<span class="marker marker--active" style="--marker-color:${cat.color}">${KP.ui.icon(cat.icon)}</span>`,
        iconSize: [36, 36],
        iconAnchor: [18, 43],
      }),
    }).addTo(map);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const id = new URLSearchParams(location.search).get('id') || '';
    const ev = findEvent(id);
    if (!ev) {
      document.querySelector('[data-event-page]').hidden = true;
      document.querySelector('[data-event-missing]').hidden = false;
      return;
    }
    fill(ev);
    initMap(ev);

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
