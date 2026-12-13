import { api } from './api.js';
import { dialog, escapeHtml, formatMoney, showError, toast } from './components.js';
import { loadAdminTab } from './pages/admin.js';
import { state } from './state.js';

export function bindActions(render) {
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button,[data-action]');
    if (!b) return;
    try {
      if (b.dataset.action === 'logout') {
        b.disabled = true;
        await api('/auth/logout', { method: 'POST', body: {} });
        state.user = null;
        state.csrf = '';
        location.hash = 'login';
      }
      if (b.dataset.action === 'retry') await render();
      if (b.dataset.action === 'help')
        dialog(
          'NexaBank help',
          '<p>Use Accounts to view fictional balances, Transactions to search and export activity, Transfers to send simulated funds, and Settings to update your profile and password.</p><p class="note">New accounts start at zero. Sign in as a demo customer to send funds to another fictional account. Administrators can freeze accounts and suspend customers. For a forgotten password, create another fictional profile or use a demo account.</p>',
        );
      if (b.dataset.action === 'notifications') {
        const d = await api('/dashboard');
        dialog(
          'Notifications',
          `${state.user.notifications ? `<p>${d.recent.length ? `Latest activity: ${escapeHtml(d.recent[0].name)} · ${formatMoney(d.recent[0].amount)}` : 'No payment activity yet.'}</p>` : '<p>Payment notifications are disabled in Settings.</p>'}${state.user.summary ? `<p class="note">This month: ${formatMoney(d.income)} income · ${formatMoney(d.expenses)} spending.</p>` : ''}`,
        );
      }
      if (b.dataset.action === 'export') {
        const rows = state.filtered || [];
        const cell = (x) =>
          '"' +
          String(x ?? '')
            .replace(/^[=+@\-]/, "'$&")
            .replace(/"/g, '""') +
          '"';
        const csv = [
          ['Date', 'Transaction', 'Description', 'Category', 'Account', 'Amount EUR'],
          ...rows.map((t) => [
            t.created_at,
            t.name,
            t.description,
            t.category,
            t.number,
            (t.amount / 100).toFixed(2),
          ]),
        ]
          .map((r) => r.map(cell).join(','))
          .join('\r\n');
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'nexabank-fictional-transactions.csv';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast(`${rows.length} transactions exported.`);
      }
      if (b.dataset.transaction) {
        const t = await api('/transactions/' + b.dataset.transaction);
        dialog(
          'Transaction details',
          `${[['Reference', `NX-${t.id}`], ['Transaction', t.name], ['Description', t.description || '—'], ['Date', new Date(t.created_at).toLocaleString('en-GB')], ['Category', t.category], ['Account', t.number], ['Amount', formatMoney(t.amount)], ['Status', t.status], ...(t.transfer_id ? [['Transfer reference', `NX-T${t.transfer_id}`]] : [])].map(([k, v]) => `<div class="detail-line"><span>${k}</span><b>${escapeHtml(v)}</b></div>`).join('')}`,
        );
      }
      if (b.dataset.recipient) {
        document.querySelector('#to_account').value = b.dataset.recipient;
        document.querySelector('#amount').focus();
      }
      if (b.dataset.adminTab) {
        state.adminTab = b.dataset.adminTab;
        document
          .querySelectorAll('[data-admin-tab]')
          .forEach((x) => x.classList.toggle('active', x === b));
        await loadAdminTab();
      }
      if (b.dataset.customer) {
        const u = state.customers.find((u) => String(u.id) === b.dataset.customer),
          status = u.status === 'Active' ? 'Suspended' : 'Active';
        const d = dialog(
          `${u.first_name} ${u.last_name}`,
          `<p>Customer NX-${u.id} · ${escapeHtml(u.email)}</p><div class="detail-line"><span>Address</span><b>${escapeHtml([u.street, u.postcode, u.city].filter(Boolean).join(', ') || 'Not provided')}</b></div><div class="detail-line"><span>Total balance</span><b>${formatMoney(u.balance)}</b></div><div class="detail-line"><span>Status</span><b>${u.status}</b></div><p class="note">Suspending ends customer sessions and blocks transfers involving their accounts.</p>`,
          `<button class="btn primary" data-status-confirm>${status === 'Active' ? 'Reactivate' : 'Suspend'} customer</button>`,
        );
        d.querySelector('[data-status-confirm]').onclick = async (ev) => {
          ev.currentTarget.disabled = true;
          try {
            await api('/admin/customers/' + u.id, { method: 'PATCH', body: { status } });
            d.close();
            await loadAdminTab();
            toast('Customer status updated.');
          } catch (e) {
            showError(e.message, d);
            ev.currentTarget.disabled = false;
          }
        };
      }
      if (b.dataset.account) {
        const id = b.dataset.account,
          status = b.dataset.status;
        const d = dialog(
          `${status === 'Frozen' ? 'Freeze' : 'Unfreeze'} fictional account?`,
          `<p>${status === 'Frozen' ? 'This prevents transfers from or to the account. Its balance and history remain available.' : 'This enables simulated transfers for the account.'}</p>`,
          '<button class="btn primary" data-account-confirm>Confirm change</button>',
        );
        d.querySelector('[data-account-confirm]').onclick = async (ev) => {
          ev.currentTarget.disabled = true;
          try {
            await api('/admin/accounts/' + id, { method: 'PATCH', body: { status } });
            d.close();
            await loadAdminTab();
            toast('Account status updated.');
          } catch (e) {
            showError(e.message, d);
            ev.currentTarget.disabled = false;
          }
        };
      }
    } catch (error) {
      b.disabled = false;
      showError(error.message);
    }
  });
}
