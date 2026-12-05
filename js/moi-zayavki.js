/* «Мои заявки»: список из KP.myRequests (forms.js, localStorage), от новых к старым. Статусов нет: у записи
   только то, что посетитель сам отправил из этого браузера. */
(function (KP) {
  const { esc, toast } = KP.ui;
  const KINDS = { request: 'Событие', gather: 'Сбор' };
  const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
  const TIME = /^(\d{2}):(\d{2})$/;

  // Дата и время события записаны временем Новосибирска без пояса: показываем их как есть, через UTC.
  function eventWhen(entry) {
    const day = DATE.exec(entry.date || '');
    if (!day) return '';
    const time = TIME.exec(entry.time || '');
    const options = { timeZone: 'UTC', day: 'numeric', month: 'long' };
    if (time) Object.assign(options, { hour: '2-digit', minute: '2-digit' });
    const stamp = Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3]), time ? Number(time[1]) : 0, time ? Number(time[2]) : 0);
    return new Intl.DateTimeFormat('ru', options).format(stamp);
  }

  function itemHtml(entry) {
    const when = eventWhen(entry);
    const sent = new Intl.DateTimeFormat('ru', { timeZone: 'Asia/Novosibirsk', day: 'numeric', month: 'long' }).format(entry.sent);
    return `<li class="mine__item">
      <span class="tag mine__kind mine__kind--${entry.kind}">${KINDS[entry.kind]}</span>
      <p class="mine__title">${esc(entry.title)}</p>
      ${when ? `<p class="mine__when">${esc(when)}</p>` : ''}
      <p class="mine__sent">Отправлено ${esc(sent)}</p>
    </li>`;
  }

  function render(root) {
    const entries = KP.myRequests.list();
    root.querySelector('[data-mine-list]').innerHTML = entries.map(itemHtml).join('');
    root.querySelector('[data-mine-full]').hidden = !entries.length;
    root.querySelector('[data-mine-empty]').hidden = entries.length > 0;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const root = document.querySelector('[data-mine]');
    render(root);
    root.querySelector('[data-mine-clear]').addEventListener('click', () => {
      KP.myRequests.clear();
      render(root);
      // Кнопка исчезла вместе со списком: фокус клавиатуры переходит на пустой экран, а не теряется.
      root.querySelector('[data-mine-empty]').focus();
      toast('Список очищен');
    });
    // Вернулись кнопкой «Назад» из кеша после отправки заявки на другой странице: список мог вырасти.
    window.addEventListener('pageshow', (event) => { if (event.persisted) render(root); });
  });
})(window.KP = window.KP || {});
