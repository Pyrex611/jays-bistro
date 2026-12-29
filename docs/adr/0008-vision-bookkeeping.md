# ADR-0008: Vision-assisted bookkeeping with menu and company context

- **Status:** Proposed (groundwork prepared 2026-12-29; no vision provider connected yet)
- **Date:** 2026-12-29
- **Related:** [ADR-0007](0007-vercel-blob-and-demo-mode.md) (demo parity, private store), [ADR-0006](0006-paystack-invoices-receipts.md) (paid orders as the source of online sales)

## Context
The owner keeps day-to-day records on paper: handwritten sales sheets, expense notes and bank/POS slips.
Typing those into a spreadsheet is slow and error-prone, and the storefront already knows the menu names, prices
and paid orders. The goal is to photograph a handwritten page, let a vision model transcribe it **with the menu and
company context**, review the suggested entries, and reconcile the books against counted cash and account balances.

## Decision
1. **Provider-agnostic vision adapter behind `/api`.** A new merchant-only endpoint `POST /api/merchant/books/scan`
   receives a compressed JPEG (same pattern as dish uploads: browser prepares ≤ ~1600 px JPEG; server byte-sniffs and
   caps size), calls a vision model with a strict JSON schema, and returns **raw rows** plus model metadata.
   The API key is server-only (`VISION_API_KEY`, never `VITE_`), following the concierge precedent (ADR-0003).
   The model receives `buildBooksContext(settings, menuDoc)` — business name/address, currency `NGN`, active dish
   names + menu prices, and the account names — so handwritten abbreviations are corrected against what the kitchen sells.
2. **The model proposes; shared domain rules decide.** `src/lib/books.js` (pure, unit-tested, identical in demo and live)
   normalizes rows: parses written amounts (`₦1,500`, `1.5k`), resolves account words (`POS`, `TRF`, `cash in hand`),
   matches dish names with a conservative similarity threshold, fills a missing amount from the menu price, and flags
   `amount_mismatch`, `unmatched_item`, `missing_amount` or `low_model_confidence` rows for human review.
   Written amounts are never silently overwritten.
3. **Human-in-the-loop review, then append-only journal.** Every scanned sheet opens a review screen; flagged rows must
   be confirmed or corrected before posting. Posted entries are stored in private storage under `books/YYYY-MM.json`
   via `getStorage()`. Corrections are new counter-entries, never in-place edits of posted money rows.
4. **Account balancing is deterministic.** `reconcileAccounts({ opening, entries, counted })` computes expected balances
   per account (`cash`, `transfer`, `pos`, `opay`, plus any extra opening/counted keys):
   `expected = opening + sales + funding − expenses + transfers in − transfers out`.
   Variance per account = counted − expected; the month is `balanced` when every counted account has zero variance.
   Invalid entries are skipped and reported, never folded into a balance.
5. **Demo parity.** When `capabilities.books` is off, the console uses a browser-local demo backend (sample extraction +
   same domain rules) so the whole flow is usable before any provider key exists, per ADR-0007.

## Contract (planned endpoints)
| Endpoint | Auth | Request | Response |
|---|---|---|---|
| `POST /api/merchant/books/scan` | `requireMerchant` + `X-Requested-With: jb-portal` | `{ image: "<base64 JPEG>", date?: "YYYY-MM-DD" }` | `{ rows: RawRow[], model, promptVersion }` |
| `GET /api/merchant/books?month=YYYY-MM` | `requireMerchant` | — | `{ month, opening, entries, counted, reconciliation }` |
| `POST /api/merchant/books/entries` | `requireMerchant` + CSRF header | `{ month, entries: Entry[], counted?, opening? }` | saved document + `reconciliation` |

`RawRow` (from the vision model): `{ kind, description, qty?, unitAmount?, amount?, account?, toAccount?, confidence?, date? }`.
`Entry` (after `normalizeEntry`): the row plus `itemId`, `itemName`, `expectedAmount`, `priceVariance`, `needsReview`, `reasons`.
The provider prompt version is returned and stored with each scan so results can be re-evaluated after prompt changes.

## Alternatives considered
- On-device OCR only: no handwriting accuracy on Nigerian ledgers, no menu context; kept as an offline fallback idea.
- Client-side model calls: would expose the key in the browser — rejected (§5 of the charter).
- Auto-posting model output: one misread digit silently corrupts the books — rejected in favour of review + confidence flags.

## Consequences
✅ Domain rules and balances are testable without any provider; the UI can be demoed before a key exists.
✅ Menu context turns rough handwriting into matched dishes and catches price mismatches.
⚠️ A vision provider (cost, accuracy, data-processing terms) still needs an owner decision; images contain business
figures, so provider retention must be reviewed before enablement (NDPA 2023).
⚠️ Multi-day or multi-page sheets may need splitting; the first version handles one business day per scan.
