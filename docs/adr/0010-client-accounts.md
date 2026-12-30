# ADR-0010: Client accounts with synced favourites, order history and server loyalty

- **Status:** Accepted (implemented 2026-12-30)
- **Date:** 2026-12-30
- **Related:** [ADR-0009](0009-auth-rbac-supabase.md) (auth/roles), [ADR-0006](0006-paystack-invoices-receipts.md) (receipts), [ADR-0007](0007-vercel-blob-and-demo-mode.md) (demo parity)

## Context
The storefront already remembers details, favourites and loyalty spend on the customer's device. With Supabase Auth
(Google + email codes) now in place, signed-in customers should keep those across devices, see their paid receipts,
reorder and have loyalty computed server-side — without breaking guest checkout.

## Decision
1. **Optional identity everywhere.** Guest checkout stays the default path. When a verified Supabase token is present,
   `checkout` and invoice payment attach `userId` to the invoice record; `buildReceipt` carries it into the receipt in
   S3. Guests store `userId: null`.
2. **One account endpoint (`/api/me`).** Extends the existing function (Vercel Hobby 12-function limit):
   - `GET` → actor + `profile` (`fullName`, `phone`, `address`, `favoriteIds`) from `profiles`.
   - `GET ?orders=1` → the caller's own receipts for the last 24 months, shaped without customer phone/payment
     reference, plus loyalty `spend` (live/demo/mock count; Paystack test-key receipts excluded — same rule as device
     loyalty).
   - `PATCH` → validated updates to name/phone/address/favourites (`src/lib/account.js`); Supabase accounts only,
     CSRF header required.
3. **Synced favourites rule.** Server list wins on sign-in; if the account list is empty, the device picks are
   uploaded once (`favoritesOnSignIn`). Toggles save locally and push in the background.
4. **Loyalty is server-side only for signed-in customers.** Device-local spend remains "unclaimed" and is never
   auto-merged (avoids claiming anonymous device spend on another account). Guests keep the existing device ladder.
5. **Checkout prefill.** `CheckoutForm` prefers synced profile fields over device storage; `ProfileView` saves to both.
6. **Demo parity.** Demo roles store profile/favourites in `jb:demo:profiles`; orders paid while signed in carry the
   demo user id and appear in that role's history.

## Alternatives considered
- Separate `/api/account/*` endpoints: rejected for now (function limit); split once on Pro if it grows.
- Phone/email matching of historical receipts: rejected — unverified matching can leak someone else's orders.
- Moving orders to Postgres now: out of scope; receipts stay in S3 with `userId` filtering.

## Consequences
✅ Signed-in customers get profile, favourites, order history + receipts, reorder and loyalty across devices.
✅ Guest checkout and device-local behaviour are unchanged; existing storefront tests render without AuthProvider.
⚠️ History only includes orders placed/paid while signed in (legacy guest receipts are not backfilled).
⚠️ Listing receipts scans up to 24 monthly prefixes per request; revisit with an index/Postgres orders when volume
   grows.
