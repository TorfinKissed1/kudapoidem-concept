/* Форма заявки на событие. На странице «Организаторам» она стоит в середине, на остальных лежит в окне
   #zayavka-dialog: его открывают ссылки на organizatoram.html#zayavka. Без скрипта ссылка ведёт на страницу. */
(function (KP) {
  const { CATS, DISTS } = KP.data;
  const AGES = ['0', '6', '12', '16', '18'];
  const { icon, openDialog, bindDialog, reduceMotion } = KP.ui;
  const FORM_LINK = 'a[href$="organizatoram.html#zayavka"]';

  function doneHtml(inDialog) {
    const back = inDialog
      ? '<button class="button button--ghost" type="button" data-close>Хорошо</button>'
      : '<a class="button button--ghost" href="afisha.html">Вернуться в афишу</a>';
    return `
      <div class="done">
        <span class="done__icon">${icon('check', 'icon--size_l')}</span>
        <p class="title title--size_h3">Заявка на проверке</p>
        <p class="done__text">Посмотрим её в течение 1-2 дней и напишем в указанный контакт, если что-то нужно уточнить.</p>
        <div class="done__actions">
          <a class="button button--ghost" href="moi-zayavki.html">Мои заявки</a>
          ${back}
        </div>
      </div>`;
  }

  function mount(card, inDialog) {
    const options = CATS.map((cat) => ({ value: cat.id, label: cat.n }));
    card.querySelector('[data-org-cat]').innerHTML = KP.select.html({ title: 'Категория', name: 'cat', value: CATS[0].id, options });
    const districts = [{ value: '', label: 'Не выбран' }, ...DISTS.map((name) => ({ value: name, label: name }))];
    card.querySelector('[data-org-dist]').innerHTML = KP.select.html({ title: 'Район', name: 'district', value: '', options: districts });
    const ages = AGES.map((age) => ({ value: age, label: `${age}+` }));
    card.querySelector('[data-org-age]').innerHTML = KP.select.html({ title: 'Возраст', name: 'age', value: '0', options: ages });
    KP.forms.bind(card.querySelector('[data-org-form]'), (data) => {
      // data пустая, когда сработала приманка для ботов: экран тот же, в список ничего не пишем.
      if (data) KP.myRequests.add({ kind: 'request', title: data.title, date: data.date, time: data.time, sent: Date.now() });
      card.innerHTML = doneHtml(inDialog);
      if (!inDialog) card.scrollIntoView({ block: 'center', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const card = document.querySelector('[data-org-card]');
    if (!card) return;
    const dialog = card.closest('dialog');
    const formHtml = card.innerHTML;
    mount(card, Boolean(dialog));
    if (!dialog) return;

    bindDialog(dialog);
    // Закрыли окно после отправки: в следующий раз открывается чистая форма.
    dialog.addEventListener('close', () => {
      if (card.querySelector('[data-org-form]')) return;
      card.innerHTML = formHtml;
      mount(card, true);
    });
    document.addEventListener('click', (event) => {
      const link = event.target.closest(FORM_LINK);
      // Ctrl, Cmd, Shift и средняя кнопка: человек хочет страницу в новой вкладке, не мешаем.
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      openDialog(dialog);
    });
  });
})(window.KP = window.KP || {});
