# Architecture (Sprint 3)

```mermaid
flowchart LR
  subgraph Browser
    SF["Storefront /, /menu, /dish/:id"]
    INV["/invoice/:id (lazy)"]
    LG["/login (lazy)"]
    MP["/merchant (lazy, role-aware)"]
  end
  subgraph Vercel
    A1["/api/menu (public, edge-cached 30s)"]
    A2["/api/checkout"]
    A3["/api/invoice/:id"]
    A4["/api/paystack/webhook"]
    A5["/api/chat (server key, rate-limited)"]
    M["/api/merchant/auth · menu · image · orders · shopping · notifications"]
    ME["/api/me (actor, profile, favourites, orders)"]
  end
  S3[("S3 bucket\nconfig/ data/ images/ invoices/ receipts/")]
  PG[("Supabase Postgres\nprofiles, shopping_items, notifications, book_entries, audit_log")]
  PS[(Paystack)]
  AI[(Gemini)]
  SF --> A1 --> S3
  SF --> A2 --> S3
  A2 --> PS
  INV --> A3 --> S3
  A3 -->|verify| PS
  PS -->|redirect| INV
  PS -->|webhook| A4 --> S3
  MP --> M --> S3
  MP --> M --> PG
  MP --> ME --> PG
  LG -->|Google / email OTP| SA[(Supabase Auth)]
  M -->|verify token| SA
  M -->|Brevo| BR[(Brevo email)]
  SF -->|/api/chat| A5
  A5 --> AI
  SF -. no storage connected .-> DEMO["Demo backend (browser-local)"]
  MP -. no storage connected .-> DEMO
```

## Layers (dependencies point down)
| Layer | Path | Rule |
|---|---|---|
| Pages | `src/pages` | Compose; own screen state. `MerchantPage` and `InvoicePage` are lazy chunks |
| Components | `src/components/{storefront,cart,invoice,merchant,layout,ui,icons,chat}` | Presentational |
| Hooks | `src/hooks` | `useCart` (persisted), `useCheckout`, `useInvoice`, `useHeroRotation`, `useFocusTrap`, overlays |
| Services | `src/services` | `api.js` (our API **or** the demo backend, chosen by `runtime.js` capabilities), `supabaseAuth.js` (lazy PKCE auth client), `concierge.js`, `imageCompress.js` |
| Demo | `src/demo` | Browser-local mock backend that mirrors the API (`demoApi`, `demoStore`, seeded orders, five demo roles, shopping list, notifications, draft books). Shares all business rules with production via `lib/`. See [DEMO_MODE](DEMO_MODE.md) |
| Lib | `src/lib` | Pure, shared by browser **and** server (`pricing`, `menuDoc`, `search`, `settings`, `hours`, `seo`, `books`, `rbac`, `shopping`…) |
| API | `api/*`, `api/_lib/*` | Vercel Functions; `_lib` = storage, auth/rbac, db (Supabase REST/memory), email (Brevo), notify, paystack, invoices, http |
| Dev | `dev/apiPlugin.js` | Serves `/api` from `npm run dev` with local-file storage |

## Key decisions
- **Capability-driven integrations.** `/api/menu` returns `capabilities` (`storage`, `payments`, `email`, `orderStatus`). Each integration has a real and a demo implementation; the app picks per call, so connecting storage, Paystack or email later is configuration, not a front-end change (ADR-0007).
- **Shared pure logic.** `src/lib/pricing.js` and `menuDoc.js` run in the browser (instant feedback) and on the server (authority). One implementation, one set of tests.
- **Menu data flow.** First paint = last good menu on the device, else the bundled 64-item catalogue; then `/api/menu` (edge-cached 30 s). The storefront never shows an empty screen if storage is down.
- **Storage interface** (`getJSON/putJSON/remove/list/putBinary/publicUrl`) with S3, filesystem and memory drivers.
- **Cart** stores `{id, quantity}` only, persisted in `localStorage`, resolved against the live menu each render (sold-out/removed/repriced items are always current).
- **Client accounts:** Supabase sign-in is optional; checkout sends the Bearer token and stores `userId` on the invoice/receipt. `/api/me` returns the profile, synced favourites, own receipts and loyalty spend; guest checkout and device-local favourites/loyalty keep working.
- **Security boundaries:** (1) `requireRole` on every protected handler (Supabase JWT → `profiles.role`, or Jay break-glass password cookie), with server-side redaction for staff/accountant; RLS closes Postgres tables to the browser; (2) Paystack `verify` for payment truth; (3) server-side pricing; (4) AI key server-side only in `api/chat`, with input caps and per-IP rate limiting; (5) private bucket except `images/*`. See [AUTH_RBAC](AUTH_RBAC.md).
- **Link previews & SEO:** `scripts/prerender.mjs` runs after `vite build` and writes static HTML with per-route metadata + JSON-LD for `/`, `/menu` and each `/dish/:id` (WhatsApp and other crawlers do not run JS). Vercel `cleanUrls` maps `/menu` → `menu.html` and `/dish/:id` → `dish/<id>.html`.
- **Budgets:** main chunk ≈ 125 KB gzip (limit 150; includes the demo layer). Merchant console ≈ 24 KB, invoice ≈ 6 KB and demo payment page ≈ 3 KB load only on their routes.

## Function count
12 functions (Vercel Hobby allows 12): `menu`, `checkout`, `invoice/[id]`, `paystack/webhook`, `chat`, `me`, `merchant/{auth,menu,image,orders,shopping,notifications}`. Sold-out toggles use `PATCH /api/merchant/menu`; book entries are returned on `GET /api/merchant/shopping` for roles with Books access. New endpoints need Vercel Pro or a merge into an existing file.
