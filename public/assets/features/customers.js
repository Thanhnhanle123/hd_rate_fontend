// Module: Khách hàng (modal, xóa, xuất file) (tách từ app.js dòng 2663-2788)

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
    await api('/customers' + (c.id ? '/' + c.id : ''), c.id ? 'PATCH' : 'POST', {
      ...b, loan: Number(b.loan), tenor: b.tenor ? Number(b.tenor) : null,
      insured: f.elements.insured.checked, holiday: f.elements.holiday.checked
    })
    closeModal()
    toast('Đã lưu khách hàng')
    render()
  })
}
async function remove (path, msg) {
  if (!confirm(msg)) return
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