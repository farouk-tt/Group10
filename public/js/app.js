import { bindActions } from './actions.js';
import { api } from './api.js';
import { escapeHtml, shell, showError } from './components.js';
import { accountsPage } from './pages/accounts.js';
import { adminPage, loadAdminTab } from './pages/admin.js';
import { authPage, bindAuthPage } from './pages/auth.js';
import { dashboardPage } from './pages/dashboard.js';
import { bindProfilePage, profilePage } from './pages/profile.js';
import { bindTransactionsPage, transactionsPage } from './pages/transactions.js';
import { bindTransfersPage, transfersPage } from './pages/transfers.js';
import { state } from './state.js';
import { pageTitles, routes } from './ui.js';

const root = document.querySelector('#app');

function bind(route) {
  if (['login', 'registration'].includes(route)) {
    bindAuthPage(route);
    return;
  }
  if (route === 'transactions') bindTransactionsPage();
  if (route === 'admin') loadAdminTab();
  if (route === 'transfers') bindTransfersPage(render);
  if (route === 'profile') bindProfilePage(render);
}

async function render() {
  // Ignore responses from a page the customer has already navigated away from.
  const generation = ++state.generation;
  document.querySelectorAll('dialog').forEach((d) => d.close());
  let route = location.hash.slice(1).split('?')[0] || 'login';
  if (!routes.includes(route)) route = 'dashboard';
  if (!state.user && !['login', 'registration'].includes(route)) {
    location.hash = 'login';
    return;
  }
  if (state.user && ['login', 'registration'].includes(route)) {
    location.hash = state.user.role === 'admin' ? 'admin' : 'dashboard';
    return;
  }
  if (route === 'admin' && state.user?.role !== 'admin') {
    location.hash = 'dashboard';
    return;
  }
  document.title = `NexaBank · ${pageTitles[route]}`;
  if (['login', 'registration'].includes(route)) {
    root.innerHTML = authPage(route);
    bind(route);
    return;
  }
  root.innerHTML = shell(route, '<p class="loading" role="status">Loading your workspace…</p>');
  try {
    const body = await {
      dashboard: dashboardPage,
      accounts: accountsPage,
      transactions: transactionsPage,
      transfers: transfersPage,
      profile: profilePage,
      admin: adminPage,
    }[route]();
    if (generation !== state.generation) return;
    root.innerHTML = shell(route, body);
    bind(route);
  } catch (e) {
    if (generation === state.generation) {
      if (!state.user) {
        location.hash = 'login';
        return;
      }
      root.innerHTML = shell(
        route,
        `<section class="card"><p class="error">${escapeHtml(e.message)}</p><button class="btn" data-action="retry">Try again</button></section>`,
      );
    }
  }
}

bindActions(render);
window.addEventListener('hashchange', () => {
  window.scrollTo(0, 0);
  render();
});
(async () => {
  let startupError = '';
  root.innerHTML = '<p class="loading">Opening NexaBank…</p>';
  try {
    const session = await api('/auth/session');
    state.user = session.user;
    state.csrf = session.csrf;
  } catch (e) {
    if (e.status !== 401) startupError = e.message;
  }
  await render();
  if (startupError) showError(startupError);
})();
