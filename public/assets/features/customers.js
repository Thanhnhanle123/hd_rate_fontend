export function createCustomerFeature ({
  api,
  bindForm,
  closeModal,
  constants,
  getFilters,
  render,
  toast,
  ui
}) {
  const { bonusGroups, products, status, today } = constants,
    { $, area, check, field, note, select, showModal, submit } = ui

  function customerModal (customer = {}) {
    const product = customer.product || 'MC',
      groupOptions = bonusGroups[product] || []
    showModal(
      customer.id ? 'Chỉnh sửa khách hàng' : 'Thêm khách hàng',
      '<form class="form" id="customerForm"><div class="grid two">' +
        field('Họ tên', 'name', 'text', customer.name, 'required maxlength="100"') +
        field('Số điện thoại (tùy chọn)', 'phone', 'tel', customer.phone, 'maxlength="30"') +
        field('POS / Đơn vị', 'pos', 'text', customer.pos, 'maxlength="100"') +
        select('Sản phẩm', 'product', products, product, 'id="customerProduct"') +
        field('Khoản vay (VNĐ)', 'loan', 'money', customer.loan ?? 0, 'required min="0" max="1000000000"') +
        select('Trạng thái', 'status', status, customer.status || 'Tiềm năng', 'id="customerStatus"') +
        field('Ngày tiếp cận', 'contact_date', 'date', customer.contact_date || today, 'required') +
        field('Ngày giải ngân', 'disbursed_date', 'date', customer.disbursed_date || '') +
        field('Mã hợp đồng', 'contract_code', 'text', customer.contract_code, 'maxlength="80"') +
        field('Lịch chăm sóc', 'followup_date', 'date', customer.followup_date || '') +
        field('Ngày thanh toán hàng tháng', 'payment_day', 'number', customer.payment_day || '', 'min="1" max="31" step="1"') +
        '</div><section class="card"><h3>Thông tin hợp đồng dùng tính thưởng SI</h3><p class="caption">Nhập tại đây một lần. Mục Tính thưởng SI sẽ tự lấy dữ liệu khi hợp đồng đã giải ngân.</p><div class="grid two" style="margin-top:12px">' +
        select('Nhóm thưởng', 'bonus_group', [['', 'Chọn nhóm'], ...groupOptions.map(value => [value, value])], customer.bonus_group || '', 'id="customerBonusGroup"') +
        field('Kỳ hạn hợp đồng (tháng)', 'tenor', 'number', customer.tenor || '', 'min="1" max="120" step="1"') +
        '</div><div class="row" style="margin-top:12px">' +
        check('Có bảo hiểm khoản vay', 'insured', !!customer.insured) +
        '<span id="customerHolidayWrap">' +
        check('Hợp đồng dịp lễ (MC × 300%)', 'holiday', !!customer.holiday) +
        '</span></div></section>' +
        area('Ghi chú', 'note', customer.note) +
        note('Không lưu CCCD, ảnh giấy tờ hoặc dữ liệu nhạy cảm. Số kỳ đã thanh toán được tự tính từ ngày giải ngân, ngày thanh toán hàng tháng và ngày hiện tại.') +
        submit() +
        '</form>'
    )
    const form = $('#customerForm')
    const sync = () => {
      const disbursed = form.elements.status.value === 'Đã giải ngân',
        hasProduct = ['MC', 'DL'].includes(form.elements.product.value)
      form.elements.disbursed_date.required = disbursed
      form.elements.bonus_group.required = disbursed && hasProduct
      form.elements.tenor.required = disbursed && hasProduct
      form.elements.payment_day.required = disbursed
    }
    const syncProduct = () => {
      const selectedProduct = form.elements.product.value,
        currentGroup = form.elements.bonus_group.value,
        groups = bonusGroups[selectedProduct] || []
      form.elements.bonus_group.innerHTML =
        '<option value="">Chọn nhóm</option>' +
        groups
          .map(value => '<option value="' + value + '">' + value + '</option>')
          .join('')
      if (groups.includes(currentGroup))
        form.elements.bonus_group.value = currentGroup
      $('#customerHolidayWrap').style.display =
        selectedProduct === 'MC' ? '' : 'none'
      sync()
    }
    form.elements.status.onchange = sync
    form.elements.product.onchange = syncProduct
    syncProduct()
    bindForm('customerForm', async body => {
      const tenor = body.tenor ? Number(body.tenor) : null
      await api(
        '/customers' + (customer.id ? '/' + customer.id : ''),
        customer.id ? 'PATCH' : 'POST',
        {
          ...body,
          loan: Number(body.loan),
          tenor,
          payment_day: body.payment_day ? Number(body.payment_day) : null,
          insured: form.elements.insured.checked,
          holiday: form.elements.holiday.checked
        }
      )
      closeModal()
      toast('Đã lưu khách hàng')
      render()
    })
  }

  async function exportCustomers () {
    const all = []
    let page = 1
    const { customerSearch, customerStatus } = getFilters()
    while (true) {
      const result = await api(
        '/customers?page=' +
          page +
          '&size=100&search=' +
          encodeURIComponent(customerSearch) +
          '&status=' +
          encodeURIComponent(customerStatus)
      )
      all.push(...result.items)
      if (all.length >= result.total || !result.items.length) break
      page++
    }
    const cell = value =>
      '"' +
      String(value ?? '')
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
      ...all.map(customer => [
        customer.name,
        customer.phone,
        customer.pos,
        customer.product,
        customer.loan,
        customer.status,
        customer.contact_date,
        customer.disbursed_date,
        customer.contract_code,
        customer.followup_date
      ])
    ]
      .map(row => row.map(cell).join(','))
      .join('\n')
    const url = URL.createObjectURL(
        new Blob(['\ufeff' + data], { type: 'text/csv;charset=utf-8' })
      ),
      anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'HD-customers.csv'
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast('Đã xuất CSV')
  }

  return { customerModal, exportCustomers }
}
