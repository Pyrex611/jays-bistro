# Setup guide — Supabase, Google OAuth, storage, Brevo, Paystack (OPay) & Vercel

Everything needed to take Jay's Bistro from demo mode to fully connected. Do the steps in order; only the Google
OAuth step depends on the Supabase project.

Env vars live in `.env.local` locally (copy `.env.example`) and in **Vercel → Project → Settings → Environment
Variables** (Production + Preview). Never commit `.env*`. `VITE_*` values are public; everything else is server-only.

---

## 0. Key map — exact env name, where it comes from, where it lives

| Env name (exact) | Where to get it | Visibility | Used by |
|---|---|---|---|
| `S3_ENDPOINT` | Supabase Dashboard → **Storage → S3 Configuration** → Endpoint (`https://<ref>.storage.supabase.co/storage/v1/s3`). Leave empty for AWS S3. | server-only | `api/_lib/storage.js` |
| `S3_REGION` | Same Supabase S3 Configuration page (project region, e.g. `eu-west-1`). AWS: bucket region. | server-only | storage |
| `S3_ACCESS_KEY_ID` | Same page → **New access key** → Access Key ID | server-only | storage |
| `S3_SECRET_ACCESS_KEY` | Shown once when creating that access key | server-only | storage |
| `S3_BUCKET` | Your **private** bucket name (e.g. `jays-bistro-data`), created in Supabase → Storage → New bucket | server-only | private data (`data/menu.json`, `config/`, `invoices/`, `receipts/`) |
| `S3_PUBLIC_BUCKET` | Your **public** bucket name (e.g. `jays-bistro-images`), Public bucket toggled ON | server-only | uploaded dish photos (`images/*`) |
| `S3_PUBLIC_BASE_URL` | Optional custom/CDN base; auto-derived for Supabase and AWS | server-only | image URLs |
| `S3_FORCE_PATH_STYLE` | Optional; auto-on when `S3_ENDPOINT` is set | server-only | S3 client |
| `VITE_SUPABASE_URL` | Supabase → **Project Settings → API** → Project URL | public | browser auth + `/api` PostgREST |
| `VITE_SUPABASE_ANON_KEY` | Same page → **anon public** key (Legacy API keys tab if new keys are shown) | public | browser auth (PKCE) + token verification |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page → **service_role** secret key | **server-only** | `/api/me`, shopping, notifications, books, RBAC |
| `PAYSTACK_SECRET_KEY` | Paystack → **Settings → API Keys & Webhooks** → Test/Live Secret Key | **server-only** | checkout, verify, webhook |
| `BREVO_API_KEY` | Brevo → Transactional → **SMTP & API → API keys** | **server-only** | manager shopping emails |
| `BREVO_FROM_EMAIL` | Brevo → Senders & Domains → verified sender address | server | email sender |
| `BREVO_FROM_NAME` | Optional sender display name | server | email sender |
| `SESSION_SECRET` | Generate locally (32+ random chars) | **server-only** | owner break-glass cookie |
| `MERCHANT_BOOTSTRAP_PASSWORD` | You choose (optional) | **server-only** | starter password for `/merchant` owner login |
| `PUBLIC_BASE_URL` | `https://jays-bistro.vercel.app` (your domain, no trailing slash) | server | invoice links, Paystack callback |
| `GEMINI_API_KEY` | Google AI Studio → API key (optional) | **server-only** | `/api/chat` concierge |
| `DEMO_MODE` | Set `1` to force browser-only demo (e.g. Preview) | server/build | demo switch |
| `UNSPLASH_ACCESS_KEY` | Unsplash developer app (local photo tool only) | local only | `npm run photos:curate` |
| Google Client ID / Secret | Google Cloud Console → Credentials (see §3) | **never env** | pasted into Supabase Google provider, not `.env` |
| Supabase webhook/redirect URLs | Supabase → Authentication → URL Configuration (see §2) | dashboard | OAuth popup callback |

Code also accepts `SUPABASE_URL` / `SUPABASE_ANON_KEY` server aliases, but use the `VITE_*` names above so browser
and server stay in sync.

---

## 1. Storage — Supabase Storage S3 (recommended)

Why Supabase Storage S3: one vendor with Auth + Postgres; S3-compatible API (`@aws-sdk/client-s3` unchanged);
server-only keys; public bucket URLs work directly for dish photos. Cost at this scale is minimal.

1. **Enable / open S3 configuration:** Supabase Dashboard → project → **Storage → S3 Configuration** (older
   dashboards: Project Settings → Storage → S3 Access Keys). If an S3 protocol toggle is shown, enable it.
2. **Copy the Endpoint + Region** from that page:
   - `S3_ENDPOINT=https://<project-ref>.storage.supabase.co/storage/v1/s3`
   - `S3_REGION=<your project region>` (e.g. `eu-west-1` or `eu-central-1`)
3. **Create an access key pair:** S3 Configuration → **New access key** → copy the **Access Key ID**
   (`S3_ACCESS_KEY_ID`) and **Secret Access Key** (`S3_SECRET_ACCESS_KEY`, shown once). These keys have full access
   to every bucket and bypass RLS — keep them server-only, never `VITE_*`, rotate if leaked.
4. **Create two buckets** (Storage → New bucket) because a Supabase bucket is public or private as a whole:
   | Bucket | Public? | Env name | Holds |
   |---|---|---|---|
   | `jays-bistro-data` | **OFF / private** | `S3_BUCKET` | `data/menu.json`, `config/merchant.json`, `config/attempts/*`, `invoices/pending/*`, `receipts/YYYY/MM/*` |
   | `jays-bistro-images` | **ON / public** | `S3_PUBLIC_BUCKET` | uploaded dish photos under `images/*` |
   Do **not** make `jays-bistro-data` public — receipts contain customer details. Bundled seed photos stay in the repo
   under `public/menu/` and are served by Vercel; only console uploads use the images bucket.
5. **Set env vars** (`.env.local` + Vercel):
   `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET=jays-bistro-data`,
   `S3_PUBLIC_BUCKET=jays-bistro-images`. Leave `S3_PUBLIC_BASE_URL` empty — the app derives
   `https://<ref>.supabase.co/storage/v1/object/public/jays-bistro-images/images/...` automatically. Path-style
   requests are enabled automatically for Supabase (`S3_FORCE_PATH_STYLE` override only if needed).
6. **Verify:** upload a photo from console Settings/Menu → its URL must open publicly; then open
   `https://<ref>.supabase.co/storage/v1/object/public/jays-bistro-images/...` (works) and confirm a private object
   such as `data/menu.json` is **not** reachable through `.../object/public/jays-bistro-data/...` (must fail).
7. **Housekeeping:** Supabase's S3 protocol does not support AWS-style prefix lifecycle expiration; clean
   `invoices/pending/` and `config/attempts/` manually or with a scheduled job (T3.12). Object versioning is not
   supported over S3 either — deleted objects are permanent.
8. **AWS S3 alternative:** still supported with the same `S3_*` names (leave `S3_ENDPOINT` empty,
   `S3_PUBLIC_BUCKET` optional); see [AWS_SETUP.md](AWS_SETUP.md).

---

## 2. Supabase (accounts, roles, shopping list, notifications, books)

1. Create a project at **supabase.com** (closest region to Nigeria, e.g. `eu-west-1` / `eu-central-1`).
2. **Database schema:** Dashboard → **SQL Editor** → New query → paste [`supabase/schema.sql`](../supabase/schema.sql)
   → **Run**. Safe to re-run; creates/updates `profiles` (phone, address, `"favoriteIds"`, role incl. supervisor, active,
   `staff_members`, `staff_fines`, `staff_feedback`;
   `can_purchase`), `shopping_items`, `notifications`, `book_entries`, `audit_log`, the new-user trigger and RLS.
3. **API keys:** Dashboard → **Project Settings → API**:
   - Project URL → `VITE_SUPABASE_URL`
   - `anon` public key → `VITE_SUPABASE_ANON_KEY` (legacy API keys tab if the dashboard shows Publishable/Secret)
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (**server-only**)
4. **Authentication → URL Configuration:**
   - **Site URL:** `https://jays-bistro.vercel.app` (or your domain).
   - **Redirect URLs:**
     - `https://jays-bistro.vercel.app/auth/callback`
     - `http://localhost:5173/auth/callback`
     - `https://*-<your-vercel-team>.vercel.app/auth/callback` for previews.
   `/auth/callback` is the OAuth popup landing page: it exchanges the PKCE code, postMessages the opener and closes.
5. **Email OTP (clients):** Authentication → Providers → Email: keep enabled. Default Supabase email has low rate
   limits; add custom SMTP (e.g. Brevo) under Authentication → Settings → SMTP if many customers sign in.
6. **Google provider:** complete §3 then paste Client ID/Secret under Authentication → Providers → Google → enable.

---

## 3. Google Cloud OAuth (for “Continue with Google” popup)

1. **console.cloud.google.com** → create/select a project (“Jay's Bistro”).
2. **OAuth consent screen** (APIs & Services → OAuth consent screen):
   - User type **External**; app name `Jay's Bistro`; support + developer emails.
   - Scopes: `openid`, `email`, `profile`.
   - While **Testing**, add team Gmail addresses under **Test users**; or **Publish app** for public customer sign-in
     (these scopes do not require verification).
3. **Credentials:** APIs & Services → Credentials → **Create credentials → OAuth client ID → Web application**.
   - Authorized JavaScript origins (optional for redirect flow, add anyway):
     `https://jays-bistro.vercel.app`, `http://localhost:5173`
   - **Authorized redirect URIs** (exact — this is Supabase's callback, not the app URL):
     `https://<your-project-ref>.supabase.co/auth/v1/callback`
   - Copy **Client ID** + **Client secret**.
4. Paste into Supabase → **Authentication → Providers → Google** → enable → Save. (They are not app env vars.)
5. The app opens a centred popup synchronously on click (popup-blocker safe) → Google → Supabase → `/auth/callback`
   → exchanges code → messages opener → closes; opener refreshes `/api/me` and routes team members to `/merchant`.
   Popup blocked → automatic full-page redirect fallback.

---

## 4. Paystack (card, bank transfer, USSD, Pay with OPay)

1. **API keys:** Paystack Dashboard → **Settings → API Keys & Webhooks** → Test Secret Key (`sk_test_…`) locally /
   Live Secret Key (`sk_live_…`) after business activation → `PAYSTACK_SECRET_KEY` (**server-only**).
2. **Webhook:** same page → Webhook URL `https://jays-bistro.vercel.app/api/paystack/webhook` (use preview URL while
   testing). Every event is re-verified with Paystack's Verify API before settling.
3. **Enable Pay with OPay:** Settings → **Preferences → Bank checkbox → Save**. Paystack's “Pay with OPay” lives
   inside the **Bank** channel of Paystack Checkout (no separate OPay key/param). Customers pick
   *OPay Digital Services Limited (OPay)* or are taken to the OPay app/web with amount prefilled, authenticate with
   their OPay code, and return to the receipt.
4. The tray's round **OPay** button (between WhatsApp and Checkout) opens the checkout step labelled *Pay with OPay*
   and initializes Paystack with `channels: ["bank"]` and `metadata.method: "opay"`; settlement uses the same
   verify + webhook flow. Receipts may label the channel **Bank**.
5. **Test:** with `sk_test_…`, run Checkout and OPay test payments; receipts stamped **TEST** and excluded from sales
   KPIs. With no key locally, the built-in mock/demo payment page stands in.

---

## 5. Brevo (manager shopping-list emails)

1. Create a **Brevo** account (free ~300 emails/day, works with a `vercel.app` sender).
2. Brevo → Transactional → **SMTP & API → API keys** → create key → `BREVO_API_KEY` (**server-only**).
3. Senders & Domains → **Senders** → add + verify the from-address → `BREVO_FROM_EMAIL`, optional `BREVO_FROM_NAME`.
4. One email goes to active **manager** + **Jay** profiles when a shopping request is created. Failures never block
   the request; outcome stored on each notification as `emailStatus` (`sent`/`skipped`/`failed`).

---

## 6. First login, roles and break-glass

1. Deploy (or run locally) with env vars set.
2. Sign in with Google once at `/login` or `/merchant`. The trigger creates your `profiles` row as `client`.
3. Promote roles in Supabase SQL Editor:
   ```sql
   update public.profiles set role = 'jay' where email = 'owner@example.com';
   update public.profiles set role = 'manager' where email = 'manager@example.com';
   update public.profiles set role = 'accountant' where email = 'accountant@example.com';
   update public.profiles set role = 'staff' where email = 'staff@example.com';
   update public.profiles set role = 'staff', can_purchase = true where email = 'storekeeper@example.com';
   update public.profiles set role = 'supervisor' where email = 'supervisor@example.com';
   update public.profiles set active = false where email = 'former@example.com';
   ```
   Role changes apply on the next API request; `active = false` revokes access immediately.
4. **Break-glass:** owner password login at `/merchant` (bottom link) works as Jay while `MERCHANT_BOOTSTRAP_PASSWORD`
   or the stored hash exists. Retire/rotate it once Google sign-in is confirmed.
5. Roles/permissions: [AUTH_RBAC.md](AUTH_RBAC.md).

---

## 7. Production migration — keeping the menu

Most data can start fresh when switching to live; the **menu must not reset**. Know where data lives:

| Data | Location | Safe to clear on migration? |
|---|---|---|
| Menu (dishes, layout, settings, version) | `data/menu.json` in `S3_BUCKET` (private) — dev: `.local-data/data/menu.json` — demo: browser `jb:demo:menu` | **No — preserve** |
| Uploaded dish photos | `images/*` in `S3_PUBLIC_BUCKET` (or `S3_BUCKET`) | **No — copy if you uploaded photos** |
| Owner password hash / attempts | `config/merchant.json`, `config/attempts/*` | Yes |
| Pending invoices / receipts / orders | `invoices/pending/*`, `receipts/YYYY/MM/*` | Yes (customer history starts fresh) |
| Profiles, roles, shopping, notifications, books | Supabase Postgres | Keep if same project; if new project re-run schema + reseed roles |

**Recommended menu migration (works even from demo mode on a phone/desktop):**
1. In the current console (demo or old storage) sign in as Manager/Jay → **Settings → Backup → Download menu
   backup**. This saves `jays-bistro-menu-YYYY-MM-DD.json` (dishes, photos references, layout, settings).
2. Switch storage/env to production (Supabase S3 or AWS S3) and deploy.
3. In the production console → **Settings → Backup → Restore from backup** → choose the file. It validates with the
   same rules as publish and writes `data/menu.json` to the new storage (version increments; storefront updates).
4. **Photos:** bundled seed photos in `public/menu/` ship with the deployment automatically. Uploaded photos under
   `images/` in an old bucket must be copied to the new public bucket with the same keys (AWS CLI:
   `aws s3 cp --recursive s3://<old-bucket>/images s3://<new-public-bucket>/images`, or upload in Supabase → Storage),
   otherwise re-upload them in the console.
5. **Alternative (server-side, same ID):** copy the JSON object directly from old storage to the new private bucket
   at key `data/menu.json` (and `images/*` to the public bucket). The app reads `data/menu.json` on next request.
6. Verify: storefront header/search shows the same dishes; console Menu displays the same version/items; place a
   test order.

> Demo-mode console edits live only in that browser (`jb:demo:menu`). Download the backup before clearing browser data
> or switching `DEMO_MODE` off.

---

## 8. Full env checklist & verification

- [ ] `GET /api/menu` returns `capabilities.storage: true` and the saved menu (not `source: "default"` after restore).
- [ ] `GET /api/me` returns `auth.supabase: true`; after Google popup sign-in, your role appears.
- [ ] Console sidebar shows the role's tabs; staff redacted (no prices), accountant read-only orders + Books, manager
      menu/settings/shopping approval/purchase, Jay everything.
- [ ] Shopping request creates notifications + Brevo email; purchase with price creates draft expense; missing price
      appears in Books → Needs a price and can be priced later.
- [ ] Paystack test checkout settles; OPay button opens *Pay with OPay* details step and Paystack Bank/OPay flow.
- [ ] Receipt Save PDF downloads `Jays-Bistro-receipt-<code>.pdf` matching the screen.
- [ ] Uploaded images open from the public bucket URL; private objects (`data/menu.json`, `config/…`) are not public.
- [ ] Menu backup download + restore tested before production cut-over.
- [ ] `npm run lint && npm test && npm run build` pass.

---

## 9. Troubleshooting

- **`redirect_uri_mismatch` (Google):** Authorized redirect URI must be exactly
  `https://<ref>.supabase.co/auth/v1/callback`.
- **Popup closes with `access_blocked`:** publish consent screen or add tester email under Test users.
- **Popup blocked:** code opens a blank popup synchronously then navigates it; otherwise falls back to redirect to
  `/auth/callback`.
- **Callback error / “invoice not found” after login:** add `https://<site>/auth/callback` to Supabase Redirect URLs
  (plus preview domains) and check Site URL.
- **`db_not_configured`:** missing `VITE_SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY`.
- **Storage errors / 403 from Supabase S3:** verify `S3_ENDPOINT` uses `.storage.supabase.co`, `S3_REGION` matches the
  project, `S3_FORCE_PATH_STYLE` is not set to `0`, buckets exist, and the access key was generated on that project.
- **Images 404 after restore:** uploaded `images/*` not copied to `S3_PUBLIC_BUCKET` (or bucket is private). Public
  bucket URL is `https://<ref>.supabase.co/storage/v1/object/public/<bucket>/images/...`.
- **OPay missing on Paystack Checkout:** enable the **Bank** checkbox in Paystack Settings → Preferences.
- **Brevo not sending:** `BREVO_FROM_EMAIL` must be a verified sender; check `emailStatus` on the notification.
- **Owner locked out:** password break-glass at `/merchant`; or delete `config/merchant.json` in storage to restore the
  bootstrap password.
