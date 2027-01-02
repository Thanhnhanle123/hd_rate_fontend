const $ = s => document.querySelector(s),
  root = $('#app'),
  dlg = $('#modal')
const esc = v =>
  String(v ?? '').replace(
    /[&<>"']/g,
    c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[
        c
      ])
  )
function syncToastLayer () {
  const toastRoot = $('#toast'),
    dialogs = Array.from(document.querySelectorAll('dialog[open]')),
    activeDialog = dialogs[dialogs.length - 1],
    destination = activeDialog || document.body
  if (toastRoot.parentElement !== destination) destination.append(toastRoot)
}
dlg.addEventListener('close', syncToastLayer)
const num = n => new Intl.NumberFormat('vi-VN').format(Number(n) || 0),
  money = n => num(n) + ' đ',
  date = v =>
    v
      ? new Date(
          v.length === 10 ? v + 'T00:00:00+07:00' : v
        ).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
      : '—',
  today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)
const status = [
  'Tiềm năng',
  'Đang tư vấn',
  'Chờ hồ sơ',
  'Chờ thẩm định',
  'Bổ sung hồ sơ',
  'Đã duyệt',
  'Chờ ký HĐ',
  'Đã ký HĐ',
  'Đã giải ngân',
  'Không duyệt',
  'Đang thu hồi'
]
const feats = {
  finance: 'Tính trả góp',
  documents: 'Chứng từ',
  crm: 'Khách hàng',
  quotations: 'Báo giá',
  targets: 'Chỉ tiêu',
  schedule: 'Lịch làm việc',
  address: 'Địa chỉ',
  links: 'Liên kết',
  bonus: 'Tính thưởng SI'
}
let user = null,
  settings = {},
  route = 'dashboard',
  month = today.slice(0, 7),
  customerPage = 1,
  customerSearch = '',
  customerStatus = '',
  adminPage = 1,
  adminSearch = '',
  paymentPage = 1,
  version = 0,
  contentLoadingTimer,
  routeGuard = null,
  calcState = null,
  packages = [],
  weightGeneratorOpen = false,
  lastCustomerResult = null,
  bonusScheme = 'MC',
  bonusPeriod = today.slice(0, 7),
  notificationFilter = 'all'
const groups = [
  [
    'Tổng quan',
    [
      ['dashboard', '▦', 'Dashboard'],
      ['customers', '♙', 'Khách hàng', 'crm'],
      ['targets', '◎', 'Chỉ tiêu', 'targets'],
      ['quotes', '▤', 'Báo giá', 'quotations']
    ]
  ],
  [
    'Công cụ tài chính',
    [
      ['calculator', '▥', 'Trả góp & chứng từ', 'financeOrDocuments'],
      ['bonus', '₫', 'Tính thưởng SI', 'bonus'],
      ['address', '↔', 'Chuyển đổi địa chỉ', 'address'],
      ['schedule', '▦', 'Lịch làm việc', 'schedule'],
      ['payment', '₫', 'Hỗ trợ thanh toán'],
      ['links', '↗', 'Liên kết hỗ trợ', 'links']
    ]
  ],
  [
    'Tài khoản',
    [
      ['notifications', '◉', 'Thông báo', 'crm'],
      ['subscription', '▧', 'Gói thuê bao'],
      ['profile', '♙', 'Hồ sơ cá nhân'],
      ['settings', '⚙', 'Cài đặt'],
      ['support', '?', 'Trợ giúp']
    ]
  ]
]
const adminGroups = [
  [
    'Quản trị hệ thống',
    [
      ['admin', '▦', 'Tổng quan quản trị'],
      ['admin-users', '♙', 'Tài khoản'],
      ['admin-plans', '▧', 'Gói thuê'],
      ['admin-payments', '₫', 'Thanh toán'],
      ['admin-audit', '▤', 'Nhật ký'],
      ['admin-config', '⚙', 'Cấu hình dữ liệu'],
      ['admin-rates', '%', 'Gói lãi suất'],
      ['admin-doc-rules', '▣', 'Quy tắc chứng từ'],
      ['admin-bonus', '₫', 'Cấu hình thưởng SI'],
      ['admin-links', '↗', 'Quản lý liên kết']
    ]
  ]
]
const allNav = () =>
  [...(user?.role === 'admin' ? adminGroups : []), ...groups].flatMap(x => x[1])
const allowed = f =>
  f === 'financeOrDocuments' ? (allowed('finance') || allowed('documents')) :
  (!f || user?.role === 'admin' || (user?.subscribed && (user.features.includes(f) || (user.features.includes('bonus') && ['crm','targets'].includes(f)))))
async function api (path, method = 'GET', body) {
  const r = await fetch('/api' + path, {
    method,
    credentials: 'same-origin',
    headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
    ...(method === 'GET' ? {} : { body: JSON.stringify(body ?? {}) })
  })
  let out
  try {
    out = await r.json()
  } catch {
    throw Error('API không trả dữ liệu JSON')
  }
  if (!r.ok) {
    const err = Error(out.error || 'Yêu cầu thất bại')
    err.status = r.status
    if (r.status === 401 && path !== '/auth/login') {
      user = null
      login()
    }
    throw err
  }
  return out
}
function toast (msg, error = false) {
  const t = $('#toast')
  const message = document.createElement('div'),
    text = document.createElement('span'),
    dismiss = document.createElement('button')
  t.setAttribute('role', error ? 'alert' : 'status')
  t.setAttribute('aria-live', error ? 'assertive' : 'polite')
  syncToastLayer()
  message.className = 'toast' + (error ? ' error' : '')
  text.textContent = String(msg)
  dismiss.className = 'toast-dismiss'
  dismiss.type = 'button'
  dismiss.setAttribute('aria-label', 'Đóng thông báo')
  dismiss.textContent = '×'
  dismiss.onclick = () => hideToast(message)
  message.append(text, dismiss)
  t.replaceChildren(message)
  requestAnimationFrame(() => message.classList.add('show'))
  clearTimeout(toast.timer)
  toast.timer = setTimeout(() => hideToast(message), 4500)
}
function hideToast (message) {
  const t = $('#toast')
  clearTimeout(toast.timer)
  clearTimeout(t.toastRemovalTimer)
  message.classList.remove('show')
  t.toastRemovalTimer = setTimeout(() => {
    if (message.parentElement === t) message.remove()
  }, 220)
}
const btn = (label, attrs = '', primary = false) =>
  '<button class="btn ' +
  (primary ? 'primary' : '') +
  '" ' +
  attrs +
  '>' +
  label +
  '</button>'
const link = (label, href, primary = false) =>
  '<a class="btn ' +
  (primary ? 'primary' : '') +
  '" href="#' +
  href +
  '">' +
  label +
  '</a>'
// Định dạng VNĐ nguyên: hiển thị dấu chấm, gửi API chuỗi chữ số thuần.
function moneyDigits (value) {
  const cleaned = String(value ?? '').trim().replace(/\s*(?:VNĐ|VND|đ|₫)$/i, '')
  if (!/^[0-9.\s]*$/.test(cleaned)) return null
  return cleaned.replace(/[.\s]/g, '').replace(/^0+(?=\d)/, '')
}
function formatMoneyInput (value) {
  const digits = moneyDigits(value)
  return digits === null ? String(value ?? '') : digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}
function moneyNumber (value) {
  const digits = moneyDigits(value)
  return digits === null || !Number.isSafeInteger(Number(digits)) ? NaN : Number(digits)
}
const field = (label, name, type = 'text', value = '', more = '') => {
  const monetary = type === 'money'
  const attrs = monetary
    ? more.replace(/\b(min|max)="([^"]*)"/g, 'data-money-$1="$2"').replace(/\bstep="[^"]*"/g, '')
    : more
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
  )
}
function moneyInputError (input, digits) {
  if (digits === null) return 'Chỉ nhập số tiền nguyên VNĐ và dấu chấm phân cách.'
  if (digits === '') return input.required ? 'Vui lòng nhập số tiền.' : ''
  const n = Number(digits)
  if (!Number.isSafeInteger(n) || n < 0) return 'Số tiền không hợp lệ.'
  const min = input.dataset.moneyMin
  const max = input.dataset.moneyMax
  if (min !== undefined && n < Number(min))
    return 'Số tiền tối thiểu: ' + formatMoneyInput(min) + ' đ.'
  if (max !== undefined && n > Number(max))
    return 'Số tiền tối đa: ' + formatMoneyInput(max) + ' đ.'
  return ''
}
function updateMoneyControl (input) {
  const old = input.value
  const digits = moneyDigits(old)
  const error = moneyInputError(input, digits)
  input.setCustomValidity(error)
  if (digits === null) return
  const formatted = formatMoneyInput(old)
  if (formatted === old) return
  const before = old.slice(0, input.selectionStart ?? old.length).replace(/[^0-9]/g, '').length
  input.value = formatted
  // Giữ con trỏ gần chữ số vừa chỉnh, tránh nhảy về cuối khi sửa giữa chuỗi.
  let pos = 0, seen = 0
  while (pos < formatted.length && seen < before) {
    if (/\d/.test(formatted[pos])) seen++
    pos++
  }
  if (before >= digits.length) pos = formatted.length
  try { input.setSelectionRange(pos, pos) } catch {}
}
function setMoneyValue (input, value) {
  input.value = formatMoneyInput(value)
  updateMoneyControl(input)
}
// Delegated listeners tiếp tục hoạt động với các form/modal render động.
// Capture để phần tính tỷ lệ trả trước luôn nhận giá xe đã định dạng.
document.addEventListener('input', e => {
  if (e.target.matches?.('input[data-money]')) updateMoneyControl(e.target)
}, true)
document.addEventListener('beforeinput', e => {
  const input = e.target
  if (!input.matches?.('input[data-money]') || !e.cancelable || input.selectionStart !== input.selectionEnd) return
  const p = input.selectionStart, text = input.value
  // Khi Backspace/Delete gặp dấu phân cách, xóa chữ số cạnh dấu đó.
  if (e.inputType === 'deleteContentBackward' && p > 1 && text[p - 1] === '.') {
    e.preventDefault()
    input.value = text.slice(0, p - 2) + text.slice(p)
    input.setSelectionRange(p - 2, p - 2)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  } else if (e.inputType === 'deleteContentForward' && text[p] === '.' && p + 1 < text.length) {
    e.preventDefault()
    input.value = text.slice(0, p) + text.slice(p + 2)
    input.setSelectionRange(p, p)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
}, true)
const select = (label, name, options, value = '', more = '') =>
  '<label><span>' +
  label +
  '</span><select name="' +
  name +
  '" ' +
  more +
  '>' +
  options
    .map(x => {
      const [k, v] = Array.isArray(x) ? x : [x, x]
      return (
        '<option value="' +
        esc(k) +
        '" ' +
        (String(k) === String(value) ? 'selected' : '') +
        '>' +
        esc(v) +
        '</option>'
      )
    })
    .join('') +
  '</select></label>'
const area = (label, name, value = '') =>
  '<label><span>' +
  label +
  '</span><textarea name="' +
  name +
  '" rows="3" maxlength="1000">' +
  esc(value) +
  '</textarea></label>'
const check = (label, name, checked = false, more = '') =>
  '<label><input type="checkbox" name="' +
  name +
  '" ' +
  (checked ? 'checked' : '') +
  ' ' +
  more +
  '> ' +
  label +
  '</label>'
const heading = (title, desc, action = '') =>
  '<div class="heading"><div><h1>' +
  title +
  '</h1><p>' +
  desc +
  '</p></div>' +
  action +
  '</div>'
const card = (title, body) =>
  '<section class="card">' +
  (title ? '<h2>' + title + '</h2>' : '') +
  body +
  '</section>'
const note = (msg, w = false) =>
  '<div class="note ' + (w ? 'warning' : '') + '">' + esc(msg) + '</div>'
const empty = (
  label = 'Chưa có dữ liệu',
  desc = 'Dữ liệu sẽ xuất hiện khi bạn thêm bản ghi.'
) =>
  '<div class="empty"><strong>' +
  label +
  '</strong><span class="small">' +
  desc +
  '</span></div>'
const stat = (label, value, detail, icon) =>
  '<div class="card stat"><div class="stat-top">' +
  label +
  '<span class="stat-icon">' +
  icon +
  '</span></div><div class="number mono">' +
  value +
  '</div><div class="caption">' +
  detail +
  '</div></div>'
const pill = s =>
  '<span class="pill ' +
  (['Đã giải ngân', 'Đã duyệt', 'Hoạt động', 'Còn hạn'].includes(s)
    ? 'green'
    : ['Không duyệt', 'Hết hạn', 'Đã khóa'].includes(s)
    ? 'red'
    : '') +
  '">' +
  esc(s) +
  '</span>'
const progress = v =>
  '<div class="progress" role="progressbar" aria-valuenow="' +
  Math.min(100, Math.max(0, v)) +
  '" aria-valuemin="0" aria-valuemax="100"><span style="width:' +
  Math.min(100, Math.max(0, v)) +
  '%"></span></div>'
const table = (headers, rows) =>
  rows.length
    ? '<div class="tablewrap"><table><thead><tr>' +
      headers.map(x => '<th>' + x + '</th>').join('') +
      '</tr></thead><tbody>' +
      rows
        .map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>')
        .join('') +
      '</tbody></table></div>'
    : empty()
const monthInput = () =>
  '<input id="month" type="month" value="' +
  month +
  '" style="width:auto" aria-label="Tháng thống kê">'
const formData = f => {
  const data = Object.fromEntries(new FormData(f))
  for (const input of f.querySelectorAll('input[data-money]')) {
    if (!Object.hasOwn(data, input.name)) continue
    const digits = moneyDigits(input.value)
    const error = moneyInputError(input, digits)
    if (error) {
      input.setCustomValidity(error)
      input.reportValidity()
      throw Error(error)
    }
    // Giữ '' đối với trường tiền không bắt buộc; Number/optNum của API gốc vẫn hoạt động.
    data[input.name] = digits
  }
  return data
}
const action = (name, fn) => {
  const b = $('#' + name)
  if (b)
    b.onclick = () =>
      Promise.resolve()
        .then(fn)
        .catch(e => toast(e.message, true))
}
function bindForm (id, fn) {
  const f = $('#' + id)
  if (!f) return
  f.querySelectorAll('input[data-money]').forEach(updateMoneyControl)
  f.onsubmit = async e => {
    e.preventDefault()
    const buttons = Array.from(f.querySelectorAll('button[type=submit],button:not([type])'))
    const previous = buttons.map(b=>b.disabled)
    if (f.dataset.submitting === '1') return
    f.dataset.submitting = '1'
    buttons.forEach(b=>b.disabled=true)
    try {
      await fn(formData(f),f,e.submitter)
    } catch(e) { toast(e.message,true) }
    finally {
      f.dataset.submitting = ''
      buttons.forEach((b,i)=>b.disabled=previous[i])
    }
  }
}
function showModal (title, body) {
  dlg.innerHTML =
    '<div class="heading"><h2>' +
    title +
    '</h2><button class="btn sm" id="closeModal">×</button></div>' +
    body
  dlg.dataset.dirty = '0'
  dlg.oninput = dlg.onchange = e => {
    if (e.target.closest?.('form')) dlg.dataset.dirty = '1'
  }
  dlg.oncancel = e => {
    if (dlg.dataset.dirty !== '1') return
    e.preventDefault()
    confirmAction('Bỏ các thay đổi chưa lưu?', {
      title: 'Xác nhận đóng',
      confirmText: 'Bỏ thay đổi',
      destructive: true
    }).then(discard => {
      if (discard) closeModal()
    })
  }
  if (!dlg.open) dlg.showModal()
  syncToastLayer()
  action('closeModal', async () => {
    if (
      dlg.dataset.dirty === '1' &&
      !(await confirmAction('Bỏ các thay đổi chưa lưu?', {
        title: 'Xác nhận đóng',
        confirmText: 'Bỏ thay đổi',
        destructive: true
      }))
    )
      return
    dlg.close()
  })
}
function confirmAction (
  message,
  { title = 'Xác nhận', confirmText = 'Xác nhận', destructive = true } = {}
) {
  let dialog = $('#confirmDialog')
  if (!dialog) {
    dialog = document.createElement('dialog')
    dialog.id = 'confirmDialog'
    dialog.className = 'confirm-dialog'
    dialog.setAttribute('aria-labelledby', 'confirmTitle')
    dialog.addEventListener('close', syncToastLayer)
    document.body.append(dialog)
  }
  if (dialog.open) return Promise.resolve(false)
  dialog.innerHTML =
    '<div><h2 id="confirmTitle">' +
    esc(title) +
    '</h2><p>' +
    esc(message) +
    '</p></div><div class="actions"><button type="button" class="btn" id="confirmCancel">Quay lại</button><button type="button" class="btn ' +
    (destructive ? 'danger' : 'primary') +
    '" id="confirmAccept">' +
    esc(confirmText) +
    '</button></div>'
  return new Promise(resolve => {
    let settled = false
    const finish = confirmed => {
      if (settled) return
      settled = true
      dialog.removeEventListener('cancel', cancel)
      if (dialog.open) dialog.close()
      syncToastLayer()
      resolve(confirmed)
    }
    const cancel = e => {
      e.preventDefault()
      finish(false)
    }
    dialog.addEventListener('cancel', cancel)
    dialog.querySelector('#confirmCancel').onclick = () => finish(false)
    dialog.querySelector('#confirmAccept').onclick = () => finish(true)
    dialog.showModal()
    syncToastLayer()
    dialog.querySelector('#confirmCancel').focus()
  })
}
function closeModal () {
  if (dlg.open) dlg.close()
  syncToastLayer()
}
function submit (label = 'Lưu thông tin') {
  return (
    '<div class="actions"><button class="btn primary" type="submit">' +
    label +
    '</button></div>'
  )
}
function login () {
  calcState = null
  packages = []
  lastCustomerResult = null
  customerSearch = ''
  customerStatus = ''
  customerPage = 1
  adminSearch = ''
  adminPage = 1
  paymentPage = 1
  closeModal()
  document.body.classList.remove('dark')
  root.innerHTML =
    '<div class="login-screen"><section class="login-visual"><div class="brand"><div class="brand-mark">N</div><div><strong>HD RATE PRO</strong><small>FINANCE WORKSPACE</small></div></div><div><h1>Quản lý tài chính. Tập trung vào khách hàng.</h1><p>Không gian làm việc dành cho tư vấn viên tín dụng — tính trả góp, theo dõi hồ sơ và quản lý doanh số trên một nền tảng.</p><div class="features"><div><span>▥</span>Tính toán theo cấu hình trên máy chủ</div><div><span>♙</span>Quản lý khách hàng theo tài khoản</div><div><span>◎</span>Theo dõi chỉ tiêu và doanh số tháng</div></div></div><p class="small">HD · Workspace v3.0</p></section><div class="login-form-wrap"><form id="loginForm" class="login-form"><div class="brand-mark">N</div><div><h1>Đăng nhập</h1><p>Chào mừng bạn trở lại HD Rate Pro.</p></div>' +
    field(
      'Tên đăng nhập',
      'username',
      'text',
      '',
      'required autocomplete="username"'
    ) +
    field(
      'Mật khẩu',
      'password',
      'password',
      '',
      'required autocomplete="current-password"'
    ) +
    '<button class="btn primary full" type="submit">Đăng nhập</button><a class="btn full" href="/pricing.html">Xem các gói dịch vụ</a><div class="division">Chưa có tài khoản hoặc cần cấp lại mật khẩu? Liên hệ quản trị viên workspace.</div></form></div></div>'
  bindForm('loginForm', async b => {
    user = await api('/auth/login', 'POST', b)
    if (user.mustChange) {
      passwordGate()
      return
    }
    await startWorkspace()
  })
}
function passwordGate () {
  root.innerHTML =
    '<div class="login-screen"><section class="login-visual"><div class="brand"><span class="brand-mark">N</span><div><strong>HD RATE PRO</strong><small>FINANCE WORKSPACE</small></div></div><div><h1>Bảo vệ tài khoản của bạn.</h1><p>Đổi mật khẩu tạm thời trước khi vào không gian làm việc.</p></div><p>Phiên đăng nhập được bảo vệ bởi máy chủ.</p></section><div class="login-form-wrap"><form class="login-form" id="gateForm"><h1>Đổi mật khẩu</h1>' +
    field(
      'Mật khẩu tạm thời',
      'current',
      'password',
      '',
      'required autocomplete="current-password"'
    ) +
    field(
      'Mật khẩu mới (12 ký tự trở lên)',
      'password',
      'password',
      '',
      'required minlength="12" maxlength="128" autocomplete="new-password"'
    ) +
    '<button type="submit" class="btn primary">Đổi mật khẩu và tiếp tục</button><button class="btn" id="gateLogout" type="button">Đăng xuất</button></form></div></div>'
  bindForm('gateForm', async b => {
    await api('/auth/change-password', 'POST', b)
    user = await api('/auth/me')
    await startWorkspace()
  })
  action('gateLogout', logout)
}
async function logout () {
  await api('/auth/logout', 'POST')
  user = null
  calcState = null
  closeModal()
  login()
}
function navMarkup () {
  return [...(user.role === 'admin' ? adminGroups : []), ...groups]
    .map(
      ([t, items]) =>
        '<section><div class="nav-title">' +
        t +
        '</div><div class="nav-group">' +
        items
          .map(
            ([k, i, l, f]) =>
              '<a class="nav-link ' +
              (route === k ? 'active' : '') +
              '" href="#' +
              k +
              '"><span class="nav-icon">' +
              i +
              '</span>' +
              l +
              (!allowed(f)
                ? ' <span style="margin-left:auto;font-size:11px">🔒</span>'
                : '') +
              '</a>'
          )
          .join('') +
        '</div></section>'
    )
    .join('')
}
function shell () {
  const title = allNav().find(x => x[0] === route)?.[2] || 'Tổng quan'
  if ($('#content')) {
    $('#mainNav').innerHTML = navMarkup()
    $('#routeTitle').textContent = title
  } else {
    root.innerHTML =
      '<div class="layout"><button type="button" class="sidebar-backdrop" id="sidebarBackdrop" aria-label="Đóng menu"></button><aside class="sidebar"><div class="brand"><span class="brand-mark">N</span><div><strong>HD Rate Pro</strong><small>FINANCE WORKSPACE</small></div></div><div class="sidebar-nav" id="mainNav">' +
      navMarkup() +
      '</div><div class="sidebar-bottom"><b>' +
      esc(user.role === 'admin' ? 'Quản trị viên' : user.plan || 'Chưa có gói') +
      '</b><p>' +
      (user.role === 'admin'
        ? 'Quản lý toàn bộ hệ thống'
        : user.subscribed
        ? 'Còn hạn đến ' + date(user.expiresAt)
        : 'Gói thuê chưa hoạt động') +
      '</p></div></aside><main class="main"><header class="topbar"><div class="crumb"><button class="btn sm mobile-menu" id="menu">☰</button><span>Workspace /</span><b id="routeTitle">' +
      title +
      '</b></div><div class="top-actions"><a href="#notifications" class="btn ghost notification-link" aria-label="Thông báo"><span>◉</span><span id="notificationBadge" class="notification-badge" hidden></span></a><a href="#profile" class="identity"><div class="avatar">' +
      esc(user.name.slice(0, 1).toUpperCase()) +
      '</div><div><b>' +
      esc(user.name) +
      '</b><small>' +
      esc(user.role === 'admin' ? 'Quản trị viên' : user.username) +
      '</small></div></a><button class="btn sm" id="logout">Đăng xuất</button></div></header><div id="content" class="content" aria-busy="true"><div class="loading">Đang tải dữ liệu…</div></div></main></div>'
  }
  const setMenuOpen = open => {
    $('.sidebar').classList.toggle('open', open)
    $('#sidebarBackdrop').classList.toggle('open', open)
  }
  action('menu', () =>
    setMenuOpen(!$('.sidebar').classList.contains('open'))
  )
  action('sidebarBackdrop', () => setMenuOpen(false))
  const mainNav = $('#mainNav')
  if (mainNav)
    mainNav.onclick = event => {
      if (event.target.closest('.nav-link'))
        setMenuOpen(false)
    }
  action('logout', logout)
}
async function startWorkspace () {
  settings = await api('/settings')
  document.body.classList.toggle('dark', !!settings.dark)
  if (location.hash === '#documents') location.hash = 'calculator'
  if (!location.hash || !allNav().some(x => x[0] === location.hash.slice(1)))
    location.hash = user.role === 'admin' ? 'admin' : 'dashboard'
  await render()
}
async function render () {
  if (!user || user.mustChange) return
  route = location.hash.slice(1) || 'dashboard'
  if (route === 'documents') route = 'calculator'
  if (!allNav().some(x => x[0] === route))
    route = user.role === 'admin' ? 'admin' : 'dashboard'
  if (route.startsWith('admin') && user.role !== 'admin') route = 'dashboard'
  const v = ++version
  shell()
  const target = $('#content')
  if (target) {
    target.classList.remove('is-loading')
    target.setAttribute('aria-busy', 'true')
    clearTimeout(contentLoadingTimer)
    contentLoadingTimer = setTimeout(() => {
      if (v === version && target.isConnected) target.classList.add('is-loading')
    }, 160)
  }
  const feature = allNav().find(x => x[0] === route)?.[3]
  try {
    if (!allowed(feature)) {
      content(
        heading(
          'Chức năng chưa khả dụng',
          'Gói thuê hiện tại chưa có quyền hoặc đã hết hạn.'
        ) +
          card(
            'Gói thuê bao',
            note('Liên hệ quản trị viên để kích hoạt hoặc gia hạn.') +
              link('Xem gói thuê', 'subscription', true)
          )
      )
      return
    }
    const page = pages[route] || pages.dashboard
    await page(v)
  } catch (e) {
    if (v === version && user)
      content(
        card(
          'Không tải được dữ liệu',
          note(e.message, true) + btn('Thử lại', 'id="retry"')
        )
      ),
        action('retry', render)
  } finally {
    if (v === version) {
      clearTimeout(contentLoadingTimer)
      const current = $('#content')
      current?.classList.remove('is-loading')
      current?.setAttribute('aria-busy', 'false')
    }
  }
}
function content (html, v = version) {
  const container = $('#content')
  if (v !== version || !container) return false
  clearTimeout(contentLoadingTimer)
  container.classList.remove('is-loading', 'page-enter')
  container.setAttribute('aria-busy', 'false')
  container.innerHTML = html
  requestAnimationFrame(() => {
    if (container.isConnected) container.classList.add('page-enter')
  })
  return true
}
function monthBind () {
  if ($('#month'))
    $('#month').onchange = e => {
      month = e.target.value
      bonusPeriod = month
      render()
    }
}
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)
function metric (d) {
  let mc = Number(d.sales.find(x => x.product === 'MC')?.amount || 0),
    dl = Number(d.sales.find(x => x.product === 'DL')?.amount || 0),
    other = Number(d.sales.find(x => x.product === 'Khác')?.amount || 0),
    goal = Number(d.target.mc) + Number(d.target.dl),
    total = mc + dl
  return {
    mc,
    dl,
    other,
    goal,
    total,
    contact: d.contact.reduce((s, x) => s + Number(x.n), 0),
    approved: d.contact
      .filter(x =>
        ['Đã duyệt', 'Chờ ký HĐ', 'Đã ký HĐ', 'Đã giải ngân'].includes(x.status)
      )
      .reduce((s, x) => s + Number(x.n), 0)
  }
}
function bar (l, a, b) {
  return (
    '<div class="bar-item"><div class="between"><b>' +
    l +
    '</b><b>' +
    pct(a, b) +
    '%</b></div>' +
    progress(pct(a, b)) +
    '<div class="between caption"><span>' +
    money(a) +
    '</span><span>' +
    money(b) +
    '</span></div></div>'
  )
}
function customerRows (rows, edit = false) {
  return rows.map(c => [
    '<b>' +
      esc(c.name) +
      '</b>' +
      (c.phone ? '<span class="caption">' + esc(c.phone) + '</span>' : ''),
    esc(c.product),
    money(c.loan),
    pill(c.status),
    date(c.contact_date),
    ...(edit ? [
      (c.bonus_group ? esc(c.bonus_group) : '—') +
        (c.tenor
          ? ' · '+num(c.tenor)+' tháng' +
            '<span class="caption"><br>Đã đóng '+num(c.paid_periods||0)+' · Còn '+num(Math.max(0,Number(c.tenor)-Number(c.paid_periods||0)))+' kỳ' +
            (c.payment_day ? '<br>Ngày thanh toán: '+num(c.payment_day)+' hàng tháng' : '') +
            '</span>'
          : '<span class="caption"><br>Chưa nhập kỳ hạn</span>'),
          '<button class="btn sm" data-customer="' +
            esc(c.id) +
            '">Sửa</button> <button class="btn sm danger" data-delete="' +
            esc(c.id) +
            '">Xóa</button>'
        ]
      : [])
  ])
}
const tool = (icon, title, desc, r) =>
  '<a class="card tool" href="#' +
  r +
  '"><div class="tool-icon">' +
  icon +
  '</div><div><h3>' +
  title +
  '</h3><p>' +
  desc +
  '</p></div><span class="arrow">›</span></a>'
// Admin config manager: revisions prevent stale writes; all data mutations are validated and transactional server-side.
let selectedRate = '',
  selectedRule = 0
const cfgMeta = {
  rates: ['Gói lãi suất', 'admin-rates'],
  documents: ['Quy tắc chứng từ', 'admin-doc-rules'],
  links: ['Liên kết hỗ trợ', 'admin-links']
}
const cfgButtons = current =>
  '<div class="toolbar">' +
  Object.entries(cfgMeta)
    .map(([k, [label, href]]) => link(label, href, k === current))
    .join('') +
  link('Nhập JSON / trạng thái', 'admin-config') +
  '</div>'
const cfgVersion = s =>
  '<p class="caption">Phiên bản ' +
  s.revision +
  ' · ' +
  (s.updatedAt ? 'Cập nhật ' + date(s.updatedAt) : 'Chưa nhập dữ liệu') +
  '</p>'
const cfgRange = (min, max, formatter = n => num(n)) =>
  (min == null ? 'Không giới hạn' : formatter(min)) +
  ' – ' +
  (max == null ? 'Không giới hạn' : formatter(max))
const optNum = v => (v === '' || v == null ? null : Number(v))
const configClone = x => JSON.parse(JSON.stringify(x))
const cfgPermission = () =>
  '<div class="check-list">' +
  check('Tôi xác nhận dữ liệu này được phép sử dụng.', 'permission') +
  '</div>'
function cfgRequire (f) {
  if (!f.elements.permission.checked)
    throw Error('Vui lòng xác nhận quyền sử dụng dữ liệu.')
}
async function cfgSave (key, state, value) {
  try {
    await api('/admin/config/' + key, 'PUT', {
      revision: state.revision,
      value,
      confirmPermission: true
    })
    closeModal()
    toast('Đã cập nhật dữ liệu trong database')
    await render()
  } catch (e) {
    if (e.status === 409) {
      toast('Dữ liệu vừa thay đổi. Trang sẽ tải phiên bản mới.', true)
      closeModal()
      await render()
      return
    }
    throw e
  }
}
async function cfgDelete (key, state, change, msg) {
  if (
    !(await confirmAction(msg + ' Dữ liệu sẽ thay đổi ngay trên server.', {
      title: 'Xác nhận xóa',
      confirmText: 'Xóa'
    }))
  )
    return
  const value = configClone(state.value)
  change(value)
  return cfgSave(key, state, value)
}
function moveItem (arr, i, delta) {
  const j = i + delta
  if (j >= 0 && j < arr.length) [arr[i], arr[j]] = [arr[j], arr[i]]
}
const editButtons = (base, i, canDelete = true) =>
  '<div class="row"><button class="btn sm" data-' +
  base +
  '-edit="' +
  i +
  '">Sửa</button>' +
  (canDelete
    ? '<button class="btn sm danger" data-' +
      base +
      '-delete="' +
      i +
      '">Xóa</button>'
    : '') +
  '</div>'
const reorderButtons = (base, i, n) =>
  '<button class="btn sm" data-' +
  base +
  '-up="' +
  i +
  '" ' +
  (i === 0 ? 'disabled' : '') +
  ' aria-label="Ưu tiên cao hơn">↑</button> <button class="btn sm" data-' +
  base +
  '-down="' +
  i +
  '" ' +
  (i === n - 1 ? 'disabled' : '') +
  ' aria-label="Ưu tiên thấp hơn">↓</button>'
function cfgEvents (selector, fn) {
  document.querySelectorAll(selector).forEach(
    b =>
      (b.onclick = () =>
        Promise.resolve()
          .then(() => fn(b))
          .catch(e => toast(e.message, true)))
  )
}
function termFields (t = {}, prefix = '') {
  return (
    '<div class="grid two">' +
    field(
      'Kỳ hạn (tháng)',
      prefix + 'tenor',
      'number',
      t.tenor ?? '',
      'required min="1" max="120" step="1"'
    ) +
    field(
      'Hệ số có bảo hiểm',
      prefix + 'coef',
      'number',
      t.coef ?? '',
      'min="0.00001" max="1" step="any" placeholder="Không áp dụng"'
    ) +
    field(
      'Trả trước tối thiểu (%)',
      prefix + 'minPercent',
      'number',
      t.minPercent ?? '',
      'min="0" max="100" step="any"'
    ) +
    field(
      'Trả trước tối đa (%)',
      prefix + 'maxPercent',
      'number',
      t.maxPercent ?? '',
      'min="0" max="100" step="any"'
    ) +
    field(
      'Khoản vay tối thiểu (đ)',
      prefix + 'minLoan',
      'money',
      t.minLoan ?? '',
      'min="0" max="1000000000" step="1"'
    ) +
    field(
      'Khoản vay tối đa (đ)',
      prefix + 'maxLoan',
      'money',
      t.maxLoan ?? '',
      'min="0" max="1000000000" step="1"'
    ) +
    '</div>'
  )
}
function parseTerm (b, prefix = '') {
  const t = { tenor: Number(b[prefix + 'tenor']) }
  for (const k of ['coef', 'minPercent', 'maxPercent', 'minLoan', 'maxLoan'])
    if (optNum(b[prefix + k]) != null) t[k] = optNum(b[prefix + k])
  return t
}
function ratePackageModal (state, code = null) {
  const p = code ? state.value[code] : null
  showModal(
    p ? 'Chỉnh sửa gói lãi suất' : 'Thêm gói lãi suất',
    '<form id="cfgRatePack" class="form">' +
      field(
        'Mã gói',
        'code',
        'text',
        code || '',
        'required maxlength="40" pattern="[A-Za-z0-9_.-]+" ' +
          (p ? 'readonly' : '')
      ) +
      field(
        'Tên gói',
        'label',
        'text',
        p?.label || '',
        'required maxlength="150"'
      ) +
      '<div class="grid two">' +
      field(
        'Lãi suất (%/tháng)',
        'rate',
        'number',
        p?.rate ?? '',
        'required min="0" max="20" step="any"'
      ) +
      field(
        'Phí tháng (đ)',
        'fee',
        'money',
        p?.fee ?? '',
        'required min="0" max="1000000" step="1"'
      ) +
      '</div>' +
      '<div class="grid two">' +
      field(
        'Ngày bắt đầu chương trình',
        'validFrom',
        'date',
        p?.validFrom ?? '',
        'required'
      ) +
      field(
        'Ngày kết thúc chương trình',
        'validTo',
        'date',
        p?.validTo ?? '',
        'required'
      ) +
      '</div>' +
      '<div style="margin:8px 0">' +
      check(
        'Gói này bắt buộc có bảo hiểm khoản vay',
        'insuranceAllowed',
        p?.insuranceAllowed ?? false
      ) +
      '</div>' +
      (!p ? '<h3>Kỳ hạn đầu tiên</h3>' + termFields() : '') +
      cfgPermission() +
      submit('Lưu vào database') +
      '</form>'
  )
  bindForm('cfgRatePack', async (b, f) => {
    cfgRequire(f)
    const value = configClone(state.value),
      k = b.code.trim()
    if (!p && Object.hasOwn(value, k)) throw Error('Mã gói đã tồn tại')
    if (['__proto__', 'prototype', 'constructor', 'demo'].includes(k))
      throw Error('Mã gói không hợp lệ')
    value[k] = {
      label: b.label,
      rate: Number(b.rate),
      fee: Number(b.fee),
      insuranceAllowed: f.elements.insuranceAllowed.checked,
      validFrom: b.validFrom,
      validTo: b.validTo,
      entries: p ? value[code].entries : [parseTerm(b)]
    }
    selectedRate = k
    await cfgSave('rates', state, value)
  })
}
function rateTermModal (state, code, index = null) {
  const t = index === null ? {} : state.value[code].entries[index]
  showModal(
    index === null ? 'Thêm kỳ hạn' : 'Sửa kỳ hạn',
    '<form id="cfgTerm" class="form">' +
      termFields(t) +
      note(
        'Bỏ trống giới hạn để không áp dụng. Hệ số trống nghĩa là không áp dụng phương án có bảo hiểm.'
      ) +
      cfgPermission() +
      submit('Lưu kỳ hạn') +
      '</form>'
  )
  bindForm('cfgTerm', async (b, f) => {
    cfgRequire(f)
    const value = configClone(state.value),
      t = parseTerm(b)
    if (index === null) value[code].entries.push(t)
    else value[code].entries[index] = t
    await cfgSave('rates', state, value)
  })
}
async function adminRates (v) {
  const state = await api('/admin/config/rates'),
    keys = Object.keys(state.value)
  if (!keys.includes(selectedRate)) selectedRate = keys[0] || ''
  const p = state.value[selectedRate]
  const packagesTable = table(
    [
      'Mã gói',
      'Tên chương trình',
      'Lãi tháng',
      'Phí tháng',
      'Bảo hiểm bắt buộc',
      'Thời gian áp dụng',
      'Kỳ hạn',
      'Thao tác'
    ],
    keys.map((code, i) => {
      const q = state.value[code]
      return [
        '<button class="btn sm ' +
          (code === selectedRate ? 'primary' : '') +
          '" data-pkg-select="' +
          i +
          '">' +
          esc(code) +
          '</button>',
        esc(q.label),
        esc(q.rate) + '%',
        money(q.fee),
        q.insuranceAllowed ? 'Bắt buộc' : 'Không',
        date(q.validFrom) + ' – ' + date(q.validTo),
        num(q.entries.length),
        editButtons('pkg', i)
      ]
    })
  )
  const ratesContent =
    heading(
      'Quản lý gói lãi suất',
      'Cấu hình chương trình và điều kiện kỳ hạn lưu trong cơ sở dữ liệu.',
      '<div class="row">' +
        (weightGeneratorOpen
          ? ''
          : btn('Tạo trọng số trả góp', 'id="openWeightGenerator"')) +
        btn('+ Thêm gói', 'id="cfgNewRate"', true) +
        '</div>'
    ) +
    cfgButtons('rates') +
    card('Danh sách chương trình', packagesTable + cfgVersion(state)) +
    (p
      ? card(
          'Kỳ hạn · ' + esc(p.label),
          '<div class="between" style="margin-bottom:12px"><p>Chọn một gói ở bảng trên để sửa hệ số và hạn mức.</p>' +
            btn('+ Thêm kỳ hạn', 'id="cfgNewTerm"', true) +
            '</div>' +
            table(
              ['Tháng', 'Hệ số BH', 'Trả trước (%)', 'Khoản vay (đ)', 'Thao tác'],
              p.entries.map((t, i) => [
                num(t.tenor),
                t.coef == null ? '—' : esc(t.coef),
                cfgRange(t.minPercent, t.maxPercent),
                cfgRange(t.minLoan, t.maxLoan),
                editButtons('term', i, p.entries.length > 1)
              ])
            )
        )
      : '')
  const pageContent = weightGeneratorOpen
    ? '<div class="weight-workspace"><div class="weight-manager">' +
      ratesContent +
      '</div><aside class="weight-generator-pane card"><div class="between weight-generator-header"><div><h2>Tạo trọng số trả góp</h2><p>Nhập thông tin khoản vay và kỳ hạn để tính hệ số.</p></div>' +
      btn('Đóng', 'id="closeWeightGenerator"') +
      '</div><iframe title="Công cụ tạo trọng số trả góp" src="/createLoan.html?embed=1"></iframe></aside></div>'
    : ratesContent
  if (!content(pageContent, v)) return
  if (weightGeneratorOpen)
    action('closeWeightGenerator', async () => {
      if (
        !(await confirmAction(
          'Đóng công cụ tạo trọng số? Dữ liệu chưa lưu trong công cụ sẽ bị mất.',
          {
            title: 'Xác nhận đóng',
            confirmText: 'Đóng'
          }
        ))
      )
        return
      weightGeneratorOpen = false
      render()
    })
  else
    action('openWeightGenerator', () => {
      weightGeneratorOpen = true
      render()
    })
  action('cfgNewRate', () => ratePackageModal(state))
  action('cfgNewTerm', () => rateTermModal(state, selectedRate))
  cfgEvents('[data-pkg-select]', b => {
    selectedRate = keys[Number(b.dataset.pkgSelect)]
    render()
  })
  cfgEvents('[data-pkg-edit]', b =>
    ratePackageModal(state, keys[Number(b.dataset.pkgEdit)])
  )
  cfgEvents('[data-pkg-delete]', b => {
    const code = keys[Number(b.dataset.pkgDelete)]
    return cfgDelete(
      'rates',
      state,
      x => delete x[code],
      'Xóa gói ' + code + ' và toàn bộ kỳ hạn?'
    )
  })
  cfgEvents('[data-term-edit]', b =>
    rateTermModal(state, selectedRate, Number(b.dataset.termEdit))
  )
  cfgEvents('[data-term-delete]', b =>
    cfgDelete(
      'rates',
      state,
      x => x[selectedRate].entries.splice(Number(b.dataset.termDelete), 1),
      'Xóa kỳ hạn này?'
    )
  )
}
const conditionFields = (c = {}, prefix = '', title = '') =>
  (title ? '<h3>' + title + '</h3>' : '') +
  '<div class="grid two">' +
  field(
    'DP tối thiểu (≥ %)',
    prefix + 'minDP',
    'number',
    c.minDP ?? '',
    'min="0" max="100" step="any"'
  ) +
  field(
    'DP tối đa (≤ %)',
    prefix + 'maxDP',
    'number',
    c.maxDP ?? '',
    'min="0" max="100" step="any"'
  ) +
  field(
    'DP nhỏ hơn (< %)',
    prefix + 'maxDPExclusive',
    'number',
    c.maxDPExclusive ?? '',
    'min="0" max="100" step="any"'
  ) +
  '</div>' +
  area(
    'Chứng từ (mỗi dòng một loại)',
    prefix + 'docs',
    (c.documents || []).join('\n')
  )
function parseCondition (b, prefix = '') {
  const c = {
    documents: String(b[prefix + 'docs'] || '')
      .split(/\r?\n/)
      .map(x => x.trim())
      .filter(Boolean)
  }
  for (const k of ['minDP', 'maxDP', 'maxDPExclusive'])
    if (optNum(b[prefix + k]) != null) c[k] = optNum(b[prefix + k])
  if (!c.documents.length) throw Error('Nhập ít nhất một loại chứng từ')
  return c
}
function ruleModal (state, index = null) {
  const r = index === null ? null : state.value[index]
  showModal(
    r ? 'Sửa khoảng khoản vay' : 'Thêm nhóm quy tắc',
    '<form class="form" id="cfgRule"><div class="grid two">' +
      field(
        'Khoản vay tối thiểu (đ)',
        'minFA',
        'money',
        r?.minFA ?? '',
        'required min="0" max="1000000000" step="1"'
      ) +
      field(
        'Khoản vay tối đa (đ)',
        'maxFA',
        'money',
        r?.maxFA ?? '',
        'min="0" max="1000000000" step="1"'
      ) +
      '</div>' +
      (r
        ? note(
            r.conditions
              ? 'Áp dụng tất cả dòng xe.'
              : 'Tách điều kiện theo dòng xe.'
          )
        : select(
            'Phạm vi áp dụng',
            'mode',
            [
              ['all', 'Tất cả dòng xe'],
              ['vehicle', 'Tách xe thường / rủi ro thấp']
            ],
            'all',
            'id="cfgRuleMode"'
          ) +
          '<div id="cfgAll">' +
          conditionFields({}, 'a', 'Điều kiện đầu tiên') +
          '</div><div id="cfgVehicle" hidden>' +
          conditionFields({}, 'n', 'Xe thường') +
          conditionFields({}, 'l', 'Xe rủi ro thấp') +
          '</div>') +
      cfgPermission() +
      submit('Lưu quy tắc') +
      '</form>'
  )
  if (!r)
    $('#cfgRuleMode').onchange = e => {
      $('#cfgAll').hidden = e.target.value !== 'all'
      $('#cfgVehicle').hidden = e.target.value !== 'vehicle'
    }
  bindForm('cfgRule', async (b, f) => {
    cfgRequire(f)
    const value = configClone(state.value)
    const range = { minFA: Number(b.minFA), maxFA: optNum(b.maxFA) }
    if (r) Object.assign(value[index], range)
    else {
      const rule =
        b.mode === 'all'
          ? { ...range, conditions: [parseCondition(b, 'a')] }
          : {
              ...range,
              vehicleRules: {
                normal: [parseCondition(b, 'n')],
                low_risk: [parseCondition(b, 'l')]
              }
            }
      value.push(rule)
      selectedRule = value.length - 1
    }
    await cfgSave('documents', state, value)
  })
}
function conditionsFor (r, kind) {
  return kind === 'all' ? r.conditions : r.vehicleRules[kind]
}
function conditionModal (state, ruleIndex, kind, i = null) {
  const array = conditionsFor(state.value[ruleIndex], kind),
    c = i === null ? {} : array[i]
  showModal(
    i === null ? 'Thêm điều kiện' : 'Sửa điều kiện',
    '<form class="form" id="cfgCondition">' +
      conditionFields(c) +
      note('Chọn một hoặc nhiều giới hạn DP. Để trống nếu không giới hạn.') +
      cfgPermission() +
      submit('Lưu điều kiện') +
      '</form>'
  )
  bindForm('cfgCondition', async (b, f) => {
    cfgRequire(f)
    const value = configClone(state.value),
      a = conditionsFor(value[ruleIndex], kind),
      c = parseCondition(b)
    if (i === null) a.push(c)
    else a[i] = c
    await cfgSave('documents', state, value)
  })
}
const dpText = c =>
  [
    c.minDP != null ? '≥ ' + c.minDP + '%' : '',
    c.maxDP != null ? '≤ ' + c.maxDP + '%' : '',
    c.maxDPExclusive != null ? '< ' + c.maxDPExclusive + '%' : ''
  ]
    .filter(Boolean)
    .join(' · ') || 'Mọi tỷ lệ'
async function adminDocRules (v) {
  const state = await api('/admin/config/documents'),
    rules = state.value
  selectedRule = Math.max(0, Math.min(selectedRule, rules.length - 1))
  const r = rules[selectedRule],
    rows = rules.map((x, i) => [
      '<button class="btn sm ' +
        (i === selectedRule ? 'primary' : '') +
        '" data-rule-select="' +
        i +
        '">' +
        (i + 1) +
        '</button>',
      money(x.minFA),
      x.maxFA == null ? 'Không giới hạn' : money(x.maxFA),
      x.conditions ? 'Toàn bộ xe' : 'Theo dòng xe',
      reorderButtons('rule', i, rules.length),
      editButtons('rule', i)
    ])
  let sections = ''
  const kinds = r ? (r.conditions ? ['all'] : ['normal', 'low_risk']) : []
  for (const kind of kinds) {
    const a = conditionsFor(r, kind)
    sections += card(
      kind === 'all'
        ? 'Điều kiện mọi dòng xe'
        : kind === 'normal'
        ? 'Xe thường'
        : 'Xe rủi ro thấp',
      '<div class="between" style="margin-bottom:12px"><p>Điều kiện được kiểm tra theo thứ tự trên xuống.</p><button class="btn primary" data-condition-new="' +
        kind +
        '">+ Thêm điều kiện</button></div>' +
        table(
          ['Thứ tự', 'Tỷ lệ trả trước', 'Chứng từ', 'Ưu tiên', 'Thao tác'],
          a.map((c, i) => [
            String(i + 1),
            esc(dpText(c)),
            c.documents.map(d => pill(d)).join(' '),
            reorderButtons('cond-' + kind, i, a.length),
            editButtons('cond-' + kind, i, a.length > 1)
          ])
        )
    )
  }
  if (
    !content(
      heading(
        'Quản lý chứng từ',
        'Điều kiện khoản vay, tỷ lệ trả trước và chứng từ được lưu thành các bảng riêng.',
        btn('+ Thêm nhóm', 'id="cfgNewRule"', true)
      ) +
        cfgButtons('documents') +
        card(
          'Nhóm khoản vay',
          note(
            'Nếu có khoảng chồng lấn, quy tắc đứng trước sẽ được dùng. Sắp xếp bằng nút ↑ ↓.'
          ) +
            '<br>' +
            table(
              [
                'Thứ tự',
                'Từ khoản vay',
                'Đến khoản vay',
                'Phạm vi',
                'Ưu tiên',
                'Thao tác'
              ],
              rows
            ) +
            cfgVersion(state)
        ) +
        sections,
      v
    )
  )
    return
  action('cfgNewRule', () => ruleModal(state))
  cfgEvents('[data-rule-select]', b => {
    selectedRule = Number(b.dataset.ruleSelect)
    render()
  })
  cfgEvents('[data-rule-edit]', b =>
    ruleModal(state, Number(b.dataset.ruleEdit))
  )
  cfgEvents('[data-rule-delete]', b =>
    cfgDelete(
      'documents',
      state,
      x => x.splice(Number(b.dataset.ruleDelete), 1),
      'Xóa nhóm và tất cả điều kiện?'
    )
  )
  for (const [name, delta] of [
    ['up', -1],
    ['down', 1]
  ])
    cfgEvents('[data-rule-' + name + ']', b => {
      const i = Number(b.getAttribute('data-rule-' + name)),
        value = configClone(rules)
      moveItem(value, i, delta)
      selectedRule = i + delta
      return cfgSave('documents', state, value)
    })
  cfgEvents('[data-condition-new]', b =>
    conditionModal(state, selectedRule, b.dataset.conditionNew)
  )
  for (const kind of kinds) {
    for (const op of ['edit', 'delete', 'up', 'down']) {
      const attr = 'data-cond-' + kind + '-' + op
      cfgEvents('[' + attr + ']', b => {
        const i = Number(b.getAttribute(attr))
        if (op === 'edit') return conditionModal(state, selectedRule, kind, i)
        if (op === 'delete')
          return cfgDelete(
            'documents',
            state,
            x => conditionsFor(x[selectedRule], kind).splice(i, 1),
            'Xóa điều kiện chứng từ?'
          )
        const value = configClone(rules)
        moveItem(
          conditionsFor(value[selectedRule], kind),
          i,
          op === 'up' ? -1 : 1
        )
        return cfgSave('documents', state, value)
      })
    }
  }
}
function linkModal (state, i = null) {
  const l = i === null ? {} : state.value[i]
  showModal(
    i === null ? 'Thêm liên kết' : 'Sửa liên kết',
    '<form class="form" id="cfgLink">' +
      field(
        'Tên liên kết',
        'title',
        'text',
        l.title || '',
        'required maxlength="150"'
      ) +
      field(
        'URL HTTPS',
        'url',
        'url',
        l.url || '',
        'required maxlength="1500"'
      ) +
      area('Mô tả', 'description', l.description || '') +
      cfgPermission() +
      submit('Lưu liên kết') +
      '</form>'
  )
  bindForm('cfgLink', async (b, f) => {
    cfgRequire(f)
    const value = configClone(state.value)
    const item = { title: b.title, url: b.url, description: b.description }
    if (i === null) value.push(item)
    else value[i] = item
    await cfgSave('links', state, value)
  })
}
async function adminLinks (v) {
  const state = await api('/admin/config/links'),
    rows = state.value
  if (
    !content(
      heading(
        'Quản lý liên kết',
        'Thêm, sửa, xóa và sắp xếp liên kết được cấp quyền trên server.',
        btn('+ Thêm liên kết', 'id="cfgNewLink"', true)
      ) +
        cfgButtons('links') +
        card(
          'Danh mục liên kết',
          table(
            ['Tên', 'Đường dẫn', 'Mô tả', 'Thứ tự', 'Thao tác'],
            rows.map((l, i) => [
              esc(l.title),
              '<span style="overflow-wrap:anywhere">' + esc(l.url) + '</span>',
              esc(l.description),
              reorderButtons('link', i, rows.length),
              editButtons('link', i)
            ])
          ) + cfgVersion(state)
        ),
      v
    )
  )
    return
  action('cfgNewLink', () => linkModal(state))
  cfgEvents('[data-link-edit]', b =>
    linkModal(state, Number(b.dataset.linkEdit))
  )
  cfgEvents('[data-link-delete]', b =>
    cfgDelete(
      'links',
      state,
      x => x.splice(Number(b.dataset.linkDelete), 1),
      'Xóa liên kết này?'
    )
  )
  for (const [op, delta] of [
    ['up', -1],
    ['down', 1]
  ])
    cfgEvents('[data-link-' + op + ']', b => {
      const i = Number(b.getAttribute('data-link-' + op)),
        value = configClone(rows)
      moveItem(value, i, delta)
      return cfgSave('links', state, value)
    })
}
async function adminConfig (v) {
  const r = await api('/admin/config')
  const missing = Object.keys(cfgMeta).filter(key => {
    const item = r.items.find(x => x.key === key)
    return !item || item.source !== 'database' || Number(item.count) === 0
  })
  if (
    !content(
      heading(
        'Cấu hình dữ liệu',
        'Quản lý trực tiếp các bảng nghiệp vụ trong ' +
          (r.engine === 'postgresql' ? 'PostgreSQL' : 'SQLite') +
          '.'
      ) +
        cfgButtons('') +
        note(
          missing.length
            ? 'Chưa có dữ liệu trong database: ' + missing.map(key => cfgMeta[key][0]).join(', ') + '. Nhập dữ liệu hoặc tạo cấu hình trên trang quản trị.'
            : 'Lãi suất, chứng từ và liên kết được lấy trực tiếp từ database.',
          missing.length > 0
        ) +
        card(
          'Trạng thái cấu hình',
          table(
            ['Loại', 'Nguồn', 'Số bản ghi', 'Phiên bản', 'Cập nhật'],
            r.items.map(x => [
              esc(cfgMeta[x.key]?.[0] || 'Lịch làm việc'),
              esc(
                x.source === 'database'
                  ? 'Database'
                  : x.source === 'local'
                  ? 'File local'
                  : 'Chưa cấu hình'
              ),
              num(x.count),
              x.revision ?? '—',
              date(x.updatedAt)
            ])
          )
        ) +
        card(
          'Nhập dữ liệu cũ một lần',
          '<form class="form" id="configForm">' +
            select('Loại dữ liệu', 'key', [
              ['rates', 'Gói lãi suất'],
              ['documents', 'Quy tắc chứng từ'],
              ['links', 'Liên kết'],
              ['schedule', 'Lịch làm việc']
            ]) +
            '<label><span>Chọn file JSON đúng cấu trúc</span><input type="file" name="file" accept=".json,application/json" required></label>' +
            check(
              'Tôi có quyền sử dụng và lưu dữ liệu này trên hệ thống.',
              'confirmPermission'
            ) +
            submit('Nhập vào database') +
            '</form><p style="margin-top:15px">Nếu đã có dữ liệu, nhập sẽ thay thế loại đã chọn. Hãy sao lưu trước khi nhập.</p>'
        ) +
        card(
          'API chuyển đổi địa chỉ',
          note(
            r.addressConfigured
              ? 'Đã thiết lập khóa API phía server.'
              : 'Chưa thiết lập ADDRESS_API_KEY; không nhập khóa trong trình duyệt.',
            !r.addressConfigured
          )
        ),
      v
    )
  )
    return
  bindForm('configForm', async (b, f) => {
    const file = f.elements.file.files[0]
    if (!file || file.size > 480000) throw Error('File JSON tối đa 480 KB')
    if (!f.elements.confirmPermission.checked)
      throw Error('Cần xác nhận quyền sử dụng')
    const value = JSON.parse(await file.text()),
      item = r.items.find(x => x.key === b.key)
    if (
      item.count > 0 &&
      !(await confirmAction(
        'Thay thế dữ liệu DB hiện tại bằng file đã chọn?',
        {
          title: 'Xác nhận thay thế',
          confirmText: 'Thay thế'
        }
      ))
    )
      return
    await api('/admin/config/' + b.key, 'PUT', {
      value,
      revision: item.revision ?? item.updatedAt,
      confirmPermission: true
    })
    toast('Đã nhập dữ liệu vào database')
    render()
  })
}

function bonusResultHtml(r){
  const labels=r.scheme==='MC'?['A · Doanh số','B · Target','C · Bảo hiểm']:['A · Doanh số','B · Target','C · Ngành hàng','D · Bảo hiểm']
  const values=r.scheme==='MC'?[r.components.A,r.components.B,r.components.C]:[r.components.A,r.components.B,r.components.C,r.components.D]
  const details=r.details||{}
  return '<div class="grid four">'+labels.map((l,i)=>stat(l,money(values[i]),i===0?'Sau hệ số PR / HSRR':i===1?'Mức thưởng × hệ số target':i===2&&r.scheme==='MC'?'Tổng thưởng bảo hiểm':'Theo bảng chính sách','₫')).join('')+'</div><div class="card"><div class="between"><div><span class="caption">TỔNG THƯỞNG SI · '+esc(r.scheme)+' · '+esc(r.period)+'</span><div class="number mono" style="font-size:32px">'+money(r.total)+'</div></div><span class="pill green">Đã lưu DB · v'+esc(r.configVersion)+'</span></div><p class="caption">'+esc(r.formula)+'</p></div><div class="grid two">'+card('Chi tiết hệ số','<p>Thưởng doanh số trước hệ số: <b>'+money(details.rawSales)+'</b></p>'+(r.scheme==='MC'?'<p>HSRR PR3/PR6: <b>'+esc(details.hsrr)+'</b></p>':'<p>Hệ số PR3/PR6: <b>'+esc(details.prCoefficient)+'</b></p><p>Hệ số ngành hàng: <b>'+esc(details.industryCoefficient)+'</b></p>')+'<p>Target: <b>'+num(details.target?.targetAmount)+' triệu</b> · Thực đạt: <b>'+num(details.target?.actualAmount)+' triệu</b></p><p>% đạt: <b>'+num(details.target?.achievementPercent)+'%</b> · Mức thưởng: <b>'+money(details.target?.baseReward)+' × '+esc(details.target?.multiplier)+'</b></p>')+card('Hợp đồng được tính',table(['Mã HĐ','Nhóm','Giải ngân','Kỳ hạn','Tỷ lệ gốc','Tỷ lệ áp dụng',...(r.scheme==='MC'?['HĐ lễ']:[]),'Thưởng DS','Thưởng BH'],r.contracts.map(c=>[esc(c.contractNo),esc(c.group),money(c.disbursedAmount),num(c.tenor)+' tháng',num(c.commissionRate)+'%',num(c.appliedRate)+'%',...(r.scheme==='MC'?[c.holiday?'300%':'—']:[]),money(c.salesBonus),money(c.insuranceBonus)])))+'</div>'
}
async function bonusPage(v){
  const period=bonusPeriod||month||today.slice(0,7),scheme=bonusScheme
  bonusPeriod=period;month=period
  const [data,history]=await Promise.all([api('/bonus/contracts?period='+encodeURIComponent(period)+'&scheme='+scheme),api('/bonus/history?scheme='+scheme)])
  const isMC=scheme==='MC',ready=data.items.filter(x=>x.ready).length
  const metricHtml=isMC
    ? '<p>PR3 / PR6: <b>'+esc(data.metrics.pr3NA?'N/A':data.metrics.pr3+'%')+' / '+esc(data.metrics.pr6NA?'N/A':data.metrics.pr6+'%')+'</b></p>'
    : '<p>PR3 / PR6: <b>'+esc(data.metrics.pr3NA?'N/A':data.metrics.pr3+'%')+' / '+esc(data.metrics.pr6NA?'N/A':data.metrics.pr6+'%')+'</b></p><p>Target ngành hàng chính: <b>'+num(data.metrics.mainIndustryPercent)+'%</b> · Target tổng: <b>'+num(data.metrics.totalPercent)+'%</b></p>'
  const contractRows=data.items.map(c=>'<tr><td><input type="checkbox" data-bonus-customer="'+esc(c.id)+'" '+(c.ready?'checked':'disabled')+' aria-label="Chọn hợp đồng"></td><td><b>'+esc(c.name)+'</b><span class="caption">'+esc(c.contract_code||'Chưa có mã HĐ')+'</span></td><td>'+money(c.loan)+'</td><td>'+esc(c.bonus_group||'—')+'</td><td>'+num(c.tenor||0)+' tháng</td><td>'+(c.insured?'Có':'Không')+'</td>'+(isMC?'<td>'+(c.holiday?'300%':'—')+'</td>':'')+'<td>'+(c.ready?'<span class="pill green">Đủ dữ liệu</span>':'<span class="pill amber">'+esc(c.issue)+'</span> <button class="btn sm" type="button" data-bonus-edit="'+esc(c.id)+'">Sửa hồ sơ</button>')+'</td></tr>').join('')
  const tableHtml=data.items.length?'<div class="tablewrap"><table><thead><tr><th>Chọn</th><th>Khách hàng / Mã HĐ</th><th>Giải ngân</th><th>Nhóm</th><th>Kỳ hạn</th><th>Bảo hiểm</th>'+(isMC?'<th>HĐ lễ</th>':'')+'<th>Trạng thái</th></tr></thead><tbody>'+contractRows+'</tbody></table></div>':empty('Chưa có hợp đồng giải ngân','Hãy kiểm tra mục Khách hàng và ngày giải ngân của tháng này.')
  const targetLabel=isMC?'Target MC + DL':'Target DL'
  const actualLabel=isMC?'Doanh số giải ngân MC + DL':'Doanh số giải ngân DL'
  const summary=card('Dữ liệu tự động lấy từ CRM','<div class="grid three">'+stat(targetLabel,num(data.targetAmount)+' triệu','Lấy từ mục Chỉ tiêu','◎')+stat(actualLabel,num(data.actualAmount)+' triệu','Tự cộng theo ngày giải ngân','✓')+stat('Hợp đồng đủ dữ liệu',num(ready)+' / '+num(data.items.length),'Từ danh sách khách hàng','▤')+'</div>'+metricHtml+'<p class="caption">'+(isMC?'Target và doanh số thực tế dùng tổng MC + DL.':'Target và doanh số thực tế dùng riêng DL.')+' Các PR và tỷ lệ ngành hàng lấy từ mục Chỉ tiêu của tháng.</p>')
  const form='<form class="form" id="bonusForm">'+field('Kỳ tính thưởng','period','month',period,'required id="bonusPeriod"')+summary+'<div class="between"><div><h3>Hợp đồng đã giải ngân</h3><p class="caption">Tự lấy từ Khách hàng theo tháng giải ngân và scheme. Không cần nhập lại thông tin hợp đồng.</p></div>'+btn('Chọn / bỏ chọn tất cả','id="bonusSelectAll"')+'</div>'+tableHtml+(data.items.some(x=>!x.ready)?note('Một số hồ sơ thiếu nhóm thưởng hoặc kỳ hạn. Hãy vào Khách hàng → Sửa để bổ sung; không cần nhập lại ở đây.',true):'')+(data.targetAmount<=0?note('Chưa có chỉ tiêu tháng. Vào mục Chỉ tiêu để nhập target trước khi tính thưởng.',true):'')+submit('Tính thưởng và lưu kỳ')+'</form>'
  if(!content(heading('Tính thưởng SI','Tự động lấy hợp đồng, target và hệ số đã nhập trong CRM / Chỉ tiêu.')+'<div class="toolbar">'+btn('MC – Xe','id="bonusTabMC" '+(isMC?'disabled':''),isMC)+btn('DL – Tiền mặt','id="bonusTabDL" '+(!isMC?'disabled':''),!isMC)+'</div>'+card('Thông tin kỳ tính thưởng',form)+'<div id="bonusResult"></div>'+card('Lịch sử tính thưởng gần đây',table(['Kỳ','Scheme','Phiên bản','Tổng thưởng','Thời gian'],history.map(x=>[esc(x.period),esc(x.scheme_code),'v'+esc(x.scheme_version),money(x.total_amount),date(x.created_at)]))),v))return
  action('bonusTabMC',()=>{bonusScheme='MC';render()})
  action('bonusTabDL',()=>{bonusScheme='DL';render()})
  action('bonusSelectAll',()=>{const boxes=[...document.querySelectorAll('[data-bonus-customer]:not(:disabled)')],all=boxes.every(x=>x.checked);boxes.forEach(x=>x.checked=!all)})
  document.querySelectorAll('[data-bonus-edit]').forEach(b=>b.onclick=async()=>{try{customerModal(await api('/customers/'+b.dataset.bonusEdit))}catch(e){toast(e.message,true)}})
  $('#bonusPeriod').onchange=e=>{bonusPeriod=e.target.value;month=bonusPeriod;render()}
  bindForm('bonusForm',async(b,f)=>{
    const customerIds=[...f.querySelectorAll('[data-bonus-customer]:checked')].map(x=>x.dataset.bonusCustomer)
    if(!customerIds.length)throw Error('Chọn ít nhất một hợp đồng đủ dữ liệu để tính thưởng')
    const result=await api('/bonus/calculate','POST',{scheme,period:b.period,customerIds})
    $('#bonusResult').innerHTML=bonusResultHtml(result)
    toast('Đã tính và lưu kết quả thưởng SI')
  })
}

const cfgKey=path=>'cfg_'+path.replaceAll('.','_')
function cfgInput(path,value,step='any'){
  return '<input type="number" required min="0" step="'+step+'" name="'+cfgKey(path)+'" value="'+esc(value)+'" style="min-width:76px;text-align:right">'
}
function cfgArrayEditor(title,path,labels,values){
  return card(title,'<div class="tablewrap"><table><thead><tr><th>Thông số</th>'+labels.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody><tr><th>Giá trị</th>'+values.map((v,i)=>'<td>'+cfgInput(path+'.'+i,v)+'</td>').join('')+'</tr></tbody></table></div>')
}
function cfgPairedEditor(title,thresholdPath,rewardPath,thresholds,rewards,labels,rewardLabel='Mức thưởng / hệ số'){
  return card(title,'<div class="tablewrap"><table><thead><tr><th>Thông số</th>'+labels.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody><tr><th>Ngưỡng (triệu / %)</th>'+thresholds.map((v,i)=>'<td>'+cfgInput(thresholdPath+'.'+i,v)+'</td>').join('')+'</tr><tr><th>'+esc(rewardLabel)+'</th>'+rewards.map((v,i)=>'<td>'+cfgInput(rewardPath+'.'+i,v)+'</td>').join('')+'</tr></tbody></table></div>')
}
function cfgMatrixEditor(title,path,rowLabels,colLabels,values){
  return card(title,'<div class="tablewrap"><table><thead><tr><th>Hàng / Cột</th>'+colLabels.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rowLabels.map((label,r)=>'<tr><th>'+esc(label)+'</th>'+colLabels.map((_,c)=>'<td>'+cfgInput(path+'.'+r+'.'+c,values[r][c])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>')
}
function cfgGroupMatrixEditor(title,path,groups,colLabels,values){
  return card(title,'<div class="tablewrap"><table><thead><tr><th>Nhóm / Kỳ hạn</th>'+colLabels.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+groups.map((g,r)=>'<tr><th>'+esc(g)+'</th>'+colLabels.map((_,c)=>'<td>'+cfgInput(path+'.'+g+'.'+c,values[r][c])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>')
}
function cfgThresholdAndMatrix(title,threshold1Path,threshold1,threshold1Label,threshold2Path,threshold2,threshold2Label,matrixPath,rowLabels,colLabels,values){
  return card(title,'<div class="grid two">'+cfgArrayEditor(threshold1Label,threshold1Path,threshold1.map((_,i)=>'Mốc '+(i+1)),threshold1)+cfgArrayEditor(threshold2Label,threshold2Path,threshold2.map((_,i)=>'Mốc '+(i+1)),threshold2)+'</div>'+cfgMatrixEditor('Bảng hệ số',matrixPath,rowLabels,colLabels,values))
}
function bonusConfigEditor(scheme,cfg){
  const common=cfgPairedEditor('A. Thưởng target theo doanh số giải ngân (triệu đồng)','target.baseThresholds','target.baseRewards',cfg.target.baseThresholds,cfg.target.baseRewards,cfg.target.baseThresholds.map(x=>'≥ '+x),'Mức thưởng (VNĐ)')+
    cfgPairedEditor('B. Hệ số vượt target','target.achievementThresholds','target.achievementMultipliers',cfg.target.achievementThresholds,cfg.target.achievementMultipliers,cfg.target.achievementThresholds.map(x=>'≥ '+x+'%'),'Hệ số vượt target')
  if(scheme==='MC'){
    const tenors=['<9','9','10','11','12','13','14','15','16','17','18','>18']
    return cfgGroupMatrixEditor('A. Tỷ lệ thưởng doanh số theo nhóm và kỳ hạn (%)','commission.rates',['A','B','C','D','E'],tenors,['A','B','C','D','E'].map(g=>cfg.commission.rates[g]))+
      cfgThresholdAndMatrix('B. Ma trận HSRR MC','hsrr.pr3',cfg.hsrr.pr3,'Ngưỡng PR3 (%)','hsrr.pr6',cfg.hsrr.pr6,'Ngưỡng PR6 (%)','hsrr.values',['<'+cfg.hsrr.pr3[0],...cfg.hsrr.pr3.map(x=>'≥'+x),'N/A'],['<'+cfg.hsrr.pr6[0],...cfg.hsrr.pr6.map(x=>'≥'+x),'N/A'],cfg.hsrr.values)+
      common+
      cfgArrayEditor('Ngưỡng khoản vay bảo hiểm (triệu đồng)','insurance.loanThresholds',cfg.insurance.loanThresholds.map(x=>'Mốc '+x),cfg.insurance.loanThresholds)+cfgMatrixEditor('C. Bảng thưởng bảo hiểm MC (VNĐ)','insurance.rewards',['Dưới 12 triệu','Từ 12 triệu','Từ 25 triệu','Từ 50 triệu'],['Kỳ hạn <12','Kỳ hạn ≥12'],cfg.insurance.rewards)
  }
  const tenors=['<12','≥12','≥15','≥18','≥24']
  return cfgArrayEditor('Ngưỡng kỳ hạn áp dụng cho thưởng doanh số DL (tháng)','commission.tenorThresholds',cfg.commission.tenorThresholds.map(x=>'≥ '+x+' tháng'),cfg.commission.tenorThresholds)+cfgGroupMatrixEditor('A. Tỷ lệ thưởng doanh số theo nhóm và kỳ hạn (%)','commission.rates',['A','B','C','D'],tenors,['A','B','C','D'].map(g=>cfg.commission.rates[g]))+
    cfgThresholdAndMatrix('B. Ma trận PR3 / PR6','pr.pr3',cfg.pr.pr3,'Ngưỡng PR3 (%)','pr.pr6',cfg.pr.pr6,'Ngưỡng PR6 (%)','pr.values',['<'+cfg.pr.pr3[0],...cfg.pr.pr3.map(x=>'≥'+x),'N/A'],['<'+cfg.pr.pr6[0],...cfg.pr.pr6.map(x=>'≥'+x),'N/A'],cfg.pr.values)+
    common+
    cfgThresholdAndMatrix('C. Hệ số ngành hàng chính và tổng','industry.mainThresholds',cfg.industry.mainThresholds,'Ngưỡng ngành hàng chính (%)','industry.totalThresholds',cfg.industry.totalThresholds,'Ngưỡng target tổng (%)','industry.values',['<'+cfg.industry.mainThresholds[0],...cfg.industry.mainThresholds.map(x=>'≥'+x)],['<'+cfg.industry.totalThresholds[0],...cfg.industry.totalThresholds.map(x=>'≥'+x)],cfg.industry.values)+
    cfgThresholdAndMatrix('D. Thưởng bảo hiểm DL (VNĐ)','insurance.loanThresholds',cfg.insurance.loanThresholds,'Ngưỡng khoản vay (triệu)','insurance.tenorThresholds',cfg.insurance.tenorThresholds,'Ngưỡng kỳ hạn (tháng)','insurance.rewards',['Dưới 12 triệu','Từ 12 triệu','Từ 25 triệu','Từ 50 triệu'],['≥12 tháng','≥15 tháng','≥18 tháng'],cfg.insurance.rewards)
}
function readBonusConfig(f,base,scheme){
  const cfg=JSON.parse(JSON.stringify(base))
  const val=path=>{const el=f.elements[cfgKey(path)];if(!el||el.value==='')throw Error('Thiếu dữ liệu cấu hình: '+path);const n=Number(el.value);if(!Number.isFinite(n)||n<0)throw Error('Giá trị cấu hình không hợp lệ: '+path);return n}
  const arr=(path,values)=>values.map((_,i)=>val(path+'.'+i))
  const matrix=(path,values)=>values.map((row,r)=>row.map((_,c)=>val(path+'.'+r+'.'+c)))
  cfg.name=f.elements.policyName.value.trim();if(!cfg.name)throw Error('Vui lòng nhập tên chính sách')
  if(scheme==='MC'){
    for(const g of ['A','B','C','D','E'])cfg.commission.rates[g]=arr('commission.rates.'+g,cfg.commission.rates[g])
    cfg.hsrr.pr3=arr('hsrr.pr3',cfg.hsrr.pr3);cfg.hsrr.pr6=arr('hsrr.pr6',cfg.hsrr.pr6);cfg.hsrr.values=matrix('hsrr.values',cfg.hsrr.values)
    cfg.target.baseThresholds=arr('target.baseThresholds',cfg.target.baseThresholds);cfg.target.baseRewards=arr('target.baseRewards',cfg.target.baseRewards);cfg.target.achievementThresholds=arr('target.achievementThresholds',cfg.target.achievementThresholds);cfg.target.achievementMultipliers=arr('target.achievementMultipliers',cfg.target.achievementMultipliers)
    cfg.insurance.loanThresholds=arr('insurance.loanThresholds',cfg.insurance.loanThresholds);cfg.insurance.rewards=matrix('insurance.rewards',cfg.insurance.rewards)
  }else{
    for(const g of ['A','B','C','D'])cfg.commission.rates[g]=arr('commission.rates.'+g,cfg.commission.rates[g])
    cfg.commission.tenorThresholds=arr('commission.tenorThresholds',cfg.commission.tenorThresholds)
    cfg.pr.pr3=arr('pr.pr3',cfg.pr.pr3);cfg.pr.pr6=arr('pr.pr6',cfg.pr.pr6);cfg.pr.values=matrix('pr.values',cfg.pr.values)
    cfg.target.baseThresholds=arr('target.baseThresholds',cfg.target.baseThresholds);cfg.target.baseRewards=arr('target.baseRewards',cfg.target.baseRewards);cfg.target.achievementThresholds=arr('target.achievementThresholds',cfg.target.achievementThresholds);cfg.target.achievementMultipliers=arr('target.achievementMultipliers',cfg.target.achievementMultipliers)
    cfg.industry.mainThresholds=arr('industry.mainThresholds',cfg.industry.mainThresholds);cfg.industry.totalThresholds=arr('industry.totalThresholds',cfg.industry.totalThresholds);cfg.industry.values=matrix('industry.values',cfg.industry.values)
    cfg.insurance.loanThresholds=arr('insurance.loanThresholds',cfg.insurance.loanThresholds);cfg.insurance.tenorThresholds=arr('insurance.tenorThresholds',cfg.insurance.tenorThresholds);cfg.insurance.rewards=matrix('insurance.rewards',cfg.insurance.rewards)
  }
  return cfg
}
async function adminBonus(v){
  const all=await api('/admin/bonus/config'),active=all.filter(x=>x.active),scheme=bonusScheme,selected=active.find(x=>x.scheme_code===scheme)||active[0]
  if(!selected){content(card('Chưa có cấu hình thưởng',note('Chạy migration database để khởi tạo bảng thưởng SI.',true)),v);return}
  const next=new Date();next.setDate(1);next.setMonth(next.getMonth()+1);const effectiveDefault=next.getFullYear()+'-'+String(next.getMonth()+1).padStart(2,'0')+'-01'
  const editor=bonusConfigEditor(scheme,selected.config)
  if(!content(heading('Cấu hình thưởng SI','Nhập trực tiếp vào bảng tỷ lệ và hệ số. Không cần biết JSON.')+'<div class="toolbar">'+btn('MC – Xe','id="adminBonusMC" '+(scheme==='MC'?'disabled':''),scheme==='MC')+btn('DL – Tiền mặt','id="adminBonusDL" '+(scheme==='DL'?'disabled':''),scheme==='DL')+'</div>'+card('Chính sách đang áp dụng','<p><b>'+esc(selected.name)+'</b> · phiên bản v'+esc(selected.version)+' · hiệu lực từ '+date(selected.effective_from)+'</p><p class="caption">Mỗi lần lưu sẽ tạo phiên bản mới. Các kỳ thưởng đã chốt vẫn giữ nguyên chính sách cũ.</p>')+'<form class="form" id="bonusConfigForm">'+card('Thông tin phiên bản',field('Tên chính sách','policyName','text',selected.name,'required maxlength="150"')+field('Ngày hiệu lực (phải là ngày đầu tháng)','effectiveFrom','date',effectiveDefault,'required'))+editor+card('Xác nhận áp dụng',check('Tôi đã kiểm tra các bảng tỷ lệ và xác nhận tạo phiên bản mới.','permission')+submit('Lưu cấu hình thưởng'))+'</form>'+card('Lịch sử phiên bản',table(['Scheme','Phiên bản','Hiệu lực từ','Trạng thái','Tên cấu hình'],all.map(x=>[esc(x.scheme_code),'v'+esc(x.version),date(x.effective_from),pill(x.active?'Đang áp dụng':'Lưu trữ'),esc(x.name)]))),v))return
  action('adminBonusMC',()=>{bonusScheme='MC';render()})
  action('adminBonusDL',()=>{bonusScheme='DL';render()})
  bindForm('bonusConfigForm',async(b,f)=>{
    if(!f.elements.permission.checked)throw Error('Vui lòng xác nhận đã kiểm tra chính sách')
    const config=readBonusConfig(f,selected.config,scheme)
    await api('/admin/bonus/config/'+scheme,'PUT',{expectedVersion:Number(selected.version),effectiveFrom:b.effectiveFrom,config})
    toast('Đã tạo phiên bản chính sách mới')
    render()
  })
}
function updateNotificationBadge (items) {
  const badge = $('#notificationBadge')
  if (!badge) return
  const unread = items.filter(item => !item.read).length
  badge.textContent = unread > 99 ? '99+' : String(unread)
  badge.hidden = unread === 0
}
function base64UrlToBytes (value) {
  const padding = '='.repeat((4 - (value.length % 4)) % 4),
    base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/'),
    raw = atob(base64)
  return Uint8Array.from(raw, char => char.charCodeAt(0))
}
const pages = {
  dashboard: async v => {
    if (!allowed('crm')) {
      content(
        heading('Tổng quan', 'Quản lý tài khoản và công cụ.') +
          card(
            'Xin chào, ' + esc(user.name),
            note(
              'Gói chưa có quyền CRM. Vào gói thuê bao để kiểm tra quyền truy cập.'
            ) + link('Gói thuê bao', 'subscription', true)
          ),
        v
      )
      return
    }
    const d = await api('/dashboard?month=' + month),
      m = metric(d)
    if (
      !content(
        heading(
          'Tổng quan',
          'Hiệu suất kinh doanh và công việc trong tháng.',
          monthInput()
        ) +
          '<section class="card hero"><div><h2>Xin chào, ' +
          esc(user.name) +
          '</h2><p>Theo dõi hồ sơ, doanh số và lịch chăm sóc khách hàng của bạn.</p></div>' +
          link('+ Thêm khách hàng', 'customers') +
          '</section><div class="grid four">' +
          stat('Doanh số MC + DL', money(m.total), 'Theo ngày giải ngân', '₫') +
          stat('Khách tiếp cận', num(m.contact), 'Trong tháng đã chọn', '♙') +
          stat('Hồ sơ đã duyệt', num(m.approved), 'Theo ngày tiếp cận', '✓') +
          stat(
            'Hoàn thành chỉ tiêu',
            m.goal ? pct(m.total, m.goal) + '%' : '—',
            m.goal ? 'Mục tiêu ' + money(m.goal) : 'Chưa đặt mục tiêu',
            '◎'
          ) +
          '</div><div class="grid split">' +
          card(
            'Tiến độ chỉ tiêu',
            '<div class="between"><strong style="font-size:24px">' +
              money(m.total) +
              '</strong>' +
              link('Cập nhật', 'targets') +
              '</div>' +
              bar('Xe máy (MC / 2W)', m.mc, Number(d.target.mc)) +
              bar('Tiền mặt (DL)', m.dl, Number(d.target.dl))
          ) +
          card(
            'Công việc cần theo dõi',
            '<div class="listitem"><div class="tool-icon">◉</div><div><b>' +
              num(d.due) +
              ' lịch chăm sóc đến hạn</b><p>Kiểm tra thông báo khách hàng</p></div>' +
              link('Xem', 'notifications') +
              '</div><div class="listitem"><div class="tool-icon">▤</div><div><b>' +
              num(d.contact.find(x => x.status === 'Chờ hồ sơ')?.n || 0) +
              ' hồ sơ chờ bổ sung</b><p>Chuẩn bị chứng từ còn thiếu</p></div></div>'
          ) +
          '</div><div class="grid two">' +
          tool('▥', 'Trả góp & chứng từ', 'Tính kỳ hạn, khoản góp và kiểm tra chứng từ', 'calculator') +
          tool('▤', 'Báo giá', 'Tạo phiếu tư vấn', 'quotes') +
          '</div>' +
          card(
            'Khách hàng gần đây',
            table(
              [
                'Khách hàng',
                'Sản phẩm',
                'Khoản vay',
                'Trạng thái',
                'Ngày tiếp cận'
              ],
              customerRows(d.recent)
            )
          ),
        v
      )
    )
      return
    monthBind()
  },
  customers: async v => {
    const r = await api(
      '/customers?page=' +
        customerPage +
        '&search=' +
        encodeURIComponent(customerSearch) +
        '&status=' +
        encodeURIComponent(customerStatus)
    )
    lastCustomerResult = r
    if (
      !content(
        heading(
          'Khách hàng',
          'Quản lý khách hàng, tiến trình hồ sơ và lịch chăm sóc.',
          btn('+ Thêm khách hàng', 'id="addCustomer"', true)
        ) +
          card(
            '',
            '<div class="toolbar"><input id="customerSearch" placeholder="Tìm tên, điện thoại, POS, mã HĐ…" aria-label="Tìm khách hàng" value="' +
              esc(customerSearch) +
              '">' +
              select(
                'Trạng thái',
                'filter',
                [['', 'Tất cả trạng thái'], ...status],
                customerStatus,
                'id="statusFilter"'
              ) +
              btn('Tìm kiếm', 'id="searchCustomer"') +
              btn('Xuất CSV', 'id="exportCustomers"') +
              '</div>' +
              table(
                [
                  'Khách hàng',
                  'Sản phẩm',
                  'Khoản vay',
                  'Trạng thái',
                  'Ngày tiếp cận',
                  'Nhóm / Kỳ hạn',
                  'Thao tác'
                ],
                customerRows(r.items, true)
              ) +
              '<div class="between" style="margin-top:16px"><span class="caption">' +
              num(r.total) +
              ' bản ghi · Trang ' +
              r.page +
              '/' +
              Math.max(1, Math.ceil(r.total / r.size)) +
              '</span><div class="row">' +
              btn(
                'Trước',
                'id="prevCustomer" ' + (r.page <= 1 ? 'disabled' : '')
              ) +
              btn(
                'Sau',
                'id="nextCustomer" ' +
                  (r.page * r.size >= r.total ? 'disabled' : '')
              ) +
              '</div></div>'
          ),
        v
      )
    )
      return
    action('addCustomer', () => customerModal())
    action('searchCustomer', () => {
      customerSearch = $('#customerSearch').value
      customerStatus = $('#statusFilter').value
      customerPage = 1
      render()
    })
    $('#customerSearch').onkeydown = e => {
      if (e.key === 'Enter') $('#searchCustomer').click()
    }
    $('#statusFilter').onchange = () => $('#searchCustomer').click()
    action('prevCustomer', () => {
      customerPage--
      render()
    })
    action('nextCustomer', () => {
      customerPage++
      render()
    })
    document.querySelectorAll('[data-customer]').forEach(
      b =>
        (b.onclick = async () => {
          try {
            customerModal(await api('/customers/' + b.dataset.customer))
          } catch (e) {
            toast(e.message, true)
          }
        })
    )
    document
      .querySelectorAll('[data-delete]')
      .forEach(
        b =>
          (b.onclick = () =>
            remove('/customers/' + b.dataset.delete, 'Xóa khách hàng này?'))
      )
    action('exportCustomers', exportCustomers)
  },
  targets: async v => {
    const g = await api('/targets/' + month)
    let sales = { mc: 0, dl: 0 }
    if (allowed('crm')) sales = metric(await api('/dashboard?month=' + month))
    if (!content(
      heading('Chỉ tiêu doanh số', 'Nhập chỉ tiêu và hệ số thực hiện một lần. Tính thưởng SI sẽ tự sử dụng dữ liệu này.', monthInput()) +
      '<div class="grid three">' +
      stat('Tổng chỉ tiêu', money(Number(g.mc) + Number(g.dl)), 'MC + DL', '◎') +
      stat('Đã đạt', money(sales.mc + sales.dl), 'Tự cộng từ hồ sơ đã giải ngân', '✓') +
      stat('Còn thiếu', money(Math.max(0, Number(g.mc) + Number(g.dl) - sales.mc - sales.dl)), 'So với chỉ tiêu', '₫') +
      '</div><form id="targetForm" class="form">' +
      '<div class="grid two">' +
      card('1. Chỉ tiêu doanh số', field('Target MC (VNĐ)','mc','money',g.mc,'required min="0" max="10000000000"') + field('Target DL (VNĐ)','dl','money',g.dl,'required min="0" max="10000000000"') + note('Target MC khi tính thưởng MC được hiểu là MC + DL. Target DL dùng riêng chỉ tiêu DL.')) +
      card('2. Hệ số PR3 / PR6', '<h3>MC – Xe máy</h3><div class="grid two">' + field('PR3 MC (%)','mc_pr3','number',g.mc_pr3 ?? 95,'required min="0" max="1000" step="any"') + field('PR6 MC (%)','mc_pr6','number',g.mc_pr6 ?? 95,'required min="0" max="1000" step="any"') + '</div><div class="row">'+check('PR3 MC không áp dụng','mc_pr3_na',!!g.mc_pr3_na)+check('PR6 MC không áp dụng','mc_pr6_na',!!g.mc_pr6_na)+'</div><hr><h3>DL – Nhân viên tư vấn</h3><div class="grid two">' + field('PR3 DL (%)','dl_pr3','number',g.dl_pr3 ?? 95,'required min="0" max="1000" step="any"') + field('PR6 DL (%)','dl_pr6','number',g.dl_pr6 ?? 95,'required min="0" max="1000" step="any"') + '</div><div class="row">'+check('PR3 DL không áp dụng','dl_pr3_na',!!g.dl_pr3_na)+check('PR6 DL không áp dụng','dl_pr6_na',!!g.dl_pr6_na)+'</div>') +
      card('3. Tỷ lệ hoàn thành target', '<div class="grid two">' + field('% Target ngành hàng chính MC/ED','main_industry_percent','number',g.main_industry_percent ?? 0,'readonly step="any"') + field('% Target tổng','total_percent','number',g.total_percent ?? 0,'readonly step="any"') + '</div><p class="caption">Tự tính theo doanh số giải ngân trong tháng: ngành hàng chính = doanh số MC / Target MC; tổng = (doanh số MC + DL) / (Target MC + DL).</p>') +
      submit('Lưu chỉ tiêu và hệ số tháng') + '</form>' +
      '<div class="grid two">' + card('Tiến độ MC / 2W', bar('MC / 2W', sales.mc, Number(g.mc))) + card('Tiến độ DL', bar('DL', sales.dl, Number(g.dl))) + '</div>', v)) return
    monthBind()
    bindForm('targetForm', async (b,f) => {
      await api('/targets/' + month, 'PUT', {
        mc: Number(b.mc), dl: Number(b.dl),
        mc_pr3: Number(b.mc_pr3), mc_pr6: Number(b.mc_pr6), mc_pr3_na: f.elements.mc_pr3_na.checked, mc_pr6_na: f.elements.mc_pr6_na.checked,
        dl_pr3: Number(b.dl_pr3), dl_pr6: Number(b.dl_pr6), dl_pr3_na: f.elements.dl_pr3_na.checked, dl_pr6_na: f.elements.dl_pr6_na.checked
      })
      toast('Đã lưu chỉ tiêu và hệ số tháng')
      render()
    })
  },
  calculator: async v => {
    const canFinance = allowed('finance'), canDocs = allowed('documents')
    let packageError = ''
    packages = []
    if (canFinance) {
      try {
        packages = await api('/finance/packages')
        if (!Array.isArray(packages)) throw Error('Dữ liệu gói lãi suất không hợp lệ.')
      } catch (e) {
        if (e.status === 401) throw e
        packages = []
        packageError = e.message
      }
    }
    const options = packages.map(p => [p.id, p.label])
    if (calcState && canFinance && calcState.result && !packages.some(p => p.id === calcState.input.packageId))
      calcState = null
    const initial = calcState?.input || {}
    const initialPackage = packages.find(p => p.id === initial.packageId) || packages[0]
    const readyFinance = canFinance && options.length > 0
    const title = canFinance && canDocs ? 'Tính trả góp & chứng từ' : canFinance ? 'Tính trả góp' : 'Kiểm tra chứng từ'
    const left = card(
      'Thông tin khoản vay',
      '<form class="form" id="calcForm">' +
        field('Giá xe (VNĐ)', 'price', 'money', initial.price ?? '', 'min="1" max="1000000000" required') +
        '<div class="grid two">' +
        field('Trả trước (VNĐ)', 'down', 'money', initial.down ?? '', 'min="0" required') +
        select('Tỷ lệ trả trước', 'percent', [['', 'Tự nhập'], ...Array.from({length:17}, (_,i)=>[i*5,i*5+'%'])], '', 'id="percent"') +
        '</div>' +
        (canFinance
          ? '<div class="installment-suggestions"><b>Gợi ý tiền góp theo tỷ lệ trả trước</b><p class="caption">Chọn một mức để điền cả tỷ lệ và số tiền trả trước.</p><div id="installmentSuggestions"><p class="caption">Nhập giá xe và chọn gói lãi suất để xem gợi ý.</p></div></div>'
          : '') +
        '<div id="loanPreview" class="note" aria-live="polite">Khoản vay lại: —</div>' +
        (canFinance ? select('Chương trình lãi suất', 'packageId', options, initial.packageId || options[0]?.[0] || '') +
          field('Ngày sinh khách hàng (không bắt buộc)', 'dob', 'date', initial.dob || '') +
          check('Bảo hiểm khoản vay', 'insured', initial.insured ?? !!initialPackage?.insured) : '') +
        (canDocs ? select('Dòng xe', 'vehicleType', [['normal','Thông thường'],['low_risk','Rủi ro thấp']], initial.vehicleType || 'normal') : '') +
        '<button class="btn primary full" type="submit" '+(!readyFinance&&!canDocs?'disabled':'')+'>'+
        (readyFinance && canDocs ? 'Tính góp & kiểm tra chứng từ' : readyFinance ? 'Tính khoản góp' : 'Kiểm tra chứng từ') + '</button></form>' +
        (canFinance && !readyFinance ? note(packageError || 'Chưa có gói lãi suất khả dụng trong database. Quản trị viên cần nhập hoặc tạo gói lãi suất.',true) : '')
    )
    const docsCard = canDocs ? card('Chứng từ cần chuẩn bị',
      '<div id="docResult">' + empty('Chưa kiểm tra','Nhập thông tin khoản vay và chọn dòng xe.') + '</div>' +
      '<details><summary>Giải thích chứng từ</summary><p>CCCD — Căn cước công dân; POA — Chứng từ địa chỉ; POI — Chứng từ thu nhập; Field check — Thẩm định thực địa.</p></details>' +
      '<p class="caption">Đối chiếu chính sách hiện hành trước khi xử lý hồ sơ.</p>'
    ) : ''
    const resultsCard = canFinance ? card('Phương án trả góp','<div id="calcResult">'+empty('Chưa có kết quả','Nhập thông tin để xem kỳ hạn và khoản góp hàng tháng.')+'</div>') : ''
    if (!content(heading(title, 'Nhập thông tin một lần để tra cứu các điều kiện theo gói thuê của bạn.') +
          '<div class="grid calculator"><div class="grid" style="align-content:start">'+left+(canFinance?docsCard:'')+'</div><div class="grid" style="align-content:start">'+(canFinance?resultsCard:docsCard)+'</div></div>',v)) return
    const f = $('#calcForm')
    let editRevision = 0,
      suggestionRevision = 0,
      suggestionTimer
    const clearResults = () => {
      editRevision++
      calcState = null
      if ($('#calcResult')) $('#calcResult').innerHTML = empty('Chưa có kết quả','Tính lại sau khi thay đổi thông tin.')
      if ($('#docResult')) $('#docResult').innerHTML = empty('Chưa kiểm tra','Kiểm tra lại theo thông tin mới.')
    }
    const preview = () => {
      const price=moneyNumber(f.elements.price.value),down=moneyNumber(f.elements.down.value)
      $('#loanPreview').textContent = f.elements.price.value && f.elements.down.value && Number.isFinite(price)&&Number.isFinite(down)&&price>down
        ? 'Khoản vay lại: '+money(price-down)+' · Trả trước '+(100*down/price).toFixed(1)+'%' : 'Khoản vay lại: —'
    }
    const roundedDownPayment = (amount, price) =>
      Math.min(Math.round(amount / 1000) * 1000, Math.floor(Math.max(0, price - 1) / 1000) * 1000)
    const suggestedDownPayment = (price, percent) =>
      Math.min(
        Math.ceil(price * percent / 10_000_000) * 100_000,
        Math.floor(Math.max(0, price - 1) / 1000) * 1000
      )
    const syncPercentFromDown = () => {
      const price = moneyNumber(f.elements.price.value),
        down = moneyNumber(f.elements.down.value),
        percent = f.elements.percent
      percent.querySelectorAll('[data-custom-percent]').forEach(x => x.remove())
      if (!Number.isSafeInteger(price) || price <= 0 || !Number.isSafeInteger(down) || down < 0 || down >= price) {
        percent.value = ''
        return
      }
      const value = Number((down / price * 100).toFixed(6)),
        standard = Array.from(percent.options).find(x => x.value !== '' && Number(x.value) === value)
      if (standard) percent.value = standard.value
      else {
        const option = document.createElement('option')
        option.value = String(value)
        option.textContent = value + '% · Tự nhập'
        option.dataset.customPercent = 'true'
        percent.append(option)
        percent.value = option.value
      }
    }
    let suggestionOptions = []
    const renderSuggestions = rows => {
      suggestionOptions = rows.filter(item => item.rows.length)
      if (!suggestionOptions.length)
        return empty('Không có phương án phù hợp', 'Thử đổi gói lãi suất, ngày sinh hoặc bảo hiểm.')
      return '<div class="installment-suggestion-list">' +
        suggestionOptions.map((item, index) => {
          const percent = item.current
            ? String(Number(item.percent.toFixed(2)))
            : item.percent + ''
          return '<button type="button" class="installment-suggestion-option" data-suggestion-index="' +
            index +
            '"><span><b>' +
            percent +
            '%</b> · Trả trước <strong>' +
            money(item.down) +
            '</strong>' +
            (item.current ? ' ' + pill('Đang nhập') : '') +
            '</span><span class="caption">Vay lại ' +
            money(item.loan) +
            ' · ' +
            item.rows.map(row => row.tenor + 'T ' + money(row.monthly) + '/th').join(' · ') +
            '</span></button>'
        }).join('') +
        '</div>'
    }
    const updateSuggestions = () => {
      if (!canFinance) return
      const request = ++suggestionRevision,
        price = moneyNumber(f.elements.price.value),
        down = moneyNumber(f.elements.down.value),
        packageId = f.elements.packageId?.value
      clearTimeout(suggestionTimer)
      suggestionOptions = []
      if (!Number.isSafeInteger(price) || price <= 0 || !packageId) {
        $('#installmentSuggestions').innerHTML = '<p class="caption">Nhập giá xe và chọn gói lãi suất để xem gợi ý.</p>'
        return
      }
      $('#installmentSuggestions').innerHTML = '<div class="loading">Đang lập bảng gợi ý…</div>'
      suggestionTimer = setTimeout(async () => {
        try {
          const result = await api('/finance/suggestions', 'POST', {
            price,
            down: Number.isSafeInteger(down) && down >= 0 && down < price ? down : null,
            packageId,
            dob: f.elements.dob.value || null,
            insured: !!f.elements.insured?.checked
          })
          if (request !== suggestionRevision || v !== version || !user) return
          $('#installmentSuggestions').innerHTML = renderSuggestions(result)
        } catch (error) {
          if (request === suggestionRevision && v === version && user)
            $('#installmentSuggestions').innerHTML = note(error.message, true)
        }
      }, 250)
    }
    const insuredControl = f.elements.insured
    const syncPackageInsurance = () => {
      if (!insuredControl) return
      const selected = packages.find(p => p.id === f.elements.packageId.value)
      const required = !!selected?.insured
      const supported = !!selected?.insuranceAllowed
      insuredControl.disabled = required || !supported
      insuredControl.checked = required
      if (!required && !supported) insuredControl.checked = false
    }
    $('#percent').onchange = () => {
      if ($('#percent').value !== '') {
        const price = moneyNumber(f.elements.price.value),
          percent = Number($('#percent').value)
        if (Number.isFinite(price))
          setMoneyValue(f.elements.down, suggestedDownPayment(price, percent))
      }
      preview(); clearResults(); updateSuggestions()
    }
    f.elements.price.oninput = () => {
      if ($('#percent').value !== '') $('#percent').dispatchEvent(new Event('change'))
      else {syncPercentFromDown();preview();clearResults()}
      updateSuggestions()
    }
    f.elements.down.oninput = () => {syncPercentFromDown();preview();clearResults();updateSuggestions()}
    f.elements.down.onblur = () => {
      const down = moneyNumber(f.elements.down.value),
        price = moneyNumber(f.elements.price.value)
      if (f.elements.down.value && Number.isSafeInteger(down) && Number.isSafeInteger(price) && price > 0) {
        setMoneyValue(f.elements.down, roundedDownPayment(down, price))
        syncPercentFromDown()
        preview()
        clearResults()
        updateSuggestions()
      }
    }
    const suggestionList = $('#installmentSuggestions')
    if (suggestionList)
      suggestionList.onclick = event => {
        const button = event.target.closest('[data-suggestion-index]')
        if (!button) return
        const suggestion = suggestionOptions[Number(button.dataset.suggestionIndex)]
        if (!suggestion) return
        setMoneyValue(f.elements.down, suggestion.down)
        const percent = f.elements.percent
        percent.querySelectorAll('[data-custom-percent]').forEach(option => option.remove())
        let option = Array.from(percent.options).find(
          item => item.value !== '' && Number(item.value) === suggestion.percent
        )
        if (!option) {
          option = document.createElement('option')
          option.value = String(suggestion.percent)
          option.textContent = String(
            Number(suggestion.percent.toFixed(suggestion.current ? 2 : 0))
          ) + '% · Tự nhập'
          option.dataset.customPercent = 'true'
          percent.append(option)
        }
        percent.value = option.value
        preview()
        clearResults()
        updateSuggestions()
      }
    if (f.elements.packageId) f.elements.packageId.onchange = () => {
      syncPackageInsurance()
      clearResults()
      updateSuggestions()
    }
    for (const control of ['dob','insured']) {
      if (f.elements[control]) f.elements[control].onchange = () => {
        clearResults()
        updateSuggestions()
      }
    }
    if (f.elements.vehicleType) f.elements.vehicleType.onchange = clearResults
    syncPackageInsurance()
    bindForm('calcForm',async(b,f)=>{
      const price=moneyNumber(f.elements.price.value),rawDown=moneyNumber(f.elements.down.value),
        down=Number.isSafeInteger(price)&&price>0&&Number.isSafeInteger(rawDown)&&rawDown>=0?roundedDownPayment(rawDown,price):rawDown
      if(Number.isSafeInteger(down))setMoneyValue(f.elements.down,down)
      const input={price,down,packageId:b.packageId||'',dob:b.dob||null,insured:!!f.elements.insured?.checked,vehicleType:b.vehicleType||'normal'}
      if (!Number.isSafeInteger(input.price)||!Number.isSafeInteger(input.down)||input.price<=0||input.down<0||input.down>=input.price) throw Error('Giá xe phải lớn hơn số tiền trả trước và khoản vay phải lớn hơn 0.')
      const request=++editRevision
      calcState=null
      if ($('#calcResult')) $('#calcResult').innerHTML='<div class="loading">Đang tính khoản góp…</div>'
      if ($('#docResult')) $('#docResult').innerHTML='<div class="loading">Đang kiểm tra chứng từ…</div>'
      const [finance,docs]=await Promise.allSettled([
        readyFinance?api('/finance/calculate','POST',{price:input.price,down:input.down,packageId:input.packageId,dob:input.dob,insured:input.insured}):Promise.resolve(null),
        canDocs?api('/finance/documents','POST',{loan:input.price-input.down,dp:100*input.down/input.price,vehicleType:input.vehicleType}):Promise.resolve(null)
      ])
      if (request!==editRevision||v!==version||!user) return
      calcState={input,result:finance.status==='fulfilled'?finance.value:null,documents:docs.status==='fulfilled'?docs.value:null,calculatedAt:new Date().toISOString()}
      if ($('#calcResult')) {
        if (finance.status==='rejected') $('#calcResult').innerHTML=note(finance.reason?.message||'Không tính được khoản góp.',true)
        else if (calcState.result) calcResult()
        else $('#calcResult').innerHTML=note(packageError||'Không có gói lãi suất khả dụng.',true)
      }
      if ($('#docResult')) {
        if (docs.status==='rejected') $('#docResult').innerHTML=note(docs.reason?.message||'Không kiểm tra được chứng từ.',true)
        else renderQuoteDocs(calcState.documents,input)
      }
    })
    preview()
    syncPercentFromDown()
    updateSuggestions()
    if (calcState?.result && canFinance) calcResult()
    if (calcState?.documents && canDocs) renderQuoteDocs(calcState.documents,calcState.input)
  },
  documents: async v => pages.calculator(v),
  quotes: async v => {
    const rows = await api('/quotes')
    if (!content(
      heading('Báo giá','Mỗi báo giá lưu các kỳ hạn đã chọn theo kết quả trên máy chủ.',link('+ Tạo báo giá','calculator',true)) +
      card('',table(['Khách / Xe','Giá xe','Trả trước','Kỳ hạn','Góp tháng','Thao tác'],
        rows.map(q=>{
          const terms=quoteTerms(q), amounts=terms.map(t=>t.monthly)
          const display=terms.slice(0,7).map(t=>t.tenor).join(', ')+' tháng'+(terms.length>7?' +'+(terms.length-7):'')
          const monthly=amounts.length===1?money(amounts[0]):'Từ '+money(Math.min(...amounts))+'<span class="caption">đến '+money(Math.max(...amounts))+'</span>'
          return ['<b>'+esc(q.vehicle)+'</b><span class="caption">'+esc(q.customer||'Không ghi tên')+'</span>',
            money(q.price),money(q.down),esc(display),monthly,
            '<div class="actions" style="justify-content:flex-start"><button class="btn sm" data-viewquote="'+esc(q.id)+'">Xem</button> <button class="btn sm primary" data-pdf="'+esc(q.id)+'">Tải PDF</button> <button class="btn sm" data-print="'+esc(q.id)+'">In</button> <button class="btn sm danger" data-deletequote="'+esc(q.id)+'">Xóa</button></div>']
        }))),v))return
    const get=id=>rows.find(q=>String(q.id)===id)
    document.querySelectorAll('[data-viewquote]').forEach(b=>b.onclick=()=>quoteDetails(get(b.dataset.viewquote)))
    document.querySelectorAll('[data-pdf]').forEach(b=>b.onclick=()=>{
      try{openQuoteExportModal(get(b.dataset.pdf),{isCurrent:()=>allowed('quotations')})}
      catch(e){toast(e.message,true)}
    })
    document.querySelectorAll('[data-print]').forEach(b=>b.onclick=()=>{
      try{openQuoteExportModal(get(b.dataset.print),{mode:'print',isCurrent:()=>allowed('quotations')})}
      catch(e){toast(e.message,true)}
    })
    document.querySelectorAll('[data-deletequote]').forEach(b=>b.onclick=()=>remove('/quotes/'+b.dataset.deletequote,'Xóa báo giá và tất cả kỳ hạn đã lưu?'))
  },
  payment: async v => {
    if (
      !content(
        heading(
          'Hỗ trợ thanh toán',
          'Tra cứu khoản vay và soạn lời nhắc thanh toán.'
        ) +
          '<div class="grid two">' +
          card(
            'Tra cứu khoản vay',
            '<p>Tra cứu trực tiếp trên cổng chính thức của HD SAISON. Website không yêu cầu CCCD để chuyển tiếp.</p><br><a class="btn primary" href="https://www.hdsaison.com.vn/vn/khach-hang/tra-cuu-khoan-vay.html" target="_blank" rel="noopener noreferrer">Mở cổng tra cứu ↗</a>'
          ) +
          card(
            'Soạn lời nhắc',
            '<form class="form" id="remindForm">' +
              field(
                'Số tiền (VNĐ)',
                'amount',
                'money',
                '',
                'min="1" required'
              ) +
              field('Ngày đến hạn', 'due', 'date', today, 'required') +
              submit('Tạo lời nhắc') +
              '</form><div id="remindResult"></div>'
          ) +
          '</div>',
        v
      )
    )
      return
    bindForm('remindForm', async b => {
      $('#remindResult').innerHTML =
        '<br><label><span>Nội dung tin nhắn</span><textarea id="remindText" rows="4" readonly>' +
        esc(
          'Kính chào anh/chị, xin nhắc khoản thanh toán dự kiến ' +
            money(b.amount) +
            ' đến hạn ngày ' +
            date(b.due) +
            '. Vui lòng kiểm tra thông tin trên kênh chính thức và thanh toán đúng hạn theo hợp đồng. Cảm ơn anh/chị.'
        ) +
        '</textarea></label><br>' +
        btn('Sao chép', 'id="copyReminder"')
      action('copyReminder', async () => {
        await navigator.clipboard.writeText($('#remindText').value)
        toast('Đã sao chép')
      })
    })
  },
  links: async v => {
    const a = await api('/links')
    const list = a =>
      a.length
        ? a
            .map(
              x =>
                '<a class="card tool" href="' +
                esc(x.url) +
                '" target="_blank" rel="noopener noreferrer"><span class="tool-icon">↗</span><div><h3>' +
                esc(x.title) +
                '</h3><p>' +
                esc(x.description || new URL(x.url).hostname) +
                '</p></div><span class="arrow">›</span></a>'
            )
            .join('')
        : empty('Chưa có liên kết', 'Quản trị viên cần nhập dữ liệu được phép.')
    if (
      !content(
        heading(
          'Liên kết hỗ trợ',
          'Các hệ thống đã được cấu hình trên server.'
        ) +
          '<input id="linkSearch" placeholder="Tìm liên kết…" aria-label="Tìm liên kết"><div id="linkList" class="grid three">' +
          list(a) +
          '</div>',
        v
      )
    )
      return
    $('#linkSearch').oninput = e =>
      ($('#linkList').innerHTML = list(
        a.filter(x =>
          (x.title + ' ' + (x.description || ''))
            .toLowerCase()
            .includes(e.target.value.toLowerCase())
        )
      ))
  },
  schedule: async v => {
    const accountCard = card(
      'Đổi username đăng nhập',
      '<form class="form" id="usernameForm">' +
        field(
          'Username mới',
          'username',
          'text',
          user.username,
          'required minlength="3" maxlength="40" pattern="[a-z0-9_.\\-]{3,40}" autocomplete="username"'
        ) +
        field(
          'Mật khẩu hiện tại để xác nhận',
          'currentPassword',
          'password',
          '',
          'required maxlength="128" autocomplete="current-password"'
        ) +
        note(
          'Đổi username sẽ cập nhật lịch đã phân công theo username cũ. Các phiên đăng nhập trên thiết bị khác sẽ bị đăng xuất.'
        ) +
        submit('Cập nhật username') +
        '</form>'
    )
    const bindUsernameForm = () =>
      bindForm('usernameForm', async b => {
        const result = await api('/profile/username', 'PATCH', {
          username: b.username,
          currentPassword: b.currentPassword
        })
        user.username = result.username
        toast('Đã cập nhật username đăng nhập')
        render()
      })
    if (user.role === 'admin') {
      const state = await api('/admin/config/schedule')
      let rows = state.value,
        filterMonth = '',
        filterText = '',
        page = 0,
        dirty = false
      routeGuard = () =>
        !dirty ||
        confirmAction('Bỏ các thay đổi lịch làm việc chưa lưu?', {
          title: 'Xác nhận rời trang',
          confirmText: 'Bỏ thay đổi'
        })
      const pageSize = 40
      const drawScheduleManager = () => {
        const months = [...new Set(rows.map(x => x.day.slice(0, 7)))].sort().reverse()
        const filtered = rows
          .map((row, index) => ({ row, index }))
          .filter(({ row }) =>
            (!filterMonth || row.day.startsWith(filterMonth)) &&
            (!filterText ||
              [row.username, row.day, row.location, row.shift]
                .join(' ')
                .toLowerCase()
                .includes(filterText.toLowerCase()))
          )
        const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
        page = Math.min(page, pageCount - 1)
        const visible = filtered.slice(page * pageSize, (page + 1) * pageSize)
        const rowsHtml = visible.length
          ? table(
              ['Ngày', 'Username', 'Địa điểm / POS', 'Ca làm', 'Thao tác'],
              visible.map(({ row, index }) => [
                date(row.day),
                esc(row.username),
                esc(row.location),
                esc(row.shift),
                '<div class="row"><button class="btn sm" data-schedule-edit="' +
                  index +
                  '">Sửa</button><button class="btn sm danger" data-schedule-delete="' +
                  index +
                  '">Xóa</button></div>'
              ])
            )
          : empty('Không có lịch phù hợp', 'Thử đổi tháng hoặc từ khóa tìm kiếm.')
        if (
          !content(
            heading(
              'Quản lý lịch làm việc',
              'Thêm, chỉnh sửa hoặc xóa lịch theo username, ngày, địa điểm và ca làm.',
              btn('+ Thêm lịch', 'id="scheduleAdd"', true)
            ) +
              card(
                'Tìm lịch',
                '<div class="grid two">' +
                  select(
                    'Tháng',
                    'month',
                    [['', 'Tất cả tháng'], ...months.map(x => [x, x])],
                    filterMonth,
                    'id="scheduleMonth"'
                  ) +
                  field(
                    'Tìm username, POS hoặc ca',
                    'search',
                    'search',
                    filterText,
                    'id="scheduleSearch"'
                  ) +
                  '</div><div class="actions"><button class="btn" id="scheduleFilter" type="button">Lọc</button>' +
                  '<button class="btn" id="scheduleImportButton" type="button">Nhập JSON</button>' +
                  '<button class="btn" id="scheduleExport" type="button">Xuất JSON</button>' +
                  '<button class="btn primary" id="scheduleSave" type="button" ' +
                  (dirty ? '' : 'disabled') +
                  '>Lưu thay đổi' +
                  (dirty ? ' *' : '') +
                  '</button></div><input id="scheduleImport" type="file" accept=".json,application/json" hidden>' +
                  check('Tôi xác nhận có quyền chỉnh sửa và lưu dữ liệu lịch này.', 'schedulePermission') +
                  '<p class="caption">' +
                  num(filtered.length) +
                  ' lịch đang hiển thị · ' +
                  num(rows.length) +
                  ' lịch trong dữ liệu' +
                  (dirty ? ' · Có thay đổi chưa lưu' : '') +
                  '</p>'
              ) +
              card(
                'Danh sách lịch phân công',
                rowsHtml +
                  '<div class="actions"><button class="btn" id="schedulePrevious" type="button" ' +
                  (page === 0 ? 'disabled' : '') +
                  '>Trước</button><span class="caption">Trang ' +
                  (page + 1) +
                  ' / ' +
                  pageCount +
                  '</span><button class="btn" id="scheduleNext" type="button" ' +
                  (page + 1 >= pageCount ? 'disabled' : '') +
                  '>Sau</button></div>'
              ) +
              accountCard,
            v
          )
        )
          return
        $('#scheduleMonth').onchange = e => {
          filterMonth = e.target.value
          page = 0
          drawScheduleManager()
        }
        $('#scheduleFilter').onclick = () => {
          filterText = $('#scheduleSearch').value.trim()
          page = 0
          drawScheduleManager()
        }
        $('#scheduleSearch').onkeydown = e => {
          if (e.key === 'Enter') {
            e.preventDefault()
            $('#scheduleFilter').click()
          }
        }
        $('#schedulePrevious').onclick = () => {
          page--
          drawScheduleManager()
        }
        $('#scheduleNext').onclick = () => {
          page++
          drawScheduleManager()
        }
        $('#scheduleAdd').onclick = () => editScheduleEntry()
        document.querySelectorAll('[data-schedule-edit]').forEach(button => {
          button.onclick = () =>
            editScheduleEntry(Number(button.dataset.scheduleEdit))
        })
        document.querySelectorAll('[data-schedule-delete]').forEach(button => {
          button.onclick = async () => {
            const index = Number(button.dataset.scheduleDelete)
            if (
              !(await confirmAction(
                'Xóa lịch của ' +
                  rows[index].username +
                  ' ngày ' +
                  rows[index].day +
                  '?',
                { title: 'Xác nhận xóa', confirmText: 'Xóa' }
              ))
            )
              return
            rows.splice(index, 1)
            dirty = true
            drawScheduleManager()
          }
        })
        $('#scheduleImportButton').onclick = () => $('#scheduleImport').click()
        $('#scheduleImport').onchange = async e => {
          try {
            const file = e.target.files[0]
            if (!file) return
            if (file.size > 480000) throw Error('File JSON tối đa 480 KB')
            const imported = JSON.parse(await file.text())
            if (!Array.isArray(imported))
              throw Error('JSON lịch làm việc phải là một danh sách')
            if (
              imported.length > 20000 ||
              !imported.every(
                x =>
                  x &&
                  typeof x.username === 'string' &&
                  /^[a-z0-9_.-]{3,40}$/.test(x.username) &&
                  typeof x.day === 'string' &&
                  /^\d{4}-\d{2}-\d{2}$/.test(x.day) &&
                  !Number.isNaN(Date.parse(x.day)) &&
                  new Date(x.day + 'T00:00:00Z').toISOString().slice(0, 10) === x.day &&
                  typeof x.location === 'string' &&
                  x.location.trim() &&
                  x.location.length <= 150 &&
                  typeof x.shift === 'string' &&
                  x.shift.trim() &&
                  x.shift.length <= 80
              )
            )
              throw Error('Có lịch không đúng cấu trúc username, day, location, shift')
            if (
              !(await confirmAction(
                'Nạp ' +
                  imported.length +
                  ' lịch vào trình chỉnh sửa? Dữ liệu hiện tại chưa lưu sẽ bị thay thế.',
                {
                  title: 'Xác nhận nạp dữ liệu',
                  confirmText: 'Nạp dữ liệu'
                }
              ))
            )
              return
            rows = imported.map(({ username, day, location, shift }) => ({
              username,
              day,
              location,
              shift
            }))
            dirty = true
            filterMonth = ''
            filterText = ''
            page = 0
            drawScheduleManager()
          } catch (error) {
            toast(error.message, true)
          } finally {
            e.target.value = ''
          }
        }
        $('#scheduleExport').onclick = () => {
          const file = new Blob([JSON.stringify(rows, null, 2)], {
            type: 'application/json'
          })
          const link = document.createElement('a')
          const url = URL.createObjectURL(file)
          link.href = url
          link.download = 'lich-lam-viec.json'
          link.click()
          setTimeout(() => URL.revokeObjectURL(url), 1000)
        }
        $('#scheduleSave').onclick = async () => {
          if (!document.querySelector('[name="schedulePermission"]').checked)
            return toast('Cần xác nhận quyền chỉnh sửa dữ liệu.', true)
          try {
            const result = await api('/admin/config/schedule', 'PUT', {
              value: rows,
              revision: state.revision,
              confirmPermission: true
            })
            state.revision = result.revision
            state.updatedAt = result.updatedAt
            dirty = false
            toast('Đã lưu ' + num(result.count) + ' lịch làm việc')
            drawScheduleManager()
          } catch (error) {
            if (error.status === 409) {
              toast('Lịch đã được cập nhật nơi khác. Hãy tải lại trước khi lưu.', true)
              if (
                await confirmAction(
                  'Tải lại lịch mới và bỏ các thay đổi chưa lưu?',
                  {
                    title: 'Xác nhận bỏ thay đổi',
                    confirmText: 'Tải lại'
                  }
                )
              )
                render()
              return
            }
            throw error
          }
        }
        bindUsernameForm()
      }
      function editScheduleEntry (index = null) {
        const current = index === null
          ? { username: '', day: today, location: '', shift: '' }
          : rows[index]
        showModal(
          index === null ? 'Thêm lịch làm việc' : 'Sửa lịch làm việc',
          '<form class="form" id="scheduleEntryForm"><div class="grid two">' +
            field('Username', 'username', 'text', current.username, 'required minlength="3" maxlength="40" pattern="[a-z0-9_.\\-]{3,40}"') +
            field('Ngày làm việc', 'day', 'date', current.day, 'required') +
            field('Địa điểm / POS', 'location', 'text', current.location, 'required maxlength="150"') +
            field('Ca làm', 'shift', 'text', current.shift, 'required maxlength="80"') +
            '</div>' +
            submit('Lưu vào danh sách') +
            '</form>'
        )
        bindForm('scheduleEntryForm', b => {
          const entry = {
            username: b.username.trim(),
            day: b.day,
            location: b.location.trim(),
            shift: b.shift.trim()
          }
          if (index === null) rows.push(entry)
          else rows[index] = entry
          dirty = true
          filterMonth = entry.day.slice(0, 7)
          filterText = ''
          page = 0
          closeModal()
          drawScheduleManager()
        })
      }
      drawScheduleManager()
      return
    }
    const r = await api('/schedule')
    if (
      !content(
        heading('Lịch làm việc', 'Lịch của tài khoản đang đăng nhập.') +
          card(
            'Lịch đã phân công',
            r.available
              ? table(
                  ['Ngày', 'Địa điểm / POS', 'Ca làm'],
                  r.rows.map(x => [date(x.day), esc(x.location), esc(x.shift)])
                )
              : empty(
                  'Chưa nhập lịch làm việc',
                  'Chưa có lịch làm việc trong database. Quản trị viên có thể nhập lịch được phép.'
                )
          ) +
          accountCard,
        v
      )
    )
      return
    bindUsernameForm()
  },
  address: async v => {
    if (
      !content(
        heading(
          'Chuyển đổi địa chỉ',
          'Tra cứu địa chỉ hành chính qua API được cấu hình.'
        ) +
          card(
            'Thông tin địa chỉ',
            '<form id="addressForm" class="form"><div class="grid three">' +
              select(
                'Tỉnh / Thành phố',
                'provinceCode',
                [['', 'Chọn tỉnh']],
                '',
                'id="province"'
              ) +
              select(
                'Quận / Huyện',
                'districtCode',
                [['', 'Chọn huyện']],
                '',
                'id="district"'
              ) +
              select(
                'Phường / Xã',
                'wardCode',
                [['', 'Chọn xã']],
                '',
                'id="ward"'
              ) +
              '</div>' +
              field(
                'Số nhà, đường',
                'streetAddress',
                'text',
                '',
                'maxlength="200"'
              ) +
              check(
                'Tôi đồng ý gửi thông tin địa chỉ tới nhà cung cấp dịch vụ.',
                'consent'
              ) +
              submit('Chuyển đổi') +
              '</form><div id="addressResult"></div>'
          ),
        v
      )
    )
      return
    const items = r =>
      Array.isArray(r)
        ? r
        : Array.isArray(r.data)
        ? r.data
        : Array.isArray(r.data?.items)
        ? r.data.items
        : Array.isArray(r.items)
        ? r.items
        : []
    const add = (el, r, txt) => {
      el.innerHTML =
        '<option value="">' +
        txt +
        '</option>' +
        items(r)
          .map(
            x =>
              '<option value="' +
              esc(x.code ?? x.id) +
              '">' +
              esc(x.name ?? x.fullName ?? x.full_name ?? x.code) +
              '</option>'
          )
          .join('')
    }
    try {
      add($('#province'), await api('/address/provinces'), 'Chọn tỉnh')
    } catch (e) {
      $('#addressResult').innerHTML = note(e.message, true)
      return
    }
    $('#province').onchange = async e => {
      try {
        add(
          $('#district'),
          await api('/address/districts/' + encodeURIComponent(e.target.value)),
          'Chọn huyện'
        )
        add($('#ward'), [], 'Chọn xã')
      } catch (e) {
        toast(e.message, true)
      }
    }
    $('#district').onchange = async e => {
      try {
        add(
          $('#ward'),
          await api('/address/wards/' + encodeURIComponent(e.target.value)),
          'Chọn xã'
        )
      } catch (e) {
        toast(e.message, true)
      }
    }
    bindForm('addressForm', async (b, f) => {
      const r = await api('/address/convert', 'POST', {
        ...b,
        consent: f.elements.consent.checked
      })
      $('#addressResult').innerHTML =
        '<br><div class="note"><strong>Kết quả chuyển đổi</strong><pre style="white-space:pre-wrap;overflow-wrap:anywhere">' +
        esc(
          r.data?.old?.fullAddress && r.data?.new?.fullAddress
            ? 'Địa chỉ cũ: ' +
                r.data.old.fullAddress +
                '\nĐịa chỉ mới: ' +
                r.data.new.fullAddress +
                (r.data.mergeInfo?.notes
                  ? '\nGhi chú: ' + r.data.mergeInfo.notes
                  : '')
            : JSON.stringify(r, null, 2)
        ) +
        '</pre></div>'
    })
  },
  notifications: async v => {
    const notifications = await api('/notifications'),
      items = notifications
    updateNotificationBadge(items)
    const filtered = items.filter(item =>
      notificationFilter === 'all' ||
      (notificationFilter === 'unread' && !item.read) ||
      (notificationFilter === 'followup' && item.type === 'followup') ||
      (notificationFilter === 'system' && item.type === 'system')
    ),
      unread = items.some(item => !item.read),
      itemsHtml = filtered
        .map(x =>
          x.type === 'system'
            ? '<div class="listitem"><div class="tool-icon">◉</div><div><b>' +
              esc(x.title) +
              '</b><p>' +
              date(x.created_at) +
              ' · ' +
              esc(x.body) +
              '</p></div><div class="row">' +
              pill(x.read ? 'Đã đọc' : 'Mới') +
              '<button class="btn sm" data-notification-detail="' + esc(x.id) + '">Xem chi tiết</button>' +
              (!x.read ? '<button class="btn sm" data-system-read="' + esc(x.id) + '">Đánh dấu đọc</button>' : '') +
              '<button class="btn sm" data-system-delete="' + esc(x.id) + '">Xóa</button>' +
              '</div>' +
              '</div>'
            : '<div class="listitem"><div class="tool-icon">◉</div><div><b>' +
              esc(x.name) +
              '</b><p>' +
              date(x.followup_date) +
              ' · ' +
              esc(x.note || x.status) +
              '</p></div><div class="row">' +
              pill(x.read ? 'Đã đọc' : 'Mới') +
              '<button class="btn sm" data-followup-detail="' + esc(x.id) + '">Xem chi tiết</button>' +
              (!x.read ? '<button class="btn sm" data-followup-read="' + esc(x.id) + '" data-followup-date="' + esc(x.followup_date) + '">Đánh dấu đọc</button>' : '') +
              '</div>' +
              '</div>'
        )
        .join('')
    if (
      !content(
        heading(
          'Thông báo',
          'Quản lý lịch chăm sóc, thông báo tài khoản và thiết bị nhận push.',
          btn('Đánh dấu đã đọc', 'id="markRead"' + (unread ? '' : ' disabled'))
        ) +
          card(
            'Cấu hình thông báo',
            '<form class="form" id="notificationConfigForm">' +
              '<div class="check-list">' +
              check('Nhắc lịch chăm sóc khách hàng', 'reminders', !!settings.reminders) +
              check('Hiển thị thông báo cập nhật tài khoản', 'accountEvents', settings.account_events !== false) +
              '</div>' +
              field('Nhắc trước lịch hẹn (ngày)', 'reminderDays', 'number', settings.reminder_days ?? 1, 'required min="0" max="30"') +
              submit('Lưu cấu hình thông báo') +
              '</form>'
          ) +
          card(
            'Hộp thư thông báo',
              '<div class="toolbar">' +
              btn('Tất cả', 'id="notificationAll"' + (notificationFilter === 'all' ? ' disabled' : '')) +
              btn('Chưa đọc', 'id="notificationUnread"' + (notificationFilter === 'unread' ? ' disabled' : '')) +
              btn('Lịch chăm sóc', 'id="notificationFollowup"' + (notificationFilter === 'followup' ? ' disabled' : '')) +
              btn('Hệ thống', 'id="notificationSystem"' + (notificationFilter === 'system' ? ' disabled' : '')) +
              '</div>' +
              (!settings.reminders ? note('Nhắc lịch chăm sóc đang tắt.') : '') +
              (itemsHtml ||
                empty(
                  'Chưa có thông báo',
                  'Thông báo lịch chăm sóc và cập nhật tài khoản sẽ xuất hiện ở đây.'
                ))
          ),
        v
      )
    )
      return
    action('markRead', async () => {
      await api('/notifications/read', 'POST')
      toast('Đã đánh dấu đã đọc')
      render()
    })
    bindForm('notificationConfigForm', async (b, f) => {
      settings = {
        ...settings,
        reminders: f.elements.reminders.checked,
        reminder_days: Number(b.reminderDays),
        account_events: f.elements.accountEvents.checked
      }
      await api('/settings', 'PUT', {
        dark: !!settings.dark,
        reminders: settings.reminders,
        reminder_days: settings.reminder_days,
        account_events: settings.account_events
      })
      toast('Đã lưu cấu hình thông báo')
      render()
    })
    action('notificationAll', () => { notificationFilter = 'all'; render() })
    action('notificationUnread', () => { notificationFilter = 'unread'; render() })
    action('notificationFollowup', () => { notificationFilter = 'followup'; render() })
    action('notificationSystem', () => { notificationFilter = 'system'; render() })
    document.querySelectorAll('[data-system-read]').forEach(button => {
      button.onclick = async () => {
        await api('/notifications/' + button.dataset.systemRead + '/read', 'PATCH')
        render()
      }
    })
    document.querySelectorAll('[data-system-delete]').forEach(button => {
      button.onclick = async () => {
        if (!confirm('Xóa thông báo này?')) return
        await api('/notifications/' + button.dataset.systemDelete, 'DELETE')
        render()
      }
    })
    document.querySelectorAll('[data-notification-detail]').forEach(button => {
      button.onclick = async () => {
        try {
          const detail = await api('/notifications/' + button.dataset.notificationDetail + '/detail')
          showModal(detail.title, '<div class="form">' + note(detail.body) + '<p class="caption">Ngày tạo: ' + esc(date(detail.created_at)) + '</p>' + btn('Đánh dấu đã đọc', 'id="detailMarkRead"' + (detail.read_at ? ' disabled' : '')) + '</div>')
          if (!detail.read_at) action('detailMarkRead', async () => {
            await api('/notifications/' + detail.id + '/read', 'PATCH')
            closeModal()
            render()
          })
        } catch (error) {
          toast(error.message, true)
        }
      }
    })
    document.querySelectorAll('[data-followup-read]').forEach(button => {
      button.onclick = async () => {
        await api('/notifications/read', 'POST', {
          customerId: button.dataset.followupRead,
          followupDate: button.dataset.followupDate
        })
        render()
      }
    })
    document.querySelectorAll('[data-followup-detail]').forEach(button => {
      button.onclick = async () => {
        try {
          customerModal(await api('/customers/' + button.dataset.followupDetail))
        } catch (error) {
          toast(error.message, true)
        }
      }
    })
  },
  subscription: async v => {
    const [plans, history] = await Promise.all([
      api('/plans'),
      api('/subscription/payments')
    ])
    content(
      heading('Gói thuê bao', 'Thời hạn và lịch sử thanh toán của tài khoản.','<a class="btn" href="/pricing.html">Bảng giá công khai</a>') +
        card(
          'Gói hiện tại',
          '<div class="between"><div><h2>' +
            esc(
              user.role === 'admin'
                ? 'Quản trị viên'
                : user.plan || 'Chưa có gói'
            ) +
            '</h2><p>Hạn sử dụng: ' +
            date(user.expiresAt) +
            '</p></div>' +
            pill(user.subscribed ? 'Còn hạn' : 'Hết hạn') +
            '</div>'
        ) +
        '<div class="grid three">' +
        plans
          .map(p =>
            card(
              esc(p.name),
              '<div style="font-size:27px;font-weight:750;margin:8px 0">' +
                money(p.price) +
                '<span class="caption"> / tháng</span></div><p>' +
                p.features.map(f => esc(feats[f] || f)).join(' · ') +
                '</p><br>' +
                note(
                  String(p.max_sessions) +
                    ' phiên đồng thời. Liên hệ quản trị để gia hạn.'
                )
            )
          )
          .join('') +
        '</div>' +
        card(
          'Thanh toán đã xác nhận',
          table(
            ['Ngày', 'Gói', 'Số tiền thực nhận', 'Hạn mới', 'Mã giao dịch'],
            history.map(p => [
              date(p.paid_at),
              esc(p.plan_name),
              money(p.amount),
              date(p.new_expiry),
              esc(p.reference)
            ])
          )
        ),
      v
    )
  },
  profile: async v => {
    const sessions = await api('/auth/sessions')
    if (
      !content(
        heading('Hồ sơ cá nhân', 'Quản lý tài khoản và thiết bị đăng nhập.') +
          '<div class="grid two">' +
          card(
            'Thông tin cá nhân',
            '<form id="profileForm" class="form">' +
              field('Username', 'username', 'text', user.username, 'disabled') +
              field(
                'Tên hiển thị',
                'name',
                'text',
                user.name,
                'required maxlength="100"'
              ) +
              submit('Lưu hồ sơ') +
              '</form>'
          ) +
          card(
            'Đổi mật khẩu',
            '<form id="passwordForm" class="form">' +
              field(
                'Mật khẩu hiện tại',
                'current',
                'password',
                '',
                'required autocomplete="current-password"'
              ) +
              field(
                'Mật khẩu mới',
                'password',
                'password',
                '',
                'required minlength="12" autocomplete="new-password"'
              ) +
              submit('Đổi mật khẩu') +
              '</form>'
          ) +
          '</div>' +
          card(
            'Phiên đăng nhập',
            table(
              ['Thiết bị', 'Lần hoạt động', 'Hết hạn', 'Thao tác'],
              sessions.map(s => [
                esc(s.device) + (s.current ? ' ' + pill('Hiện tại') : ''),
                date(s.last_seen),
                date(s.expires_at),
                s.current
                  ? '—'
                  : '<button class="btn sm danger" data-session="' +
                    s.id +
                    '">Thu hồi</button>'
              ])
            )
          ),
        v
      )
    )
      return
    bindForm('profileForm', async b => {
      await api('/profile', 'PATCH', { name: b.name })
      user = await api('/auth/me')
      toast('Đã lưu hồ sơ')
      render()
    })
    bindForm('passwordForm', async b => {
      await api('/auth/change-password', 'POST', b)
      toast('Đã đổi mật khẩu, thu hồi phiên khác')
      render()
    })
    document
      .querySelectorAll('[data-session]')
      .forEach(
        b =>
          (b.onclick = () =>
            remove(
              '/auth/sessions/' + b.dataset.session,
              'Thu hồi thiết bị này?'
            ))
      )
  },
  settings: async v => {
    const pushConfig = await api('/notifications/push-config'),
      pushSupported =
        'Notification' in window &&
        'serviceWorker' in navigator &&
        'PushManager' in window,
      registration = pushSupported
        ? await navigator.serviceWorker.getRegistration('/')
        : null,
      subscription = registration
        ? await registration.pushManager.getSubscription()
        : null,
      ios = /iPhone|iPad|iPod/.test(navigator.userAgent),
      installed =
        navigator.standalone === true ||
        window.matchMedia('(display-mode: standalone)').matches,
      iosNeedsInstall = ios && !installed,
      permission = pushSupported ? window.Notification.permission : 'unsupported',
      disablePushButton =
        !subscription &&
        (!pushConfig.enabled ||
          !pushSupported ||
          permission === 'denied' ||
          iosNeedsInstall)
    if (pushConfig.enabled && subscription)
      await api('/notifications/push-subscriptions', 'POST', {
        subscription: subscription.toJSON()
      })
    const pushMessage = !pushConfig.enabled
      ? 'Máy chủ chưa cấu hình thông báo push. Cần thêm khóa VAPID ở backend.'
      : iosNeedsInstall
      ? 'Trên iPhone/iPad, hãy thêm ứng dụng vào Màn hình chính (iOS 16.4 trở lên) trước khi bật push.'
      : !pushSupported
      ? 'Trình duyệt này chưa hỗ trợ thông báo push.'
      : permission === 'denied'
      ? 'Thông báo đang bị chặn trong cài đặt trình duyệt.'
      : subscription
      ? 'Thiết bị này đang nhận thông báo. Bỏ chọn để tắt trên thiết bị này.'
      : 'Bật để nhận thông báo khi có lịch đến hạn hoặc sự kiện mới. Thay đổi áp dụng ngay.'
    if (
      !content(
        heading(
          'Cài đặt',
          'Tùy chỉnh giao diện, nhắc lịch và thông báo trên thiết bị.'
        ) +
          card(
            'Tùy chọn',
            '<form id="settingsForm" class="form"><div class="check-list">' +
              check('Chế độ tối', 'dark', !!settings.dark) +
              check(
                'Hiển thị nhắc lịch chăm sóc',
                'reminders',
                !!settings.reminders
              ) +
              check(
                'Nhận thông báo trên thiết bị này',
                'push',
                !!subscription,
                'id="pushToggle"' +
                  (disablePushButton ? ' disabled' : '')
              ) +
              '</div>' +
              note(
                pushMessage,
                !pushConfig.enabled ||
                  !pushSupported ||
                  permission === 'denied'
              ) +
              (iosNeedsInstall
                ? note('Cài ứng dụng ra Màn hình chính để bật push trên iPhone/iPad.')
                : '') +
              submit('Lưu cài đặt') +
              '</form>'
          ),
        v
      )
    )
      return
    bindForm('settingsForm', async (b, f) => {
      settings = {
        dark: f.elements.dark.checked,
        reminders: f.elements.reminders.checked,
        reminder_days: settings.reminder_days ?? 1,
        account_events: settings.account_events !== false
      }
      await api('/settings', 'PUT', {
        dark: settings.dark,
        reminders: settings.reminders,
        reminder_days: settings.reminder_days,
        account_events: settings.account_events
      })
      document.body.classList.toggle('dark', settings.dark)
      toast('Đã lưu cài đặt')
    })
    const pushToggle = $('#pushToggle')
    if (pushToggle) {
      pushToggle.onchange = async () => {
        const enabled = pushToggle.checked
        pushToggle.disabled = true
        try {
          if (!enabled && subscription) {
            await api('/notifications/push-subscriptions', 'DELETE', {
              endpoint: subscription.endpoint
            })
            await subscription.unsubscribe()
            toast('Đã tắt thông báo trên thiết bị này')
          } else if (enabled) {
            if (!pushConfig.publicKey)
              throw Error('Máy chủ chưa cấu hình khóa push')
            const permissionResult = await window.Notification.requestPermission()
            if (permissionResult !== 'granted')
              throw Error('Bạn chưa cấp quyền gửi thông báo')
            await navigator.serviceWorker.register('/sw.js')
            const ready = await navigator.serviceWorker.ready,
              existing = await ready.pushManager.getSubscription(),
              active =
                existing ||
                (await ready.pushManager.subscribe({
                  userVisibleOnly: true,
                  applicationServerKey: base64UrlToBytes(pushConfig.publicKey)
                }))
            await api('/notifications/push-subscriptions', 'POST', {
              subscription: active.toJSON()
            })
            toast('Đã bật thông báo trên thiết bị này')
          }
          render()
        } catch (error) {
          pushToggle.checked = !enabled
          pushToggle.disabled = disablePushButton
          toast(error.message, true)
        }
      }
    }
  },
  support: async v =>
    content(
      heading('Trợ giúp', 'Hướng dẫn vận hành workspace.') +
        card(
          'Câu hỏi thường gặp',
          '<details open><summary>Dữ liệu được lưu ở đâu?</summary><p>Trên cơ sở dữ liệu của server. Mỗi tài khoản chỉ thấy khách hàng, mục tiêu và báo giá thuộc tài khoản mình.</p></details><details><summary>Tại sao không thấy chương trình lãi suất?</summary><p>Quản trị viên cần bật cấu hình hệ số hợp lệ và được phép sử dụng. Không có lãi suất giả mặc định.</p></details><details><summary>Làm sao gia hạn tài khoản?</summary><p>Liên hệ quản trị viên. Sau khi đối soát thanh toán, quản trị viên cập nhật thời hạn và biên nhận.</p></details><details><summary>Tôi có thể in báo giá không?</summary><p>Tính trả góp rồi bấm Xuất báo giá PDF, nhập phí giấy tờ và màu sơn, sau đó tải các kỳ hạn phù hợp. Nếu có quyền lưu báo giá, bạn cũng có thể lưu và tải lại ở mục Báo giá.</p></details>'
        ),
      v
    ),
  admin: async v => {
    const d = await api('/admin/dashboard'),
      max = Math.max(1, ...d.series.map(x => Number(x.revenue)))
    content(
      heading(
        'Tổng quan quản trị',
        'Tài khoản, thuê bao và doanh thu ghi nhận.',
        link('+ Tạo tài khoản', 'admin-users', true)
      ) +
        '<div class="grid four">' +
        stat('Tổng người dùng', num(d.total), 'Tài khoản khách hàng', '♙') +
        stat('Đang hoạt động', num(d.active), 'Thuê bao còn hạn', '✓') +
        stat('Sắp hết hạn', num(d.soon), 'Trong 7 ngày tới', '◉') +
        stat(
          'Doanh thu tháng',
          money(d.revenue),
          d.payments + ' giao dịch ghi nhận',
          '₫'
        ) +
        '</div><div class="grid split">' +
        card(
          'Doanh thu 6 tháng',
          d.series.length
            ? '<div class="chart">' +
                d.series
                  .map(
                    x =>
                      '<div class="chart-col"><b>' +
                      num(x.revenue / 1000) +
                      'k</b><div class="bar" style="height:' +
                      Math.max(2, (Number(x.revenue) / max) * 125) +
                      'px"></div><small>' +
                      esc(x.month_key) +
                      '</small></div>'
                  )
                  .join('') +
                '</div><p class="caption">Đơn vị: nghìn đồng, theo ngày ghi nhận.</p>'
            : empty(
                'Chưa có doanh thu',
                'Biểu đồ sẽ hiển thị giao dịch được xác nhận.'
              )
        ) +
        card(
          'Trạng thái thuê bao',
          '<div class="bar-item"><div class="between"><b>Hoạt động</b><strong>' +
            num(d.active) +
            '</strong></div>' +
            progress(pct(d.active, d.total)) +
            '</div><div class="bar-item"><div class="between"><b>Ngừng / hết hạn</b><strong>' +
            num(d.inactive) +
            '</strong></div>' +
            progress(pct(d.inactive, d.total)) +
            '</div><br>' +
            link('Quản lý tài khoản', 'admin-users')
        ) +
        '</div><div class="grid three">' +
        tool('♙', 'Tài khoản', 'Cấp quyền, khóa, gia hạn', 'admin-users') +
        tool('▧', 'Gói thuê', 'Giá, quyền và số phiên', 'admin-plans') +
        tool('₫', 'Thanh toán', 'Đối soát và lịch sử', 'admin-payments') +
        tool('◎', 'Cấu hình thưởng SI', 'Bảng thưởng MC / DL', 'admin-bonus') +
        '</div>',
      v
    )
  },
  'admin-users': async v => {
    const [r, plans] = await Promise.all([
      api(
        '/admin/users?page=' +
          adminPage +
          '&search=' +
          encodeURIComponent(adminSearch)
      ),
      api('/admin/plans')
    ])
    if (
      !content(
        heading(
          'Quản lý tài khoản',
          'Cấp tài khoản thật, quản lý phiên và thời hạn sử dụng.',
          btn('+ Tạo tài khoản', 'id="newUser"', true)
        ) +
          card(
            '',
            '<div class="toolbar"><input id="adminSearch" value="' +
              esc(adminSearch) +
              '" placeholder="Tìm username hoặc họ tên…">' +
              btn('Tìm kiếm', 'id="searchUser"') +
              '</div>' +
              table(
                [
                  'Người dùng',
                  'Gói thuê',
                  'Hạn sử dụng',
                  'Trạng thái',
                  'Thao tác'
                ],
                r.items.map(u => [
                  '<b>' +
                    esc(u.name) +
                    '</b><span class="caption">' +
                    esc(u.username) +
                    '</span>',
                  esc(u.plan || '—'),
                  date(u.expiresAt),
                  pill(
                    !u.active
                      ? 'Đã khóa'
                      : u.subscribed
                      ? 'Hoạt động'
                      : 'Hết hạn'
                  ),
                  '<div class="row"><button class="btn sm" data-edituser="' +
                    u.id +
                    '">Sửa</button><button class="btn sm" data-renew="' +
                    u.id +
                    '">Gia hạn</button><button class="btn sm" data-reset="' +
                    u.id +
                    '">Mật khẩu</button><button class="btn sm" data-usersessions="' +
                    u.id +
                    '">Phiên</button></div>'
                ])
              ) +
              '<div class="between" style="margin-top:15px"><span class="caption">' +
              r.total +
              ' tài khoản · Trang ' +
              r.page +
              '</span><div class="row">' +
              btn('Trước', 'id="prevUser" ' + (r.page <= 1 ? 'disabled' : '')) +
              btn(
                'Sau',
                'id="nextUser" ' + (r.page * 20 >= r.total ? 'disabled' : '')
              ) +
              '</div></div>'
          ),
        v
      )
    )
      return
    action('newUser', () => userModal(null, plans))
    action('searchUser', () => {
      adminSearch = $('#adminSearch').value
      adminPage = 1
      render()
    })
    $('#adminSearch').onkeydown = e => {
      if (e.key === 'Enter') $('#searchUser').click()
    }
    action('prevUser', () => {
      adminPage--
      render()
    })
    action('nextUser', () => {
      adminPage++
      render()
    })
    for (const [attr, fn] of [
      ['edituser', u => userModal(u, plans)],
      ['renew', u => renewModal(u, plans)],
      ['reset', resetModal],
      ['usersessions', sessionModal]
    ])
      document
        .querySelectorAll('[data-' + attr + ']')
        .forEach(
          b =>
            (b.onclick = () => fn(r.items.find(u => u.id === b.dataset[attr])))
        )
  },
  'admin-plans': async v => {
    const a = await api('/admin/plans')
    if (
      !content(
        heading(
          'Quản lý gói thuê',
          'Thiết lập giá, tính năng và giới hạn phiên đồng thời.',
          btn('+ Tạo gói', 'id="newPlan"', true)
        ) +
          '<div class="grid three">' +
          a
            .map(p =>
              card(
                esc(p.name),
                pill(p.active ? 'Hoạt động' : 'Đã khóa') +
                  '<div style="font-size:25px;font-weight:750;margin:15px 0">' +
                  money(p.price) +
                  '<span class="caption"> / tháng</span></div><p>' +
                  p.max_sessions +
                  ' phiên · ' +
                  p.features.length +
                  ' tính năng</p><br><div class="check-list">' +
                  p.features
                    .map(
                      f =>
                        '<span class="small">✓ ' +
                        esc(feats[f] || f) +
                        '</span>'
                    )
                    .join('') +
                  '</div><br><button class="btn full" data-plan="' +
                  p.id +
                  '">Chỉnh sửa</button>'
              )
            )
            .join('') +
          '</div>',
        v
      )
    )
      return
    action('newPlan', () => planModal())
    document
      .querySelectorAll('[data-plan]')
      .forEach(
        b =>
          (b.onclick = () =>
            planModal(a.find(p => String(p.id) === b.dataset.plan)))
      )
  },
  'admin-payments': async v => {
    const r = await api('/admin/payments?page=' + paymentPage)
    if (
      !content(
        heading(
          'Lịch sử thanh toán',
          'Đối soát giao dịch do quản trị viên xác nhận.'
        ) +
          card(
            '',
            table(
              [
                'Ngày',
                'Tài khoản',
                'Gói',
                'Thực nhận',
                'Mã giao dịch',
                'Hạn mới'
              ],
              r.map(p => [
                date(p.paid_at),
                esc(p.username),
                esc(p.plan_name),
                money(p.amount),
                esc(p.reference),
                date(p.new_expiry)
              ])
            ) +
              '<div class="between"><span class="caption">Trang ' +
              paymentPage +
              '</span><div class="row">' +
              btn(
                'Trước',
                'id="prevPay" ' + (paymentPage === 1 ? 'disabled' : '')
              ) +
              btn('Sau', 'id="nextPay" ' + (r.length < 50 ? 'disabled' : '')) +
              '</div></div>'
          ),
        v
      )
    )
      return
    action('prevPay', () => {
      paymentPage--
      render()
    })
    action('nextPay', () => {
      paymentPage++
      render()
    })
  },
  'admin-config': adminConfig,
  'admin-rates': adminRates,
  'admin-doc-rules': adminDocRules,
  'admin-bonus': adminBonus,
  bonus: bonusPage,
  'admin-links': adminLinks,
  'admin-audit': async v => {
    const r = await api('/admin/audit')
    content(
      heading(
        'Nhật ký hoạt động',
        '100 sự kiện xác thực, quản trị và gia hạn gần nhất.'
      ) +
        card(
          '',
          table(
            ['Thời gian', 'Tài khoản', 'Hành động', 'Đối tượng'],
            r.map(x => [
              esc(
                new Date(x.created_at).toLocaleString('vi-VN', {
                  timeZone: 'Asia/Ho_Chi_Minh'
                })
              ),
              esc(x.username || '—'),
              esc(x.action),
              esc(x.target || '—')
            ])
          )
        ),
      v
    )
  }
}
function customerModal (c = {}) {
  const product = c.product || 'MC'
  const groupOptions = product === 'DL' ? ['A','B','C','D'] : product === 'MC' ? ['A','B','C','D','E'] : []
  showModal(
    c.id ? 'Chỉnh sửa khách hàng' : 'Thêm khách hàng',
    '<form class="form" id="customerForm"><div class="grid two">' +
      field('Họ tên', 'name', 'text', c.name, 'required maxlength="100"') +
      field('Số điện thoại (tùy chọn)', 'phone', 'tel', c.phone, 'maxlength="30"') +
      field('POS / Đơn vị', 'pos', 'text', c.pos, 'maxlength="100"') +
      select('Sản phẩm', 'product', ['MC', 'DL', 'Khác'], product, 'id="customerProduct"') +
      field('Khoản vay (VNĐ)', 'loan', 'money', c.loan ?? 0, 'required min="0" max="1000000000"') +
      select('Trạng thái', 'status', status, c.status || 'Tiềm năng', 'id="customerStatus"') +
      field('Ngày tiếp cận', 'contact_date', 'date', c.contact_date || today, 'required') +
      field('Ngày giải ngân', 'disbursed_date', 'date', c.disbursed_date || '') +
      field('Mã hợp đồng', 'contract_code', 'text', c.contract_code, 'maxlength="80"') +
      field('Lịch chăm sóc', 'followup_date', 'date', c.followup_date || '') +
      field('Ngày thanh toán hàng tháng', 'payment_day', 'number', c.payment_day || '', 'min="1" max="31" step="1"') +
      field('Số kỳ đã thanh toán', 'paid_periods', 'number', c.paid_periods || 0, 'min="0" max="120" step="1"') +
      '</div><section class="card"><h3>Thông tin hợp đồng dùng tính thưởng SI</h3><p class="caption">Nhập tại đây một lần. Mục Tính thưởng SI sẽ tự lấy dữ liệu khi hợp đồng đã giải ngân.</p><div class="grid two" style="margin-top:12px">' +
      select('Nhóm thưởng', 'bonus_group', [['','Chọn nhóm'],...groupOptions.map(x=>[x,x])], c.bonus_group || '', 'id="customerBonusGroup"') +
      field('Kỳ hạn hợp đồng (tháng)', 'tenor', 'number', c.tenor || '', 'min="1" max="120" step="1"') +
      '</div><div class="row" style="margin-top:12px">' +
      check('Có bảo hiểm khoản vay', 'insured', !!c.insured) +
      '<span id="customerHolidayWrap">'+check('Hợp đồng dịp lễ (MC × 300%)', 'holiday', !!c.holiday)+'</span>'+
      '</div></section>' +
      area('Ghi chú', 'note', c.note) +
      note('Không lưu CCCD, ảnh giấy tờ hoặc dữ liệu nhạy cảm. Khi chuyển trạng thái Đã giải ngân, cần nhập nhóm thưởng và kỳ hạn để tính SI.') +
      submit() +
      '</form>'
  )
  const f = $('#customerForm')
  const sync = () => {
    const disbursed = f.elements.status.value === 'Đã giải ngân'
    f.elements.disbursed_date.required = disbursed
    f.elements.bonus_group.required = disbursed && ['MC','DL'].includes(f.elements.product.value)
    f.elements.tenor.required = disbursed && ['MC','DL'].includes(f.elements.product.value)
    f.elements.payment_day.required = disbursed
  }
  const syncProduct = () => {
    const p = f.elements.product.value, current = f.elements.bonus_group.value
    const groups = p === 'MC' ? ['A','B','C','D','E'] : p === 'DL' ? ['A','B','C','D'] : []
    f.elements.bonus_group.innerHTML = '<option value="">Chọn nhóm</option>' + groups.map(g=>'<option value="'+g+'">'+g+'</option>').join('')
    if (groups.includes(current)) f.elements.bonus_group.value = current
    $('#customerHolidayWrap').style.display = p === 'MC' ? '' : 'none'
    sync()
  }
  f.elements.status.onchange = sync
  f.elements.product.onchange = syncProduct
  syncProduct()
  bindForm('customerForm', async b => {
    const tenor = b.tenor ? Number(b.tenor) : null
    const paid = b.paid_periods ? Number(b.paid_periods) : 0
    if (tenor !== null && paid > tenor) throw Error('Số kỳ đã thanh toán không được vượt quá kỳ hạn hợp đồng.')
    await api('/customers' + (c.id ? '/' + c.id : ''), c.id ? 'PATCH' : 'POST', {
      ...b, loan: Number(b.loan), tenor,
      payment_day: b.payment_day ? Number(b.payment_day) : null,
      paid_periods: paid,
      insured: f.elements.insured.checked, holiday: f.elements.holiday.checked
    })
    closeModal()
    toast('Đã lưu khách hàng')
    render()
  })
}
async function remove (path, msg) {
  const revoking = msg.startsWith('Thu hồi')
  if (
    !(await confirmAction(msg, {
      title: revoking ? 'Xác nhận thu hồi' : 'Xác nhận xóa',
      confirmText: revoking ? 'Thu hồi' : 'Xóa'
    }))
  )
    return
  try {
    await api(path, 'DELETE')
    toast('Đã cập nhật')
    render()
  } catch (e) {
    toast(e.message, true)
  }
}
async function exportCustomers () {
  const all = []
  let p = 1
  while (true) {
    const r = await api(
      '/customers?page=' +
        p +
        '&size=100&search=' +
        encodeURIComponent(customerSearch) +
        '&status=' +
        encodeURIComponent(customerStatus)
    )
    all.push(...r.items)
    if (all.length >= r.total || !r.items.length) break
    p++
  }
  const cell = v =>
    '"' +
    String(v ?? '')
      .replace(/^[=+\-@\t\r]/, "'$&")
      .replaceAll('"', '""') +
    '"'
  const data = [
    [
      'Họ tên',
      'SĐT',
      'POS',
      'Sản phẩm',
      'Khoản vay',
      'Trạng thái',
      'Ngày tiếp cận',
      'Ngày giải ngân',
      'Mã HĐ',
      'Lịch chăm sóc'
    ],
    ...all.map(c => [
      c.name,
      c.phone,
      c.pos,
      c.product,
      c.loan,
      c.status,
      c.contact_date,
      c.disbursed_date,
      c.contract_code,
      c.followup_date
    ])
  ]
    .map(r => r.map(cell).join(','))
    .join('\n')
  const url = URL.createObjectURL(
      new Blob(['\ufeff' + data], { type: 'text/csv;charset=utf-8' })
    ),
    a = document.createElement('a')
  a.href = url
  a.download = 'HD-customers.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  toast('Đã xuất CSV')
}
function renderQuoteDocs (r, input) {
  const el = $('#docResult')
  if (!el) return
  if (!r) { el.innerHTML = empty('Chưa kiểm tra','Nhập lại thông tin để kiểm tra.'); return }
  const summary = '<div class="caption" style="margin-bottom:14px">Vay '+money(input.price-input.down)+' · DP '+(100*input.down/input.price).toFixed(1)+'% · '+(input.vehicleType==='low_risk'?'Rủi ro thấp':'Thông thường')+'</div>'
  el.innerHTML = summary + (r.available ?
    '<div class="check-list">'+r.documents.map((x,i)=>check(esc(x),'doc'+i)).join('')+'</div><p style="margin-top:15px">'+esc(r.message)+'</p>'
    : note(r.message,true))
}
// Normalize legacy single-term records and selected rows from the new API.
function quoteTerms (q) {
  if (!q) return []
  const source=Array.isArray(q.terms)&&q.terms.length?q.terms:[{tenor:q.tenor,monthly:q.monthly,total:q.total}]
  const terms=source.map(t=>({tenor:Number(t.tenor),monthly:Number(t.monthly),total:Number(t.total)}))
  if(terms.some(t=>!Number.isInteger(t.tenor)||t.tenor<1||t.tenor>120||!Number.isSafeInteger(t.monthly)||t.monthly<=0||!Number.isSafeInteger(t.total)||t.total!==t.monthly*t.tenor)||new Set(terms.map(t=>t.tenor)).size!==terms.length)throw Error('Dữ liệu kỳ hạn báo giá không hợp lệ.')
  return terms.slice().sort((a,b)=>a.tenor-b.tenor)
}
function resultTerms (result) {
  // A duplicate tenor in older rate configurations keeps the original first matching option.
  return [...new Map((result?.rows||[]).slice().reverse().map(r=>[r.tenor,r])).values()].sort((a,b)=>a.tenor-b.tenor)
}
function calcResult () {
  if (!calcState?.result || !$('#calcResult')) return
  const r=calcState.result,terms=resultTerms(r)
  $('#calcResult').innerHTML=(r.demo?note('Lãi suất minh họa — không phải chương trình tín dụng chính thức.',true):'')+
    '<div class="summary"><div><span>Khoản vay</span><strong>'+money(r.loan)+'</strong></div><div><span>Trả trước</span><strong>'+r.dp.toFixed(1)+'%</strong></div><div><span>Tuổi</span><strong>'+(r.age===null?'—':Math.floor(r.age/12)+'t '+r.age%12+'th')+'</strong></div></div>'+
    '<div style="margin:16px 0" class="caption">'+esc(r.label)+' · '+terms.length+' kỳ hạn phù hợp</div>'+
    (terms.length&&allowed('finance')?
      '<div class="grid '+(allowed('quotations')?'two':'')+'" style="margin-bottom:14px;gap:10px">'+
        '<button type="button" class="btn primary full" id="exportSalesQuotePdf">Xuất báo giá PDF</button>'+
        (allowed('quotations')?'<button type="button" class="btn full" id="saveAllTerms">Lưu báo giá</button>':'')+
      '</div>':'')+
    '<div class="grid">'+(terms.length?terms.map(x=>'<div class="term-card"><div><h3>'+x.tenor+' tháng</h3><div class="caption">Tổng góp '+money(x.total)+'</div><div class="caption">Chênh lệch so với vay '+money(x.extra)+'</div></div><div class="right"><b class="pay">'+money(x.monthly)+'</b><div class="caption">/ tháng</div></div></div>').join(''):empty('Không có kỳ hạn phù hợp','Kiểm tra tuổi, trả trước, khoản vay hoặc loại bảo hiểm.'))+'</div>'
  action('saveAllTerms',()=>quoteModal())
  action('exportSalesQuotePdf',()=>{
    const snapshot=calcState
    if(!allowed('finance'))throw Error('Gói thuê hiện tại chưa có quyền tính trả góp.')
    openQuoteExportModal(makeSalesQuote(snapshot),{isCurrent:()=>calcState===snapshot&&allowed('finance')})
  })
}
function makeSalesQuote(snapshot){
  const input=snapshot?.input,r=snapshot?.result
  if(!input||!r||!resultTerms(r).length)throw Error('Vui lòng tính trả góp trước khi xuất báo giá.')
  const price=Number(r.price),down=Number(r.down)
  if(!Number.isSafeInteger(price)||!Number.isSafeInteger(down)||price<=0||down<0||down>=price||
    price!==input.price||down!==input.down||Number(r.loan)!==price-down)
    throw Error('Kết quả đã thay đổi. Vui lòng tính lại trước khi xuất báo giá.')
  const terms=quoteTerms({terms:resultTerms(r)})
  // Do not carry customer details, age, DOB or documents into the sales PDF.
  return {kind:'sales-preview',price,down,terms,package_id:input.packageId,package_label:r.label||input.packageId,
    insured:!!input.insured,demo:!!r.demo,created_at:snapshot.calculatedAt||new Date().toISOString()}
}
// Phí chỉ dùng cho bản xuất; không cộng vào khoản vay, không ghi lại báo giá trong DB.
function quoteFees(q,paperFee=0,paintFee=0){
  const down=Number(q?.down),price=Number(q?.price)
  if(!Number.isSafeInteger(price)||price<=0||!Number.isSafeInteger(down)||down<0||down>=price)throw Error('Thông tin khoản vay không hợp lệ.')
  if(![paperFee,paintFee].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000000))throw Error('Tiền giấy tờ và màu sơn phải là số nguyên VNĐ từ 0 đến 1.000.000.000.')
  const total=down+paperFee+paintFee
  if(!Number.isSafeInteger(total))throw Error('Tổng trả trước không hợp lệ.')
  return {paper_fee:paperFee,paint_fee:paintFee,total_upfront:total}
}
function quoteAccount(account=user){
  const name=String(account?.name||'').trim(),username=String(account?.username||'').trim()
  return name&&username&&name!==username?name+' ('+username+')':(name||username||'—')
}
function openQuoteExportModal(q,{mode='pdf',isCurrent=()=>true,onSuccess}={}){
  if(!q||(!user||!isCurrent()))throw Error('Không tìm thấy dữ liệu báo giá hoặc quyền xuất không hợp lệ.')
  const owner=user,title=mode==='print'?'Thông tin in báo giá':'Thông tin xuất báo giá PDF'
  const initial=quoteFees(q)
  const count=quoteTerms(q).length
  if(!count)throw Error('Báo giá không có kỳ hạn.')
  showModal(title,'<form class="form" id="quotePdfFeesForm">'+
    '<div class="summary"><div><span>Giá xe</span><strong>'+money(q.price)+'</strong></div><div><span>Trả trước</span><strong>'+money(q.down)+'</strong></div><div><span>Vay lại</span><strong>'+money(Number(q.price)-Number(q.down))+'</strong></div></div>'+
    field('Tiền giấy tờ (VNĐ)','paperFee','money',0,'min="0" max="1000000000"')+
    field('Tiền màu sơn (VNĐ)','paintFee','money',0,'min="0" max="1000000000"')+
    '<div class="note" aria-live="polite"><div class="between" style="gap:12px;align-items:center"><b>Tổng trả trước</b><strong id="quoteTotalUpfront" style="font-size:21px;text-align:right">'+money(initial.total_upfront)+'</strong></div><p class="caption" style="margin:6px 0 0">Trả trước + giấy tờ + màu sơn. Khoản vay và số tiền góp không thay đổi.</p></div>'+
    '<label style="display:flex;align-items:center;gap:10px;cursor:pointer"><input type="checkbox" name="showTotals" value="1" checked> <span>Hiển thị tổng góp và chênh lệch</span></label>'+
    '<p class="caption">Tài khoản: '+esc(quoteAccount(owner))+' · '+count+' kỳ hạn</p>'+
    '<div class="actions"><button type="button" class="btn" id="cancelQuoteExport">Hủy</button><button type="submit" class="btn primary">'+(mode==='print'?'In báo giá':'Xuất PDF')+'</button></div></form>')
  const f=$('#quotePdfFeesForm')
  const active=()=>dlg.open&&$('#quotePdfFeesForm')===f&&user===owner&&!!user&&isCurrent()
  function preview(){
    const a=moneyNumber(f.elements.paperFee.value),b=moneyNumber(f.elements.paintFee.value)
    try{$('#quoteTotalUpfront').textContent=money(quoteFees(q,a,b).total_upfront)}
    catch{$('#quoteTotalUpfront').textContent='—'}
  }
  f.elements.paperFee.oninput=preview
  f.elements.paintFee.oninput=preview
  action('cancelQuoteExport',async()=>{
    if(await confirmAction('Hủy thao tác xuất báo giá?',{title:'Xác nhận hủy',confirmText:'Hủy'}))closeModal()
  })
  bindForm('quotePdfFeesForm',async(b)=>{
    if(!active())throw Error('Thông tin đã thay đổi. Vui lòng mở lại báo giá.')
    const fees=quoteFees(q,moneyNumber(b.paperFee),moneyNumber(b.paintFee))
    const exportQuote={...q,...fees,account_name:quoteAccount(owner),show_totals:!!f.elements.showTotals.checked}
    if(mode==='print')printQuote(exportQuote)
    else {
      const file=await createQuotePdf(exportQuote,active)
      if(!active())return
      const installed=
          navigator.standalone===true||
          window.matchMedia('(display-mode: standalone)').matches,
        canShareFile=
          typeof navigator.canShare==='function'&&typeof navigator.share==='function'&&
          navigator.canShare({files:[file]})
      if(installed){
        showQuotePdfReady(file,{canShare:canShareFile,onSuccess})
        return
      }
      downloadQuoteFile(file)
    }
    if(!active())return
    closeModal()
    toast(mode==='print'?'Đã mở báo giá để in.':'Đã tải PDF báo giá.')
    if(onSuccess)onSuccess()
  })
  preview()
}
function showQuotePdfReady(file,{canShare,onSuccess}){
  showModal('PDF đã sẵn sàng',
    '<p class="caption">Tệp đã tạo. Chọn Chia sẻ để lưu vào Tệp hoặc gửi qua ứng dụng khác; có thể đóng hộp thoại này để quay lại.</p>'+
    '<div class="actions">'+
    (canShare?
      '<button type="button" class="btn primary" id="shareQuotePdf">Chia sẻ / Lưu PDF</button>':
      '<button type="button" class="btn primary" id="downloadQuotePdf">Tải PDF</button>')+
    '<button type="button" class="btn" id="closeQuotePdf">Đóng</button></div>')
  const closeReady=()=>{
    closeModal()
    if(onSuccess)onSuccess()
  }
  action('closeQuotePdf',closeReady)
  action('closeModal',closeReady)
  dlg.oncancel=event=>{
    event.preventDefault()
    closeReady()
  }
  if(canShare)
    action('shareQuotePdf',async()=>{
      try{
        await navigator.share({files:[file],title:'Báo giá trả góp'})
        closeModal()
        toast('Đã hoàn tất chia sẻ hoặc lưu PDF.')
        if(onSuccess)onSuccess()
      }catch(error){
        if(error.name==='AbortError')return
        throw error
      }
    })
  else
    action('downloadQuotePdf',()=>{
      downloadQuoteFile(file)
      toast('Đã tải báo giá PDF.')
    })
}
function quoteModal () {
  const snapshot=calcState,rows=resultTerms(snapshot?.result)
  if(!rows.length){toast('Vui lòng tính lại phương án trả góp.',true);return}
  showModal('Lưu báo giá nhiều kỳ hạn',
    '<form class="form" id="quoteForm">'+
    field('Tên khách hàng (tùy chọn)','customer','text','','maxlength="100"')+
    field('Tên xe','vehicle','text','','required maxlength="100"')+
    '<div class="between"><b>Kỳ hạn đưa vào báo giá</b><label style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="selectAllTerms" checked> Tất cả</label></div>'+
    '<div class="grid" style="gap:8px;max-height:300px;overflow:auto">'+rows.map(x=>'<label class="term-card" style="display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer"><input type="checkbox" name="tenors" value="'+x.tenor+'" checked><span style="flex:1"><b>'+x.tenor+' tháng</b></span><strong>'+money(x.monthly)+' / tháng</strong></label>').join('')+'</div>'+
    '<p class="caption" id="chosenTermsCount" aria-live="polite">Đã chọn '+rows.length+' kỳ hạn.</p>'+
    '<div class="actions"><button class="btn" type="submit" value="save">Lưu báo giá</button><button class="btn primary" type="submit" value="pdf">Lưu & tải PDF</button></div></form>')
  const f=$('#quoteForm'),all=$('#selectAllTerms'),inputs=Array.from(f.querySelectorAll('input[name="tenors"]'))
  const update=()=>{
    const count=inputs.filter(x=>x.checked).length
    all.checked=count===inputs.length
    all.indeterminate=count>0&&count<inputs.length
    $('#chosenTermsCount').textContent='Đã chọn '+count+' kỳ hạn.'
  }
  all.onchange=()=>{inputs.forEach(x=>x.checked=all.checked);update()}
  inputs.forEach(x=>x.onchange=update)
  bindForm('quoteForm',async(b,f,submitter)=>{
    const tenors=inputs.filter(x=>x.checked).map(x=>Number(x.value))
    if(!tenors.length)throw Error('Vui lòng chọn ít nhất một kỳ hạn.')
    const source=snapshot.input
    const saved=await api('/quotes','POST',{price:source.price,down:source.down,packageId:source.packageId,dob:source.dob,insured:source.insured,customer:b.customer,vehicle:b.vehicle,tenors})
    if(!saved.id||!Array.isArray(saved.terms)||saved.terms.length!==tenors.length)throw Error('Máy chủ chưa hỗ trợ lưu nhiều kỳ hạn. Cần cập nhật backend và migration.')
    const savedTerms=quoteTerms(saved)
    if(tenors.some(t=>!savedTerms.some(row=>row.tenor===t)))throw Error('Máy chủ trả sai kỳ hạn đã lưu.')
    if(submitter?.value==='pdf'){
      toast('Đã lưu báo giá '+savedTerms.length+' kỳ hạn. Nhập phí để xuất PDF.')
      openQuoteExportModal(saved,{isCurrent:()=>allowed('quotations'),onSuccess:()=>{location.hash='quotes'}})
    }else{
      closeModal()
      toast('Đã lưu báo giá '+savedTerms.length+' kỳ hạn')
      location.hash='quotes'
    }
  })
}
function quoteDetails(q){
  if(!q){toast('Không tìm thấy báo giá.',true);return}
  const loan=Number(q.price)-Number(q.down),terms=quoteTerms(q)
  showModal('Báo giá #'+esc(q.id),
    '<div class="form"><div><b>'+esc(q.vehicle)+'</b><p class="caption">'+esc(q.customer||'Khách hàng')+'</p></div>'+
    '<div class="summary"><div><span>Giá xe</span><strong>'+money(q.price)+'</strong></div><div><span>Trả trước</span><strong>'+money(q.down)+'</strong></div><div><span>Khoản vay</span><strong>'+money(loan)+'</strong></div></div>'+
    '<p class="caption">Chương trình '+esc(q.package_id)+' · Bảo hiểm: '+(q.insured?'Có':'Không')+'</p>'+
    table(['Kỳ hạn','Góp tháng','Tổng góp','Chênh lệch'],terms.map(t=>[t.tenor+' tháng','<b>'+money(t.monthly)+'</b>',money(t.total),money(t.total-loan)]))+
    '<div class="actions"><button class="btn" id="quoteDetailPrint">In</button><button class="btn primary" id="quoteDetailPDF">Tải PDF</button></div></div>')
  action('quoteDetailPrint',()=>openQuoteExportModal(q,{mode:'print',isCurrent:()=>allowed('quotations')}))
  action('quoteDetailPDF',()=>openQuoteExportModal(q,{isCurrent:()=>allowed('quotations')}))
}
// True multipage A4 PDF, generated locally from canvases (Vietnamese system fonts).
function buildQuoteImagePdf (images, width, height) {
  if(!Array.isArray(images)||!images.length||images.some(j=>!(j instanceof Uint8Array)||j[0]!==255||j[1]!==216))throw Error('Không tạo được ảnh báo giá.')
  const enc=new TextEncoder(),chunks=[],offsets=[0];let length=0
  function append(part){const bytes=typeof part==='string'?enc.encode(part):part;chunks.push(bytes);length+=bytes.length}
  function object(n,parts){offsets[n]=length;append(n+' 0 obj\n');parts.forEach(append);append('\nendobj\n')}
  append('%PDF-1.4\n');append(new Uint8Array([37,226,227,207,211,10]))
  object(1,['<< /Type /Catalog /Pages 2 0 R >>'])
  const kids=images.map((_,i)=>(3+i*3)+' 0 R').join(' ')
  object(2,['<< /Type /Pages /Kids ['+kids+'] /Count '+images.length+' >>'])
  images.forEach((jpeg,i)=>{
    const p=3+i*3,im=p+1,content=p+2
    object(p,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+im+' 0 R >> >> /Contents '+content+' 0 R >>'])
    object(im,['<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n',jpeg,'\nendstream'])
    const drawing='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n'
    object(content,['<< /Length '+enc.encode(drawing).length+' >>\nstream\n',drawing,'endstream'])
  })
  const xref=length,count=3+images.length*3
  append('xref\n0 '+count+'\n0000000000 65535 f \n')
  for(let i=1;i<count;i++)append(String(offsets[i]).padStart(10,'0')+' 00000 n \n')
  append('trailer\n<< /Size '+count+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')
  const bytes=new Uint8Array(length);let pos=0;for(const part of chunks){bytes.set(part,pos);pos+=part.length}
  return bytes
}
function drawQuoteCanvas(q,terms,page,pages){
  if(!q||!terms?.length)throw Error('Báo giá không hợp lệ.')
  const fees=quoteFees(q,q.paper_fee??0,q.paint_fee??0)
  const canvas=document.createElement('canvas');canvas.width=1240;canvas.height=1754
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Trình duyệt không hỗ trợ tạo PDF.')
  const ink='#162849',muted='#61728b',accent='#255fe9',line='#dce4ef',pale='#f1f5fc',x=84,w=1072,right=x+w
  const font=(size,weight)=>weight+' '+size+'px -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif'
  function rect(px,py,pw,ph,color){ctx.fillStyle=color;ctx.fillRect(px,py,pw,ph)}
  function txt(value,px,py,size=28,color=ink,weight=400,align='left',maxWidth){
    const text=String(value??'');ctx.font=font(size,weight)
    if(maxWidth&&ctx.measureText(text).width>maxWidth)ctx.font=font(Math.max(12,Math.floor(size*maxWidth/ctx.measureText(text).width)),weight)
    ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.fillText(text,px,py)
  }
  function wrap(value,maxWidth,size=30,weight=500){
    ctx.font=font(size,weight)
    const words=String(value||'—').split(/\s+/);let rows=[],current=''
    for(const word of words){
      const candidate=current?current+' '+word:word
      if(ctx.measureText(candidate).width<=maxWidth){current=candidate;continue}
      if(current){rows.push(current);current=''}
      for(const ch of Array.from(word)){
        if(current&&ctx.measureText(current+ch).width>maxWidth){rows.push(current);current=ch}
        else current+=ch
      }
    }
    if(current)rows.push(current)
    return rows.length?rows:['—']
  }
  const salesPreview=q.kind==='sales-preview'
  rect(0,0,1240,1754,'#ffffff')
  // Plain title, no logo or application branding.
  rect(x,52,w,5,accent)
  txt('BÁO GIÁ TRẢ GÓP',x,112,48,ink,750)
  txt((salesPreview?'Ngày báo giá: ':'Báo giá #'+q.id+' · ')+(q.created_at?date(q.created_at):'—'),x,153,24,muted,500,'left',w-160)
  txt('Trang '+page+'/'+pages,right,153,24,muted,500,'right')
  let y=197
  function infoLine(value,size=25,weight=550){
    for(const row of wrap(value,w,size,weight)){
      txt(row,x,y,size,ink,weight);y+=size+8
    }
  }
  infoLine('Tài khoản: '+String(q.account_name||quoteAccount()),26,650)
  if(!salesPreview){
    if(q.customer)infoLine('Khách hàng: '+q.customer)
    if(q.vehicle)infoLine('Xe / Sản phẩm: '+q.vehicle)
  }
  y+=12;rect(x,y,w,2,line);y+=43
  txt('1. GIÁ XE VÀ TRẢ TRƯỚC',x,y,29,accent,700);y+=40
  const loan=Number(q.price)-Number(q.down),dp=Number(q.down)/Number(q.price)*100
  function valueRow(label,value,highlight=false){
    rect(x,y-29,w,45,highlight?'#eaf0ff':'#f6f8fc')
    txt(label,x+16,y,27,highlight?accent:ink,highlight?750:500,'left',w-425)
    txt(value,right-16,y,highlight?31:28,highlight?accent:ink,highlight?800:650,'right',w-465)
    y+=51
  }
  valueRow('Giá xe',money(q.price))
  valueRow('Trả trước ('+dp.toFixed(1)+'%)',money(q.down))
  valueRow('Giấy tờ',money(fees.paper_fee))
  valueRow('Màu sơn',money(fees.paint_fee))
  valueRow('Tổng trả trước',money(fees.total_upfront),true)
  valueRow('Khoản vay lại',money(loan))
  y+=10;txt('2. PHƯƠNG ÁN TRẢ GÓP',x,y,29,accent,700);y+=39
  const program='Chương trình: '+String(q.package_label||q.package_id||'—')+' · Bảo hiểm: '+(q.insured?'Có':'Không')
  for(const row of wrap(program,w,23,500)){txt(row,x,y,23,muted,500);y+=28}
  y+=6
  const rowHeight=salesPreview?74:62,tableHeader=56,footerY=1570
  // Pagination adapts to long account, customer, vehicle or program names.
  if(y+tableHeader+rowHeight*terms.length+22>footerY){
    throw Object.assign(Error('Nội dung báo giá quá dài để bố trí trên một trang.'),{code:'QUOTE_PAGE_OVERFLOW'})
  }
  rect(x,y,w,tableHeader,'#234fc1')
  const showTotals=q.show_totals!==false
  const col=showTotals?[x+16,x+460,x+750,right-16]:[x+24,right-24]
  txt('KỲ HẠN',col[0],y+35,23,'#fff',700,'left',showTotals?150:300)
  txt('GÓP / THÁNG',col[1],y+35,23,'#fff',700,'right',showTotals?270:470)
  if(showTotals){
    txt('TỔNG GÓP',col[2],y+35,23,'#fff',700,'right',275)
    txt('CHÊNH LỆCH',col[3],y+25,23,'#fff',700,'right',280)
    txt('(so với vay)',col[3],y+45,18,'#dbe6ff',500,'right',280)
  }
  y+=tableHeader
  terms.forEach((t,i)=>{
    const baseline=y+Math.round(rowHeight*0.65)
    rect(x,y,w,rowHeight,i%2===0?pale:'#ffffff')
    txt(t.tenor+' tháng',col[0],baseline,showTotals?28:30,ink,700,'left',showTotals?150:300)
    txt(money(t.monthly),col[1],baseline,showTotals?(salesPreview?31:28):(salesPreview?37:32),accent,800,'right',showTotals?275:470)
    if(showTotals){
      txt(money(t.total),col[2],baseline,27,ink,600,'right',275)
      txt(money(t.total-loan),col[3],baseline,27,ink,500,'right',280)
    }
    y+=rowHeight
  })
  rect(x,y,w,2,line)
  rect(x,footerY,w,2,line);let fy=footerY+34
  const warning=(q.demo||q.package_id==='demo'?'Lãi suất minh họa. ':'')+
    (salesPreview?'Số liệu tư vấn tại thời điểm tính; ':'Số liệu dự kiến tại thời điểm lưu; ')+
    'không thay thế hợp đồng tín dụng hoặc xác nhận phê duyệt. Vui lòng đối chiếu điều kiện hiện hành.'
  for(const row of wrap(warning,w,22,400)){txt(row,x,fy,22,muted);fy+=29}
  return canvas
}
async function createQuotePdf(q,isCurrent=()=>true){
  if(document.fonts?.ready)await document.fonts.ready
  if(!isCurrent())throw Error('Thông tin đã thay đổi. Vui lòng mở lại báo giá.')
  const terms=quoteTerms(q);if(!terms.length)throw Error('Báo giá không có kỳ hạn.')
  let pageSize=Math.min(8,terms.length),firstCanvas
  // Measure the first page and reduce the row count if an unusually long name needs more room.
  for(;;){
    try{firstCanvas=drawQuoteCanvas(q,terms.slice(0,pageSize),1,Math.ceil(terms.length/pageSize));break}
    catch(e){if(e.code!=='QUOTE_PAGE_OVERFLOW'||pageSize===1)throw e;pageSize--}
  }
  const pageCount=Math.ceil(terms.length/pageSize),images=[]
  for(let n=0;n<pageCount;n++){
    if(!isCurrent())throw Error('Thông tin đã thay đổi. Vui lòng mở lại báo giá.')
    const canvas=n===0?firstCanvas:drawQuoteCanvas(q,terms.slice(n*pageSize,(n+1)*pageSize),n+1,pageCount)
    const jpeg=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Không tạo được ảnh PDF.')),'image/jpeg',0.96))
    images.push(new Uint8Array(await jpeg.arrayBuffer()))
  }
  const bytes=buildQuoteImagePdf(images,1240,1754)
  if(!isCurrent())throw Error('Thông tin đã thay đổi. Vui lòng mở lại báo giá.')
  const suffix=q.kind==='sales-preview'?
    new Date(Date.parse(q.created_at)+7*3600000).toISOString().slice(0,19).replace(/[:T]/g,'-'):
    String(q.id??'').replace(/[^a-zA-Z0-9_-]/g,'')
  return new File([bytes],(q.kind==='sales-preview'?'BaoGia-TuVan-':'BaoGia-')+suffix+'.pdf',{type:'application/pdf'})
}
function downloadQuoteFile(file){
  const url=URL.createObjectURL(file),a=document.createElement('a')
  a.href=url;a.download=file.name
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)
}
function printQuote(q){
  const terms=quoteTerms(q),loan=Number(q.price)-Number(q.down),fees=quoteFees(q,q.paper_fee??0,q.paint_fee??0)
  $('#quotePrintRoot')?.remove()
  const showTotals=q.show_totals!==false
  const rows=[['Giá xe',q.price],['Trả trước ('+(100*Number(q.down)/Number(q.price)).toFixed(1)+'%)',q.down],['Giấy tờ',fees.paper_fee],['Màu sơn',fees.paint_fee],['Tổng trả trước',fees.total_upfront],['Khoản vay lại',loan]]
  const info=(q.kind==='sales-preview'?'':'<p>'+esc(q.vehicle||'')+(q.customer?' · '+esc(q.customer):'')+'</p>')+'<p>Ngày báo giá: '+esc(date(q.created_at))+'<br>Tài khoản: '+esc(q.account_name||quoteAccount())+'</p>'
  const printRoot=document.createElement('section')
  printRoot.id='quotePrintRoot'
  printRoot.innerHTML='<style>@page{size:A4;margin:15mm}#quotePrintRoot{font:14px system-ui;color:#182946;max-width:760px;margin:24px auto;padding:10px}#quotePrintRoot h1{color:#162849;margin:0;border-top:3px solid #255fe9;padding-top:13px}#quotePrintRoot h2{margin:22px 0 8px;font-size:17px;color:#255fe9}#quotePrintRoot table{width:100%;border-collapse:collapse}#quotePrintRoot td,#quotePrintRoot th{padding:10px;border-bottom:1px solid #dce4ef;text-align:right}#quotePrintRoot td:first-child,#quotePrintRoot th:first-child{text-align:left}#quotePrintRoot th{background:#f0f4fb}#quotePrintRoot thead{display:table-header-group}#quotePrintRoot tr{break-inside:avoid}#quotePrintRoot p{line-height:1.55}#quotePrintRoot .footer{font-size:12px;color:#667}#quotePrintRoot .emphasis{background:#eaf0ff;color:#255fe9;font-weight:700}</style><h1>BÁO GIÁ TRẢ GÓP</h1>'+info+
    '<h2>1. Giá xe và trả trước</h2><table>'+rows.map(([k,v])=>'<tr'+(k==='Tổng trả trước'?' class="emphasis"':'')+'><td>'+k+'</td><td><b>'+money(v)+'</b></td></tr>').join('')+'</table>'+
    '<h2>2. Phương án trả góp</h2><p>Chương trình: '+esc(q.package_label||q.package_id)+' · Bảo hiểm: '+(q.insured?'Có':'Không')+'</p><table><thead><tr><th>Kỳ hạn</th><th>Góp / tháng</th>'+(showTotals?'<th>Tổng góp</th><th>Chênh lệch so với vay</th>':'')+'</tr></thead><tbody>'+terms.map(t=>'<tr><td>'+t.tenor+' tháng</td><td><b>'+money(t.monthly)+'</b></td>'+(showTotals?'<td>'+money(t.total)+'</td><td>'+money(t.total-loan)+'</td>':'')+'</tr>').join('')+'</tbody></table><p class="footer">'+(q.demo||q.package_id==='demo'?'Lãi suất minh họa. ':'')+'Số liệu dự kiến, không thay thế hợp đồng tín dụng hoặc xác nhận phê duyệt.</p>'
  document.body.append(printRoot)
  document.body.classList.add('printing-quote')
  let cleaned=false,hidden=false
  const cleanup=()=>{
    if(cleaned)return
    cleaned=true
    window.removeEventListener('afterprint',cleanup)
    document.body.classList.remove('printing-quote')
    printRoot.remove()
    document.removeEventListener('visibilitychange',onVisibilityChange)
  }
  const onVisibilityChange=()=>{
    if(document.visibilityState==='hidden')hidden=true
    else if(hidden)setTimeout(cleanup,250)
  }
  window.addEventListener('afterprint',cleanup,{once:true})
  document.addEventListener('visibilitychange',onVisibilityChange)
  try{window.print()}catch(error){cleanup();throw error}
}
function planModal (p = {}) {
  showModal(
    p.id ? 'Chỉnh sửa gói' : 'Tạo gói thuê',
    '<form id="planForm" class="form">' +
      field('Tên gói', 'name', 'text', p.name, 'required maxlength="60"') +
      '<div class="grid two">' +
      field(
        'Giá tháng (VNĐ)',
        'price',
        'money',
        p.price ?? 0,
        'required min="0"'
      ) +
      field(
        'Số phiên tối đa',
        'maxSessions',
        'number',
        p.max_sessions ?? 2,
        'required min="1" max="10"'
      ) +
      '</div><div class="check-list"><b class="small">Quyền chức năng</b>' +
      Object.entries(feats)
        .map(([k, v]) => check(v, k, p.features?.includes(k) ?? false))
        .join('') +
      check('Đang hoạt động', 'active', p.active ?? true) +
      '</div>' +
      submit() +
      '</form>'
  )
  bindForm('planForm', async (b, f) => {
    await api(
      '/admin/plans' + (p.id ? '/' + p.id : ''),
      p.id ? 'PATCH' : 'POST',
      {
        name: b.name,
        price: Number(b.price),
        maxSessions: Number(b.maxSessions),
        features: Object.keys(feats).filter(k => f.elements[k].checked),
        active: f.elements.active.checked
      }
    )
    closeModal()
    toast('Đã lưu gói')
    render()
  })
}
function userModal (u, plans) {
  const p = plans.filter(p => p.active).map(p => [p.id, p.name])
  const inherit = u ? u.permissions == null : true
  const selected = u?.permissions ?? u?.features ?? []
  const permissionChecks = Object.entries(feats).map(([key, label]) =>
    check(label, 'permission_' + key, selected.includes(key))
  ).join('')
  showModal(
    u ? 'Chỉnh sửa tài khoản' : 'Tạo tài khoản',
    '<form class="form" id="userForm">' +
      field(
        'Họ tên',
        'name',
        'text',
        u?.name || '',
        'required maxlength="100"'
      ) +
      (u
        ? check('Tài khoản hoạt động', 'active', u.active)
        : field(
            'Username',
            'username',
            'text',
            '',
            'required pattern="[a-z0-9_.\\-]{3,40}" autocomplete="off"'
          ) +
          field(
            'Mật khẩu tạm thời',
            'password',
            'password',
            '',
            'required minlength="12" maxlength="128" autocomplete="new-password"'
          ) +
          select('Gói thuê', 'planId', p, p[0]?.[0]) +
          field(
            'Số ngày dùng thử',
            'trialDays',
            'number',
            7,
            'required min="0" max="365"'
          ) +
          note('Người dùng phải đổi mật khẩu khi đăng nhập lần đầu.')) +
      card(
        'Phân quyền chức năng',
        check('Kế thừa quyền theo gói thuê', 'inheritPermissions', inherit) +
          '<div id="permissionOptions" class="grid two">' +
          permissionChecks +
          '</div>' +
          note('Nếu tắt kế thừa, chỉ các chức năng được chọn mới truy cập được.')
      ) +
      submit() +
      '</form>'
  )
  const inheritInput = $('#userForm [name="inheritPermissions"]')
  const permissionOptions = $('#permissionOptions')
  const syncPermissions = () => {
    permissionOptions.querySelectorAll('input').forEach(input => {
      input.disabled = inheritInput.checked
    })
  }
  inheritInput.addEventListener('change', syncPermissions)
  syncPermissions()
  bindForm('userForm', async (b, f) => {
    const permissions = f.elements.inheritPermissions.checked
      ? null
      : Object.keys(feats).filter(key => f.elements['permission_' + key]?.checked)
    await api(
      '/admin/users' + (u ? '/' + u.id : ''),
      u ? 'PATCH' : 'POST',
      u
        ? { name: b.name, active: f.elements.active.checked, permissions }
        : { ...b, trialDays: Number(b.trialDays), permissions }
    )
    closeModal()
    toast('Đã lưu tài khoản')
    render()
  })
}
function renewModal (u, plans) {
  showModal(
    'Gia hạn · ' + esc(u.name),
    '<form class="form" id="renewForm">' +
      note(
        'Chỉ ghi nhận khi đã xác minh tiền thực nhận. Gia hạn không tự động thanh toán.'
      ) +
      select(
        'Gói thuê',
        'planId',
        plans.filter(p => p.active).map(p => [p.id, p.name]),
        u.planId
      ) +
      '<div class="grid two">' +
      field('Số tháng', 'months', 'number', 1, 'required min="0" max="24"') +
      field(
        'Số ngày cộng thêm',
        'days',
        'number',
        0,
        'required min="0" max="365"'
      ) +
      '</div>' +
      field(
        'Số tiền thực nhận (VNĐ)',
        'amount',
        'money',
        u.price || 0,
        'required min="0" max="1000000000"'
      ) +
      field(
        'Mã giao dịch duy nhất',
        'reference',
        'text',
        '',
        'required maxlength="100"'
      ) +
      area('Ghi chú', 'note') +
      submit('Xác nhận gia hạn') +
      '</form>'
  )
  bindForm('renewForm', async b => {
    await api('/admin/users/' + u.id + '/renew', 'POST', {
      ...b,
      months: Number(b.months),
      days: Number(b.days),
      amount: Number(b.amount)
    })
    closeModal()
    toast('Đã ghi nhận thanh toán và gia hạn')
    render()
  })
}
function resetModal (u) {
  showModal(
    'Cấp lại mật khẩu · ' + esc(u.name),
    '<form class="form" id="resetForm">' +
      field(
        'Mật khẩu tạm mới',
        'password',
        'password',
        '',
        'required minlength="12" maxlength="128"'
      ) +
      note('Tất cả phiên của tài khoản sẽ bị thu hồi.') +
      submit('Cấp lại mật khẩu') +
      '</form>'
  )
  bindForm('resetForm', async b => {
    await api('/admin/users/' + u.id + '/reset', 'POST', b)
    closeModal()
    toast('Đã cấp lại mật khẩu')
    render()
  })
}
async function sessionModal (u) {
  try {
    const a = await api('/admin/users/' + u.id + '/sessions')
    showModal(
      'Phiên · ' + esc(u.name),
      table(
        ['Thiết bị', 'Hoạt động', 'Hết hạn'],
        a.map(s => [esc(s.device), date(s.last_seen), date(s.expires_at)])
      ) +
        '<br>' +
        btn('Thu hồi tất cả phiên', 'id="revokeAll"', true)
    )
    action('revokeAll', async () => {
      if (
        !(await confirmAction(
          'Thu hồi tất cả phiên đăng nhập của tài khoản này?',
          {
            title: 'Xác nhận thu hồi',
            confirmText: 'Thu hồi'
          }
        ))
      )
        return
      await api('/admin/users/' + u.id + '/sessions', 'DELETE')
      closeModal()
      toast('Đã thu hồi tất cả phiên')
    })
  } catch (e) {
    toast(e.message, true)
  }
}
window.addEventListener('hashchange', async () => {
  const restoreRoute = () =>
    history.replaceState(
      null,
      '',
      location.pathname + location.search + '#' + route
    )
  if (routeGuard && !(await routeGuard())) {
    restoreRoute()
    return
  }
  if (
    dlg.open &&
    dlg.dataset.dirty === '1' &&
    !(await confirmAction('Bỏ các thay đổi chưa lưu?', {
      title: 'Xác nhận rời trang',
      confirmText: 'Bỏ thay đổi'
    }))
  ) {
    restoreRoute()
    return
  }
  routeGuard = null
  closeModal()
  render()
  window.scrollTo({ top: 0, behavior: 'smooth' })
})
;(async () => {
  try {
    user = await api('/auth/me')
    if (user.mustChange) passwordGate()
    else await startWorkspace()
  } catch (e) {
    if (e.status !== 401) toast(e.message, true)
    login()
  }
})()
