/**
 * Các UI helper & component cơ bản (toast, btn, modal, form, table, field, ...)
 */
import { $, dlg, esc, num, money, date } from '../utils/format.js';
import { formatMoneyInput, moneyDigits, moneyInputError, updateMoneyControl } from '../utils/money-input.js';

export function toast(msg, error = false) {
  const t = $('#toast');
  t.innerHTML = '<div class="toast ' + (error ? 'error' : '') + '">' + esc(msg) + '</div>';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.innerHTML = ''), 3800);
}

export const btn = (label, attrs = '', primary = false) =>
  '<button class="btn ' + (primary ? 'primary' : '') + '" ' + attrs + '>' + label + '</button>';

export const link = (label, href, primary = false) =>
  '<a class="btn ' + (primary ? 'primary' : '') + '" href="#' + href + '">' + label + '</a>';

export const field = (label, name, type = 'text', value = '', more = '') => {
  const monetary = type === 'money';
  const attrs = monetary
    ? more.replace(/\b(min|max)="([^"]*)"/g, 'data-money-$1="$2"').replace(/\bstep="[^"]*"/g, '')
    : more;
  return (
    '<label><span>' +
    label +
    '</span><input name="' +
    name +
    '" type="' +
    (monetary ? 'text" inputmode="numeric" data-money="vnd" autocomplete="off" spellcheck="false' : type) +
    '" value="' +
    esc(monetary ? formatMoneyInput(value) : value) +
    '" ' +
    (monetary ? 'style="text-align:right;font-variant-numeric:tabular-nums" ' : '') +
    attrs +
    '></label>'
  );
};

export const formData = f => {
  const data = Object.fromEntries(new FormData(f));
  for (const input of f.querySelectorAll('input[data-money]')) {
    if (!Object.hasOwn(data, input.name)) continue;
    const digits = moneyDigits(input.value);
    const error = moneyInputError(input, digits);
    if (error) {
      input.setCustomValidity(error);
      input.reportValidity();
      throw Error(error);
    }
    data[input.name] = digits;
  }
  return data;
};

export const action = (name, fn) => {
  const b = $('#' + name);
  if (b) {
    b.onclick = () =>
      Promise.resolve()
        .then(fn)
        .catch(e => toast(e.message, true));
  }
};

export function bindForm(id, fn) {
  const f = $('#' + id);
  if (!f) return;
  f.querySelectorAll('input[data-money]').forEach(updateMoneyControl);
  f.onsubmit = async e => {
    e.preventDefault();
    const buttons = Array.from(f.querySelectorAll('button[type=submit],button:not([type])'));
    const previous = buttons.map(b => b.disabled);
    if (f.dataset.submitting === '1') return;
    f.dataset.submitting = '1';
    buttons.forEach(b => (b.disabled = true));
    try {
      await fn(formData(f), f, e.submitter);
    } catch (e) {
      toast(e.message, true);
    } finally {
      f.dataset.submitting = '';
      buttons.forEach((b, i) => (b.disabled = previous[i]));
    }
  };
}

export function showModal(title, body) {
  dlg.innerHTML =
    '<div class="heading"><h2>' + title + '</h2><button class="btn sm" id="closeModal">×</button></div>' + body;
  if (!dlg.open) dlg.showModal();
  action('closeModal', () => dlg.close());
}

export function closeModal() {
  if (dlg.open) dlg.close();
}

export function submit(label = 'Lưu thông tin') {
  return '<div class="actions"><button class="btn primary" type="submit">' + label + '</button></div>';
}

export const bar = (l, a, b) => {
  const pct = b ? Math.min(100, Math.round((a * 100) / b)) : 0;
  return (
    '<div class="bar-row"><div class="bar-head"><span>' +
    esc(l) +
    '</span><b>' +
    num(a) +
    (b ? ' / ' + num(b) : '') +
    '</b></div><div class="progress"><span style="width:' +
    pct +
    '%"></span></div></div>'
  );
};

export { esc, num, money, date };
