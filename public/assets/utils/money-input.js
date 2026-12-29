/**
 * Xử lý ô nhập tiền VNĐ (định dạng dấu chấm khi gõ, validate, giữ vị trí con trỏ)
 */

export function moneyDigits(value) {
  const cleaned = String(value ?? '').trim().replace(/\s*(?:VNĐ|VND|đ|₫)$/i, '');
  if (!/^[0-9.\s]*$/.test(cleaned)) return null;
  return cleaned.replace(/[.\s]/g, '').replace(/^0+(?=\d)/, '');
}

export function formatMoneyInput(value) {
  const digits = moneyDigits(value);
  return digits === null ? String(value ?? '') : digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function moneyNumber(value) {
  const digits = moneyDigits(value);
  return digits === null || !Number.isSafeInteger(Number(digits)) ? NaN : Number(digits);
}

export function moneyInputError(input, digits) {
  if (digits === null) return 'Chỉ nhập số tiền nguyên VNĐ và dấu chấm phân cách.';
  if (digits === '') return input.required ? 'Vui lòng nhập số tiền.' : '';
  const n = Number(digits);
  if (!Number.isSafeInteger(n) || n < 0) return 'Số tiền không hợp lệ.';
  const min = input.dataset.moneyMin;
  const max = input.dataset.moneyMax;
  if (min !== undefined && n < Number(min))
    return 'Số tiền tối thiểu: ' + formatMoneyInput(min) + ' đ.';
  if (max !== undefined && n > Number(max))
    return 'Số tiền tối đa: ' + formatMoneyInput(max) + ' đ.';
  return '';
}

export function updateMoneyControl(input) {
  const old = input.value;
  const digits = moneyDigits(old);
  const error = moneyInputError(input, digits);
  input.setCustomValidity(error);
  if (digits === null) return;
  const formatted = formatMoneyInput(old);
  if (formatted === old) return;
  const before = old.slice(0, input.selectionStart ?? old.length).replace(/[^0-9]/g, '').length;
  input.value = formatted;
  let pos = 0, seen = 0;
  while (pos < formatted.length && seen < before) {
    if (/\d/.test(formatted[pos])) seen++;
    pos++;
  }
  if (before >= digits.length) pos = formatted.length;
  try { input.setSelectionRange(pos, pos); } catch {}
}

export function setMoneyValue(input, value) {
  input.value = formatMoneyInput(value);
  updateMoneyControl(input);
}

export function initMoneyInputListeners() {
  document.addEventListener('input', e => {
    if (e.target.matches?.('input[data-money]')) updateMoneyControl(e.target);
  }, true);

  document.addEventListener('beforeinput', e => {
    const input = e.target;
    if (!input.matches?.('input[data-money]') || !e.cancelable || input.selectionStart !== input.selectionEnd) return;
    const p = input.selectionStart, text = input.value;
    if (e.inputType === 'deleteContentBackward' && p > 1 && text[p - 1] === '.') {
      e.preventDefault();
      input.value = text.slice(0, p - 2) + text.slice(p);
      input.setSelectionRange(p - 2, p - 2);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (e.inputType === 'deleteContentForward' && text[p] === '.' && p + 1 < text.length) {
      e.preventDefault();
      input.value = text.slice(0, p) + text.slice(p + 2);
      input.setSelectionRange(p, p);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }, true);
}
