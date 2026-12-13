import { api } from '../api.js';
import { accountName, escapeHtml, formatDate, formatMoney, fullName } from '../components.js';
import { state } from '../state.js';
import { status } from '../ui.js';

export async function accountsPage() {
  state.accounts = await api('/accounts');
  const total = state.accounts.reduce((s, a) => s + a.balance, 0);
  const selected = new URLSearchParams(location.hash.split('?')[1]).get('id');
  const a = state.accounts.find((a) => String(a.id) === selected) || state.accounts[0];
  if (!a)
    return '<section class="card empty">You have no accounts. Ask your lab administrator to create one.</section>';
  return `<div class="account-grid">${state.accounts.map((a) => `<section class="card account-card ${a.type === 'current' ? 'featured' : ''}"><div class="section-title"><h2>${a.type === 'current' ? 'Everyday account' : 'Savings account'}</h2>${status(a.status)}</div><p class="account-type">Available balance</p><p class="account-value mono">${formatMoney(a.balance)}</p><p class="account-id">${escapeHtml(a.number)}<br>${escapeHtml(a.iban)} · EUR</p><div class="account-actions"><a class="btn" href="#accounts?id=${a.id}">Account details</a><a class="btn" href="#transactions?account=${a.id}">View activity</a><a class="btn primary" href="#transfers?from=${a.id}">Transfer money</a></div></section>`).join('')}</div><div class="two-col"><section class="card"><h2>Account details · ${escapeHtml(a.number)}</h2>${[
    ['Account holder', fullName(state.user)],
    ['Simulated IBAN', escapeHtml(a.iban)],
    ['Account number', escapeHtml(a.number)],
    ['Currency', 'Euro (EUR)'],
    ['Account opened', formatDate(a.created_at)],
    ['Account type', a.type === 'current' ? 'Personal current account' : 'Savings account'],
    ['Status', a.status],
  ]
    .map(([k, v]) => `<div class="detail-line"><span>${k}</span><b>${v}</b></div>`)
    .join(
      '',
    )}</section><section class="card"><h2>Your balance at a glance</h2><p class="account-type">Across ${state.accounts.length} accounts</p><p class="account-value mono">${formatMoney(total)}</p>${state.accounts.map((a) => `<div class="detail-line"><span>${escapeHtml(accountName(a))} · ${total ? ((a.balance / total) * 100).toFixed(1) : '0'}%</span><b>${formatMoney(a.balance)}</b></div>`).join('')}<p class="note">DEMO identifiers cannot be used with payment networks. Every balance is fictional.</p></section></div>`;
}
