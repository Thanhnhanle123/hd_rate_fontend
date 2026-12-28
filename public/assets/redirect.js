const map = {
  home: 'dashboard',
  login: 'dashboard',
  register: 'dashboard',
  dashboard: 'dashboard',
  customers: 'customers',
  target: 'targets',
  quotation: 'quotes',
  documents: 'documents',
  payment: 'payment',
  links: 'links',
  profile: 'profile',
  pricing: 'subscription',
  subscription: 'subscription',
  notifications: 'notifications',
  settings: 'settings',
  support: 'support',
  employee_schedule: 'schedule',
  convert_address: 'address'
}
const name = location.pathname.split('/').pop().replace('.html', '')
location.replace('/#' + (map[name] || 'dashboard'))
