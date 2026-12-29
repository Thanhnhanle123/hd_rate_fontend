// Module: Modal quản trị (plans, users, renew, reset, sessions) (tách từ app.js dòng 3102-3298)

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
            'required pattern="[a-z0-9_.-]{3,40}" autocomplete="off"'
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
      submit() +
      '</form>'
  )
  bindForm('userForm', async (b, f) => {
    await api(
      '/admin/users' + (u ? '/' + u.id : ''),
      u ? 'PATCH' : 'POST',
      u
        ? { name: b.name, active: f.elements.active.checked }
        : { ...b, trialDays: Number(b.trialDays) }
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
      await api('/admin/users/' + u.id + '/sessions', 'DELETE')
      closeModal()
      toast('Đã thu hồi tất cả phiên')
    })
  } catch (e) {
    toast(e.message, true)
  }
}
window.addEventListener('hashchange', () => {
  closeModal()