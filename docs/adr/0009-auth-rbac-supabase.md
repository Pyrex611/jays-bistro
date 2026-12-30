# ADR-0009: Supabase Auth + roles and the team shopping list

- **Status:** Accepted (implemented 2026-12-30; provider keys/schema applied by the owner)
- **Date:** 2026-12-30
- **Related:** supersedes the single shared password in [ADR-0005](0005-s3-storage-and-password-lock.md) for team
  access (the password remains a Jay break-glass path); extends [ADR-0007](0007-vercel-blob-and-demo-mode.md) demo
  parity; [ADR-0008](0008-vision-bookkeeping.md) books.

## Context
The console had one shared password and no identity, so there was no way to separate kitchen staff, an accountant,
managers and Jay, or to attribute purchases. The owner asked for five account types (client, staff, accountant,
manager, Jay), Google OAuth via their Google Cloud + Supabase project, email notifications, and a shopping list where
staff request stock, managers are notified, and purchased items with a price feed the expenditures book.

## Decision
1. **Auth:** Supabase Auth with Google for team members and email one-time codes for clients. The browser uses
   `@supabase/supabase-js` (PKCE) lazy-loaded on sign-in/console routes and sends `Authorization: Bearer <token>`.
   The server verifies the token with Supabase, loads `profiles.role/active/can_purchase`, and enforces permissions
   with `requireRole` (`api/_lib/rbac.js`) using the shared matrix in `src/lib/rbac.js`. The existing owner password
   cookie is kept as Jay-only break-glass until Google sign-in is verified.
2. **Data:** new features live in Supabase Postgres (`profiles`, `shopping_items`, `notifications`, `book_entries`,
   `audit_log`) with RLS denying all browser access except reading one's own profile. Menu, orders and invoices stay
   in the current S3 storage behind `getStorage()` — no big-bang migration. Server access uses the service-role key
   through a tiny REST driver (`api/_lib/db.js`) with a memory driver for tests.
3. **Permissions are shared, redaction is server-side:** `src/lib/rbac.js` grants per role; staff get a redacted menu
   (no prices/settings) and orders (first name, items, no phone/payment reference/money); accountants get read-only
   money views + Books; managers edit menu/settings and approve/purchase shopping; Jay owns integrations/users.
4. **Shopping list:** any internal role requests; managers + Jay get in-app notifications and Brevo email; manager+
   and staff with `can_purchase` approve/order/purchase. A purchase price creates a draft `expense` entry in
   `book_entries`; missing prices go to the accountant's queue and can be priced later. Rules live in
   `src/lib/shopping.js` and `reconcileAccounts` remains the single balance authority.
5. **Demo parity:** the demo backend (`src/demo`) gets five demo roles, a seeded shopping list, notifications and
   draft book entries using the same shared rules.

## Alternatives considered
- Auth only (roles/shopping in S3 JSON): no realtime, weak relational queries, awkward concurrent updates.
- Full Postgres migration now: cleaner long-term but large risk and unrelated to the requested features.
- Another email vendor (Resend/Gmail SMTP): Resend needs a verified custom domain; Gmail SMTP has weak
  deliverability. Brevo works on the current `vercel.app` domain.
- Client-only role checks: rejected — every server handler verifies the role.

## Consequences
✅ Five roles enforced server-side with unit/API tests, demo parity and honest redaction.
✅ Shopping purchases feed the books without extra data entry.
⚠️ Two data planes (Postgres for new features, S3 JSON for menu/orders) until a later migration.
⚠️ Brevo email is best-effort and recorded on the notification (`emailStatus`), not retried.
⚠️ Client accounts (history/loyalty/favourites sync), team management UI, Realtime and the vision scan UI remain
   later phases.
