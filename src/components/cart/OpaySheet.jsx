import { useState } from "react";
import { Check, Copy, ExternalLink, Smartphone } from "lucide-react";
import Sheet from "../ui/Sheet.jsx";
import OpayIcon from "../icons/OpayIcon.jsx";
import WhatsAppIcon from "../icons/WhatsAppIcon.jsx";
import { OPAY_APP_STORE, OPAY_PLAY_STORE, detectPlatform, opayAccount, opayLaunchHref } from "../../lib/opay.js";
import { formatPrice } from "../../lib/format.js";

/** OPay transfer handoff: the account number is copied so OPay's Tap to Prefill offers the recipient once the app opens. */
export default function OpaySheet({ open, onClose, amount, settings, copied, onCopy, onWhatsAppOrder }) {
  const [platform] = useState(() => detectPlatform(typeof navigator !== "undefined" ? navigator.userAgent : ""));

  const account = opayAccount(settings);
  const launch = opayLaunchHref(platform);

  return (
    <Sheet
      open={open}
      title="Pay with OPay"
      onClose={onClose}
      footer={
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm font-extrabold text-leaf-900">
            <span>Transfer total</span>
            <span className="tabular-nums">{formatPrice(amount)}</span>
          </div>
          <button type="button" onClick={onWhatsAppOrder} className="flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] py-3.5 text-sm font-bold text-white transition hover:brightness-95 active:scale-[0.99]">
            <WhatsAppIcon size={18} /> Send order on WhatsApp
          </button>
          <p className="text-center text-[11px] text-ink-500">After paying, send your order so the kitchen knows what to prepare.</p>
        </div>
      }
    >
      <div className="flex items-center gap-2.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-opay-teal text-opay-navy"><OpayIcon width={30} /></span>
        <div>
          <p className="text-sm font-extrabold text-leaf-900">Pay by OPay transfer</p>
          <p className="text-[11px] text-ink-500">The account number is copied — OPay offers to prefill it.</p>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-cream-300 bg-cream-100 p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-ink-500">Transfer exactly</p>
        <p className="mt-0.5 font-display text-3xl font-black tabular-nums text-leaf-800">{formatPrice(amount)}</p>
        <div className="mt-3 border-t border-dashed border-ink-300 pt-3">
          <p className="text-xs font-bold text-ink-700">{account.name}</p>
          <div className="mt-0.5 flex items-center justify-between gap-2">
            <p className="select-all font-mono text-lg font-bold tracking-wider text-leaf-900">{account.number}</p>
            <button type="button" onClick={onCopy} aria-label="Copy OPay account number" className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-cream-50 px-3 py-1.5 text-[11px] font-bold text-leaf-800 ring-1 ring-cream-300 transition hover:bg-cream-200">
              {copied ? <Check size={13} className="text-leaf-700" /> : <Copy size={13} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      </div>

      {copied && (
        <p role="status" className="mt-3 flex items-center gap-1.5 rounded-xl bg-sage-100 px-3 py-2 text-xs font-semibold text-leaf-900">
          <Check size={14} className="flex-shrink-0" /> Account number copied. OPay will offer to paste/prefill it.
        </p>
      )}

      <ol className="mt-4 space-y-2 text-sm text-ink-700">
        <li className="flex gap-2"><span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-sage-200 text-[11px] font-black text-leaf-800">1</span>Open OPay and start a transfer — it detects the copied account number.</li>
        <li className="flex gap-2"><span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-sage-200 text-[11px] font-black text-leaf-800">2</span>Send exactly <strong className="font-extrabold">{formatPrice(amount)}</strong> to the account above.</li>
        <li className="flex gap-2"><span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-sage-200 text-[11px] font-black text-leaf-800">3</span>Come back and send your order on WhatsApp so the kitchen starts preparing it.</li>
      </ol>

      <div className="mt-4">
        {launch ? (
          <a href={launch} className="flex w-full items-center justify-center gap-2 rounded-full bg-opay-teal py-3.5 text-sm font-bold text-opay-navy transition hover:brightness-105 active:scale-[0.99]">
            <Smartphone size={16} aria-hidden="true" /> Open OPay <ExternalLink size={14} aria-hidden="true" />
          </a>
        ) : (
          <p className="rounded-xl bg-apricot-200 px-3 py-2 text-xs text-sun-900">
            Open OPay on your phone to pay — the account number is on your clipboard.
          </p>
        )}
        {platform === "other" && (
          <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-bold">
            <a href={OPAY_PLAY_STORE} target="_blank" rel="noopener noreferrer" className="rounded-full bg-cream-200 px-3 py-1.5 text-leaf-800 hover:bg-cream-300">Android app</a>
            <a href={OPAY_APP_STORE} target="_blank" rel="noopener noreferrer" className="rounded-full bg-cream-200 px-3 py-1.5 text-leaf-800 hover:bg-cream-300">iPhone app</a>
          </div>
        )}
      </div>
    </Sheet>
  );
}
