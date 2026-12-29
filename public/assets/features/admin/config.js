// Module: Cấu hình dữ liệu hệ thống (tách từ app.js dòng 1366-1456)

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
      !confirm('Thay thế dữ liệu DB hiện tại bằng file đã chọn?')
    )
      return
    await api('/admin/config/' + b.key, 'PUT', {
      value,
      revision: item.revision,
      confirmPermission: true
    })
    toast('Đã nhập dữ liệu vào database')
    render()
  })
}