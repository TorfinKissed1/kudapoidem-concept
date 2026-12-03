/* Главная: категории, подбор «Куда отправимся?», ленты «Сегодня» и «На выходных», сборы жителей. */
(function (KP) {
  const { CATS, GATHER } = KP.data;
  const { esc, icon, upcoming, whenRange, cardHtml, gatherHtml, reveal } = KP.ui;
  const F = KP.filters;
  const RAIL_SIZE = 8;
  // Столько категорий помещается в плашку на узком экране компьютера, остальные уходят в список «Ещё».
  const CATS_SHOWN = 6;
  const MIN_TODAY = 4;

  function inRange(ev, [from, to]) {
    return ev.e > from && ev.s < to;
  }

  function renderCats() {
    const root = document.querySelector('[data-cats]');
    const items = CATS.map((cat, index) => `
      <a class="cats__item ${index < CATS_SHOWN ? '' : 'cats__item--extra'}" href="afisha.html?cat=${cat.id}" style="--cat-color:${cat.c}">
        ${icon(cat.icon, 'cats__icon')}<span>${esc(cat.n)}</span>
      </a>`).join('');
    const rest = CATS.slice(CATS_SHOWN).map((cat) => ({ value: cat.id, label: cat.n }));
    const more = KP.select.html({ title: 'Категории', name: 'cat', value: '', options: [{ value: '', label: 'Ещё' }, ...rest], iconName: 'dots' });
    root.innerHTML = `${items}<div class="cats__more">${more}</div>`;
    root.addEventListener('kp:select', (event) => {
      if (event.detail.value) location.href = `afisha.html?cat=${encodeURIComponent(event.detail.value)}`;
    });
  }

  // Подбор копит выбор на главной и открывает афишу с теми же параметрами в адресе.
  function initFinder() {
    const form = document.querySelector('[data-finder]');
    const input = form.querySelector('[data-finder-q]');
    const initial = { ...F.EMPTY, when: 'today' };
    const state = { ...initial };
    const render = () => {
      form.querySelectorAll('[data-finder-when]').forEach((chip) => {
        const active = chip.dataset.finderWhen === state.when;
        chip.classList.toggle('chips__item--active', active);
        chip.setAttribute('aria-pressed', active);
      });
      form.querySelector('[data-finder-date]').innerHTML = F.dateSelectHtml(state);
      form.querySelector('[data-finder-time]').innerHTML = F.timeSelectHtml(state);
    };
    form.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-finder-when]');
      if (chip) {
        state.when = state.when === chip.dataset.finderWhen ? 'all' : chip.dataset.finderWhen;
        return render();
      }
      if (event.target.closest('[data-finder-reset]')) {
        Object.assign(state, initial);
        input.value = '';
        render();
      }
    });
    form.addEventListener('kp:select', (event) => {
      if (event.target.dataset.name === 'date') state.when = event.detail.value || 'all';
      if (event.target.dataset.name === 'time') state.time = event.detail.value;
      render();
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      state.q = input.value.trim().slice(0, 80);
      const search = F.query(state);
      location.href = search ? `afisha.html?${search}` : 'afisha.html';
    });
    render();
  }

  // Долгие выставки идут каждый день: в ленте они уходят в конец, чтобы не закрывать разовые события.
  function pick(when) {
    const range = whenRange(when);
    return upcoming().filter((ev) => inRange(ev, range)).sort((a, b) => Number(!!a.long) - Number(!!b.long));
  }

  function renderRail(name, list) {
    document.querySelector(`[data-rail="${name}"]`).innerHTML = list.slice(0, RAIL_SIZE).map((ev) => cardHtml(ev)).join('');
  }

  // Поздним вечером разовые события дня уже закончились: лента показывает и завтрашние, заголовок говорит об этом.
  function renderToday() {
    const today = pick('today');
    if (today.filter((ev) => !ev.long).length >= MIN_TODAY) return renderRail('today', today);
    const ids = new Set(today.map((ev) => ev.id));
    const tomorrow = pick('tomorrow').filter((ev) => !ev.long && !ids.has(ev.id));
    renderRail('today', [...today.filter((ev) => !ev.long), ...tomorrow, ...today.filter((ev) => ev.long)]);
    document.querySelector('[data-today-title]').textContent = 'Сегодня и завтра';
  }

  function renderGathers() {
    const now = Date.now();
    const list = GATHER.filter((gather) => gather.when > now).sort((a, b) => a.when - b.when).slice(0, 3);
    document.querySelector('[data-gathers]').innerHTML = list.map(gatherHtml).join('');
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderCats();
    initFinder();
    renderToday();
    renderRail('weekend', pick('weekend'));
    renderGathers();
    reveal();
  });
})(window.KP = window.KP || {});
