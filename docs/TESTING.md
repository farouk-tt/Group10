# Local verification — 13 December 2026

## Codebase cleanup verification

Established the pre-refactor baseline at **13/13 API groups and 15/15 browser groups passed**, then reran both suites after the module split and final readability changes. Final results: **13/13 API groups and 15/15 browser groups passed**, no failed or skipped groups. Existing test assertions were preserved; test source changes are formatting only.

Actual `npm start` and repeated `db:init` passed using an isolated temporary database. Verified health, database-backed customer login/account retrieval, JavaScript module and stylesheet URLs, shared design CSS and development request logs. Existing API coverage verifies transfers, authentication, authorization, error responses and persistence after restarting the application.

Final before/after screenshot comparison: **10 of 11 PNGs are byte-identical**; decoding and comparing the remaining mobile-dashboard PNG gives **zero differing pixels**. All 11 captured views retain the same appearance. An intermediate capture had 11 differing card-edge pixels; the final capture is pixel-identical. Application CSS equals the baseline after formatting, with no declaration changes. Original `design/` files remain untouched.

SHA-256 checks confirm the ordinary database and its existing sidecars are unchanged. Package-lock comparison confirms every previously installed package entry is unchanged; only pinned development-only Prettier was added. Formatting and JavaScript syntax checks pass. No CI, teammate demonstration components, commits or pushes were changed/performed.

The initial backend extraction briefly selected the wrong logging expression; the API suite caught the startup failure. Corrected the middleware extraction and reran the affected suites successfully before continuing. No test expectations were weakened.

## Previous functional development verification

Follow-up verification on `rokas/frontend`, Windows, Node.js v26.13.0 and installed Brave Chromium:

| Executed check | Result |
| --- | --- |
| `npm.cmd ci --ignore-scripts --no-audit --no-fund` | Passed; 66 packages installed, no lifecycle scripts run |
| `npm.cmd test` | **13/13 groups passed**, zero failures |
| `npm.cmd run test:browser` | **15/15 groups passed**, zero failures |
| Isolated `npm.cmd run db:init`, repeated initialization and `npm.cmd start` | Passed; existing seed preserved, loopback HTTP startup, health and frontend/CSS assets returned 200 |
| Development request logging | Passed; method/path/status/duration observed |
| `git diff --check` and changed JavaScript syntax checks | Passed |

All original coverage below was rerun. Additional API checks cover owned account/profile/session read endpoints, rejection of foreign account details, whitespace-preserving registration/login/password changes, explicit reset targeting, restored seed balances and transactional rollback when seeding fails. Added browser checks simulate an unavailable API at startup, failed login and failed account navigation, then restore connectivity and verify successful login and retry.

The new browser check initially failed because it expected two accounts after an earlier admin check had created a third. The assertion now reads the actual account count before the outage; the complete suite passed on rerun. Expected connection failures in this isolated outage scenario are intentional; the ordinary browser flows produced zero console/backend errors.

The ordinary `data/nexabank.sqlite` was not modified. Tests and startup smoke checks used separate temporary databases. Screenshots, CSV and browser report are regenerated in ignored `test-results/`; the latest summary is in `docs/verification.json`. The desktop dashboard screenshot was visually reviewed; the existing NexaBank palette/layout was retained. No dependency upgrades, CI changes, teammate attack changes, commits or pushes occurred.

## Historical verification — 11 December 2026

Branch: `rokas/frontend`. Windows, Node.js 26.13.0, installed Brave Chromium, Express with built-in Node SQLite. No branch switches, merges, commits, pushes or remote writes were performed. Original `design/` files are unchanged.

## Results

| Check | Result |
| --- | --- |
| `npm.cmd test` | **10/10 test groups passed**, zero failures |
| `npm.cmd run test:browser` | **14/14 browser groups passed**, zero failures |
| Browser JavaScript exceptions / unexpected console errors | **0** |
| Backend error logs during browser tests | **0** |
| Seed, transfer and post-restart ledger reconciliation | **Exact**, every account balance equals its transaction sum |
| Invalid / duplicate transfer effects | No extra balance movements or ledger entries |
| Desktop / tablet / mobile | 1440px / 768px / 390px checked; no document horizontal overflow on tested routes |
| `npm.cmd run db:init` | Initializes fictional data; repeat execution preserves it |
| `npm.cmd start` | Starts ordinary application on loopback port 3000 |
| Syntax / `git diff --check` | Passed |

## API coverage

Authentication, invalid credentials, session verification, CSRF, same-origin enforcement, customer/admin authorization, registration confirmation, duplicate email handling and prevention of self-assigned admin roles. Seed records and every chronological ledger prefix reconcile without negative balances.

Transaction name/category/direction/account/date filters, empty results, invalid date ranges, details and cross-customer access rejection. Concurrent duplicate transfer requests create exactly one transfer and one matched debit/credit pair. Changed payloads using an existing transfer reference are rejected. Negative, zero, fractional-cent, insufficient-balance, missing-account, wrong-owner, same-account, frozen-account and suspended-recipient transfers are rejected.

Profile/contact/preference/avatar persistence, password validation, revocation of other sessions, customer suspension/reactivation, account freeze/unfreeze and creation, admin transaction searches, overview counts and activity logs. The test stops the HTTP server, closes SQLite, creates a new application against the same file, and verifies sessions, profiles, transfer idempotency, ledger records and balances survive. Logout and readable malformed/unknown request errors are checked.

## Browser coverage

Actual registration, mismatch feedback, profile and preference save/reload, password change, login/logout, personalized dashboard and charts, account navigation, history filters, date empty states, CSV download, transaction detail dialog, transfer review/confirmation and balance updates. Customer pages were checked at 390px and 768px, including accessible icon navigation and visible sign-out. Authentication and administrator pages were checked at 390px.

Administrator searches and detail dialogs, customer suspension/reactivation, account creation and freeze/unfreeze, transaction filtering, activity log search, the no-personal-accounts transfer state and expired-session redirect were exercised. Tests use their own temporary SQLite database and browser context and do not alter the ordinary application database.

## Visual inspection and evidence

Compared the original reference dashboard, wireframe contact sheet, prototype dashboard and presentation slides against captured application pages. Reviewed desktop dashboard/admin, transfer review, mobile dashboard/transfers/profile and mobile login. Retained the original typography, palette, 264px sidebar and responsive icon rail. Charts now reflect ledger history rather than fixture paths; mobile sign-out is available in the topbar. Screenshots disable entrance animations so captures show the settled appearance.

`docs/verification.json` contains the final browser report and API result summary. Running browser tests regenerates `test-results/browser-report.json`, desktop/mobile PNGs and a sample exported statement CSV. These generated local artifacts are ignored by Git. The original `design/exports/verification.json` remains an untouched record of prototype checks, separate from application testing.

## Practical limits

These are local simulation tests, not a penetration test, load test, full accessibility certification or production banking certification. No real payment network, production deployment, email delivery or external supply-chain demonstration was run. EUR, English and immediate internal transfers are supported. Transaction results are unpaginated and admin logs are limited to the newest 200 entries. See the root README for installation, all fictional credentials and configuration.
