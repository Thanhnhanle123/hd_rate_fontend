// Module: Quản lý quy tắc chứng từ (tách từ app.js dòng 1034-1281)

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