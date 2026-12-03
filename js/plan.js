/* Мой план: отмеченные события по дням. Хранится в sessionStorage этой вкладки. */
(function (KP) {
  const { esc, plan, findEvent, cardHtml, dayName, dayOffset, fmtTime, whenText, plural, share, toast, reveal } = KP.ui;

  function events() {
    const now = Date.now();
    return plan.ids().map(findEvent).filter((ev) => ev && ev.e > now).sort((a, b) => a.s - b.s);
  }

  // Долгая выставка, которая уже идёт, попадает в «Сегодня»: сходить на неё можно в любой день.
  function dayKey(ev) {
    return Math.max(0, dayOffset(ev.s));
  }

  function render() {
    const list = events();
    const root = document.querySelector('[data-plan]');
    document.querySelector('[data-plan-actions]').hidden = !list.length;
    document.querySelector('[data-plan-summary]').textContent = list.length
      ? `${list.length} ${plural(list.length, 'событие', 'события', 'событий')} в плане`
      : 'События, которые вы отметили сердечком';
    if (!list.length) {
      root.innerHTML = `
        <div class="empty">
          <p class="empty__title">План пока пуст</p>
          <p class="empty__text">Нажмите на сердечко у события в афише или на карте, и оно появится здесь</p>
          <a class="button" href="afisha.html">Открыть афишу</a>
        </div>`;
      return;
    }
    const days = new Map();
    list.forEach((ev) => {
      const key = dayKey(ev);
      if (!days.has(key)) days.set(key, []);
      days.get(key).push(ev);
    });
    root.innerHTML = [...days.entries()].map(([key, items]) => `
      <section class="plan-day">
        <h2 class="plan-day__title">${esc(key === 0 ? 'Сегодня' : dayName(items[0].s))}</h2>
        <div class="plan-list">${items.map((ev) => cardHtml(ev, 'card--row')).join('')}</div>
      </section>`).join('');
  }

  function planText(list) {
    return ['Мой план на «Куда пойдём?»:', ...list.map((ev) => `${ev.long ? whenText(ev) : `${dayName(ev.s)}, ${fmtTime(ev.s)}`}: ${ev.t}, ${ev.place}`)].join('\n');
  }

  document.addEventListener('DOMContentLoaded', () => {
    render();
    // Сердечко на карточке снимает событие из плана: список перерисовывается без него.
    document.addEventListener('kp:plan', render);
    document.querySelector('[data-plan-share]').addEventListener('click', () => {
      const list = events();
      const url = new URL('afisha.html', location.href).href;
      share({ title: 'Мой план', text: planText(list), url });
    });
    document.querySelector('[data-plan-clear]').addEventListener('click', () => {
      plan.clear();
      toast('План очищен');
    });
    reveal();
  });
})(window.KP = window.KP || {});
