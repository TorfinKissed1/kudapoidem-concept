/* Плавающий столбик связи справа внизу. В начале страницы свёрнут в кнопку «Связь», после прокрутки ниже
   SCROLLED раскрыт сам и показывает «Наверх». При открытом окне и сообщении его прячет CSS (chrome.css). */
(function (KP) {
  const SCROLLED = 400;
  // Кнопки карты стоят в том же правом нижнем углу: столбик поверх них не дал бы ими пользоваться.
  const AVOID = '.map-controls, .map-full';
  // Состояние одно на столбик: свёрнут, раскрыт нажатием, раскрыт прокруткой.
  const STATES = { collapsed: '', open: 'float-contacts--open', scrolled: 'float-contacts--scrolled' };

  function overlaps(a, b) {
    return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  }

  function init() {
    const root = document.querySelector('[data-float-contacts]');
    if (!root) return;
    const toggle = root.querySelector('[data-float-toggle]');
    const reduceMotion = KP.ui ? KP.ui.reduceMotion : matchMedia('(prefers-reduced-motion: reduce)');
    let state = null;
    let away = null;

    const setState = (next) => {
      if (next === state) return;
      if (state && STATES[state]) root.classList.remove(STATES[state]);
      if (STATES[next]) root.classList.add(STATES[next]);
      state = next;
      if (toggle) toggle.setAttribute('aria-expanded', String(next === 'open'));
    };

    // Прокрутка шлёт событие на каждый кадр: в DOM пишем только смену.
    const sync = () => {
      if (window.scrollY > SCROLLED) setState('scrolled');
      else if (state !== 'open') setState('collapsed');
      const box = root.getBoundingClientRect();
      const nextAway = [...document.querySelectorAll(AVOID)].some((node) => node.getClientRects().length && overlaps(box, node.getBoundingClientRect()));
      if (nextAway !== away) root.classList.toggle('float-contacts--away', (away = nextAway));
    };

    // На Android ссылка MAX идёт через intent://: обычную https-ссылку приложению отдаёт только Chrome, Яндекс Браузер
    // и встроенные браузеры открывают страницу max.ru с предложением установить приложение. Без приложения
    // intent:// ведёт на ту же страницу. Новая вкладка под intent:// осталась бы пустой.
    if (/Android/i.test(navigator.userAgent)) {
      root.querySelectorAll('[data-android-href]').forEach((link) => {
        link.href = link.dataset.androidHref;
        link.removeAttribute('target');
      });
    }

    root.hidden = false;
    sync();
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);

    if (toggle) {
      toggle.addEventListener('click', () => setState(state === 'open' ? 'collapsed' : 'open'));
      root.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || state !== 'open') return;
        setState('collapsed');
        toggle.focus();
      });
    }

    root.querySelector('[data-to-top]').addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})(window.KP = window.KP || {});
