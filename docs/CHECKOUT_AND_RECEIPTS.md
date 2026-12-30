# Checkout, invoices and receipts

## The buttons
Tray footer: **[ round WhatsApp ]  [ Checkout ]**
- **Checkout** → details step (pickup/delivery, name, phone, email, address, note) → **Pay ₦X** → Paystack's hosted page (card, bank transfer, USSD) → back to `/invoice/<id>` → receipt.
- **OPay** → the round OPay button between WhatsApp and Checkout opens the same details step labelled *Pay with OPay* → Paystack is initialized with `channels: ["bank"]` → customer picks OPay under Bank / is redirected to OPay app with amount prefilled → authenticates → returns to the receipt (verified by `verifyTransaction`, same as any Paystack payment). Enable the Bank channel in Paystack Preferences.
- **Round WhatsApp button** → creates an expiring invoice, opens WhatsApp with the order and an invoice link. The customer (or the merchant on their behalf) can pay from that link at any time within 24 h.

## One URL, three lives: `/invoice/<id>`
```
pending ──(Paystack confirms exact amount)──▶ paid (receipt)
   └──(24 h, unpaid)──▶ expired (410; file auto-deleted by S3 lifecycle after 3 days)
```
- **Pending:** itemised invoice, countdown ("Valid for 23h 12m"), choose pickup/delivery, enter details, pay.
- **Paid:** success animation (check ring + confetti, motion-reduced for sensitive users) → receipt paper (torn edge, PAID stamp, code like `JB-K3F9Q`, Lagos date/time, items, subtotal, delivery, total, payment method, Paystack reference, customer, pickup/delivery details) → *Save PDF* (downloads a real A4 PDF matching the on-screen receipt, via lazy html2canvas + jsPDF), *Share*, *Message us* on WhatsApp → "What happens next".
- **Expired / missing:** friendly page with *Back to the menu* and *Chat with us*.
- The id is 80 random bits, so the link is the access token; pages are `noindex`.

## Correctness rules (all enforced server-side and unit-tested)
1. Prices, availability, delivery fee and minimum order are decided **by the server** from the live menu. The browser sends only `{id, quantity}`.
2. Paystack is the only authority on payment. The return page and the webhook merely say *which reference to ask Paystack about*; `verify` decides.
3. A payment settles only if **status = success, currency = NGN, and amount = the exact kobo we requested for that attempt**. Anything else leaves the invoice pending.
4. Settling is idempotent (webhook and browser can race safely).
5. If the customer switches pickup↔delivery on the invoice page, the total is re-priced and each attempt records its own amount and reference (`<id>-1`, `<id>-2`).
6. Paused store, sold-out items and below-minimum orders are rejected with clear messages (HTTP 403/409/400).
7. **Delivery areas:** when areas are configured the customer must choose an enabled one; its fee, minimum order and ETA apply (a zone minimum replaces the global minimum). Free delivery applies when the items subtotal reaches the threshold. Outside hours with auto-pause on, orders are refused with a clear message.
8. **Online payment fee:** computed on the server from the merchant's settings (percentage + flat amount, flat waived below a threshold, capped) and added **only when paying online**, never to a WhatsApp invoice until the customer pays it. It appears as its own line on checkout, invoice and receipt and is included in the exact kobo amount Paystack must confirm.
9. If our API is unreachable when the WhatsApp button is tapped, a plain WhatsApp order still opens: ordering never depends on our backend. Business-rule rejections (paused, sold out) are shown instead of bypassed.

## Payment modes
| Mode | When | Behaviour |
|---|---|---|
| **demo** | no storage connected (see DEMO_MODE) | Demo payment page at `/pay/demo/:id` stands in for Paystack; browser-local invoices; receipts stamped **DEMO** |
| **test** | `PAYSTACK_SECRET_KEY` starts `sk_test_` | Real Paystack with test cards; receipts stamped **TEST**; excluded from sales KPIs unless included in the console |
| **live** | `PAYSTACK_SECRET_KEY` starts `sk_live_` | Real money; receipts stamped **PAID** |
| **mock** | no key, not production (local dev, Vercel previews) | Skips Paystack; "pays" instantly; receipts are stamped **TEST** |
| **off** | no key in production | Checkout says payments aren't on yet; WhatsApp invoices still work |

## Webhook
Dashboard → Settings → API Keys & Webhooks → webhook URL `https://jays-bistro.vercel.app/api/paystack/webhook`. It settles invoices when the customer closes the tab before returning. It verifies with Paystack's API instead of trusting the payload.
