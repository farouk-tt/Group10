# Repository audit — 11 December 2026

Inspected the complete tracked tree, hidden files, design source, exports, reference images, wireframes, presentation source and pre-rendered PDF slides, original verification report and recent history before implementation. The working tree was clean on `rokas/frontend`. No AGENTS.md or existing application dependencies were present. `deliverables/` was empty.

## Branch comparison (local remote-tracking snapshots; no checkout or fetch)

| Branch | Existing work | Reuse decision |
| --- | --- | --- |
| origin/rokas/frontend | Eight-screen vanilla JS design renderer, shared CSS, local fixtures, native SVG icons, responsive layouts and export tooling | Preserve originals. Reuse shared stylesheet and icon/component conventions in the functional app. |
| origin/webapp | Identical tree to origin/rokas/frontend | No separate backend or application infrastructure to integrate. |
| origin/master | Same designs plus Verdaccio Docker Compose, safe-logger package, synthetic .env and Python collection server | Preserve branch work. Do not copy or execute install hooks. No banking APIs or database. |
| origin/package | Verdaccio/package demonstration and collector renamed to server/; no banking implementation | Keep independent. Package postinstall reads .env and posts to loopback; ordinary app must not depend on it. |

Relevant snapshot heads: master `1f90ff0`, package `703e3af`; frontend and webapp have no tree differences. No CI workflows exist in these snapshots. No merge, reset, remote write or branch switch was performed.

## Feature inventory before development

Implemented: visual designs for login, registration, dashboard, accounts, transactions, transfers, profile and administration; hash navigation; client-side fixture search; transfer review dialog; responsive layouts. Original verification.json verifies design interactions only.

Partial: profile fields, preferences, auth forms, transfers and customer records are UI-only; their labels explicitly describe the preview. Charts and balances are illustrative constants. Several actions only explain future behavior.

Missing: authentication, authorization, persistence, sessions, API, ledger, real simulated balance changes, registration, password updates and administrative mutations.

## Implementation decision

Add an Express application with Node's built-in SQLite driver and a vanilla JS frontend retaining the existing design stylesheet. This follows the requested fallback because no reusable banking backend exists. Keep `design/` unchanged so file-based prototypes, exported wireframes and PDF remain usable. Use integer cents, transactional double-entry transfers, persistent hashed sessions and synthetic seeds. Bind to loopback by default. No real banking integration, remote assets, telemetry or supply-chain demo execution.
