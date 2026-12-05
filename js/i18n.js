/* Язык шаблона. Выбор: ?lang=код в адресе, иначе сохранённый в localStorage, иначе русский. Для другого языка
   подключается словарь i18n/<код>.js (собран из перевода темы сайта), и русские строки страницы подменяются
   по нему: целиком, по шаблону с подстановкой («Осталось %d места») и по частям через запятую. Чего в словаре
   нет (события, сборы, сообщества, даты), остаётся по-русски. Стоит в <head>: подмена идёт по мере разбора
   страницы, без мигания русского текста. */
(function (KP) {
  const NAMES = {
    ru: 'Русский', en: 'English', de: 'Deutsch', uk: 'Українська', be: 'Беларуская', kk: 'Қазақша', zh: '中文',
    uz: 'Oʻzbekcha', ky: 'Кыргызча', tg: 'Тоҷикӣ', tk: 'Türkmençe', az: 'Azərbaycanca', hy: 'Հայերեն', ka: 'ქართული',
    ro: 'Română', lt: 'Lietuvių', lv: 'Latviešu', et: 'Eesti',
  };
  const KEY = 'kp_lang';
  const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  const SKIP = 'script, style, [data-no-translate]';
  const CYRILLIC = /[А-Яа-яЁё]/;

  // Приватный режим Safari бывает без хранилища: тогда язык живёт только в адресе.
  function saved() {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  }

  const asked = new URLSearchParams(location.search).get('lang');
  const code = [asked, saved()].find((value) => value && Object.hasOwn(NAMES, value)) || 'ru';
  if (code === asked) {
    try {
      localStorage.setItem(KEY, code);
    } catch {
      // без хранилища выбор не запомнится
    }
  }
  KP.lang = { code, NAMES };
  document.documentElement.lang = code;
  if (code === 'ru') return;

  // Словарь грузится до разбора страницы; версия та же, что у этого скрипта, иначе кеш отдал бы старый словарь.
  const version = new URL(document.currentScript.src).search;
  document.write(`<script src="i18n/${code}.js${version}"><\/script>`);

  let exact = null;
  let formats = [];

  function prepare() {
    if (!KP.dict) return false;
    exact = KP.dict.exact;
    formats = KP.dict.formats.map(([source, target]) => {
      const pattern = source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%s/g, '(.+?)').replace(/%d/g, '(\\d+)');
      return [new RegExp(`^${pattern}$`), target];
    });
    return true;
  }

  function lookup(key) {
    if (Object.hasOwn(exact, key)) return exact[key];
    for (const [pattern, target] of formats) {
      const match = pattern.exec(key);
      if (!match) continue;
      let index = 0;
      return target.replace(/%[sd]/g, () => match[++index]);
    }
    return null;
  }

  function translate(text) {
    const key = text.trim().replace(/\s+/g, ' ');
    if (!key || !CYRILLIC.test(key)) return null;
    let hit = lookup(key);
    if (hit === null && key.includes(', ')) {
      const parts = key.split(', ');
      const done = parts.map((part) => lookup(part));
      if (done.some((part) => part !== null)) hit = done.map((part, index) => part ?? parts[index]).join(', ');
    }
    return hit === null ? null : text.match(/^\s*/)[0] + hit + text.match(/\s*$/)[0];
  }

  // Запись того же значения тоже будит наблюдателя: пишем только настоящую замену, иначе цикл.
  function swapText(node) {
    if (!node.parentElement || node.parentElement.closest(SKIP)) return;
    const next = translate(node.data);
    if (next !== null && next !== node.data) node.data = next;
  }

  function swapAttrs(element) {
    ATTRS.forEach((name) => {
      const value = element.getAttribute(name);
      const next = value ? translate(value) : null;
      if (next !== null && next !== value) element.setAttribute(name, next);
    });
  }

  function apply(node) {
    if (node.nodeType === Node.TEXT_NODE) return swapText(node);
    if (node.nodeType !== Node.ELEMENT_NODE || node.closest(SKIP)) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) swapText(walker.currentNode);
    swapAttrs(node);
    node.querySelectorAll('[placeholder], [aria-label], [title], [alt]').forEach(swapAttrs);
  }

  function start() {
    if (!prepare()) return;
    apply(document.documentElement);
    new MutationObserver((records) => {
      records.forEach((record) => {
        if (record.type === 'characterData') swapText(record.target);
        else record.addedNodes.forEach(apply);
      });
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  }

  // Словарь вставлен следующим скриптом: к этому событию он уже выполнен, а скрипты страниц ещё ничего не нарисовали.
  document.addEventListener('DOMContentLoaded', start);
})(window.KP = window.KP || {});
