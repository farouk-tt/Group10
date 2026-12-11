# Local verification — 11 December 2026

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
