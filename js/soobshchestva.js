/* Сообщества жителей: каталог карточек, «Вступить» ведёт в бота. */
(function (KP) {
  const { COMM } = KP.data;
  const { esc, icon, plural, BOT, reveal } = KP.ui;

  function cardHtml(item) {
    return `
      <article class="community">
        <div class="community__head">
          <span class="avatar avatar--size_l" style="--avatar-color:${item.c}">${esc(item.ini)}</span>
          <div>
            <h2 class="community__name">${esc(item.n)}</h2>
            <p class="community__kind">${esc(item.k)}</p>
          </div>
        </div>
        <p class="community__text">${esc(item.d)}</p>
        <div class="community__foot">
          <span>${item.m.toLocaleString('ru-RU')} ${plural(item.m, 'участник', 'участника', 'участников')}</span>
          <a class="button button--size_s button--outline" href="${BOT}" target="_blank" rel="noopener">${icon('send', 'icon--size_s')}Вступить</a>
        </div>
      </article>`;
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelector('[data-communities]').innerHTML = COMM.map(cardHtml).join('');
    reveal();
  });
})(window.KP = window.KP || {});
