/* Собираемся: сборы жителей с кнопкой «Иду» и форма нового сбора. */
(function (KP) {
  const { GATHER } = KP.data;
  const { gatherHtml, whenRange, icon, bindDialog, reveal } = KP.ui;
  const WHEN = [
    { value: 'all', label: 'Все' },
    { value: 'today', label: 'Сегодня' },
    { value: 'tomorrow', label: 'Завтра' },
    { value: 'weekend', label: 'На выходных' },
  ];
  let when = 'all';

  function render() {
    document.querySelector('[data-gather-when]').innerHTML = WHEN.map((item) => `
      <button class="chips__item ${item.value === when ? 'chips__item--active' : ''}" type="button" data-when-value="${item.value}"
        aria-pressed="${item.value === when}">${item.label}</button>`).join('');
    const now = Date.now();
    const range = whenRange(when);
    const list = GATHER.filter((gather) => gather.when > now && (!range || (gather.when >= range[0] && gather.when < range[1])))
      .sort((a, b) => a.when - b.when);
    document.querySelector('[data-gathers]').innerHTML = list.length
      ? list.map(gatherHtml).join('')
      : `<div class="empty"><p class="empty__title">Пока никто не собирается</p>
          <p class="empty__text">Создайте сбор сами: в городе точно найдутся попутчики</p></div>`;
  }

  function showDone(body) {
    body.innerHTML = `
      <div class="done">
        <span class="done__icon">${icon('check', 'icon--size_l')}</span>
        <p class="title title--size_h3">Сбор на проверке</p>
        <p class="done__text">Посмотрим его и опубликуем на сайте и в боте. Участники напишут вам в указанный контакт.</p>
        <button class="button button--ghost" type="button" data-close>Хорошо</button>
      </div>`;
  }

  document.addEventListener('DOMContentLoaded', () => {
    render();
    document.querySelector('[data-gather-when]').addEventListener('click', (event) => {
      const chip = event.target.closest('[data-when-value]');
      if (!chip) return;
      when = chip.dataset.whenValue;
      render();
    });
    const dialog = bindDialog(document.getElementById('gather-form-dialog'));
    const body = dialog.querySelector('[data-gather-body]');
    const formHtml = body.innerHTML;
    const mount = () => KP.forms.bind(body.querySelector('[data-gather-form]'), () => showDone(body));
    mount();
    // Закрыли окно после отправки: в следующий раз открывается чистая форма.
    dialog.addEventListener('close', () => {
      if (body.querySelector('[data-gather-form]')) return;
      body.innerHTML = formHtml;
      mount();
    });
    reveal();
  });
})(window.KP = window.KP || {});
