import { api } from '../api.js';
import {
  accountName,
  dialog,
  dropdown,
  escapeHtml,
  formatMoney,
  input,
  serializeForm,
  showError,
  submit,
} from '../components.js';
import { state } from '../state.js';
import { icon } from '../ui.js';

export async function transfersPage() {
  [state.accounts, state.recipients] = await Promise.all([api('/accounts'), api('/recipients')]);
  if (!state.accounts.length)
    return '<section class="card empty"><h2>No personal accounts</h2><p>This administrator profile manages the simulation. Sign in as a fictional customer to make transfers.</p><a class="btn primary" href="#admin">Manage customer accounts</a></section>';
  const from = new URLSearchParams(location.hash.split('?')[1]).get('from');
  const choices = state.recipients.map((a) => [
    a.id,
    `${a.name}${a.user_id === state.user.id ? ' (your account)' : ''} · ${a.type} · ${a.number}`,
  ]);
  return `<div class="stepper"><span class="active"><b>1</b> Transfer details</span><span><b>2</b> Review</span><span><b>3</b> Confirmation</span></div><div class="two-col"><section class="card"><div class="subhead"><h2>Make a transfer</h2><p>Choose an account and a fictional recipient.</p></div><form id="transfer-form">${dropdown(
    'From account',
    'from_account',
    state.accounts.map((a) => [
      a.id,
      `${accountName(a)} · ${formatMoney(a.balance)} · ${a.status}`,
    ]),
    from,
  )}${dropdown('Recipient account', 'to_account', [['', 'Choose a fictional account'], ...choices])}<div class="field-grid">${input('Amount (EUR)', 'amount', '', 'number', true, 'min="0.01" max="1000000" step="0.01" inputmode="decimal"')}${input('When', 'when', 'Immediately', 'text', false, 'readonly')}</div><div class="section-gap">${input('Payment description', 'description', '', 'text', false, 'maxlength="140" placeholder="What is this transfer for?"')}</div><div class="error" role="alert"></div><div class="transfer-actions"><small class="muted">Entirely simulated</small><button class="btn primary" type="submit">Review transfer ${icon('arrow', 15)}</button></div></form></section><div class="stack" style="align-content:start"><section class="card"><div class="section-title"><h2>Quick recipients</h2><small>Choose to fill</small></div>${state.recipients
    .filter((a) => a.user_id !== state.user.id || a.type === 'savings')
    .slice(0, 4)
    .map(
      (a) =>
        `<button class="recipient" data-recipient="${a.id}"><span class="avatar">${escapeHtml(
          a.name
            .split(' ')
            .map((x) => x[0])
            .join(''),
        )}</span><span>${escapeHtml(a.name)}<small>${escapeHtml(a.number)} · ${a.type}</small></span><span class="arrow">${icon('arrow', 15)}</span></button>`,
    )
    .join(
      '',
    )}</section><section class="card"><div class="row">${icon('shield')}<h3>Check before you continue</h3></div><p class="note">Review the recipient and amount before confirming. Active fictional accounts only. No real money moves.</p></section></div></div>`;
}

export function bindTransfersPage(render) {
  const form = document.querySelector('#transfer-form');
  if (!form) return;
  form.onsubmit = (e) => {
    e.preventDefault();
    submit(form, async () => {
      const b = serializeForm(form),
        source = state.accounts.find((a) => a.id === Number(b.from_account)),
        target = state.recipients.find((a) => a.id === Number(b.to_account));
      if (!/^\d+(\.\d{1,2})?$/.test(b.amount))
        throw Error('Use an amount with at most two decimal places.');
      const cents = Math.round(Number(b.amount) * 100);
      if (!source || !target || source.id === target.id)
        throw Error('Choose two different fictional accounts.');
      if (source.status !== 'Active') throw Error('The source account is frozen.');
      if (cents <= 0 || cents > source.balance)
        throw Error('Enter a positive amount within your available balance.');
      const body = {
        from_account: source.id,
        to_account: target.id,
        amount: cents,
        description: b.description,
        idempotency_key: crypto.randomUUID(),
      };
      const d = dialog(
        'Review transfer',
        `<p>Check these details before confirming.</p><div class="detail-line"><span>From</span><b>${escapeHtml(source.number)}</b></div><div class="detail-line"><span>Recipient</span><b>${escapeHtml(target.name)}</b></div><div class="detail-line"><span>Simulated IBAN</span><b>${escapeHtml(target.iban)}</b></div><div class="detail-line"><span>Amount</span><b>${formatMoney(cents)}</b></div><div class="detail-line"><span>Description</span><b>${escapeHtml(b.description || '—')}</b></div><p class="note">Entirely simulated. No real money moves.</p>`,
        '<button class="btn primary" data-confirm>Confirm simulated transfer</button>',
      );
      document
        .querySelectorAll('.stepper span')
        .forEach((el, i) => el.classList.toggle('active', i === 1));
      d.addEventListener('close', () =>
        document
          .querySelectorAll('.stepper span')
          .forEach((el, i) => el.classList.toggle('active', i === 0)),
      );
      d.querySelector('[data-confirm]').onclick = async (ev) => {
        const button = ev.currentTarget;
        if (button.disabled) return;
        button.disabled = true;
        try {
          const result = await api('/transfers', { method: 'POST', body });
          d.close();
          await render();
          document
            .querySelectorAll('.stepper span')
            .forEach((el, i) => el.classList.toggle('active', i === 2));
          dialog(
            'Simulated transfer complete',
            `<div class="success-icon">${icon('check', 24)}</div><p>${formatMoney(cents)} sent to ${escapeHtml(target.name)}.</p><p class="note">Reference NX-T${result.id}. Balances and transaction history have been updated.</p>`,
            '<a class="btn primary" href="#transactions" data-done>View transactions</a>',
          ).querySelector('[data-done]').onclick = () => document.querySelector('dialog')?.close();
        } catch (error) {
          showError(error.message, d);
          button.disabled = false;
        }
      };
    });
  };
}
