# NexaBank application design

Fontys Semester 2 Cybersecurity · Group10 · Poisoned Package. Design and wireframing only, prepared on `rokas/frontend` on 3 December 2026. All generated project files live inside `design/`. No commits, pushes, merges or deployment were performed.

## Open the designs

Open [prototype/index.html](prototype/index.html) directly in a modern browser. No installation, server or internet connection is needed. The default screen is Login; **Explore the customer dashboard** opens the workspace without entering any information.

Open [wireframes/index.html](wireframes/index.html) for the corresponding low-fidelity version. Both use the same local renderer, so navigation and component layouts stay in sync.

| Screen | URL fragment | Main design content |
| --- | --- | --- |
| Login | `#login` | Email/password entry, registration link, direct preview entry |
| Registration | `#registration` | Name, email, password confirmation, demo acknowledgement |
| Customer dashboard | `#dashboard` | Three financial summaries, six-month illustrative trend, recent transactions |
| Accounts and balances | `#accounts` | Everyday and savings accounts, account details, balance allocation |
| Transaction history | `#transactions` | Transaction table, direction tabs, category/status filters, search and empty state |
| Money transfers | `#transfers` | Account selection, recipient details, amount, description, review and demo confirmation |
| Profile and settings | `#profile` | Fictional name, address, email, phone, preferences and display controls |
| Administration | `#admin` | Summary counts, five synthetic customer records, search/filter, read-only record dialogs |

## Reference and design decisions

The supplied [dashboard-reference.png](reference/dashboard-reference.png) is the primary visual source. The prototype preserves its white sidebar, off-white workspace, pale sage selection state, compact summary cards, shallow area chart and lightly divided transaction table. Its composition is extended to the other screens rather than replaced with a different dashboard template.

- Desktop baseline: **1440 × 900**, with a 264 px sidebar, 88 px topbar and 38 px content margins. All eight desktop screens fit the baseline without vertical cropping.
- Typography: `Inter, Segoe UI, Arial, sans-serif`, using installed system fonts only. Segoe UI was used by the local render environment; no remote font requests occur. Page titles are 30 px, section titles 17 px, body text 14 px and supporting labels 11–12 px.
- Spacing follows an approximately 8 px rhythm, with 22–24 px section spacing. Cards use thin borders, subtle shadows and restrained 10 px corners. Icons are reusable local inline SVG paths with consistent stroke weights.
- Financial figures use tabular numerals and explicit EUR amounts. Status labels include words as well as a visual marker. The chart is an illustrative trend, not a reconstruction of a transaction ledger or an exact set of month-end balances.
- Low-fidelity views deliberately use grayscale, square corners, flat borders and placeholder primary figures. They retain labels, navigation and form structure so information hierarchy can be reviewed. Detailed fixture data remains in some secondary fields for context.
- Login and registration use a quiet split layout with the same brand, palette and financial graph treatment. They collapse into a single column on small screens.

| Token | Value | Use |
| --- | --- | --- |
| `--ink` | `#283029` | Primary text and brand |
| `--accent` | `#596e46` | Buttons, links and active labels |
| `--sage` | `#84976c` | Graphs, markers and toggles |
| `--pale` | `#eef2e7` | Selection and supporting backgrounds |
| `--canvas` | `#f7f8f5` | Workspace |
| `--line` | `#e4e7e1` | Borders and dividers |

## Navigation and local interactions

Login and registration link to one another and lead into the customer preview. The sidebar links Overview, Accounts, Transactions, Transfers, Customers and Settings. The exit icon returns to Login. The NexaBank brand also opens Overview. The Customers link is deliberately visible for design review; it is **not an authorization mechanism**.

The transaction view filters a small, fixed fixture by search, direction, category and status. Customer search and status filtering work locally. Record links open synthetic customer details. Recipient shortcuts fill the transfer form; Review validates a fictional `DEMO-` reference and a positive amount within the selected illustrative balance, then opens a review dialog. Confirmation displays a demo result without changing balances. Profile saving shows a temporary notification. Toggles change their accessible `aria-checked` state for the current screen visit. Help, notifications, password reset and export actions explain the intended future behavior.

No form sends a request. No password, customer record, preference or transfer is persisted. Hash navigation recreates the screen and discards edits. Login does not authenticate and registration does not create an account. Display-language and currency controls are visual proposals; they do not localize the application. Browser field validation is only prototype feedback.

## Reusable components

[prototype/app.js](prototype/app.js) contains the screen renderer and shared component functions: `shell`, `brand`, `icon`, `stat`, `chart`, `field`, `select`, `transactionTable`, `customerTable`, `status`, `modal` and `toast`. Data fixtures are local arrays named `transactions`, `recipients` and `customers`. User-supplied values in dialogs are inserted as text, not executable markup.

[prototype/styles.css](prototype/styles.css) owns the design tokens, shared shell, cards, tables, forms, dialogs and responsive rules. The wireframe entry point loads these same files with the `wireframe` body class; it has no separate copy of the interface implementation.

At 1100 px the sidebar and gutters contract; below 800 px the sidebar becomes an icon rail and split content stacks; below 580 px summary cards and forms adapt to a single content column. Tables keep readable columns and scroll **inside** their containers. Labels, keyboard focus outlines, semantic table headings, button names, switch roles and native dialog behavior support keyboard and assistive-technology review. A formal accessibility audit remains future work.

## Exports and presentation

| Location | Deliverable |
| --- | --- |
| `exports/prototype/` | Eight high-fidelity PNGs at **2880 × 1800** and eight editable SVGs at 1440 × 900 |
| `exports/wireframes/` | Eight low-fidelity PNGs at **2880 × 1800** and eight editable SVGs at 1440 × 900 |
| `exports/responsive/` | Five narrow-screen PNG samples at 390 × 844 CSS pixels / 2× raster resolution |
| `exports/*-overview.html` and `.png` | Contact sheets covering all eight screens in each fidelity |
| `exports/Group10-Application-Wireframes.pdf` | **21-slide, 16:9** Canva-importable presentation |
| `exports/presentation/index.html` | Editable HTML presentation source, with local linked screen images |
| `exports/presentation/slide-01.png` … `slide-21.png` | Individual presentation slides at **3200 × 1800** |
| `exports/verification.json` | Desktop geometry and local interaction/responsive check results |
| `exports/build.mjs` | Dependency-free export/review utility for Node.js and installed Brave/Chromium |

SVGs contain native text, rectangles and SVG paths rather than a flattened screenshot or HTML `foreignObject`. They can be edited in a vector editor. Browser-specific shadows and select arrows may differ; use the PNGs as the visual source of truth. Text requires an available font with compatible metrics.

The presentation includes a cover, the supplied reference and inspiration, palette and typography, navigation diagram, all eight low-fidelity screens, all eight high-fidelity screens and design justification. Text and diagram source are editable in HTML; the PDF retains presentation text as text but uses raster images for screen evidence. Screen components are separately editable in SVG. Canva's import conversion may alter fonts or grouping.

### Canva handoff

The existing Brave Canva presentation was located and inspected. Browser DOM access was unavailable. Native controls reached Canva's **File → Upload files** flow, but Computer Use then stopped because it could not verify the current browser URL reliably enough to enforce policy. **The deck was not imported or populated in Canva.** No sharing or publication was performed.

For manual import:

1. In Canva, import `exports/Group10-Application-Wireframes.pdf` as a new presentation, or use the existing presentation's upload/import flow if available.
2. Set the title to **Group10 – Application Wireframes** and confirm 21 pages at a 16:9 aspect ratio.
3. Check text conversion and grouping. Use `exports/presentation/slide-01.png` through `slide-21.png` as full-slide image fallbacks if import conversion changes the layout.
4. For editable screen details, open the corresponding SVG in a vector editor or import it where Canva supports SVG editing. The HTML/CSS remains the authoritative editable prototype.

### Rebuild exports

From the repository root, with Node.js 22+ and Brave installed:

```powershell
node design/exports/build.mjs
```

The utility launches its own headless browser profile under `design/exports/`; it does not attach to the user's Brave profile. Set `NEXABANK_BROWSER` to a Chromium-compatible executable if needed. It reads local files and uses a loopback DevTools connection solely to render, inspect and export. This is a build utility, not an application backend. A restricted environment may require approval for the headless renderer. Temporary `.browser-profile*` directories are build caches and should not be committed.

## Verification

The generated browser screenshots were visually reviewed using the two contact sheets, selected full screens, narrow-layout samples and presentation slides. Layout was tightened after initial rendering to avoid desktop clipping. All **16 desktop views** fit 1440 × 900. The recorded **14 checks** cover dashboard navigation, transaction search and empty state, transfer review and simulated confirmation, admin filtering, and all eight routes at a 390 px viewport. These checks do not establish financial correctness, security or production readiness. See `exports/verification.json` for the recorded evidence.

## Future Node.js integration — not implemented

Keep the current visual components and replace local fixtures with a separate data layer only during the approved implementation phase. Potential resources are customers, accounts, transactions, transfers and preferences; account/customer IDs should be stable references rather than display names. Model money as integer minor units with an explicit currency and derive totals from the ledger rather than parsing formatted display strings.

Future route groups could map to `/login`, `/register`, `/app/overview`, `/app/accounts`, `/app/transactions`, `/app/transfers`, `/app/settings` and `/admin/customers`. Server-side sessions and authorization must determine access, including customer ownership and administrator roles. Add request validation, safe database access, transfer integrity, error/loading states and appropriate audit records when backend work is authorized. The current visible Customers link and demo sign-in must never be treated as implemented access controls.

Use a seeded synthetic database confined to the isolated educational lab. Existing `.test` email addresses, `DEMO-` account references, placeholder postal codes, phone numbers and street names are explicitly fictional. Do not substitute real customer data or connect real payment services. No backend, actual authentication, payments, intentionally vulnerable behavior or publicly hosted application is part of this deliverable.
