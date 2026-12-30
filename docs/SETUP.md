# Setup guide — Supabase, Google OAuth, Brevo, Paystack (OPay), storage & Vercel

Everything needed to take Jay's Bistro from demo mode to fully connected. Do the steps in order; each one is
independent except the Google OAuth step, which needs the Supabase project from step 2.

Environment variables live in `.env.local` locally (copy `.env.example`) and in **Vercel → Project → Settings →
Environment Variables** for Preview + Production. Never commit `.env*` files.

---

## 1. Paystack (card, bank transfer, USSD, Pay with OPay)

1. Create or open your **Paystack** account (Nigeria). Complete business/account activation before taking live money.
2. **API keys:** Paystack Dashboard → Settings → API Keys & Webhooks.
   - Local/staging: copy the **Test Secret Key** (`sk_test_…`) into `PAYSTACK_SECRET_KEY`.
   - Production: copy the **Live Secret Key** (`sk_live_…`) once approved.
   - Never expose it in a `VITE_` variable; it is read only by `/api`.
3. **Webhook:** same page → Webhook URL:
   `https://jays-bistro.vercel.app/api/paystack/webhook`
   (use your preview/deployment URL while testing). The handler verifies every event with Paystack's Verify API,
   so a forged payload cannot settle an order. It is what confirms payments if the customer closes the tab.
4. **Enable Pay with OPay:** Paystack Dashboard → **Settings → Preferences → Bank checkbox → Save**. Paystack's
   “Pay with OPay” is delivered inside the **Bank** channel of Paystack Checkout — there is no separate OPay API key
   or channel parameter. With Bank enabled, customers can choose *OPay Digital Services Limited (OPay)* under Bank:
   Paystack redirects them to the OPay app (or OPay web) with the amount and merchant details prefilled, they
   authenticate with an OPay verification code, and Paystack returns them to the receipt.
5. **What the app does:** the round **OPay** button in the tray (between WhatsApp and Checkout) opens the checkout
   details step labelled *Pay with OPay*; on submit `/api/checkout` initializes a Paystack transaction with
   `channels: ["bank"]` and `metadata.method: "opay"`. Paystack's checkout shows the Bank/OPay option, then redirects to
   OPay. Settlement and verification use the existing `verifyTransaction` + webhook flow — the receipt may show the
   channel as **Bank**.
6. **Test it:** with `sk_test_…`, run a test payment from the tray (Checkout and OPay) using Paystack test cards/bank
   details. Receipts are stamped **TEST** and excluded from sales KPIs. In demo mode (no key), the built-in demo
   payment page stands in for Paystack.
7. **Optional — bank transfers:** the default checkout already offers card, bank transfer and USSD. If you want to
   restrict channels later, pass `channels` in `api/_lib/paystack.js` (see Paystack docs).

> Fees: Paystack's local transaction fee applies; the app's optional service-fee line (Settings → Fees) is separate —
> check it against your Paystack plan.

---

## 2. Supabase (accounts, roles, shopping list, notifications, books)

1. Create a project at **supabase.com** (choose the region closest to Nigeria, e.g. `eu-west-1` or `eu-central-1`).
2. **Database schema:** Supabase Dashboard → **SQL Editor** → New query → paste the whole of
   [`supabase/schema.sql`](../supabase/schema.sql) → **Run**. It is safe to re-run and creates/updates:
   `profiles` (with `phone`, `address`, `"favoriteIds"`, `role`, `active`, `can_purchase`), `shopping_items`,
   `notifications`, `book_entries`, `audit_log`, the new-user trigger and RLS policies.
3. **Keys:** Dashboard → **Project Settings → API**:
   | Env variable | Where | Value |
   |---|---|---|
   | `VITE_SUPABASE_URL` | public (browser) | Project URL, e.g. `https://abcdefgh.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | public (browser) | `anon` public key (auth only; RLS protects tables) |
   | `SUPABASE_SERVICE_ROLE_KEY` | **server only** | `service_role` secret key — `/api` uses it for profiles, shopping, notifications, books |

   The service-role key bypasses RLS: keep it server-side and rotate it if it ever leaks.
4. **URL configuration:** Dashboard → **Authentication → URL Configuration**:
   - **Site URL:** `https://jays-bistro.vercel.app` (or your domain).
   - **Redirect URLs** (add each, wildcards supported):
     - `https://jays-bistro.vercel.app/auth/callback`
     - `http://localhost:5173/auth/callback`
     - `https://*-<your-vercel-team>.vercel.app/auth/callback` for previews (or your preview domain).
   `auth/callback` is the popup callback: after Google sign-in the popup lands there, exchanges the PKCE code,
   posts a message to the opening window and closes.
5. **Email OTP (clients):** Authentication → Providers → Email: enable **Email** (magic link / OTP is enabled by
   default). Optionally edit the email template to mention Jay's Bistro. No SMTP setup is required for testing;
   Supabase's built-in email has low rate limits — add custom SMTP (e.g. Brevo) under Authentication → Settings →
   SMTP if many customers sign in.
6. **Google provider:** complete step 3 below, then Authentication → Providers → Google → enable and paste the
   Client ID/Secret, then **Save**.

---

## 3. Google Cloud OAuth (for “Continue with Google” popup)

1. Go to **console.cloud.google.com** → create/select a project (e.g. “Jay's Bistro”).
2. **OAuth consent screen** (APIs & Services → OAuth consent screen):
   - User type: **External**; app name `Jay's Bistro`; support email; developer contact email.
   - Scopes: `openid`, `email`, `profile` (non-sensitive).
   - While in **Testing**, add each team member's Gmail under **Test users** (up to 100), or click
     **Publish app** for public customer sign-ins. (Publishing with only these scopes does not require verification.)
3. **Credentials:** APIs & Services → Credentials → **Create credentials → OAuth client ID** → **Web application**.
   Name it “Jay's Bistro web”.
   - **Authorized JavaScript origins** (optional for redirect flow, add anyway):
     - `https://jays-bistro.vercel.app`
     - `http://localhost:5173`
   - **Authorized redirect URIs** (required — this is the Supabase callback, NOT the app URL):
     - `https://<your-project-ref>.supabase.co/auth/v1/callback`
   - Create, then copy the **Client ID** and **Client secret**.
4. Paste both into Supabase → **Authentication → Providers → Google** → toggle Enabled → Save.
5. **How sign-in works in the app:** `/login` or `/merchant` → **Continue with Google** opens a centred popup
   (`window.open` synchronously inside the click so popup blockers allow it) to Google → Google redirects to
   Supabase → Supabase redirects to `https://<your-site>/auth/callback?...code=...` → that page exchanges the PKCE
   code (shared browser localStorage), posts `{type:"jb-oauth", ok:true}` to the opener, and closes; the opener
   refreshes `/api/me` and routes team members to `/merchant`. If popups are blocked, it falls back to a full-page
   redirect automatically. No client secret ever reaches the browser.

---

## 4. Brevo (manager shopping-list emails)

1. Create a **Brevo** account (free tier ~300 emails/day, works with a `vercel.app` sender).
2. **API key:** Brevo → Transactional → **SMTP & API → API keys** → create a key → set `BREVO_API_KEY` (server only).
3. **Sender:** Senders, Domains & Dedicated IPs → **Senders** → add and verify the from-address you want to send from
   (e.g. `alerts@yourdomain` or a verified mailbox). Set `BREVO_FROM_EMAIL` to that verified address and optionally
   `BREVO_FROM_NAME=Jay's Bistro`.
4. The server sends one email to active **manager** and **Jay** profiles when a shopping request is created
   (`api/_lib/notify.js` + `api/_lib/email.js`). Failures never block the request; the outcome is stored on each
   notification as `emailStatus` (`sent` / `skipped` / `failed`).

---

## 5. Storage, AI concierge, env checklist

| Variable | Required | Notes |
|---|---|---|
| `SESSION_SECRET` | yes (live) | 32+ random chars for the Jay break-glass cookie. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `MERCHANT_BOOTSTRAP_PASSWORD` | optional | Starter password for the owner break-glass login |
| `PUBLIC_BASE_URL` | yes | `https://jays-bistro.vercel.app` (invoice links, Paystack callback, notification links) |
| `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | live | Menu, invoices, receipts, uploaded images (see `docs/AWS_SETUP.md`). Without these in production the app is demo mode. |
| `S3_PUBLIC_BASE_URL` | optional | Custom/CloudFront origin for `images/` |
| `PAYSTACK_SECRET_KEY` | live | Test or live secret key (see step 1) |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | live accounts | Public Supabase values (step 2) |
| `SUPABASE_SERVICE_ROLE_KEY` | live accounts | Server-only (step 2) |
| `BREVO_API_KEY`, `BREVO_FROM_EMAIL`, `BREVO_FROM_NAME` | team email | Server-only key (step 4) |
| `GEMINI_API_KEY` | optional | Server-side concierge (`api/chat.js`). Without it the deterministic demo concierge runs. |
| `DEMO_MODE` | optional | `1` forces browser-only demo (e.g. Vercel Preview); console setup password `jays-setup` |

Storage setup details: [AWS_SETUP.md](AWS_SETUP.md). Paystack/checkout details: [CHECKOUT_AND_RECEIPTS.md](CHECKOUT_AND_RECEIPTS.md).

---

## 6. First login, roles and break-glass

1. Deploy (or run locally) with env vars set.
2. Sign in with Google once at `/login` (or `/merchant`). The trigger created your `profiles` row as `client`.
3. In Supabase SQL Editor promote yourself and the team:
   ```sql
   update public.profiles set role = 'jay' where email = 'owner@example.com';
   update public.profiles set role = 'manager' where email = 'manager@example.com';
   update public.profiles set role = 'accountant' where email = 'accountant@example.com';
   update public.profiles set role = 'staff' where email = 'staff@example.com';
   update public.profiles set role = 'staff', can_purchase = true where email = 'storekeeper@example.com';
   update public.profiles set active = false where email = 'former@example.com';
   ```
   Role changes take effect on the next API request (no re-login needed). `active = false` revokes access immediately.
4. **Break-glass:** the owner password login at `/merchant` (bottom link) works as Jay while `MERCHANT_BOOTSTRAP_PASSWORD`
   (or the stored scrypt hash) is configured. Remove/rotate it once Google sign-in is confirmed working.
5. **Roles & permissions:** see [AUTH_RBAC.md](AUTH_RBAC.md).

---

## 7. Verification checklist

- [ ] `GET /api/me` returns `auth.supabase: true` and, after Google sign-in, your role.
- [ ] Google popup opens centred, returns and closes; `/merchant` shows the sidebar with your role's tabs.
- [ ] Email OTP sign-in works for a client account; Profile shows order history after a paid order.
- [ ] Console: staff can only toggle sold-out and request shopping; accountant sees read-only orders + Books; manager
      can edit menu/settings and approve/purchase; Jay sees everything including Go-live.
- [ ] Shopping request fires in-app notification(s) and a Brevo email to managers/Jay; purchasing with a price adds a
      draft expense; purchasing without a price lands in Books → Needs a price; accountant can price it later.
- [ ] Paystack test checkout (Checkout button) settles and stamps **TEST**.
- [ ] Paystack OPay button: opens the checkout details step labelled *Pay with OPay*; Paystack checkout shows Bank/OPay
      (requires Bank enabled in Paystack Preferences); paying settles and returns to `/invoice/:id`.
- [ ] Receipt → **Save PDF** downloads `Jays-Bistro-receipt-<code>.pdf` matching the on-screen receipt (no print dialog).
- [ ] `npm run lint && npm test && npm run build` pass.

---

## 8. Troubleshooting

- **“redirect_uri_mismatch” from Google:** the Authorized redirect URI in Google Cloud must be exactly
  `https://<your-project-ref>.supabase.co/auth/v1/callback` (not the app URL, no trailing slash).
- **Google popup closes with an error / `access_blocked`:** publish the OAuth consent screen or add the tester's email
  under Test users.
- **Popup blocked:** the code opens a blank popup synchronously on click then navigates it; if a browser still blocks
  it (or a WebView), it falls back to a normal redirect to the same `/auth/callback` page.
- **Sign-in lands on “We couldn't find that invoice” or callback error:** add `https://<site>/auth/callback` to
  Supabase Redirect URLs (and preview domains) and check the Site URL.
- **`db_not_configured` from shopping/notifications/books:** `SUPABASE_SERVICE_ROLE_KEY` or `VITE_SUPABASE_URL` is
  missing; the new features use Postgres, not S3 JSON.
- **OPay not visible on Paystack Checkout:** enable the **Bank** checkbox in Paystack Settings → Preferences.
- **Brevo email not sent:** check `BREVO_FROM_EMAIL` is a verified sender; `emailStatus` on the notification shows
  `skipped`/`failed` and the request itself still succeeds.
- **Owner locked out:** password break-glass at `/merchant`; or delete `config/merchant.json` in storage to restore the
  bootstrap password (`docs/SPRINT-3-RUNBOOK.md`).
