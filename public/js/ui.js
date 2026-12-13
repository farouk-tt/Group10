export const routes = [
  'login',
  'registration',
  'dashboard',
  'accounts',
  'transactions',
  'transfers',
  'profile',
  'admin',
];

export const pageTitles = {
  login: 'Login',
  registration: 'Registration',
  dashboard: 'Account overview',
  accounts: 'Accounts & balances',
  transactions: 'Transaction history',
  transfers: 'Money transfers',
  profile: 'Profile & settings',
  admin: 'Administration',
};

const icons = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  wallet: 'M3 6h17v14H3z M3 6V3h14v3 M15 11h6v5h-6z',
  list: 'M8 5h13 M8 12h13 M8 19h13 M3 5h.01 M3 12h.01 M3 19h.01',
  transfer: 'M3 7h17l-4-4 M21 17H4l4 4',
  users:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 4a4 4 0 0 1 0 7 M22 21v-2a4 4 0 0 0-3-3.87',
  settings:
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z',
  search: 'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15 M16 16l5 5',
  up: 'M12 20V4 M6 10l6-6 6 6',
  down: 'M12 4v16 M6 14l6 6 6-6',
  arrow: 'M5 12h14 M13 6l6 6-6 6',
  exit: 'M9 4H3v16h6 M10 12h11 M16 7l5 5-5 5',
  card: 'M3 5h18v14H3z M3 10h18 M7 15h3',
  check: 'M5 12l4 4L19 6',
  bell: 'M5 17h14l-2-4V9a5 5 0 0 0-10 0v4z M10 21h4',
  shield: 'M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z M8 12l3 3 5-6',
  plus: 'M12 5v14 M5 12h14',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 17v4h16v-4',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M9.5 9a2.5 2.5 0 1 1 4 2l-1.5 1v2 M12 17h.01',
};

export function icon(name, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name] || icons.grid}"/></svg>`;
}

export function brand() {
  return '<a class="brand" href="#dashboard" aria-label="NexaBank overview"><span class="brand-mark">N</span><span class="brand-name">NexaBank</span></a>';
}

export function link(route, label, cls = 'btn') {
  return `<a class="${cls}" href="#${route}">${label}</a>`;
}

export function btn(label, action, cls = 'btn') {
  return `<button class="${cls}" type="button" data-action="${action}">${label}</button>`;
}

export function status(value = 'Completed') {
  return `<span class="status ${value === 'Pending' ? 'pending' : ''}"><i class="dot"></i>${value}</span>`;
}

export function stat(label, value, note, ico) {
  return `<section class="card stat"><div class="stat-icon">${icon(ico, 16)}</div><p class="stat-title">${label}</p><p class="value mono">${value}</p><small>${note}</small></section>`;
}
