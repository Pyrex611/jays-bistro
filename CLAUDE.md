# CLAUDE.md — Agent instructions for Jay's Bistro

Read [INTENT.md](INTENT.md), [PLAN.md](PLAN.md) and [TASK.md](TASK.md) (the open work list, with decisions pending) before changing code. Work only on the current sprint's tasks unless told otherwise.

## Project snapshot
Mobile-first food-ordering storefront for Jay's Bistro (Makurdi, NG) at `jays-bistro.vercel.app`.
Customers pay with Paystack or send the order on WhatsApp (as an expiring invoice that becomes a receipt). The team runs the console at `/merchant` with roles (client, staff, accountant, manager, Jay) via Supabase Auth (Google + email OTP; owner password kept as Jay break-glass). Menu and orders live in an S3 bucket via Vercel Functions in `/api`; team accounts, shopping list, notifications and draft expenses live in Supabase Postgres (`api/_lib/db.js`). See docs/AUTH_RBAC.md.

## Stack
React 19 · Vite (`rolldown-vite` alias) · Tailwind CSS 3 · react-router-dom 7 · lucide-react · Vitest · Vercel Functions (`/api`, Node, ESM) · `@aws-sdk/client-s3` · `@supabase/supabase-js` (lazy auth client only). Server-side adapters: Supabase PostgREST (`api/_lib/db.js`) and Brevo (`api/_lib/email.js`). Dev-only tooling includes `sharp` for `npm run images:optimize`.
No TypeScript yet (JSX/JS, ESLint 9 flat config). Do not add a dependency without a reason recorded in the PR.

## Commands (Windows CMD or any shell)
```
npm install
npm run dev            # http://localhost:5173 (+ /api via dev/apiPlugin.js, files in .local-data/)
npm run lint
npm test               # vitest run
npm run build          # Vercel build (base "/")
npm run images:migrate # one-time: copy bundled photos to public/menu
npm run images:optimize # rebuild 800w + 400w JPEG variants in public/menu (sharp)
```
**Before declaring any task done:** `npm run lint && npm test && npm run build` must pass.

## Architecture rules
1. **Layers:** `lib/` = pure functions (no React, no I/O) · `demo/` = browser-local mock backend (mirrors the API; see docs/DEMO_MODE.md) · `services/` = network I/O (routes to real or demo by capability) · `hooks/` = React state · `components/` = presentation · `pages/` = composition · `data/` = static data · `config/` = constants.
2. **Menu data only through `useMenu()`.** Never import `data/menu.js` in components (it is only the seed/fallback; the live menu is `data/menu.json` in storage via `/api/menu`).
3. **Cart lines store `{ id, quantity }` only** (persisted in localStorage). Name/price/image are resolved from the menu at read time.
3a. **The server decides money.** Prices, availability, delivery fee, minimum order come from the live menu in `api/checkout.js`; the browser sends ids and quantities only. `lib/pricing.js` and `lib/menuDoc.js` are shared by both sides.
3b. **Paystack is the only authority on payment.** Settle only via `verifyTransaction` with status success, NGN and the exact kobo of that attempt (`invoices.settle`). Never trust the redirect or webhook payload.
3c. **Every protected handler starts with `requireRole(req, res, "<permission>")`** (`api/_lib/rbac.js`, permissions in `src/lib/rbac.js`); state-changing portal calls require `X-Requested-With: jb-portal`. Never trust the browser for roles; redact sensitive fields server-side (`redactMenuForRole`, `redactOrderForRole`). The owner password cookie is Jay-only break-glass.
3d. **Storage only through `getStorage()`** (S3/fs/memory). Nothing else touches S3. Production storage is Supabase Storage S3 (recommended) or AWS S3: `S3_ENDPOINT` + `S3_FORCE_PATH_STYLE` auto; `S3_BUCKET` is private data (`data/menu.json`, `config/`, `invoices/`, `receipts/`), `S3_PUBLIC_BUCKET` (optional) holds public `images/*`; Supabase S3 keys are full-access and server-only. Menu persists at key `data/menu.json`; console Settings → Backup exports/restores it for live migration.
3e. **Client accounts are optional; guest checkout must keep working.** Verified Supabase identity is attached by the server (`optionalUserId`) to invoices/receipts as `userId`; `/api/me?orders=1` returns only `userId`-matched receipts. Device-local favourites/loyalty are never auto-merged into an account; on sign-in the server favourites win (or device picks upload once if the account list is empty).
4. **Reducers are immutable.** Never mutate state objects (StrictMode double-invokes updaters).
5. **Never trust model output.** Chatbot actions go through `sanitizeActions` before touching the cart.
6. **Prices are integer naira.** Format with `formatPrice` only at the edge (UI, WhatsApp message).
7. **Brand tokens, not hex codes.** Four families only: `espresso-*` (dark canvas/controls), `oat-*` (paper/sand surfaces), `leaf-*` (logo green/actions), `ember-*` (logo orange/accents), plus warm `ink-*` text. Ember never carries white text. WhatsApp green `#25D366` only on WhatsApp buttons.
7a. **Espresso · Oat · Leaf · Ember.** Storefront canvas is espresso; cards/tiles use `.surface-oat*` (warm sand clouds) or `.surface-ember` (soft amber); console/auth use oat paper. Actions stay saturated `leaf-700`/`ember-500`; on espresso prices use `ember-400`, text `oat-50`/`espresso-200`. Text on oat is `leaf-900/950` or `ink-*` (≥ 4.5:1). Never use mint/sage/apricot tokens — they were removed. See docs/DESIGN_SYSTEM.md.
7b. **Demo parity.** Every integration (storage, payments, email, order status, auth roles, shopping list, books) has a real and a demo implementation chosen by `capabilities`/`runtime.js`. Business rules live in shared `lib/` code used by both (`rbac.js`, `shopping.js`, `books.js`); never fork a rule into `src/demo/`. Components must not branch on "demo" except to show honest labels. A new feature ships with its demo behaviour and a test in `demo.test.js`.
7c. **No wrong photos.** A dish without an accurate photo uses `menu/placeholder.svg` (renders the category icon tile). `menu.test.js` fails if two different dishes share a photo outside its allow-list.
8. **Analytics via `track()` only.** Do not call third-party trackers.
9. **Images:** every dish photo is presented full-bleed with `object-cover`; dish cards, modal and console preview tiles use 4:3. Use `FoodImage`; never a bare `<img>` for food. Legacy `imageStyle` values stay in stored docs but no longer change presentation.

## UI conventions
- Fonts are self-hosted in `public/fonts/` (latin variable woff2, preloaded + precached); never reintroduce Google Fonts links.
- Use the shared primitives in `src/components/ui/` (`Button`, `IconButton`, `Sheet`) and the motion tokens (`duration-fast/base/slow`, `ease-standard/emphasized`, `.press`) instead of hand-rolling pill/round-button/animation classes. 12 px is the minimum readable type size; uppercase eyebrow tracking stays ≤ 0.2em; display headings use `font-bold` with `font-extrabold` reserved for big numbers/totals.
- Mobile-first; verify at 320 px. Storefront column is `max-w-md` centred on larger screens; the console is `max-w-2xl`.
- Use `svh`, not `vh`/`dvh`, for viewport-relative heights (no layout shift when the mobile URL bar collapses).
- Inputs on mobile are ≥ 16 px font (prevents iOS zoom).
- Tap targets ≥ 44 px (inputs 48 px); every icon-only button has an `aria-label`.
- Overlays: `role="dialog"`, `aria-modal`, Esc to close, `useBodyScrollLock`, focus moved in on open.
- Respect `prefers-reduced-motion` (CSS does this globally; JS animations must check it too).
- Stretched-button pattern for clickable cards (button overlay), never a `<button>` wrapping headings.

## Security & privacy
- No secrets in the repo. `VITE_*` variables are **public** — only restricted keys there. `PAYSTACK_SECRET_KEY`, `S3_*`, `SESSION_SECRET`, `MERCHANT_BOOTSTRAP_PASSWORD` are server-only (no `VITE_` prefix). Use `S3_*` names, not `AWS_*` (reserved on Vercel).
- The bucket is private except `images/*`. Never log passwords, hashes, tokens or full customer details.
- Passwords: scrypt hash only. Cookie: HttpOnly, SameSite=Strict, Path=/api, signed. Invoice ids are the access token (80 random bits): never log them with customer data.
- Collect minimum PII; no PII in analytics events (Nigeria Data Protection Act 2023).

## Testing rules
- New `lib/` code → unit tests in `src/__tests__/`.
- New screens → at least a server-render smoke test (`renderToStaticMarkup`).
- New endpoints → API tests with the memory driver (`src/__tests__/apiHelpers.js`), including the unhappy paths (unauthenticated, tampered, expired, wrong amount).
- Bug fix → a failing test first.
- Data changes → `menu.test.js` and `menuDoc.test.js` must stay green (unique ids, valid categories/icons/images, hero/sub-hero reference active items).

## Git & docs
- Conventional commits. One concern per commit.
- **Auto commit + push (standing instruction):** every code delivery is verified (`npm run lint && npm test && npm run build`), committed with a Conventional Commit message and pushed to the current branch without asking. Stage specific files, review `git diff --cached` first; never stage `.env*` secrets, `dist/`, `.qoder/` or other untracked tooling data. Never force-push or rewrite published history without explicit approval.
- When behaviour changes: update INTENT (requirement status), PLAN (tick tasks, decision log), and ARCHITECTURE/DATA_MODEL if touched. Significant choices get an ADR in `docs/adr/`.
- Do not delete user content or assets without being asked. Legacy files are removed only in the dedicated cleanup commit (see `docs/SPRINT-1-RUNBOOK.md` §6).

## Accounts & team features (ADR-0009)
- Auth: Supabase Auth (Google + email OTP) verified server-side in `requireRole`; owner password cookie is Jay break-glass only. Roles + permissions live in `src/lib/rbac.js` and are shared with `src/demo`; server-level redaction via `redactMenuForRole`/`redactOrderForRole`.
- Postgres (`api/_lib/db.js`, schema in `supabase/schema.sql`): `profiles`, `shopping_items`, `notifications`, `book_entries`. Menu/orders/invoices stay in S3. New endpoints must fit within 12 Vercel functions (currently full): extend `api/me.js`, `api/merchant/menu.js` (PATCH sold-out) or `api/merchant/shopping.js` (GET includes `entries` for Books roles) instead of adding a file unless upgrading to Pro.
- Client account: `GET/PATCH /api/me` (profile + favourites + `?orders=1` history/loyalty). Checkout/invoice attach `userId` from the verified token. ProfileView/CheckoutForm/useFavorites consume optional auth (`useAuthOptional`) so storefront tests still render without AuthProvider.

## Sprint 3 additions to know
- Storefront menu is one continuous grid: never reintroduce per-category headings; the first card of each group carries `data-group-start` (scroll anchor) and the pill bar follows via `useScrollSpy`.
- Settings are normalised on publish (`normalizeSettings`): invalid hours close the day, an invalid WhatsApp number falls back to the default. Console components receive the raw draft, so they show the warning first.
- Demo credentials: setup password `jays-setup`; demo data keys start `jb:demo:`. In demo mode data is per browser.
- Photo workflow: `npm run photos:curate` then `npm run photos:apply` (docs/SPRINT-3-RUNBOOK.md §4); logic is in `scripts/lib/photoTools.mjs` and unit-tested.
- Hobby plan is non-commercial: do not take real payments on it (ADR-0007).

## Known gotchas
- `vercel.json` rewrites every non-file path (SPA routes like `/merchant`, `/pay/demo/:id`, `/404`) to `/` (`cleanUrls` is on, so never use `/index.html` as the destination). Files and `/api` functions take precedence. Dish photos live in `public/menu/` (stable URLs the console can reference); do not rename them.
- The 8 bundled photos reach `public/menu/` via `npm run images:migrate` (one time). Merchant uploads go to S3 `images/`.
- Production without S3 variables: storefront works from the bundled menu; `/merchant`, invoices and orders do not.
- Mock payments only run when there is no Paystack key AND the deployment is not production.
- The Gemini key is still browser-exposed (ADR-0003, go-live backlog T3.16).
- Storage: see `docs/SETUP.md` §1 and `docs/AWS_SETUP.md`; menu backup/restore lives in `src/lib/menuBackup.js` + `components/merchant/settings/BackupSettings.jsx` (`data/menu.json` must survive production/storage migration).
- OAuth: Supabase Google sign-in uses a centred popup (`services/supabaseAuth.js` + `/auth/callback` postMessage); `redirectTo` must be `<origin>/auth/callback` and allowed in Supabase Redirect URLs. PDF receipts use lazy `html2canvas` + `jspdf` in `lib/receiptPdf.js` capturing the live receipt DOM. OPay is Paystack's Bank channel (`channels:["bank"]` when checkout `method==="opay"`); no manual OPay account settings remain.
- Accounts/roles: Supabase env vars are optional — with none set the app runs demo roles (or owner password in live storage dev). New Postgres-backed endpoints (`/api/merchant/shopping`, `/notifications`) return 503 `db_not_configured` until Supabase is set up (`docs/AUTH_RBAC.md`). Notifications poll every 30 s; Brevo email is best-effort and recorded as `emailStatus`.
- On a Vercel **Preview** deployment `storageConfigured()` is true (only *production* without storage is demo): set `DEMO_MODE=1` there to demo.
