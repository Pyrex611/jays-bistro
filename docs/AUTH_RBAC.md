# Accounts, roles and team workflows

Supabase Auth (Google + email one-time codes) identifies people; roles live in `profiles` and are enforced on the
server in every `/api` handler (`requireRole`). The browser never decides permissions. Decision record:
[ADR-0009](adr/0009-auth-rbac-supabase.md). Domain rules: `src/lib/rbac.js`, `src/lib/shopping.js`.

## Roles

| Area | Client | Staff | Accountant | Manager | Jay (superadmin) |
|---|---|---|---|---|---|
| Sign-in | Google or email code | Google (invite) | Google (invite) | Google (invite) | Google (+ owner password break-glass) |
| Console tabs | — | Menu (sold-out), Orders, Shopping | Menu (prices, read-only), Orders (read-only), Shopping, Books | Overview, Menu, Home, Orders, Shopping, Books, Settings (no Go-live/Security integrations) | Everything |
| Orders | — | Kitchen queue; first name, items, no phone/prices/payment ref | Full totals, no status changes | Full + analytics + status workflow | Full |
| Menu | — | Sold-out toggle only (`PATCH /api/merchant/menu`) | Read with prices | Edit + publish | Edit + publish |
| Shopping | — | Request, cancel own, see list | Request, see list, **fill missing prices** | Approve, prioritise, order, purchase, cancel | Same as manager |
| Books | — | — | View + post expenses | View drafts + priced purchases | View + post |
| Settings | — | — | — | Everything except Go-live/Security integrations | Everything |
| Users | — | — | — | Manage staff (next phase) | All roles |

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

1. **Supabase project** → copy Project URL and the `anon` + `service_role` keys.
2. **SQL Editor** → run [`supabase/schema.sql`](../supabase/schema.sql).
3. **Authentication → Providers → Google**: enable it and paste the Google Cloud OAuth client id/secret. Authorized
   redirect URI to add in Google Cloud:
   `https://<project-ref>.supabase.co/auth/v1/callback`.
   Add your site URL (`https://jays-bistro.vercel.app`, and `http://localhost:5173` for local dev) under
   Authentication → URL Configuration.
4. **Environment variables** (Vercel + `.env.local`):

   | Variable | Where | Purpose |
   |---|---|---|
   | `VITE_SUPABASE_URL` | public (browser) | Supabase project URL |
   | `VITE_SUPABASE_ANON_KEY` | public (browser) | Auth (PKCE) only; RLS protects tables |
   | `SUPABASE_SERVICE_ROLE_KEY` | **server only** | `/api` reads/writes `profiles`, `shopping_items`, `notifications`, `book_entries` |
   | `BREVO_API_KEY` | **server only** | Transactional email (`https://api.brevo.com/v3/smtp/email`) |
   | `BREVO_FROM_EMAIL` | server | Verified Brevo sender address |
   | `BREVO_FROM_NAME` | server (optional) | Sender name, defaults to "Jay's Bistro" |

5. **First sign-in**: sign in with Google once, then in SQL Editor:
   `update public.profiles set role = 'jay' where email = 'you@example.com';`
   Promote staff/accountants/managers the same way; grant `can_purchase = true` to a trusted storekeeper; set
   `active = false` to revoke access immediately (tokens are rejected on the next request).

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

## Not built yet (next phases)

- Team user management UI (invites, role changes, deactivation, `can_purchase` grants, audit log).
- Vision scan endpoint + review screen for paper ledgers (`docs/BOOKKEEPING.md`), posting drafts to the journal,
  monthly reconciliation UI.
- Order-status updates on the customer's order history (currently links to the receipt; tracking comes with the
  order-status integration).
- Supabase Realtime for instant notifications (currently 30 s polling + action refresh); email digests for
  non-urgent requests.
