import { api } from '../api.js';
import { graph, input, serializeForm, submit } from '../components.js';
import { state } from '../state.js';
import { brand, icon, link } from '../ui.js';

export function authPage(route) {
  const reg = route === 'registration';
  return `<div class="auth ${reg ? 'register' : ''}"><aside class="auth-aside">${brand()}<div class="auth-copy"><span class="eyebrow">A clearer view of your money</span><h1>${reg ? 'Your next chapter.<br>A little more clarity.' : 'Everyday banking.<br>Thoughtfully simple.'}</h1><p>A calm space to manage your accounts, keep track of spending and plan what comes next.</p><div class="auth-preview"><small class="muted">Fictional demo balance, at a glance</small><div class="value mono">€15,456.00</div>${graph(
    [
      { month: '2026-07', balance: 900000 },
      { month: '2026-08', balance: 1100000 },
      { month: '2026-09', balance: 1200000 },
      { month: '2026-10', balance: 1400000 },
      { month: '2026-11', balance: 1450000 },
      { month: '2026-12', balance: 1545600 },
    ],
  )}</div></div><footer>Fontys · Group10 · Poisoned Package<br>Isolated educational lab · Fictional data</footer></aside><div class="auth-main"><div class="auth-top">${reg ? 'Already have an account?' : 'New to NexaBank?'} ${link(reg ? 'login' : 'registration', reg ? 'Sign in' : 'Create an account', '')}</div><section class="auth-form"><span class="eyebrow">${reg ? 'Get started' : 'Welcome back'}</span><h1>${reg ? 'Create your account' : 'Sign in to NexaBank'}</h1><p>${reg ? 'Create a persistent fictional account. Use synthetic details only.' : 'Your accounts, transactions and savings. All in one place.'}</p><form id="auth-form">${reg ? `<div class="field-grid">${input('First name', 'first_name', '', 'text', true, 'maxlength="60" autocomplete="given-name"')}${input('Last name', 'last_name', '', 'text', true, 'maxlength="60" autocomplete="family-name"')}</div>` : ''}${input('Email address', 'email', reg ? '' : 'jamie.doe@example.test', 'email', true, 'maxlength="254" autocomplete="username"')}${input('Password', 'password', '', 'password', true, `maxlength="128" ${reg ? 'minlength="12"' : ''} autocomplete="${reg ? 'new-password' : 'current-password'}"`)}${reg ? `${input('Confirm password', 'confirmPassword', '', 'password', true, 'minlength="12" maxlength="128" autocomplete="new-password"')}<label class="checkbox-label"><input type="checkbox" name="consent" required>I understand this is a fictional educational simulation.</label>` : '<label class="checkbox-label"><input type="checkbox" name="remember">Keep me signed in for 7 days</label>'}<div class="error" role="alert"></div><button type="submit" class="btn primary wide">${reg ? 'Create fictional account' : 'Sign in'} ${icon('arrow', 15)}</button></form><p class="note">${reg ? 'New accounts start with zero balance. An existing demo customer can send simulated funds to your account.' : 'Demo customer: jamie.doe@example.test<br>Password: NexaDemo!2026<br>Administrator: admin@nexabank.example.test<br>Password: NexaAdmin!2026'}</p><p class="auth-caption">Use fictional details only. No banking services are connected.</p></section><footer>© 2026 NexaBank · Educational simulation</footer></div></div>`;
}

export function bindAuthPage(route) {
  document.querySelector('#auth-form').onsubmit = (e) => {
    e.preventDefault();
    submit(e.target, async () => {
      const b = serializeForm(e.target);
      b.consent = b.consent === 'on';
      b.remember = b.remember === 'on';
      const data = await api('/auth/' + (route === 'registration' ? 'register' : 'login'), {
        method: 'POST',
        body: b,
      });
      state.user = data.user;
      state.csrf = data.csrf;
      location.hash = data.user.role === 'admin' ? 'admin' : 'dashboard';
    });
  };
  return;
}
