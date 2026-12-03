/* О проекте: цифры считаются по текущим данным афиши. */
(function (KP) {
  const { CATS, GATHER, COMM } = KP.data;
  const { upcoming, plural, reveal } = KP.ui;

  document.addEventListener('DOMContentLoaded', () => {
    const events = upcoming();
    const stats = [
      [events.length, plural(events.length, 'событие в афише', 'события в афише', 'событий в афише')],
      [events.filter((ev) => ev.free).length, 'бесплатных'],
      [CATS.length, 'категорий'],
      [new Set(events.map((ev) => ev.dist)).size, 'районов города'],
      [GATHER.length, plural(GATHER.length, 'сбор жителей', 'сбора жителей', 'сборов жителей')],
      [COMM.length, plural(COMM.length, 'сообщество', 'сообщества', 'сообществ')],
    ];
    document.querySelector('[data-stats]').innerHTML = stats.map(([value, label], index) => `
      <div class="stats__item" data-reveal="${index}">
        <p class="stats__value">${value}</p>
        <p class="stats__label">${label}</p>
      </div>`).join('');
    reveal();
  });
})(window.KP = window.KP || {});
