// Module: Quản lý gói lãi suất (tách từ app.js dòng 771-1033)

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
        date(q.validFrom) + ' – ' + date(q.validTo),
        num(q.entries.length),
        editButtons('pkg', i)
      ]
    })
  )
  if (
    !content(
      heading(
        'Quản lý gói lãi suất',
        'Cấu hình chương trình và điều kiện kỳ hạn lưu trong cơ sở dữ liệu.',
        btn('+ Thêm gói', 'id="cfgNewRate"', true)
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
                  [
                    'Tháng',
                    'Hệ số BH',
                    'Trả trước (%)',
                    'Khoản vay (đ)',
                    'Thao tác'
                  ],
                  p.entries.map((t, i) => [
                    num(t.tenor),
                    t.coef == null ? '—' : esc(t.coef),
                    cfgRange(t.minPercent, t.maxPercent),
                    cfgRange(t.minLoan, t.maxLoan),
                    editButtons('term', i, p.entries.length > 1)
                  ])
                )
            )
          : ''),
      v
    )
  )
    return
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