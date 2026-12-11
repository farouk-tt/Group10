# NexaBank

A persistent, entirely fictional banking simulation for Fontys Group10's **Poisoned Package** project. The functional application follows the existing NexaBank design; the original prototype, wireframes, images, PDF and export tools remain in `design/`.

## Install and launch

Requires **Node.js 24.2 or newer** (tested on Node 26.13) and npm. No separate database server, Docker, external account, API key or `.env` file is needed.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run db:init
npm.cmd start
```

On macOS/Linux use `npm` in place of `npm.cmd`. Open **http://127.0.0.1:3000**. Initialization also runs automatically at startup; rerunning it preserves existing users and balances. For automatic server restarts during development, use `npm.cmd run dev`.

| Role | Fictional email | Password |
| --- | --- | --- |
| Customer | jamie.doe@example.test | NexaDemo!2026 |
| Customer | alex.morgan@example.test | NexaDemo!2026 |
| Customer | sam.kim@example.test | NexaDemo!2026 |
| Customer | riley.taylor@example.test | NexaDemo!2026 |
| Customer | casey.parker@example.test | NexaDemo!2026 |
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

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `HOST` | `127.0.0.1` | Bind address; keep loopback for the isolated lab |
| `DB_PATH` | `data/nexabank.sqlite` | Separate persistent database file |
| `COOKIE_SECURE` | unset | Set `true` only when serving through HTTPS |
| `NEXABANK_BROWSER` | Installed Brave under LOCALAPPDATA | Chromium executable for browser tests |

Sessions last 24 hours, or seven days when the login checkbox is selected. Writes require a per-session CSRF token and same-origin requests. SQL statements use bound parameters; transfers use a SQLite transaction and integer cents. Registration cannot grant administrator roles. The app serves only `public/` and the existing design folder, never the repository root or database.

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

| Path | Responsibility |
| --- | --- |
| `server/app.js` | Express API, validation, sessions, authorization, transfers and admin controls |
| `server/db.js`, `server/seed.js` | SQLite schema, transactional helpers and non-destructive fictional seeds |
| `server/index.js` | Loopback application entry point |
| `public/` | Functional frontend; `ui.js` adapts original design components and icons; existing prototype CSS remains shared |
| `test/` | API integration and real-browser tests |
| `package.json`, `package-lock.json` | Scripts and locked dependencies |
| `.gitignore` | Excludes dependencies, local databases, secrets and test outputs |
| `docs/` | Audit and verification evidence |
| `design/` | Preserved original visual deliverables; static preview is separate from the functional app |

This is a local educational simulation, not production banking software. It supports EUR, English and immediate internal transfers only. There are no scheduled payments, real email/SMS, password-reset emails, external IBAN transfers, card services or uploaded profile photos. Avatar initials and colours are supported. Transaction lists are not paginated; admin logs show the latest 200 entries. Login throttling is in memory and resets on restart. The known demo credentials and loopback HTTP setup are intended only for the lab. Node may print an experimental SQLite warning on some supported versions.
