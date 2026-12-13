import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/app.js';
import { openDatabase, seedDatabase } from '../server/db.js';

const directory = mkdtempSync(join(tmpdir(), 'nexabank-test-'));
const filename = join(directory, 'test.sqlite');
let instance = createApp({ filename });
let server = instance.app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
let base = `http://127.0.0.1:${server.address().port}/api`;
const customer = {},
  admin = {},
  alex = {},
  newUser = {};
async function request(client, path, { method = 'GET', body, status = 200, headers = {} } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Cookie: client.cookie || '',
      'X-CSRF-Token': client.csrf || '',
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const cookie = res.headers.get('set-cookie');
  if (cookie) client.cookie = cookie.split(';')[0];
  const data = await res.json();
  assert.equal(res.status, status, `${method} ${path}: ${JSON.stringify(data)}`);
  if (data.csrf) client.csrf = data.csrf;
  return data;
}
const login = (client, email, password = 'NexaDemo!2026') =>
  request(client, '/auth/login', { method: 'POST', body: { email, password } });
after(async () => {
  await new Promise((r) => server.close(r));
  instance.db.close();
});

test('authentication, validation and authorization', async () => {
  await request({}, '/accounts', { status: 401 });
  await login(customer, 'jamie.doe@example.test');
  const session = await request(customer, '/auth/session');
  assert.equal(session.user.first_name, 'Jamie');
  assert.ok(!('password_hash' in session.user));
  await request(customer, '/admin/customers', { status: 403 });
  await request(customer, '/auth/logout', {
    method: 'POST',
    body: {},
    headers: { 'X-CSRF-Token': 'wrong' },
    status: 403,
  });
  await request(customer, '/profile', {
    method: 'PATCH',
    body: {},
    headers: { Origin: 'https://external.example' },
    status: 403,
  });
  await request({}, '/auth/login', {
    method: 'POST',
    body: { email: 'jamie.doe@example.test', password: 'incorrect' },
    status: 401,
  });
  await login(admin, 'admin@nexabank.example.test', 'NexaAdmin!2026');
  await login(alex, 'alex.morgan@example.test');
});
test('registration creates persistent zero-balance accounts and cannot self-assign admin', async () => {
  const body = {
    first_name: 'Test',
    last_name: 'Customer',
    email: 'test@example.test',
    password: 'TestPassword!2026',
    confirmPassword: 'mismatch',
    consent: true,
    role: 'admin',
  };
  await request({}, '/auth/register', { method: 'POST', body, status: 400 });
  body.confirmPassword = body.password;
  const data = await request(newUser, '/auth/register', { method: 'POST', body, status: 201 });
  assert.equal(data.user.role, 'customer');
  const accounts = await request(newUser, '/accounts');
  assert.equal(accounts.length, 2);
  assert.equal(
    accounts.reduce((s, a) => s + a.balance, 0),
    0,
  );
  await request({}, '/auth/register', { method: 'POST', body, status: 409 });
});
test('dashboard and all seeded balances reconcile exactly with the ledger', async () => {
  const d = await request(customer, '/dashboard');
  assert.equal(d.total, 1545600);
  assert.equal(d.trend.length, 6);
  assert.equal(d.income, 245000);
  assert.equal(d.expenses, 240000);
  assert.ok(d.trend[5].balance > d.trend[0].balance);
  assert.equal(
    d.total,
    d.accounts.reduce((s, a) => s + a.balance, 0),
  );
  const mismatch = instance.db
    .prepare(
      'SELECT a.id FROM accounts a LEFT JOIN transactions t ON t.account_id=a.id GROUP BY a.id HAVING a.balance<>COALESCE(sum(t.amount),0)',
    )
    .all();
  assert.equal(mismatch.length, 0);
  // Every chronological ledger prefix is nonnegative, including seed history.
  for (const a of instance.db.prepare('SELECT id FROM accounts').all()) {
    let running = 0;
    for (const t of instance.db
      .prepare('SELECT amount FROM transactions WHERE account_id=? ORDER BY created_at,id')
      .all(a.id)) {
      running += t.amount;
      assert.ok(running >= 0);
    }
  }
});
test('transaction search, category, direction, account and dates; ownership and error states', async () => {
  const rows = await request(customer, '/transactions?search=salary&category=Income&direction=in');
  assert.equal(rows.length, 6);
  assert.ok(rows.every((t) => t.amount > 0));
  const account = (await request(customer, '/accounts'))[0];
  assert.ok(
    (await request(customer, `/transactions?account=${account.id}`)).every(
      (t) => t.account_id === account.id,
    ),
  );
  assert.deepEqual(await request(customer, '/transactions?search=no-such-merchant'), []);
  assert.deepEqual(await request(customer, '/transactions?from=2000-01-01&to=2000-01-02'), []);
  await request(customer, '/transactions?from=2026-02-31', { status: 400 });
  await request(customer, '/transactions?from=2026-12-10&to=2026-12-01', { status: 400 });
  const foreign = (await request(alex, '/transactions'))[0];
  await request(customer, '/transactions/' + foreign.id, { status: 404 });
  assert.equal((await request(customer, '/transactions/' + rows[0].id)).id, rows[0].id);
  assert.equal((await request(customer, `/transactions?account=${foreign.account_id}`)).length, 0);
});
let transferBody, transferResult, originalFrom, originalTo;
test('simulated transfer is atomic, balanced, persistent and idempotent', async () => {
  const from = (await request(customer, '/accounts'))[0],
    to = (await request(alex, '/accounts'))[0];
  originalFrom = from.balance;
  originalTo = to.balance;
  transferBody = {
    from_account: from.id,
    to_account: to.id,
    amount: 1234,
    description: 'Fictional lunch',
    idempotency_key: 'api-test-transfer',
  };
  const concurrent = await Promise.all([
    request(customer, '/transfers', { method: 'POST', body: transferBody, status: 201 }),
    request(customer, '/transfers', { method: 'POST', body: transferBody }),
  ]);
  transferResult = concurrent[0];
  assert.equal(concurrent[1].id, transferResult.id);
  assert.equal((await request(customer, '/accounts'))[0].balance, originalFrom - 1234);
  assert.equal((await request(alex, '/accounts'))[0].balance, originalTo + 1234);
  const ledger = instance.db
    .prepare('SELECT * FROM transactions WHERE transfer_id=?')
    .all(transferResult.id);
  assert.equal(ledger.length, 2);
  assert.equal(
    ledger.reduce((s, t) => s + t.amount, 0),
    0,
  );
  await request(customer, '/transfers', {
    method: 'POST',
    body: { ...transferBody, amount: 1235 },
    status: 409,
  });
});
test('invalid transfers cannot change balances or create records', async () => {
  const n = instance.db.prepare('SELECT count(*) n FROM transfers').get().n;
  for (const [changes, status] of [
    [{ amount: -1 }, 400],
    [{ amount: 1.5 }, 400],
    [{ amount: 0 }, 400],
    [{ to_account: transferBody.from_account }, 400],
    [{ amount: 99999999 }, 422],
    [{ from_account: transferBody.to_account }, 400],
    [{ from_account: 999999 }, 404],
    [{ to_account: 99999 }, 404],
  ]) {
    await request(customer, '/transfers', {
      method: 'POST',
      body: { ...transferBody, idempotency_key: crypto.randomUUID(), ...changes },
      status,
    });
  }
  await request(alex, '/transfers', {
    method: 'POST',
    body: { ...transferBody, idempotency_key: 'unauthorized' },
    status: 404,
  });
  assert.equal(instance.db.prepare('SELECT count(*) n FROM transfers').get().n, n);
});
test('profile, avatar and preferences save; password change invalidates other sessions', async () => {
  const profile = (await request(newUser, '/auth/session')).user;
  const result = await request(newUser, '/profile', {
    method: 'PATCH',
    body: {
      ...profile,
      first_name: 'Updated',
      city: 'Fiction City',
      avatar: 'slate',
      notifications: false,
      summary: false,
    },
  });
  assert.equal(result.city, 'Fiction City');
  assert.equal(result.notifications, 0);
  assert.equal(result.avatar, 'slate');
  const other = {};
  await login(other, 'test@example.test', 'TestPassword!2026');
  await request(newUser, '/profile/password', {
    method: 'POST',
    body: {
      currentPassword: 'wrong',
      password: 'NewPassword!2026',
      confirmPassword: 'NewPassword!2026',
    },
    status: 400,
  });
  await request(newUser, '/profile/password', {
    method: 'POST',
    body: {
      currentPassword: 'TestPassword!2026',
      password: 'NewPassword!2026',
      confirmPassword: 'NewPassword!2026',
    },
  });
  await request(other, '/auth/session', { status: 401 });
  await login({}, 'test@example.test', 'NewPassword!2026');
});
test('administrator searches, customer suspension, account freeze and creation, overview and audit log', async () => {
  const users = await request(admin, '/admin/customers?search=Jamie&status=Active');
  assert.equal(users.length, 1);
  const account = (await request(customer, '/accounts'))[0];
  await request(admin, '/admin/accounts/' + account.id, {
    method: 'PATCH',
    body: { status: 'Frozen' },
  });
  await request(customer, '/transfers', {
    method: 'POST',
    body: { ...transferBody, idempotency_key: 'frozen' },
    status: 409,
  });
  await request(admin, '/admin/accounts/' + account.id, {
    method: 'PATCH',
    body: { status: 'Active' },
  });
  const alexUser = (await request(alex, '/auth/session')).user;
  await request(admin, '/admin/customers/' + alexUser.id, {
    method: 'PATCH',
    body: { status: 'Suspended' },
  });
  await request(alex, '/auth/session', { status: 401 });
  await request(customer, '/transfers', {
    method: 'POST',
    body: { ...transferBody, idempotency_key: 'suspended' },
    status: 409,
  });
  await request(admin, '/admin/customers/' + alexUser.id, {
    method: 'PATCH',
    body: { status: 'Active' },
  });
  const created = await request(admin, '/admin/accounts', {
    method: 'POST',
    body: { user_id: alexUser.id, type: 'savings' },
    status: 201,
  });
  assert.equal(created.balance, 0);
  assert.ok(
    (await request(admin, '/admin/logs')).some((l) => l.action === 'admin.customer_status'),
  );
  assert.ok((await request(admin, '/admin/transactions?search=Fictional%20lunch')).length >= 2);
  assert.equal((await request(admin, '/admin/overview')).transfers, 1);
});
test('server restart preserves sessions, profiles, transfers and balances; seed is non-destructive', async () => {
  await new Promise((r) => server.close(r));
  instance.db.close();
  instance = createApp({ filename });
  server = instance.app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
  assert.equal(seedDatabase(instance.db), false);
  assert.equal((await request(customer, '/auth/session')).user.first_name, 'Jamie');
  assert.equal((await request(customer, '/accounts'))[0].balance, originalFrom - 1234);
  assert.equal((await request(newUser, '/auth/session')).user.city, 'Fiction City');
  const repeated = await request(customer, '/transfers', { method: 'POST', body: transferBody });
  assert.equal(repeated.id, transferResult.id);
  const mismatch = instance.db
    .prepare(
      'SELECT a.id FROM accounts a LEFT JOIN transactions t ON t.account_id=a.id GROUP BY a.id HAVING a.balance<>COALESCE(sum(t.amount),0)',
    )
    .all();
  assert.equal(mismatch.length, 0);
});
test('logout invalidates session, malformed requests and unknown API errors are readable', async () => {
  await request(customer, '/auth/logout', { method: 'POST', body: {} });
  await request(customer, '/auth/session', { status: 401 });
  await request(admin, '/not-found', { status: 404 });
  const res = await fetch(base + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  });
  assert.equal(res.status, 400);
  assert.ok((await res.json()).error);
});

test('customer read endpoints return only owned accounts and public profile fields', async () => {
  const client = {};
  await login(client, 'jamie.doe@example.test');
  const accounts = await request(client, '/accounts');
  assert.deepEqual(await request(client, '/accounts/' + accounts[0].id), accounts[0]);
  const foreign = instance.db.prepare('SELECT id FROM accounts WHERE user_id<>? LIMIT 1').get(1);
  await request(client, '/accounts/' + foreign.id, { status: 404 });
  await request(client, '/accounts/999999', { status: 404 });
  await request({}, '/profile', { status: 401 });
  const me = await request(client, '/auth/me'),
    profile = await request(client, '/profile');
  assert.deepEqual(me.user, profile);
  assert.ok(!('password_hash' in profile));
});

test('registration, login and password changes preserve password whitespace', async () => {
  const client = {},
    pw = '  SyntheticPass!2026  ',
    updated = ' UpdatedSynthetic!2026 ';
  await request(client, '/auth/register', {
    method: 'POST',
    status: 201,
    body: {
      email: 'whitespace@example.test',
      first_name: 'Space',
      last_name: 'Tester',
      password: pw,
      confirmPassword: pw,
      consent: true,
    },
  });
  await request(client, '/auth/logout', { method: 'POST', body: {} });
  await login(client, 'whitespace@example.test', pw);
  await request({}, '/auth/login', {
    method: 'POST',
    status: 401,
    body: { email: 'whitespace@example.test', password: pw.trim() },
  });
  await request(client, '/profile/password', {
    method: 'POST',
    body: { currentPassword: pw, password: updated, confirmPassword: updated },
  });
  await login({}, 'whitespace@example.test', updated);
});

test('database reset is explicit, reproducible and rolls back on seed failure', () => {
  const db = openDatabase(':memory:');
  try {
    seedDatabase(db);
    db.prepare("UPDATE users SET city='Preserve me' WHERE id=1").run();
    db.exec(
      "CREATE TRIGGER reject_seed BEFORE INSERT ON users BEGIN SELECT RAISE(ABORT,'test seed failure'); END",
    );
    assert.throws(() => seedDatabase(db, { reset: true }), /test seed failure/);
    assert.equal(db.prepare('SELECT city FROM users WHERE id=1').get().city, 'Preserve me');
    db.exec('DROP TRIGGER reject_seed');
    assert.equal(seedDatabase(db, { reset: true }), true);
    assert.equal(db.prepare('SELECT count(*) n FROM users').get().n, 6);
    assert.equal(db.prepare('SELECT balance FROM accounts WHERE id=1').get().balance, 545600);
    assert.equal(db.prepare('SELECT count(*) n FROM sessions').get().n, 0);
  } finally {
    db.close();
  }
  const env = { ...process.env };
  delete env.DB_PATH;
  const rejected = spawnSync(process.execPath, ['server/seed.js', '--reset'], {
    env,
    encoding: 'utf8',
  });
  assert.notEqual(rejected.status, 0);
  assert.match(rejected.stderr, /Set DB_PATH explicitly/);
  const resetPath = join(directory, 'reset.sqlite');
  for (const args of [[], [], ['--reset']]) {
    const result = spawnSync(process.execPath, ['server/seed.js', ...args], {
      env: { ...env, DB_PATH: resetPath },
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, args.length ? /initialized/ : /initialized|preserved/);
  }
});
