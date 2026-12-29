# Bookkeeping — handwriting to balanced accounts (prepared)

> Groundwork for the future **Books** area in the Kitchen Console: photograph handwritten ledgers/receipts → AI vision
> transcribes with menu and company context → owner reviews → posted entries reconcile against counted cash/accounts.
> Decision record: [ADR-0008](adr/0008-vision-bookkeeping.md). Domain logic: `src/lib/books.js` (unit tests in
> `src/__tests__/books.test.js`).

## Pipeline

1. **Capture (client).** Owner photographs a page in the console. The image is compressed to JPEG in the browser
   (same `prepareImage` path as dish uploads), max ~1600 px on the long edge. The file never leaves the device until sent.
2. **Context.** Server builds `buildBooksContext(settings, menuDoc)`:
   - company: business name, address, phone, currency `NGN` (from live settings);
   - menu: active dishes `{ id, name, price, category }` (from the live menu document);
   - accounts: `cash`, `transfer`, `pos`, `opay` (extra accounts may be added via opening/counted keys).
3. **Vision scan (`POST /api/merchant/books/scan`, planned).** `requireMerchant` + `X-Requested-With: jb-portal`.
   Server byte-sniffs the JPEG, then calls a vision provider with a strict JSON schema and the context above.
   Output: raw rows + model + `promptVersion`. Nothing is saved yet.
4. **Normalize and validate (shared).** `normalizeVisionResult(rows, context)` → entries:
   - amounts parsed from written forms (`₦1,500`, `1500`, `1.5k`, `2m`), integers in naira;
   - account words resolved (`POS terminal` → `pos`, `TRF`/`bank` → `transfer`, `cash in hand` → `cash`);
   - dish names matched against the menu (`jolof` → *Party Jollof Rice*). A missing amount is filled from
     `menu price × qty`; a differing written amount is kept and flagged `amount_mismatch`;
   - rows are flagged `needsReview` for `missing_amount`, `amount_mismatch`, `unmatched_item`,
     `low_model_confidence`, `invalid_transfer`.
5. **Review (console UI, next).** Flagged rows are highlighted and must be confirmed or corrected; only reviewed entries
   are posted. Model output is never trusted blindly (same rule as chatbot actions).
6. **Post (append-only).** Reviewed entries are stored in private storage under `books/YYYY-MM.json` through
   `getStorage()`. Corrections are new counter-entries; posted rows are not edited in place.
7. **Balance.** `reconcileAccounts({ opening, entries, counted })` shows expected vs counted per account and variance.

## Entry kinds and balance equation

| Kind | Effect |
|---|---|
| `sale` | `+amount` to `account` |
| `funding` | `+amount` to `account` (owner float / capital in) |
| `expense` | `−amount` from `account` |
| `transfer` | `−amount` from `account`, `+amount` to `toAccount` |

For each account:
`expected = opening + income − expenses + transfers in − transfers out`
`variance = counted − expected` (only for accounts the owner actually counted)
`balanced = true` when every counted account has variance `0`. Invalid rows are skipped and returned in `skipped`,
never folded into a balance.

## Data model (planned `books/YYYY-MM.json`)

```json
{
  "month": "2026-12",
  "opening": { "cash": 20000, "transfer": 5000, "pos": 0, "opay": 0 },
  "entries": [
    {
      "id": "book_...",
      "date": "2026-12-28",
      "kind": "sale",
      "description": "2 jolof",
      "qty": 2,
      "unitAmount": 1500,
      "amount": 3000,
      "account": "cash",
      "itemId": 1,
      "itemName": "Party Jollof Rice",
      "expectedAmount": 3000,
      "priceVariance": 0,
      "confidence": 0.92,
      "source": "scan",
      "promptVersion": "books-v1",
      "postedAt": "2026-12-28T21:10:00.000Z"
    }
  ],
  "counted": { "cash": 23500, "transfer": 30000, "pos": 0, "opay": 0 },
  "updatedAt": "2026-12-28T21:15:00.000Z"
}
```

Online paid orders remain the authoritative source for Paystack sales (ADR-0006); a later netting step can compare
`orders` totals for the day with the paper ledger and flag differences.

## Security, privacy, reliability

- Every books endpoint starts with `requireMerchant`; writes also require `X-Requested-With: jb-portal`.
- Vision provider key is server-only env (`VISION_API_KEY`, `VISION_MODEL`, optional `VISION_BASE_URL`); no `VITE_` prefix.
- Raw handwriting images contain business figures and possibly customer names. They go only to the chosen provider,
  are not logged, and need an explicit retention rule (default: do not store the scan after extraction; keep only the
  reviewed JSON). Review the provider's data-processing terms for NDPA 2023 before enabling.
- Limits: JPEG only, ≤ 4 MB after client compression, one sheet per request, rate-limited per merchant session.
- Failure modes: provider down/timeout → 503 with retry copy, never a partial post; model returns invalid JSON →
  reject and ask for a clearer photo; every row validation failure is visible in the review screen.
- Analytics: no customer PII in events; only counts (`books_scan`, `books_post`).

## Open decisions (owner)

1. Vision provider and budget (handwriting quality on Nigerian ledgers; data residency/retention).
2. Whether paper sales are entered per day, per shift, or per page (first version: one business day per scan).
3. Opening balances source (manual entry vs carried forward from previous month's counted closing).
4. Whether online orders auto-post into the journal or only appear as a reconciliation comparison.

## Ready now vs next steps

- **Ready:** domain rules + tests (`src/lib/books.js`, `src/__tests__/books.test.js`), contract and data model above.
- **Next (when the owner picks a provider):**
  1. `api/merchant/books/scan.js` + `api/_lib/vision.js` (provider adapter, strict schema, `promptVersion`).
  2. `src/services/books.js` + `src/demo/demoApi.js` demo extraction (demo parity + test in `demo.test.js`).
  3. Console **Books** tab: capture, review queue (reuse `Button`/`IconCard` patterns), monthly reconciliation view.
  4. `capabilities.books` flag in `services/runtime.js` and env vars in `.env.example`.
