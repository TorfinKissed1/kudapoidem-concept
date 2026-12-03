/* Главная: категории, ленты «Сегодня» и «На выходных», сборы жителей. */
(function (KP) {
  const { CATS, GATHER } = KP.data;
  const { esc, icon, upcoming, whenRange, cardHtml, gatherHtml, reveal } = KP.ui;
  const RAIL_SIZE = 8;
  const MIN_TODAY = 4;

  function inRange(ev, [from, to]) {
    return ev.e > from && ev.s < to;
  }

  function renderCats() {
    document.querySelector('[data-cats]').innerHTML = CATS.map((cat) => `
      <a class="cats__item" href="afisha.html?cat=${cat.id}" style="--cat-color:${cat.c}">
        ${icon(cat.icon, 'cats__icon')}<span>${esc(cat.n)}</span>
      </a>`).join('');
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
    renderToday();
    renderRail('weekend', pick('weekend'));
    renderGathers();
    reveal();
  });
})(window.KP = window.KP || {});
