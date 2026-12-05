/* Формы заявки и сбора: проверка полей, маска телефона, приманка для ботов.
   Ошибка показывается только красной рамкой поля. В прототипе форма никуда не отправляется:
   после проверки показывается экран «отправлено», а в «Мои заявки» (KP.myRequests, localStorage) страница
   дописывает запись без контакта, описания и адреса. */
(function (KP) {
  const USERNAME = /^@[A-Za-z0-9_]{5,32}$/;
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /* Телефон: маска растёт вместе с цифрами, 8 в начале становится 7. Буква или @ снимают маску:
     в поле контакта можно написать ник в Telegram или почту. */
  function phoneDigits(value) {
    let digits = value.replace(/\D/g, '');
    if (!digits) return '';
    if (digits[0] === '8') digits = `7${digits.slice(1)}`;
    if (digits[0] !== '7') digits = `7${digits}`;
    return digits.slice(0, 11);
  }

  function formatPhone(digits) {
    if (!digits) return '';
    const body = digits.slice(1);
    let out = '+7';
    if (body.length) out += ` (${body.slice(0, 3)}`;
    if (body.length >= 3) out += ')';
    if (body.length > 3) out += ` ${body.slice(3, 6)}`;
    if (body.length > 6) out += `-${body.slice(6, 8)}`;
    if (body.length > 8) out += `-${body.slice(8, 10)}`;
    return out;
  }

  function isPhoneLike(value) {
    return !/[A-Za-zА-Яа-яЁё@]/.test(value);
  }

  function bindContactMask(input) {
    let previous = input.value;
    input.addEventListener('input', (event) => {
      const value = input.value;
      if (!isPhoneLike(value)) {
        previous = value;
        return;
      }
      let digits = phoneDigits(value);
      // Backspace по скобке, пробелу или тире: цифры не изменились, значит стираем последнюю цифру.
      if (event.inputType === 'deleteContentBackward' && digits === phoneDigits(previous) && value.length < previous.length) {
        digits = digits.slice(0, -1);
      }
      input.value = digits.length > 1 ? formatPhone(digits) : '';
      previous = input.value;
    });
  }

  function contactValid(value) {
    if (!value) return false;
    if (isPhoneLike(value)) return phoneDigits(value).length === 11;
    return USERNAME.test(value) || EMAIL.test(value);
  }

  function todayIso() {
    const date = KP.data.nsk(Date.now());
    return date.toISOString().slice(0, 10);
  }

  // Правила лежат на полях: required, data-kind="contact", min у даты. Возвращает первое неверное поле.
  function validate(form) {
    let first = null;
    form.querySelectorAll('[data-check]').forEach((input) => {
      if (input.disabled) return;
      const value = input.type === 'checkbox' ? input.checked : input.value.trim();
      let ok = input.type === 'checkbox' ? value : value !== '';
      if (ok && input.dataset.kind === 'contact') ok = contactValid(value);
      if (ok && input.type === 'date' && input.min) ok = value >= input.min;
      if (ok && input.type === 'number') ok = Number(value) >= Number(input.min || 0) && Number(value) <= Number(input.max || Infinity);
      const holder = input.closest('.field, .check');
      holder.classList.toggle(holder.classList.contains('check') ? 'check--error' : 'field--error', !ok);
      if (!ok && !first) first = input;
    });
    return first;
  }

  function bind(form, onDone) {
    bindContactMask(form.querySelector('[data-kind="contact"]'));
    form.querySelectorAll('input[type="date"]').forEach((input) => { input.min = todayIso(); });
    // Красная рамка снимается, как только поле поправили.
    form.addEventListener('input', (event) => {
      const holder = event.target.closest('.field--error, .check--error');
      if (holder) holder.classList.remove('field--error', 'check--error');
    });
    form.addEventListener('change', (event) => {
      const holder = event.target.closest('.check--error');
      if (holder && event.target.checked) holder.classList.remove('check--error');
      // «Бесплатно» выключает цену: она не обязательна, как в форме прототипа.
      const price = event.target.matches('[data-org-free]') && form.querySelector('[data-org-price]');
      if (price) {
        price.disabled = event.target.checked;
        price.closest('.field').classList.remove('field--error');
      }
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      // Приманку видят только боты: заполнена, значит молча показываем «отправлено» и ничего не делаем.
      if (form.querySelector('[name="website"]').value) return onDone(null);
      const wrong = validate(form);
      if (wrong) {
        wrong.focus({ preventScroll: true });
        wrong.scrollIntoView({ block: 'center', behavior: KP.ui.reduceMotion.matches ? 'auto' : 'smooth' });
        return;
      }
      onDone(Object.fromEntries(new FormData(form)));
    });
  }

  /* «Мои заявки»: что отправлено из этого браузера, от новых к старым. */
  const myRequests = {
    KEY: 'kp_my_requests_v1',
    MAX: 50,
    KINDS: ['request', 'gather'],
    list() {
      try {
        const list = JSON.parse(localStorage.getItem(this.KEY) || '[]');
        // Запись могли поправить руками в инструментах браузера: битая не должна ронять страницу.
        return Array.isArray(list)
          ? list.filter((item) => item && this.KINDS.includes(item.kind) && typeof item.title === 'string' && Number.isFinite(item.sent))
          : [];
      } catch {
        return [];
      }
    },
    write(list) {
      try {
        localStorage.setItem(this.KEY, JSON.stringify(list));
      } catch {
        // Приватный режим Safari без хранилища: экран «на проверке» покажется, просто записи в списке не будет.
      }
    },
    add(entry) { this.write([entry, ...this.list()].slice(0, this.MAX)); },
    clear() { this.write([]); },
  };

  KP.forms = { bind, formatPhone, phoneDigits };
  KP.myRequests = myRequests;
})(window.KP = window.KP || {});
