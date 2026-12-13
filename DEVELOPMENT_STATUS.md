# NexaBank development status — 13 December 2026

Work remains on `rokas/frontend` (HEAD `f1a934f`). Cleanup began with the previous phase's uncommitted changes, which remain incorporated. No branches were switched/merged, and no commits or pushes were made.

## Codebase cleanup

The functional baseline was re-established before refactoring: **13/13 API groups and 15/15 browser groups passed**. All earlier uncommitted functional changes remain incorporated, and the work stays on `rokas/frontend`.

- Split `public/app.js` into native ES modules under `public/js/`: seven page modules, shared API/state/components, routing and delegated actions. Adapted `public/ui.js` into `public/js/ui.js`; moved `public/app.css` to `public/css/app.css`. Updated `public/index.html` references without adding a build step.
- Reduced `server/app.js` to application composition. Added explicit `routes.js`, four controllers, HTTP/auth middleware, configuration, session/password/dashboard services and a `database/` directory for connection helpers, shared queries, schema and seeds. Kept `server/db.js` as a small compatibility entry point and retained existing CLI/start commands.
- Removed the unused session request argument, an unused imported helper and redundant environment-ignore entries. Consolidated duplicated direction-tab state updates and kept shared queries/formatting/validation in one place. Made internal-only icon data and filter counters private to their modules.
- Expanded dense statements with Prettier, organized imports, and replaced terse names in authentication/profile/transfer code with descriptive variables. Extracted named session/throttle/transfer/history/search limits without changing their values.
- Added selective comments for HTML escaping, session/CSRF checks, stale response handling, ledger summaries, seed reconciliation and transactional rollback.
- Added pinned development-only Prettier, formatter scripts, EditorConfig and formatting exclusions. Runtime dependencies are unchanged. Expanded Git ignores for environment variants, SQLite sidecars, temporary files and generated local artifacts.

Main structure: `public/js/pages/` for views; `public/js/` for client orchestration and reusable UI; `public/css/` for styles; `server/controllers/`, `middleware/`, `services/` and `database/` for backend responsibilities; existing `test/`, `docs/` and `design/` retain their purposes. The README contains the full tree.

Cleanup verification is recorded in `docs/TESTING.md` and `docs/verification.json`. API contracts, authentication rules, schema/seed semantics, integer-cent transfers and layout are unchanged. Existing ordinary database/sidecar hashes are checked against the pre-refactor snapshot; only isolated temporary databases are used for verification.

Remaining technical debt: some HTML templates and SQL statements are still long; they remain framework-free and grouped by page/domain to avoid a wholesale rendering/query rewrite. Lists remain unpaginated and login throttling remains in memory, as before. No new banking feature or framework was introduced.

## Previous functional development: initial findings

This branch already contained a functional full-stack banking simulation, rather than only the original design. Vanilla JavaScript and shared prototype CSS serve the customer/admin interface; Express 5 and Node's built-in SQLite provide persistent fictional banking. Authentication, registration, dashboards, accounts, transaction history, atomic/idempotent transfers, settings and administrator actions were implemented. Initial tests passed 10 API and 14 browser groups. No frontend compilation step, CI workflow or additional banking framework was present. Existing package integrations and isolated supply-chain demonstration work require no changes.

## Previous functional development: completed functionality

- Fixed login/password verification so whitespace accepted during registration is preserved.
- Added owned-account details, profile retrieval and the `/api/auth/me` session alias.
- Extracted transfer business logic into a service; preserved integer cents, authorization, idempotency, balanced ledger entries and SQLite atomicity.
- Added explicit, transactional database reset with reproducible fictional seeds. Normal initialization/startup remains non-destructive; reset refuses to run without an explicit shell `DB_PATH`.
- Added readable frontend startup/network errors and verified login/navigation recovery after backend outages.
- Added optional `.env.local` configuration and development request logging without bodies/query strings. The team's `.env` is never loaded.
- Updated installation, configuration, architecture, API and verification documentation.

## Previous functional development: modified files

- `server/app.js`, `server/db.js`, `server/seed.js`: API reads, credential handling, logging and reset support.
- New `server/services/transfers.js`, `server/validation.js`: transfer service and shared validation.
- `public/app.js`: readable request/startup failures, with HTTP status preserved.
- `package.json`, `.gitignore`, new `.env.example`: reset command and optional local configuration.
- `test/api.test.js`, `test/browser.mjs`: ownership, password whitespace, reset/rollback and outage recovery regressions.
- `README.md`, `docs/AUDIT.md`, `docs/TESTING.md`, `docs/verification.json`, this file: current audit, usage and executed results.

No original design/export files, dependency versions, team CI files or attack implementation files were changed. Tests used temporary databases; existing local application data was preserved.

## Verification

- Installation: `npm.cmd ci --ignore-scripts --no-audit --no-fund` passed.
- API: `npm.cmd test` passed **13/13 groups**, including invalid login, ownership, CSRF, transfer rejection/concurrency/idempotency, ledger reconciliation and persistence after restart.
- Browser: `npm.cmd run test:browser` passed **15/15 groups**, including real forms, profile/settings, transaction export, transfer confirmation, administrator actions, responsive routes and backend outage/recovery.
- Startup smoke: initialization and repeat initialization, actual `npm start`, health check, HTML/JS/CSS requests and development logs passed against an isolated temporary database.
- Changed JavaScript syntax and `git diff --check` passed. Desktop dashboard screenshot reviewed.

## Architecture and remaining limits

Same-origin native browser modules → Express route map/controllers → services and SQLite storage. Sessions, profiles, preferences, transfers and ledger records persist locally. HTTP/session middleware and database initialization now live in their own modules; `server/app.js` composes them. The previous-phase file list above records historical locations; the cleanup section describes their current organization.

This remains a local fictional EUR simulation. No real payments, email/SMS delivery, scheduled payments or production deployment were added. Transaction lists are unpaginated; admin logs show the latest 200 entries; login throttling is in memory. The sign-in balance preview is deliberately illustrative. Browser tests require an installed Chromium browser (Brave is detected here). No unresolved failures were observed in the executed checks.

## Launch

Requires Node.js 24.2+ and npm. From `C:\Users\butte\Group10`:

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run db:init
npm.cmd start
```

Open http://127.0.0.1:3000. Customer: `jamie.doe@example.test` / `NexaDemo!2026`. Administrator: `admin@nexabank.example.test` / `NexaAdmin!2026`.

Optional: copy `.env.example` to `.env.local` before startup, or set shell environment variables. For a separate clean demo, choose a new `DB_PATH`. To reset a disposable database, stop its server, set `$env:DB_PATH = 'data/disposable-demo.sqlite'` and run `npm.cmd run db:reset`. Reset deletes the selected database's application records and restores fictional seeds. See README.md for the full endpoint/configuration reference.
