// Module: Quản lý liên kết hỗ trợ (tách từ app.js dòng 1282-1365)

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