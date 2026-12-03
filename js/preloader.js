/* Прелоадер: держит экран, пока догружаются шрифты и картинки, чтобы страница не дёргалась
   на глазах. Уходит, когда готовы шрифты и сработала загрузка страницы, но не раньше MIN_SHOW (иначе на
   быстром интернете он мелькает вспышкой) и не позже CAP: на слабом телефоне с медленным интернетом
   показываем, что есть. Когда ушёл, на <html> ставится is-ready (по нему стили прячут прелоадер) и
   приходит событие kp:ready.
   Подключается в <head> без defer и раньше стилей: скрипт после стилей ждёт их загрузки, и отсчёт CAP
   начинался бы только тогда (медленный Google Fonts держал экран дольше потолка). Прелоадер при этом
   прячется классом на <html>, а не на себе: к срабатыванию CAP его разметка может быть ещё не разобрана. */
(function () {
  const MIN_SHOW = 800;
  const CAP = 3000;
  const root = document.documentElement;
  let done = false;

  function finish() {
    if (done) return;
    done = true;
    root.classList.add('is-ready');
    document.dispatchEvent(new CustomEvent('kp:ready'));
  }

  const loaded = new Promise((resolve) => {
    if (document.readyState === 'complete') resolve();
    else window.addEventListener('load', resolve, { once: true });
  });
  // fonts.ready берём после загрузки страницы: до разбора стилей шрифты ещё не начали грузиться,
  // и взятое заранее обещание выполнилось бы сразу.
  const fontsReady = loaded.then(() => (document.fonts ? document.fonts.ready : null));
  const shownEnough = new Promise((resolve) => { setTimeout(resolve, MIN_SHOW); });
  Promise.all([fontsReady, shownEnough]).then(finish, finish);
  setTimeout(finish, CAP);
  // Страница вернулась из кеша «назад»: всё уже загружено, прелоадер не нужен.
  window.addEventListener('pageshow', (event) => { if (event.persisted) finish(); });
})();
