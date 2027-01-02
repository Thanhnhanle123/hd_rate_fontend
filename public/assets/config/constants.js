/**
 * Hằng số & cấu hình menu điều hướng cho HD Rate Pro
 */

export const status = [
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
];

export const products = Object.freeze(['MC', 'DL', 'Khác']);

export const bonusGroups = Object.freeze({
  MC: Object.freeze(['A', 'B', 'C', 'D', 'E']),
  DL: Object.freeze(['A', 'B', 'C', 'D']),
  Khác: Object.freeze([])
});

export const feats = {
  finance: 'Tính trả góp',
  documents: 'Chứng từ',
  crm: 'Khách hàng',
  quotations: 'Báo giá',
  targets: 'Chỉ tiêu',
  schedule: 'Lịch làm việc',
  address: 'Địa chỉ',
  links: 'Liên kết',
  bonus: 'Tính thưởng SI'
};

export const groups = [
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
];

export const adminGroups = [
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
];

export const allNav = user =>
  [...(user?.role === 'admin' ? adminGroups : []), ...groups].flatMap(x => x[1]);

export const isFeatureAllowed = (user, f) =>
  f === 'financeOrDocuments'
    ? isFeatureAllowed(user, 'finance') || isFeatureAllowed(user, 'documents')
    : !f ||
      user?.role === 'admin' ||
      (user?.subscribed &&
        (user.features.includes(f) ||
          (user.features.includes('bonus') && ['crm', 'targets'].includes(f))));
