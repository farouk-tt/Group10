import { api } from '../api.js';
import { escapeHtml, formatMoney, graph, renderTransactionTable } from '../components.js';
import { icon, link, stat } from '../ui.js';

export async function dashboardPage() {
  const d = await api('/dashboard');
  return `<div class="stats">${stat('Total balance', formatMoney(d.total), `${d.accounts.length} fictional accounts`, 'wallet')}${stat('Monthly income', formatMoney(d.income), 'External credits this calendar month', 'down')}${stat('Monthly expenses', formatMoney(d.expenses), 'Excludes account transfers', 'up')}</div><section class="card chart-card"><div class="section-title"><h2>Balance activity</h2><small>Last 6 months</small></div>${graph(d.trend)}<p class="chart-caption">Ledger balances at month end; current month shows the latest balance. Hover a point for its value.</p></section><div class="two-col"><section class="card table-card"><div class="section-title"><h2>Recent transactions</h2>${link('transactions', 'View all ' + icon('arrow', 14), 'btn text')}</div>${renderTransactionTable(d.recent, false)}</section><section class="card"><div class="section-title"><h2>Spending breakdown</h2><small>This month</small></div><div class="spending">${
    Object.entries(d.spending)
      .map(
        ([category, amount]) =>
          `<div class="spend-row"><span>${escapeHtml(category)}</span><div class="bar"><i style="width:${(100 * amount) / Math.max(d.expenses, 1)}%"></i></div><span class="mono">${formatMoney(amount)}</span></div>`,
      )
      .join('') || '<p class="muted">No spending this month.</p>'
  }</div><p class="note">Transfers between fictional bank accounts are excluded from income and spending summaries.</p></section></div>`;
}
