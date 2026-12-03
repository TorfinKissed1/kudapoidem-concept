/* Организаторам: форма заявки на событие. */
(function (KP) {
  const { CATS } = KP.data;
  const { icon, reveal } = KP.ui;

  function showDone(card) {
    card.innerHTML = `
      <div class="done">
        <span class="done__icon">${icon('check', 'icon--size_l')}</span>
        <p class="title title--size_h3">Заявка на проверке</p>
        <p class="done__text">Посмотрим её в течение 1-2 дней и напишем в указанный контакт, если что-то нужно уточнить.</p>
        <a class="button button--ghost" href="afisha.html">Вернуться в афишу</a>
      </div>`;
    card.scrollIntoView({ block: 'center', behavior: KP.ui.reduceMotion.matches ? 'auto' : 'smooth' });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const options = CATS.map((cat) => ({ value: cat.id, label: cat.n }));
    document.querySelector('[data-org-cat]').innerHTML = KP.select.html({ title: 'Категория', name: 'cat', value: CATS[0].id, options });
    const card = document.querySelector('[data-org-card]');
    KP.forms.bind(card.querySelector('[data-org-form]'), () => showDone(card));
    reveal();
  });
})(window.KP = window.KP || {});
