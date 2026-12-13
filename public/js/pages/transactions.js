import { api } from '../api.js';
import {
  accountName,
  escapeHtml,
  renderTransactionTable,
  serializeForm,
  showError,
} from '../components.js';
import { state } from '../state.js';

export function filters(admin = false) {
  return `<div class="filter-tabs" aria-label="Transaction direction">${[
    ['', 'All transactions'],
    ['in', 'Money in'],
    ['out', 'Money out'],
  ]
    .map(
      ([v, t]) =>
        `<button type="button" data-direction="${v}" class="${state.direction === v ? 'active' : ''}">${t}</button>`,
    )
    .join(
      '',
    )}</div><form id="filters-form" class="filters"><input name="search" id="transaction-search" aria-label="Search transactions" placeholder="Search name or description" maxlength="120"><select name="category" aria-label="Filter by category"><option value="">All categories</option>${['Income', 'Shopping', 'Groceries', 'Transfers', 'Housing', 'Bills', 'Opening balance'].map((c) => `<option>${c}</option>`).join('')}</select>${!admin ? `<select name="account" aria-label="Filter by account"><option value="">All accounts</option>${state.accounts.map((a) => `<option value="${a.id}">${escapeHtml(accountName(a))}</option>`).join('')}</select>` : ''}<label>From date<input type="date" name="from" aria-label="From date"></label><label>To date<input type="date" name="to" aria-label="To date"></label><button class="btn" type="submit">Apply filters</button><button class="btn" type="reset">Clear</button></form><section class="card table-card"><div class="section-title"><h2>Activity</h2><small id="result-count"></small></div><div id="transaction-results"></div></section>`;
}

export async function transactionsPage() {
  state.accounts = await api('/accounts');
  state.direction = '';
  return filters();
}

let filterRun = 0;
const SEARCH_DEBOUNCE_MS = 150;

function selectDirection(direction) {
  state.direction = direction;
  document
    .querySelectorAll('[data-direction]')
    .forEach((button) => button.classList.toggle('active', button.dataset.direction === direction));
}

export async function updateTransactions(admin = false) {
  const run = ++filterRun,
    form = document.querySelector('#filters-form');
  if (!form) return;
  const query = new URLSearchParams(serializeForm(form));
  query.set('direction', state.direction);
  try {
    const rows = await api((admin ? '/admin' : '') + '/transactions?' + query);
    // A slower, older search must not replace the results of a newer filter.
    if (run !== filterRun || !form.isConnected) return;
    state.filtered = rows;
    document.querySelector('#transaction-results').innerHTML = renderTransactionTable(rows);
    document.querySelector('#result-count').textContent = `${rows.length} transactions · EUR`;
    document.querySelector('#page-error').textContent = '';
  } catch (e) {
    if (run === filterRun) showError(e.message);
  }
}

export function bindFilters(admin = false) {
  const form = document.querySelector('#filters-form');
  if (!form) return;
  let timer;
  form.onsubmit = (e) => {
    e.preventDefault();
    updateTransactions(admin);
  };
  form.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => updateTransactions(admin), SEARCH_DEBOUNCE_MS);
  };
  form.onchange = () => updateTransactions(admin);
  form.onreset = () => {
    selectDirection('');
    setTimeout(() => updateTransactions(admin), 0);
  };
  document.querySelectorAll('[data-direction]').forEach(
    (b) =>
      (b.onclick = () => {
        selectDirection(b.dataset.direction);
        updateTransactions(admin);
      }),
  );
}

export function bindTransactionsPage() {
  bindFilters();
  const a = new URLSearchParams(location.hash.split('?')[1]).get('account');
  if (a) document.querySelector('[name="account"]').value = a;
  updateTransactions();
}
