/**
 * Common API Client for HD Rate Pro
 * Tách từ fontend/public/assets/app.js và pricing.js để dễ quản lý & tái sử dụng.
 */

const BASE_URL = '/api';

let unauthorizedHandler = null;

/**
 * Đăng ký hàm xử lý khi gặp lỗi 401 (chưa đăng nhập / hết phiên).
 * Ví dụ trong app.js: setUnauthorizedHandler(() => { user = null; login(); });
 */
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

/**
 * Tạo query string từ object params (bỏ qua undefined, null, chuỗi rỗng).
 */
export function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

/**
 * Hàm gọi API dùng chung (core request wrapper).
 */
export async function api(path, method = 'GET', body, options = {}) {
  const upperMethod = method.toUpperCase();
  const isBodyless = upperMethod === 'GET' || upperMethod === 'HEAD';

  const res = await fetch(`${BASE_URL}${path}`, {
    method: upperMethod,
    credentials: options.credentials ?? 'same-origin',
    cache: options.cache,
    headers: {
      Accept: 'application/json',
      ...(isBodyless ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {})
    },
    ...(isBodyless ? {} : { body: JSON.stringify(body ?? {}) })
  });

  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error('API không trả dữ liệu JSON');
  }

  if (!res.ok) {
    const err = new Error(data?.error || 'Yêu cầu thất bại');
    err.status = res.status;
    err.data = data;

    if (res.status === 401 && path !== '/auth/login' && unauthorizedHandler) {
      unauthorizedHandler(err);
    }
    throw err;
  }

  return data;
}

// Shorthand HTTP helpers
export const http = {
  get: (path, params, options) => api(`${path}${buildQuery(params)}`, 'GET', undefined, options),
  post: (path, body, options) => api(path, 'POST', body, options),
  put: (path, body, options) => api(path, 'PUT', body, options),
  patch: (path, body, options) => api(path, 'PATCH', body, options),
  delete: (path, options) => api(path, 'DELETE', undefined, options)
};

/* ============================================================================
 * Domain-specific API modules
 * ============================================================================ */

export const publicApi = {
  getPlans: () => http.get('/public/plans', undefined, { credentials: 'omit', cache: 'no-store' })
};

export const authApi = {
  login: (credentials) => http.post('/auth/login', credentials),
  logout: () => http.post('/auth/logout'),
  me: () => http.get('/auth/me'),
  changePassword: (payload) => http.post('/auth/change-password', payload),
  getSessions: () => http.get('/auth/sessions')
};

export const profileApi = {
  update: (payload) => http.patch('/profile', payload)
};

export const settingsApi = {
  get: () => http.get('/settings'),
  update: (payload) => http.put('/settings', payload)
};

export const dashboardApi = {
  get: (month) => http.get('/dashboard', { month })
};

export const customersApi = {
  list: ({ page = 1, size, search = '', status = '' } = {}) =>
    http.get('/customers', { page, size, search, status }),
  get: (id) => http.get(`/customers/${encodeURIComponent(id)}`),
  create: (payload) => http.post('/customers', payload),
  update: (id, payload) => http.patch(`/customers/${encodeURIComponent(id)}`, payload),
  remove: (id) => http.delete(`/customers/${encodeURIComponent(id)}`)
};

export const targetsApi = {
  get: (month) => http.get(`/targets/${encodeURIComponent(month)}`),
  update: (month, payload) => http.put(`/targets/${encodeURIComponent(month)}`, payload)
};

export const financeApi = {
  getPackages: () => http.get('/finance/packages'),
  calculate: (payload) => http.post('/finance/calculate', payload),
  getDocuments: (payload) => http.post('/finance/documents', payload)
};

export const quotesApi = {
  list: () => http.get('/quotes'),
  create: (payload) => http.post('/quotes', payload)
};

export const bonusApi = {
  getContracts: ({ period, scheme } = {}) => http.get('/bonus/contracts', { period, scheme }),
  getHistory: ({ scheme } = {}) => http.get('/bonus/history', { scheme }),
  calculate: (payload) => http.post('/bonus/calculate', payload)
};

export const addressApi = {
  getProvinces: () => http.get('/address/provinces'),
  getDistricts: (provinceId) => http.get(`/address/districts/${encodeURIComponent(provinceId)}`),
  getWards: (districtId) => http.get(`/address/wards/${encodeURIComponent(districtId)}`),
  convert: (payload) => http.post('/address/convert', payload)
};

export const scheduleApi = {
  get: () => http.get('/schedule')
};

export const linksApi = {
  list: () => http.get('/links')
};

export const notificationsApi = {
  list: () => http.get('/notifications'),
  markRead: () => http.post('/notifications/read')
};

export const subscriptionApi = {
  getPlans: () => http.get('/plans'),
  getPayments: () => http.get('/subscription/payments')
};

export const adminApi = {
  getDashboard: () => http.get('/admin/dashboard'),
  getAudit: () => http.get('/admin/audit'),

  // Users
  listUsers: ({ page = 1, search = '' } = {}) => http.get('/admin/users', { page, search }),
  createUser: (payload) => http.post('/admin/users', payload),
  updateUser: (id, payload) => http.patch(`/admin/users/${encodeURIComponent(id)}`, payload),
  renewUser: (id, payload) => http.post(`/admin/users/${encodeURIComponent(id)}/renew`, payload),
  resetUserPassword: (id, payload) => http.post(`/admin/users/${encodeURIComponent(id)}/reset`, payload),
  getUserSessions: (id) => http.get(`/admin/users/${encodeURIComponent(id)}/sessions`),
  revokeUserSessions: (id) => http.delete(`/admin/users/${encodeURIComponent(id)}/sessions`),

  // Plans
  listPlans: () => http.get('/admin/plans'),
  createPlan: (payload) => http.post('/admin/plans', payload),
  updatePlan: (id, payload) => http.patch(`/admin/plans/${encodeURIComponent(id)}`, payload),

  // Payments
  listPayments: ({ page = 1 } = {}) => http.get('/admin/payments', { page }),

  // Config
  getAllConfigs: () => http.get('/admin/config'),
  getConfig: (key) => http.get(`/admin/config/${encodeURIComponent(key)}`),
  updateConfig: (key, payload) => http.put(`/admin/config/${encodeURIComponent(key)}`, payload),

  // Bonus Config
  getBonusConfigs: () => http.get('/admin/bonus/config'),
  updateBonusConfig: (scheme, payload) =>
    http.put(`/admin/bonus/config/${encodeURIComponent(scheme)}`, payload)
};
