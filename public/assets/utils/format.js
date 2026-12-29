/**
 * Tiện ích DOM & định dạng dữ liệu (số, tiền VNĐ, ngày giờ, mảng)
 */

export const $ = s => document.querySelector(s);
export const root = $('#app');
export const dlg = $('#modal');

export const esc = v =>
  String(v ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );

export const num = n => new Intl.NumberFormat('vi-VN').format(Number(n) || 0);
export const money = n => num(n) + ' đ';

export const date = v =>
  v
    ? new Date(v.length === 10 ? v + 'T00:00:00+07:00' : v).toLocaleDateString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh'
      })
    : '—';

export const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

export function moveItem(arr, i, delta) {
  const j = i + delta;
  if (j < 0 || j >= arr.length) return arr;
  const copy = [...arr];
  [copy[i], copy[j]] = [copy[j], copy[i]];
  return copy;
}
