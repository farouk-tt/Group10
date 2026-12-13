# NexaBank

A persistent, entirely fictional banking simulation for Fontys Group10's **Poisoned Package** project. The functional application follows the existing NexaBank design; the original prototype, wireframes, images, PDF and export tools remain in `design/`.

## Install and launch

Requires **Node.js 24.2 or newer** (tested on Node 26.13) and npm. No separate database server, Docker, external account, API key or configuration file is needed. There is no frontend build step: Express serves the existing HTML/CSS/JavaScript directly.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run db:init
npm.cmd start
```

On macOS/Linux use `npm` in place of `npm.cmd`. Open **http://127.0.0.1:3000**. Initialization also runs automatically at startup; rerunning it preserves existing users and balances. For automatic server restarts during development, use `npm.cmd run dev`.

| Role          | Fictional email             | Password       |
| ------------- | --------------------------- | -------------- |
| Customer      | jamie.doe@example.test      | NexaDemo!2026  |
| Customer      | alex.morgan@example.test    | NexaDemo!2026  |
| Customer      | sam.kim@example.test        | NexaDemo!2026  |
| Customer      | riley.taylor@example.test   | NexaDemo!2026  |
| Customer      | casey.parker@example.test   | NexaDemo!2026  |
| Administrator | admin@nexabank.example.test | NexaAdmin!2026 |

New registrations create current and savings accounts at **zero balance**. Sign in as a seeded customer and transfer fictional funds to the new account to try incoming payments. Seeded balances reconcile with the full ledger; monthly income and spending come from ledger entries, not the original illustrative design totals. Use synthetic names, contact details and passwords only.

## Features

- Registration, login, logout, role-based access, persistent sessions and password changes. Passwords are salted with scrypt; session tokens are hashed in SQLite. Password changes end other sessions.
- Personalized dashboard, ledger-derived monthly income/spending, six-month balance graph and category spending bars.
- Current/savings account details, fictional account numbers and deliberately invalid `DEMO-NL-NEXA-…` simulated IBANs.
- Transaction search, category/direction/account/date filters, details dialogs and CSV export of the filtered statement.
- Transfers between active fictional accounts, recipient shortcuts, validation, review, confirmation, atomic balances, paired ledger entries and persistent idempotency keys to prevent duplicate submission.
- Editable contact details, initials avatar with colour choices, persisted notification preferences and password settings.
- Administrator customer search, suspension/reactivation, account creation and freeze/unfreeze, transaction filtering and searchable activity logs. Suspension revokes sessions and prevents transfers involving the customer.
- Responsive navigation including mobile sign-out, loading/error/empty/success states and keyboard-accessible native dialogs.

## Storage and configuration

SQLite lives in ignored `data/nexabank.sqlite` by default, with WAL files alongside it. Users, accounts, transactions, transfers, sessions and activity logs survive server restarts. Stop the application before copying the database and accompanying WAL files for backup. To start a separate clean demonstration, set `DB_PATH` to a new filename; existing data is never reset automatically.

Optional configuration: copy `.env.example` to ignored `.env.local`; `npm.cmd start` and `npm.cmd run dev` load that file. Existing shell environment variables take precedence. Database commands read shell environment variables only, so their reset target stays explicit. The supply-chain demonstration's `.env` is never loaded.

To reset a disposable database, stop its server, explicitly select its filename and run:

```powershell
$env:DB_PATH = 'data/disposable-demo.sqlite'
npm.cmd run db:reset
```

Reset removes all customers, sessions and financial records in the selected database and restores the fictional seed accounts in one SQLite transaction. It refuses to run without an explicit `DB_PATH`. Normal startup and `db:init` preserve existing records.

| Environment variable | Default                            | Purpose                                                                                                 |
| -------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `PORT`               | `3000`                             | HTTP port                                                                                               |
| `HOST`               | `127.0.0.1`                        | Bind address; keep loopback for the isolated lab                                                        |
| `DB_PATH`            | `data/nexabank.sqlite`             | Separate persistent database file                                                                       |
| `COOKIE_SECURE`      | unset                              | Set `true` only when serving through HTTPS                                                              |
| `NODE_ENV`           | unset                              | Set `development` for method/path/status/duration logging; request bodies and query strings are omitted |
| `NEXABANK_BROWSER`   | Installed Brave under LOCALAPPDATA | Chromium executable for browser tests                                                                   |

Sessions last 24 hours, or seven days when the login checkbox is selected. Writes require a per-session CSRF token and same-origin requests. SQL statements use bound parameters; transfers use a SQLite transaction and integer cents. Registration cannot grant administrator roles. The app serves only `public/` and the existing design folder, never the repository root or database.

## Architecture and API

The browser loads native JavaScript modules from `public/js/`: page modules render existing templates, shared components escape user content, and `api.js` handles same-origin JSON requests. No bundler or frontend framework is required. `server/app.js` composes Express middleware and the route map; controllers handle HTTP, services own session/password/transfer/dashboard logic, and `server/database/` contains queries, connection helpers, schema and fictional seeds. `server/db.js` preserves its existing import interface for tests and local tooling. There are no external banking services or authenticated frontend balance fixtures. The sign-in page's labeled preview remains illustrative.

| Method      | Endpoint                                                     | Purpose                                                                                                           |
| ----------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| GET         | `/api/health`                                                | Public health check                                                                                               |
| POST        | `/api/auth/register`, `/api/auth/login`                      | Create/sign in to a fictional profile; returns public user and CSRF token                                         |
| GET         | `/api/auth/me`, `/api/auth/session`                          | Current public user and session CSRF token                                                                        |
| POST        | `/api/auth/logout`                                           | Revoke session and clear cookie                                                                                   |
| GET         | `/api/accounts`, `/api/accounts/:id`                         | Owned account balances/details; other customers' details return 404                                               |
| GET         | `/api/dashboard`, `/api/recipients`                          | Ledger summaries and active fictional transfer recipients                                                         |
| GET         | `/api/transactions`, `/api/transactions/:id`                 | Owned history/details; administrators can inspect transaction details                                             |
| POST        | `/api/transfers`                                             | Transfer integer cents with `from_account`, `to_account`, `amount`, optional `description`, and `idempotency_key` |
| GET / PATCH | `/api/profile`                                               | Read/update public profile and preferences                                                                        |
| POST        | `/api/profile/password`                                      | Change password and end other sessions                                                                            |
| GET         | `/api/admin/{overview,customers,accounts,transactions,logs}` | Administrator summaries and records (each name is a separate endpoint)                                            |
| PATCH       | `/api/admin/customers/:id`, `/api/admin/accounts/:id`        | Administrator customer/account status changes                                                                     |
| POST        | `/api/admin/accounts`                                        | Administrator account creation                                                                                    |

All endpoints except health, registration and login require the session cookie. Writes use JSON objects and the `X-CSRF-Token` header returned at login (registration/login do not require a CSRF token). Transaction filters: `search`, `account`, `category`, `direction=in|out`, `status`, `from`, `to` (dates use `YYYY-MM-DD`). Successful new transfers return 201; identical retries return 200 without moving funds again. Errors return `{ "error": "readable message" }`: 400 invalid input, 401 signed out, 403 forbidden/CSRF, 404 missing or unowned resource, 409 conflict, 422 insufficient funds, 429 login throttling. The frontend displays connection errors and supports retrying failed navigation.

## Testing

```powershell
npm.cmd test
npm.cmd run test:browser
```

API tests use Node's test runner and their own temporary SQLite database. They cover authentication/roles, registration validation, ledger reconciliation, transfer concurrency/idempotency and rejection paths, filtering/ownership, profile/password changes, admin controls, server-restart persistence and logout/errors.

Browser tests use `playwright-core` with an **already installed Chromium browser**; no browser downloads run during install. Brave is detected on Windows. Set `NEXABANK_BROWSER` to another Chromium executable as needed. The test starts its own loopback server and temporary database, exercises actual forms/navigation at desktop, 768px and 390px, checks console/backend errors, and saves screenshots, CSV and `browser-report.json` under ignored `test-results/`. The ordinary application database is unaffected. See [docs/TESTING.md](docs/TESTING.md) for verified results.

## Project compatibility

[docs/AUDIT.md](docs/AUDIT.md) records the pre-implementation comparison of `origin/master`, `origin/webapp`, `origin/package` and `origin/rokas/frontend`. No banking backend or database existed in those snapshots. Express and Node's built-in SQLite extend the existing vanilla JS design without introducing a frontend build framework.

The other branches' Verdaccio, package installation hooks and collection server are independent security-demonstration infrastructure. This application neither installs nor invokes `safe-logger`, reads `.env` files, extracts secrets, sends telemetry, or connects to real payment providers. Installation uses `--ignore-scripts`. No CI/CD or other group-member files were replaced. Perform any supply-chain exercise separately in an isolated synthetic environment; the ordinary banking app works without it.

## File guide and limits

```text
public/
  index.html          HTML entry point; loads the native module entry
  css/                Application stylesheet; original prototype CSS stays shared
  js/
    app.js            Hash routing, session restoration and page lifecycle
    api.js, state.js  Same-origin JSON client and shared session/page state
    components.js     Escaping, formatting, forms, dialogs, tables and shell
    ui.js, actions.js Visual primitives and delegated workspace actions
    pages/            Auth, dashboard, accounts, history, transfers, profile, admin
server/
  app.js, index.js    Express composition and loopback startup
  config.js          Existing environment defaults and named banking/session limits
  routes.js          Public, customer and administrator route/guard map
  controllers/       HTTP handlers grouped by auth, banking, profile and admin
  middleware/        Session/role/CSRF checks, throttling, headers, errors and logs
  services/          Session, password, dashboard and atomic transfer logic
  database/          SQLite connection/transactions, schema.sql, queries and seeds
  db.js, seed.js     Compatible database exports and initialization/reset CLI
test/                 Existing API integration and Chromium browser suites
docs/                 Audit and executed verification evidence
design/               Preserved prototype, wireframes, assets and exports
```

Dependencies, local databases/configuration and generated test artifacts are ignored. The application serves only `public/` and the preserved `design/` directory. See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for the development and cleanup record.

## Development conventions

Use two-space indentation, semicolons and single-quoted JavaScript strings. JavaScript variables use camelCase; existing snake_case API/database fields remain unchanged. Native ES modules make frontend dependencies explicit. Functions rendering HTML must escape customer-supplied values using `escapeHtml`; the API remains responsible for authorization and money validation.

```powershell
npm.cmd run format:check
npm.cmd run format
```

Prettier is the only added development dependency, pinned in the lockfile; no runtime dependencies were added or upgraded. `.editorconfig` supports consistent editor settings. Formatting commands cover application source/tests and the main documentation, excluding design deliverables, database files, local environment files, generated reports and dependency lockfiles. HTML template strings retain their original whitespace to preserve appearance. There is no separate linter or bundler to configure.

This is a local educational simulation, not production banking software. It supports EUR, English and immediate internal transfers only. There are no scheduled payments, real email/SMS, password-reset emails, external IBAN transfers, card services or uploaded profile photos. Avatar initials and colours are supported. Transaction lists are not paginated; admin logs show the latest 200 entries. Login throttling is in memory and resets on restart. The known demo credentials and loopback HTTP setup are intended only for the lab. Node may print an experimental SQLite warning on some supported versions.
