import { chromium } from 'playwright-core';
import { createApp } from '../server/app.js';
import { mkdir, writeFile, mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const output = join(process.cwd(), 'test-results');
await mkdir(output, { recursive: true });
const dir = await mkdtemp(join(tmpdir(), 'nexabank-browser-'));
const { app, db } = createApp({ filename: join(dir, 'browser.sqlite') });
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`;
const executablePath =
  process.env.NEXABANK_BROWSER ||
  join(process.env.LOCALAPPDATA, 'BraveSoftware/Brave-Browser/Application/brave.exe');
let browser;
const report = { checks: [], consoleErrors: [], backendErrors: [], screenshots: [] };
const originalError = console.error;
console.error = (...args) => {
  report.backendErrors.push(args.map(String).join(' '));
  originalError(...args);
};
async function check(name, work) {
  await work();
  report.checks.push({ name, pass: true });
  console.log('PASS', name);
}
try {
  browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--disable-background-networking', '--disable-component-update', '--disable-sync'],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => report.consoleErrors.push(e.message));
  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      !m.text().includes('status of 401') &&
      !m.text().includes('status of 400')
    )
      report.consoleErrors.push(m.text());
  });
  const route = async (name) => {
    await page.goto(base + '/#' + name);
    await page
      .locator('h1')
      .filter({
        hasText: {
          dashboard: 'Account overview',
          accounts: 'Accounts & balances',
          transactions: 'Transaction history',
          transfers: 'Money transfers',
          profile: 'Profile & settings',
          admin: 'Administration',
          login: 'Sign in to NexaBank',
          registration: 'Create your account',
        }[name.split('?')[0]],
      })
      .waitFor();
    await page.locator('.loading').waitFor({ state: 'detached' });
  };
  const signIn = async (email, password) => {
    await route('login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.locator('#auth-form button[type=submit]').click();
    await page.locator('.sidebar').waitFor();
    await page.locator('.loading').waitFor({ state: 'detached' });
  };
  const signOut = async () => {
    await page.locator('[data-action=logout]:visible').first().click();
    await page.locator('#auth-form').waitFor();
  };
  const shot = async (name) => {
    await page.evaluate(() => document.querySelectorAll('.toast').forEach((el) => el.remove()));
    await page.screenshot({
      path: join(output, name + '.png'),
      fullPage: true,
      animations: 'disabled',
    });
    report.screenshots.push(name + '.png');
  };
  await check('registration validation and account creation', async () => {
    await route('registration');
    await page.locator('#first_name').fill('Browser');
    await page.locator('#last_name').fill('Tester');
    await page.locator('#email').fill('browser@example.test');
    await page.locator('#password').fill('BrowserPass!2026');
    await page.locator('#confirmPassword').fill('DifferentPass!2026');
    await page.locator('[name=consent]').check();
    await page.locator('#auth-form button[type=submit]').click();
    await page.locator('.error').filter({ hasText: 'Passwords do not match' }).waitFor();
    await page.locator('#confirmPassword').fill('BrowserPass!2026');
    await page.locator('#auth-form button[type=submit]').click();
    await page.locator('.sidebar').waitFor();
    await page.locator('.loading').waitFor({ state: 'detached' });
    assert.ok((await page.locator('main').innerText()).includes('Browser'));
    assert.ok((await page.locator('.stats').innerText()).includes('€0.00'));
  });
  await check('profile and preferences persist after reload', async () => {
    await route('profile');
    await page.locator('#city').fill('Browser City');
    await page.locator('#phone').fill('+31 00 000 0123');
    await page.locator('#avatar').selectOption('slate');
    await page.locator('[name=notifications]').uncheck();
    await page.locator('#profile-form button[type=submit]').click();
    await page.locator('.toast').filter({ hasText: 'Profile and preferences saved' }).waitFor();
    await page.reload();
    await page.locator('#city').waitFor();
    assert.equal(await page.locator('#city').inputValue(), 'Browser City');
    assert.equal(await page.locator('[name=notifications]').isChecked(), false);
    assert.equal(await page.locator('#avatar').inputValue(), 'slate');
  });
  await check('password change and login/logout', async () => {
    await page.locator('#currentPassword').fill('BrowserPass!2026');
    await page.locator('#new-password').fill('UpdatedPass!2026');
    await page.locator('#confirmPassword').fill('UpdatedPass!2026');
    await page.locator('#password-form button[type=submit]').click();
    await page.locator('.toast').filter({ hasText: 'Password updated' }).waitFor();
    await signOut();
    await signIn('browser@example.test', 'UpdatedPass!2026');
    await signOut();
    await signIn('jamie.doe@example.test', 'NexaDemo!2026');
  });
  await check('session reload, personalized dashboard and real charts', async () => {
    await page.reload();
    await page.locator('.chart circle').first().waitFor();
    assert.ok((await page.locator('.page-heading').innerText()).includes('Jamie'));
    assert.equal(await page.locator('.chart circle').count(), 6);
    assert.ok((await page.locator('.spend-row').count()) > 0);
    await shot('dashboard-desktop');
  });
  await check('account navigation and account-specific history', async () => {
    await route('accounts');
    assert.equal(await page.locator('.account-card').count(), 2);
    assert.ok((await page.locator('main').innerText()).includes('DEMO-NL-NEXA-'));
    await page
      .locator('.account-card')
      .first()
      .getByRole('link', { name: 'View activity' })
      .click();
    await page.locator('#result-count').filter({ hasText: 'transactions' }).waitFor();
    assert.notEqual(await page.locator('[name=account]').inputValue(), '');
  });
  await check('search, category, direction, date filters, empty state and CSV export', async () => {
    await route('transactions');
    await page.locator('#result-count').filter({ hasText: 'transactions' }).waitFor();
    await page.locator('#transaction-search').fill('salary');
    await page.waitForFunction(
      () => document.querySelector('#result-count').textContent === '6 transactions · EUR',
    );
    assert.equal(await page.locator('#transaction-results tbody tr').count(), 6);
    await page.locator('[data-direction=in]').click();
    await page.locator('[name=category]').selectOption('Income');
    await page.locator('[name=from]').fill('2000-01-01');
    await page.locator('[name=to]').fill('2000-01-02');
    await page.locator('#filters-form button[type=submit]').click();
    await page.locator('#transaction-results .empty').waitFor();
    await page.locator('#filters-form button[type=reset]').click();
    await page.waitForFunction(
      () => Number.parseInt(document.querySelector('#result-count').textContent) > 6,
    );
    const download = page.waitForEvent('download');
    await page.locator('[data-action=export]').click();
    const file = await download;
    await file.saveAs(join(output, 'statement.csv'));
    assert.equal(file.suggestedFilename(), 'nexabank-fictional-transactions.csv');
    await page.locator('[data-transaction]').first().click();
    await page.getByRole('dialog').getByRole('heading', { name: 'Transaction details' }).waitFor();
    await page.locator('[data-close]').click();
  });
  await check('transfer validation, review, confirmation and balance updates', async () => {
    await route('transfers');
    const before = await page.locator('#from_account').inputValue();
    await page.locator('#to_account').selectOption(before);
    await page.locator('#amount').fill('1');
    await page.locator('#transfer-form button[type=submit]').click();
    await page.locator('#transfer-form .error').filter({ hasText: 'two different' }).waitFor();
    const recipient = await page
      .locator('#to_account option')
      .evaluateAll((options) => options.find((o) => o.textContent.startsWith('Alex Morgan')).value);
    await page.locator('#to_account').selectOption(recipient);
    await page.locator('#amount').fill('12.34');
    await page.locator('#description').fill('Browser simulated transfer');
    await page.locator('#transfer-form button[type=submit]').click();
    await page.getByRole('dialog').getByRole('heading', { name: 'Review transfer' }).waitFor();
    assert.ok((await page.getByRole('dialog').innerText()).includes('€12.34'));
    await shot('transfer-review');
    await page.locator('[data-confirm]').click();
    await page
      .getByRole('dialog')
      .getByRole('heading', { name: 'Simulated transfer complete' })
      .waitFor();
    await page.locator('[data-done]').click();
    await page.locator('#transaction-search').fill('Browser simulated transfer');
    await page.waitForFunction(
      () => document.querySelector('#result-count').textContent === '1 transactions · EUR',
    );
    assert.ok((await page.locator('#transaction-results').innerText()).includes('12.34'));
    await route('dashboard');
    assert.ok((await page.locator('.stats').innerText()).includes('€15,443.66'));
  });
  await check(
    'responsive customer routes at 390px and 768px; all navigation and sign-out available',
    async () => {
      for (const width of [390, 768]) {
        await page.setViewportSize({ width, height: 844 });
        for (const name of ['dashboard', 'accounts', 'transactions', 'transfers', 'profile']) {
          await route(name);
          assert.equal(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            true,
            `${width}px ${name} overflows`,
          );
          assert.ok(await page.locator('[data-action=logout]:visible').count());
          assert.ok(await page.getByRole('link', { name: 'Settings', exact: true }).isVisible());
          if (width === 390) await shot(name + '-mobile');
        }
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
    },
  );
  await check('administrator search, customer detail and suspend/reactivate', async () => {
    await signOut();
    await signIn('admin@nexabank.example.test', 'NexaAdmin!2026');
    await page.locator('#customer-search').waitFor();
    await page.locator('#customer-search').fill('Browser');
    assert.equal(await page.locator('#customer-results tbody tr').count(), 1);
    await page.locator('[data-customer]').click();
    await page.locator('[data-status-confirm]').click();
    await page.locator('.toast').filter({ hasText: 'Customer status updated' }).waitFor();
    await page.locator('#customer-search').fill('Browser');
    assert.ok((await page.locator('#customer-results').innerText()).includes('Suspended'));
    await page.locator('[data-customer]').click();
    await page.locator('[data-status-confirm]').click();
    await page.locator('#customer-search').waitFor();
    await shot('admin-desktop');
  });
  await check('administrator account creation, freeze/unfreeze and search', async () => {
    await page.locator('[data-admin-tab=accounts]').click();
    await page.locator('#new-account-form').waitFor();
    await page.locator('#new-account-form button[type=submit]').click();
    await page.locator('.toast').filter({ hasText: 'Fictional account created' }).waitFor();
    await page.locator('#admin-account-search').fill('Jamie');
    await page.locator('[data-account]').first().click();
    await page.locator('[data-account-confirm]').click();
    await page.locator('.toast').filter({ hasText: 'Account status updated' }).waitFor();
    await page.locator('#admin-account-status').selectOption('Frozen');
    assert.ok((await page.locator('#admin-accounts').innerText()).includes('Frozen'));
    await page.locator('[data-account]').first().click();
    await page.locator('[data-account-confirm]').click();
    await page.locator('.toast').filter({ hasText: 'Account status updated' }).waitFor();
  });
  await check('administrator transaction filters and activity logs', async () => {
    await page.locator('[data-admin-tab=transactions]').click();
    await page.locator('#transaction-search').fill('Browser simulated transfer');
    await page.waitForFunction(
      () => document.querySelector('#result-count').textContent === '2 transactions · EUR',
    );
    await page.locator('[data-admin-tab=logs]').click();
    await page.locator('#log-search').fill('admin.account_status');
    assert.ok((await page.locator('#log-results').innerText()).includes('admin.account_status'));
  });
  await check('administrator mobile layout and authentication layouts', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await route('admin');
    await page.locator('#log-search').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot('admin-mobile');
    await signOut();
    for (const name of ['login', 'registration']) {
      await route(name);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await shot(name + '-mobile');
    }
  });
  await check('administrator transfer empty state and expired session redirect', async () => {
    await signIn('admin@nexabank.example.test', 'NexaAdmin!2026');
    await route('transfers');
    await page.getByRole('heading', { name: 'No personal accounts' }).waitFor();
    await signOut();
    await signIn('jamie.doe@example.test', 'NexaDemo!2026');
    db.prepare('DELETE FROM sessions WHERE user_id=1').run();
    await page.getByRole('link', { name: 'Accounts', exact: true }).click();
    await page.locator('#auth-form').waitFor();
    assert.equal(new URL(page.url()).hash, '#login');
  });
  await check(
    'ledger remains reconciled after browser actions and no console/backend errors',
    async () => {
      assert.equal(
        db
          .prepare(
            'SELECT a.id FROM accounts a LEFT JOIN transactions t ON t.account_id=a.id GROUP BY a.id HAVING a.balance<>COALESCE(sum(t.amount),0)',
          )
          .all().length,
        0,
      );
      assert.deepEqual(report.consoleErrors, []);
      assert.deepEqual(report.backendErrors, []);
    },
  );
  await check('backend outage feedback, failed login recovery and navigation retry', async () => {
    const isolated = await browser.newContext();
    const offline = await isolated.newPage();
    try {
      await offline.route('**/api/**', (route) => route.abort('connectionrefused'));
      await offline.goto(base + '/#login');
      await offline.locator('.error').filter({ hasText: 'Unable to reach NexaBank' }).waitFor();
      await offline.locator('#password').fill('NexaDemo!2026');
      await offline.locator('#auth-form button[type=submit]').click();
      await offline.waitForFunction(
        () => !document.querySelector('#auth-form button[type=submit]').disabled,
      );
      assert.match(await offline.locator('.error').innerText(), /local server is running/);
      await offline.unroute('**/api/**');
      await offline.locator('#auth-form button[type=submit]').click();
      await offline.locator('.stats').waitFor();
      const expectedAccounts = await offline.evaluate(
        async () => (await (await fetch('/api/accounts')).json()).length,
      );
      await offline.route('**/api/accounts', (route) => route.abort('connectionrefused'));
      await offline.getByRole('link', { name: 'Accounts', exact: true }).click();
      await offline.locator('.error').filter({ hasText: 'Unable to reach NexaBank' }).waitFor();
      await offline.unroute('**/api/accounts');
      await offline.getByRole('button', { name: 'Try again' }).click();
      await offline.locator('.account-card').first().waitFor();
      assert.equal(await offline.locator('.account-card').count(), expectedAccounts);
    } finally {
      await isolated.close();
    }
  });
} catch (error) {
  report.checks.push({ name: 'Browser execution', pass: false, error: error.stack });
  console.error(error);
  process.exitCode = 1;
} finally {
  await writeFile(join(output, 'browser-report.json'), JSON.stringify(report, null, 2));
  if (browser) await browser.close();
  await new Promise((r) => server.close(r));
  db.close();
  console.error = originalError;
}
