# Accounts, roles and team workflows

Supabase Auth (Google + email one-time codes) identifies people; roles live in `profiles` and are enforced on the
server in every `/api` handler (`requireRole`). The browser never decides permissions. Decision record:
[ADR-0009](adr/0009-auth-rbac-supabase.md). Domain rules: `src/lib/rbac.js`, `src/lib/shopping.js`.

## Roles

| Area | Client | Staff | Supervisor | Accountant | Manager | Jay (superadmin) |
|---|---|---|---|---|---|---|
| Sign-in | Google or email code | Google (email linked by supervisor) | Google (email linked by supervisor) | Google (invite) | Google (invite) | Google (+ owner password break-glass) |
| Console tabs | — | Menu (sold-out), Orders, Shopping, Profile | Menu (sold-out), Orders, Shopping, Team, Profile | Menu (prices, read-only), Orders (read-only), Shopping, Books, Profile | Overview, Menu, Home, Orders, Shopping, Books, Team, Profile, Settings (no Go-live/Security integrations) | Everything |
| Orders | — | Kitchen queue; first name, items, no phone/prices/payment ref | Kitchen queue (same as staff) | Full totals, no status changes | Full + analytics + status workflow | Full |
| Menu | — | Sold-out toggle only (`PATCH /api/merchant/menu`) | Read with prices | Edit + publish | Edit + publish |
| Shopping | — | Request, cancel own, see list | Request, cancel own, see list | Request, see list, **fill missing prices** | Approve, prioritise, order, purchase, cancel | Same as manager |
| Books | — | — | View + post expenses | View drafts + priced purchases | View + post |
| Settings | — | — | — | Everything except Go-live/Security integrations | Everything |
| Staff / Team | — | Own profile + feedback QR | Create/close staff accounts, salaries, duties, deployment (OLD SCHOOL / TIGER BAR), fines, feedback inbox | — | Same as supervisor | All roles + integrations |

Purchasing (`order`, `purchase`) is allowed for **manager and above**, plus any internal staff member whose profile
has `can_purchase = true` (Jay grants it). Client accounts have no console access; guest checkout still works.

## Client accounts

Guest checkout is unchanged. Signing in (Google or email code) unlocks, through `GET/PATCH /api/me`:

- **Profile** — display name, phone, delivery address and synced favourites (`profiles.phone/address/"favoriteIds"`).
  Checkout prefers these details over device storage; saving on Profile updates both.
- **Favourites sync** — server list wins on sign-in; a first sign-in with an empty account list uploads the device
  picks (`favoritesOnSignIn` in `src/lib/favorites.js`). Toggles save locally and push to the account.
- **Order history + receipts** — paid receipts store `userId` (captured at checkout/pay from the verified Supabase
  token). `GET /api/me?orders=1` lists only the caller's own receipts (last 24 months) with a safe view (no customer
  phone/reference); each row links to `/invoice/:id` and can add the same dishes back to the tray.
- **Loyalty** — spend is summed from the account's paid receipts (live/demo/mock count, Paystack test-key receipts
  do not), feeding the existing 1–10 tier ladder (`tiers.js`). Orders made before signing in stay device-local and
  are **not** merged into the account (anti-fraud rule from the brainstorm).

Demo parity: the demo `client` role has the same account flow stored in `jb:demo:profiles`; orders paid while signed
in carry the demo user id; guests' orders stay unattached.

## Staff accounts, fines, deployments & feedback

- **Roster** (`staff_members`): name, email, phone, picture, role (`staff` / `supervisor`), monthly salary, duties,
  outstation (`OLD SCHOOL`, `TIGER BAR`) and supervisor link. Creating a staff account with an email that already has a
  `profiles` row links and promotes it; closing an account sets both the roster row and linked profile inactive.
  `POST /api/me?team=1` actions: `create`, `update`, `close`, `reopen`, `fine`, `review`, `self_photo`.
- **Supervisor+** (`supervisor`, `manager`, `jay`) manage the roster and read customer feedback (`users.manageStaff`,
  `feedback.view`); staff only see their own row (`GET /api/me?staff=1`).
- **Fines** (`staff_fines`): amount, reason, date; deducted from salary. Net pay = salary − all recorded fines (floored
  at 0). Staff see their own payroll summary and fines on the **Profile** tab.
- **Profile QR**: each staff profile renders a QR for `/feedback?staff=<id>`. Customers scan, choose Rating or
  Complaint, stars/message and optional contact; `POST /api/checkout { action: "staff_feedback" }` saves it
  (`staff_feedback`) and notifies that staff member's supervisor (in-app + best-effort Brevo email), falling back to
  all supervisors, then managers + Jay. Public staff lookup exposes only name, photo, role and outstation.
- **Demo parity**: six demo accounts (supervisor added), seeded roster/fines/feedback in `jb:demo:*`.

## Shopping list → expenditures

1. Any internal role adds a request (`POST /api/merchant/shopping`): name, quantity, unit, note, priority.
2. Server creates in-app notifications for active managers + Jay and emails them with Brevo (best-effort; the outcome
   is stored on each notification as `emailStatus`: `sent` / `skipped` / `failed`).
3. A manager approves and may mark it urgent; a purchaser marks it **ordered**, then **purchased** and may enter the
   total price paid and the account (`cash`, `transfer`, `pos`, `opay`).
4. With a price → a draft `book_entries` expense is created immediately (`source: "shopping"`, `status: "draft"`).
   Without a price → the item appears in the accountant's **needs a price** queue (Books tab) and accountants are
   notified. `PATCH { action: "price" }` adds the missing expense later.
5. Draft entries are reconciled with `reconcileAccounts` from `src/lib/books.js` (the vision/bookkeeping groundwork).

Demo parity: when no backend is connected the browser uses `src/demo` (roles switcher, seeded list, same shared
rules). Live data lives in Supabase Postgres; menu/orders stay in the existing S3 storage for now.

## Setup (one time)

Full step-by-step instructions (Supabase project + schema + keys + redirect URLs, Google Cloud OAuth consent screen
and client ID for the popup flow, Brevo sender/API key, Paystack keys + webhook + Bank/OPay preference, Vercel env
vars, seeding Jay, verification checklist and troubleshooting) live in **[SETUP.md](SETUP.md)**.

Quick checklist:
1. Supabase project → run [`supabase/schema.sql`](../supabase/schema.sql) → copy Project URL + `anon` + `service_role`.
2. Enable Google + Email providers in Supabase; paste Google Cloud OAuth client ID/secret; add `/auth/callback`
   (site + localhost + previews) to Supabase Redirect URLs.
3. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `BREVO_API_KEY`,
   `BREVO_FROM_EMAIL`, `PAYSTACK_SECRET_KEY` (Vercel + `.env.local`).
4. First Google sign-in → promote yourself with `update public.profiles set role = 'jay' where email = '…';`.

## Security notes

- Every protected handler starts with `requireRole(req, res, "<permission>")`; existing handlers
  (`/api/merchant/menu|orders|image`) now use permissions instead of the single password. State-changing calls still
  require `X-Requested-With: jb-portal`.
- Staff and accountant responses are **redacted server-side**: menu prices/settings hidden from staff; orders have no
  phone, reference or money fields (`src/lib/rbac.js`).
- RLS is enabled on all new tables with no browser policies (only own-profile read); the anon key cannot read them.
- Break-glass: the owner password cookie (`/api/merchant/auth`) still grants Jay so the owner can never be locked out
  before Google sign-in is verified. Remove it once Google sign-in is confirmed working.
- Images and scanned paperwork are not sent to any provider by this phase.
- OAuth uses a popup (`/auth/callback` postMessage); secrets stay server-side. Break-glass password remains Jay-only.

## Not built yet (next phases)

- Team user management UI (invites, role changes, deactivation, `can_purchase` grants, audit log).
- Vision scan endpoint + review screen for paper ledgers (`docs/BOOKKEEPING.md`), posting drafts to the journal,
  monthly reconciliation UI.
- Order-status updates on the customer's order history (currently links to the receipt; tracking comes with the
  order-status integration).
- Supabase Realtime for instant notifications (currently 30 s polling + action refresh); email digests for
  non-urgent requests.
