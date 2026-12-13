import { api } from '../api.js';
import {
  dropdown,
  escapeHtml,
  formatMoney,
  fullName,
  initials,
  serializeForm,
  submit,
  toast,
} from '../components.js';
import { state } from '../state.js';
import { icon, stat, status } from '../ui.js';
import { bindFilters, filters, updateTransactions } from './transactions.js';

export async function adminPage() {
  const d = await api('/admin/overview');
  return `<div class="admin-banner">${icon('shield', 17)}<span>Administration · Synthetic customer records only</span></div><div class="stats compact-stats">${stat('Total customers', String(d.customers), 'Fictional customer profiles', 'users')}${stat('Active accounts', String(d.accounts), 'Current and savings accounts', 'wallet')}${stat('Simulated transfers', String(d.transfers), 'Completed within this application', 'transfer')}</div><div class="tabs">${[
    ['customers', 'Customers'],
    ['accounts', 'Accounts'],
    ['transactions', 'Transactions'],
    ['logs', 'Activity logs'],
  ]
    .map(
      ([v, t]) =>
        `<button class="btn ${state.adminTab === v ? 'active' : ''}" data-admin-tab="${v}">${t}</button>`,
    )
    .join('')}</div><div id="admin-content"></div>`;
}

export async function loadAdminTab() {
  const content = document.querySelector('#admin-content');
  if (!content) return;
  const tab = state.adminTab;
  content.innerHTML = '<p class="loading">Loading records…</p>';
  try {
    if (tab === 'customers') {
      const users = await api('/admin/customers');
      if (!content.isConnected || state.adminTab !== tab) return;
      state.customers = users;
      content.innerHTML =
        '<div class="filters"><input id="customer-search" aria-label="Search customers" placeholder="Search name, ID or email"><select id="customer-status" aria-label="Customer status"><option value="">All statuses</option><option>Active</option><option>Suspended</option></select></div><section class="card table-card"><div class="section-title"><h2>Customer records</h2><small id="customer-count"></small></div><div id="customer-results"></div></section>';
      const update = () => {
        const q = document.querySelector('#customer-search').value.toLowerCase(),
          s = document.querySelector('#customer-status').value,
          rows = users.filter(
            (u) =>
              (!s || s === u.status) &&
              `${u.first_name} ${u.last_name} ${u.email} ${u.id}`.toLowerCase().includes(q),
          );
        document.querySelector('#customer-count').textContent = `${rows.length} customers`;
        document.querySelector('#customer-results').innerHTML =
          `<div class="table-wrap"><table class="admin-table"><thead><tr><th>Customer</th><th>Email</th><th>Status</th><th>Balance</th><th>Manage</th></tr></thead><tbody>${rows.map((u) => `<tr><td><div class="row"><span class="avatar ${u.avatar}">${initials(u)}</span><div>${fullName(u)}<small>NX-${u.id}</small></div></div></td><td>${escapeHtml(u.email)}</td><td>${status(u.status)}</td><td>${formatMoney(u.balance)}</td><td><button class="customer-link" data-customer="${u.id}">View / manage ${icon('arrow', 12)}</button></td></tr>`).join('') || '<tr><td colspan="5" class="empty">No matching customers.</td></tr>'}</tbody></table></div>`;
      };
      document.querySelector('#customer-search').oninput = update;
      document.querySelector('#customer-status').onchange = update;
      update();
    } else if (tab === 'accounts') {
      const [accounts, users] = await Promise.all([
        api('/admin/accounts'),
        api('/admin/customers'),
      ]);
      if (!content.isConnected || state.adminTab !== tab) return;
      content.innerHTML = `<section class="card"><h2>Open a fictional account</h2><form id="new-account-form" class="section-gap"><div class="field-grid">${dropdown(
        'Customer',
        'user_id',
        users.map((u) => [u.id, `${u.first_name} ${u.last_name}`]),
      )}${dropdown('Account type', 'type', [
        ['current', 'Current'],
        ['savings', 'Savings'],
      ])}</div><div class="error" role="alert"></div><button class="btn primary" type="submit">Create zero-balance account</button></form></section><div class="filters section-gap"><input id="admin-account-search" aria-label="Search accounts" placeholder="Search customer or account"><select id="admin-account-status" aria-label="Account status"><option value="">All statuses</option><option>Active</option><option>Frozen</option></select></div><section class="card table-card"><div id="admin-accounts"></div></section>`;
      const update = () => {
        const q = document.querySelector('#admin-account-search').value.toLowerCase(),
          s = document.querySelector('#admin-account-status').value;
        const rows = accounts.filter(
          (a) =>
            (!s || s === a.status) &&
            `${a.customer} ${a.number} ${a.iban}`.toLowerCase().includes(q),
        );
        document.querySelector('#admin-accounts').innerHTML =
          `<div class="table-wrap"><table class="account-table"><thead><tr><th>Customer</th><th>Account</th><th>Status</th><th>Balance</th><th>Manage</th></tr></thead><tbody>${rows.map((a) => `<tr><td>${escapeHtml(a.customer)}</td><td>${escapeHtml(a.number)}<small>${a.type}</small></td><td>${status(a.status)}</td><td>${formatMoney(a.balance)}</td><td><button class="customer-link" data-account="${a.id}" data-status="${a.status === 'Active' ? 'Frozen' : 'Active'}">${a.status === 'Active' ? 'Freeze' : 'Unfreeze'}</button></td></tr>`).join('') || '<tr><td colspan="5" class="empty">No matching accounts.</td></tr>'}</tbody></table></div>`;
      };
      document.querySelector('#admin-account-search').oninput = update;
      document.querySelector('#admin-account-status').onchange = update;
      update();
      document.querySelector('#new-account-form').onsubmit = (e) => {
        e.preventDefault();
        submit(e.target, async () => {
          await api('/admin/accounts', { method: 'POST', body: serializeForm(e.target) });
          await loadAdminTab();
          toast('Fictional account created.');
        });
      };
    } else if (tab === 'transactions') {
      state.direction = '';
      content.innerHTML = filters(true);
      bindFilters(true);
      await updateTransactions(true);
    } else {
      const logs = await api('/admin/logs');
      if (!content.isConnected || state.adminTab !== tab) return;
      content.innerHTML =
        '<div class="filters"><input id="log-search" aria-label="Search activity logs" placeholder="Search activity logs"></div><section class="card table-card"><div class="section-title"><h2>Application activity</h2><small>Latest 200 entries</small></div><div id="log-results"></div></section>';
      const update = () => {
        const q = document.querySelector('#log-search').value.toLowerCase(),
          rows = logs.filter((l) => `${l.action} ${l.actor} ${l.detail}`.toLowerCase().includes(q));
        document.querySelector('#log-results').innerHTML =
          `<div class="table-wrap"><table><thead><tr><th>Activity</th><th>Actor</th><th>Date</th><th>Details</th></tr></thead><tbody>${rows.map((l) => `<tr><td>${escapeHtml(l.action)}</td><td>${escapeHtml(l.actor || 'System')}</td><td>${escapeHtml(new Date(l.created_at).toLocaleString('en-GB'))}</td><td>${escapeHtml(l.detail)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No matching activity.</td></tr>'}</tbody></table></div>`;
      };
      document.querySelector('#log-search').oninput = update;
      update();
    }
  } catch (e) {
    if (content.isConnected) content.innerHTML = `<p class="error">${escapeHtml(e.message)}</p>`;
  }
}
