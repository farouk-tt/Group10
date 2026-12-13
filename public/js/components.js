import { state } from './state.js';
import { brand, btn, icon, link, pageTitles, status } from './ui.js';

// Every user-controlled value must be escaped before entering an HTML template.
export const escapeHtml = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

export const formatMoney = (cents) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(cents / 100);

export const formatDate = (value) =>
  new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export const initials = (u) => escapeHtml((u.first_name[0] || '') + (u.last_name[0] || ''));

export const fullName = (u) => escapeHtml(`${u.first_name} ${u.last_name}`);

export const input = (label, id, value = '', type = 'text', required = true, extra = '') =>
  `<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${id}" type="${type}" value="${escapeHtml(value)}" ${required ? 'required' : ''} ${extra}></div>`;

export const dropdown = (label, id, options, value = '') =>
  `<div class="field"><label for="${id}">${label}</label><select id="${id}" name="${id}" required>${options.map(([v, t]) => `<option value="${escapeHtml(v)}" ${String(v) === String(value) ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}</select></div>`;

export const accountName = (a) => `${a.type === 'current' ? 'Everyday' : 'Savings'} · ${a.number}`;

export const serializeForm = (form) => Object.fromEntries(new FormData(form));

export function showError(message, container = document) {
  const el = container.querySelector('.error');
  if (el) {
    el.textContent = message;
    el.scrollIntoView({ block: 'nearest' });
  } else toast(message);
}

export function toast(message) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.role = 'status';
  el.textContent = message;
  document.body.append(el);
  setTimeout(() => el.remove(), 4500);
}

export function dialog(title, content, actions = '') {
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  const d = document.createElement('dialog');
  d.innerHTML = `<h2>${escapeHtml(title)}</h2>${content}<div class="error" role="alert"></div><div class="between">${actions}<button type="button" class="btn" data-close>Close</button></div>`;
  document.body.append(d);
  d.querySelector('[data-close]').onclick = () => d.close();
  d.addEventListener('close', () => d.remove());
  d.showModal();
  return d;
}

export async function submit(form, work) {
  const button = form.querySelector('button[type="submit"]');
  if (button?.disabled) return;
  if (button) button.disabled = true;
  const error = form.querySelector('.error');
  if (error) error.textContent = '';
  try {
    await work();
  } catch (e) {
    showError(e.message, form);
  } finally {
    if (button) button.disabled = false;
  }
}

export function graph(points) {
  if (!points.length) return '<p class="empty">No balance activity yet.</p>';
  const amounts = points.map((p) => p.balance),
    low = Math.min(...amounts),
    high = Math.max(...amounts),
    padding = Math.max(100, (high - low) * 0.15),
    min = Math.max(0, low - padding),
    max = Math.max(min + 100, high + padding),
    span = max - min;
  const coords = amounts.map(
    (v, i) =>
      `${45 + (i * 950) / Math.max(1, amounts.length - 1)},${140 - ((v - min) / span) * 125}`,
  );
  return `<svg class="chart" viewBox="0 0 1000 165" preserveAspectRatio="none" role="img" aria-label="Month-end balance trend in euros"><path d="M45 25H997 M45 80H997 M45 140H997" stroke="#e9ede4" stroke-dasharray="5 6"/><path d="M${coords.join('L')}L995 155H45Z" fill="#eff3e8"/><path d="M${coords.join('L')}" fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke"/>${coords.map((p, i) => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="4" fill="currentColor"><title>${escapeHtml(points[i].month)}: ${formatMoney(amounts[i])}</title></circle>`).join('')}</svg><div class="chart-labels">${points.map((p) => `<span>${new Date(p.month + '-01T12:00:00Z').toLocaleString('en-GB', { month: 'short' })}</span>`).join('')}</div>`;
}

export function renderTransactionTable(rows, details = true) {
  return `<div class="table-wrap"><table><thead><tr><th>Transaction</th><th>Date</th>${details ? '<th>Account / category</th>' : ''}<th>Status</th><th>Amount</th></tr></thead><tbody>${rows.length ? rows.map((t) => `<tr><td><div class="txn-name"><span class="txn-icon">${icon(t.amount > 0 ? 'down' : 'up', 14)}</span><div><button class="transaction-link" data-transaction="${t.id}">${escapeHtml(t.name)}</button><small>${escapeHtml(t.description)}</small></div></div></td><td class="muted">${formatDate(t.created_at)}</td>${details ? `<td class="muted">${escapeHtml(t.category)}<small>${escapeHtml(t.number)}</small></td>` : ''}<td>${status(escapeHtml(t.status))}</td><td class="mono ${t.amount > 0 ? 'positive' : 'negative'}">${t.amount > 0 ? '+' : '−'} ${formatMoney(Math.abs(t.amount))}</td></tr>`).join('') : '<tr><td colspan="5" class="empty">No transactions match these filters.</td></tr>'}</tbody></table></div>`;
}

export function shell(route, body) {
  const u = state.user;
  const nav = [
    ['dashboard', 'Overview', 'grid'],
    ['accounts', 'Accounts', 'wallet'],
    ['transactions', 'Transactions', 'list'],
    ['transfers', 'Transfers', 'transfer'],
    ...(u.role === 'admin' ? [['admin', 'Customers', 'users']] : []),
    ['profile', 'Settings', 'settings'],
  ];
  const descriptions = {
    dashboard: `Welcome back, ${u.first_name}. Here's your financial summary.`,
    accounts: 'A clear view of your everyday money and savings.',
    transactions: 'Explore your income, spending and transfers.',
    transfers: 'Move fictional money between NexaBank accounts.',
    profile: 'Your personal information and account settings.',
    admin: 'Manage fictional customers, accounts and application activity.',
  };
  return `<aside class="sidebar">${brand()}<p class="workspace eyebrow">Workspace</p><nav class="nav" aria-label="Main navigation">${nav.map(([r, label, ico]) => `<a href="#${r}" class="${route === r ? 'active' : ''}" aria-label="${label}" ${route === r ? 'aria-current="page"' : ''}>${icon(ico)}<span>${label}</span></a>`).join('')}</nav><div class="sidebar-bottom"><p class="lab-label"><i class="dot"></i> FICTIONAL BANKING LAB</p><div class="person"><span class="avatar ${u.avatar}">${initials(u)}</span><div><strong>${fullName(u)}</strong><small>${u.role === 'admin' ? 'Administrator' : 'Personal account'}</small></div><button class="signout" data-action="logout" aria-label="Sign out">${icon('exit')}</button></div></div></aside><div class="shell"><header class="topbar"><div class="search-label">${icon('search')}<a href="#transactions">Search transactions</a></div><div class="topbar-right"><span class="lab-pill">SIMULATION</span><button class="btn text quiet" data-action="help">Help center</button><button class="icon-button" data-action="notifications" aria-label="Notifications">${icon('bell')}</button><button class="icon-button mobile-exit" data-action="logout" aria-label="Sign out">${icon('exit')}</button></div></header><main><div class="page-heading"><div><h1>${pageTitles[route]}</h1><p>${escapeHtml(descriptions[route])}</p></div>${['dashboard', 'accounts'].includes(route) ? link('transfers', icon('plus', 15) + ' New transfer') : route === 'transactions' ? btn(icon('download', 15) + ' Export CSV', 'export') : ''}</div><div class="error" role="alert" id="page-error"></div>${body}<footer class="page-foot"><span>NexaBank · All data shown is fictional</span><span>${formatDate(new Date())} · EUR</span></footer></main></div>`;
}
