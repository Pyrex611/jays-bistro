import { lazy, Suspense, useState } from "react";
import { AlertCircle, RotateCcw, ShoppingBag, X } from "lucide-react";
import Button from "../ui/Button.jsx";
import FoodImage from "../ui/FoodImage.jsx";
import IconButton from "../ui/IconButton.jsx";
import QuantityStepper from "../ui/QuantityStepper.jsx";
import WhatsAppIcon from "../icons/WhatsAppIcon.jsx";
import OpayIcon from "../icons/OpayIcon.jsx";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock.js";
import { useEscapeKey } from "../../hooks/useEscapeKey.js";
import { formatPrice } from "../../lib/format.js";
import { tierForSpend, tierProgress } from "../../lib/tiers.js";
import { track } from "../../lib/track.js";

const CheckoutForm = lazy(() => import("./CheckoutForm.jsx"));

/**
 * The tray. Step 1 = review items. Step 2 = details + pay.
 * Footer: [WhatsApp] [OPay] [Checkout]. Checkout pays online with Paystack (all channels);
 * WhatsApp sends the order; OPay launches Paystack's Pay with Bank/OPay flow (verified by Paystack).
 */
export default function CartDrawer({ open, onClose, lines, subtotal, settings, unavailable, iconByCategory, checkout, onIncrement, onDecrement, onRemove, spend = 0, lastOrder = null, onReorder }) {
  const [step, setStep] = useState("tray");
  const [payMethod, setPayMethod] = useState("card");
  const close = () => {
    setStep("tray");
    checkout.reset();
    onClose();
  };
  useBodyScrollLock(open);
  useEscapeKey(open, close);

  const paused = !settings.acceptingOrders;
  const belowMin = subtotal < settings.minOrder;
  const blocked = paused || unavailable.length > 0 || belowMin;
  const warning = paused
    ? "We're not taking orders right now."
    : unavailable.length
      ? `Sold out today: ${unavailable.map((l) => l.item.name).join(", ")}. Remove to continue.`
      : belowMin
        ? `Minimum order is ${formatPrice(settings.minOrder)}. Add ${formatPrice(settings.minOrder - subtotal)} more.`
        : "";
  const loyalty = tierProgress(spend);
  const projected = tierForSpend(spend + subtotal);
  const openStep = (method) => {
    checkout.reset();
    setPayMethod(method);
    setStep("details");
    if (method === "opay") track("opay_open", { total: subtotal });
  };

  return (
    <>
      <div className={`fixed inset-0 z-50 transition-[opacity,visibility] duration-300 ${open ? "visible opacity-100" : "invisible pointer-events-none opacity-0"}`} aria-hidden={!open}>
        <div className="absolute inset-0 bg-leaf-950/50" onClick={close} />

        <div className="relative mx-auto flex h-full max-w-md justify-end">
          <aside role="dialog" aria-modal="true" aria-label="Your tray" className={`flex h-full w-[92%] flex-col bg-oat-50 shadow-2xl transition-transform duration-300 ease-out ${open ? "translate-x-0" : "translate-x-full"}`}>
            <div className="flex items-center justify-between border-b border-oat-300 p-4 pt-[calc(1rem+env(safe-area-inset-top))]">
              <h2 className="font-display text-lg font-bold text-leaf-800">{step === "tray" ? "Your tray" : payMethod === "opay" ? "Pay with OPay" : "Checkout"}</h2>
              <IconButton variant="ghost" onClick={close} aria-label="Close tray"><X size={20} /></IconButton>
            </div>

            {step === "details" && lines.length > 0 ? (
              <Suspense fallback={<div className="skeleton h-64 rounded-2xl" role="status" aria-label="Loading checkout" />}>
                <CheckoutForm lines={lines} settings={settings} busy={checkout.busy} error={checkout.error} fieldErrors={checkout.fieldErrors} onBack={() => setStep("tray")} onSubmit={checkout.payOnline} method={payMethod} />
              </Suspense>
            ) : (
              <>
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {lines.length === 0 ? (
                    <div className="mt-16 flex flex-col items-center text-center text-ink-500">
                      <div className="mb-3 flex h-20 w-20 items-center justify-center rounded-full bg-oat-200 text-leaf-700"><ShoppingBag size={28} /></div>
                      <p className="font-bold text-ink-800">Your tray is empty</p>
                      <p className="mt-1 text-xs">Add a few dishes and they&apos;ll wait for you here.</p>
                      {lastOrder ? (
                        <>
                          <Button onClick={onReorder} className="mt-4">
                            <RotateCcw size={15} aria-hidden="true" /> Reorder last order · {formatPrice(lastOrder.total)}
                          </Button>
                          <button type="button" onClick={close} className="mt-2 inline-flex min-h-11 items-center text-xs font-bold text-leaf-700 underline underline-offset-4">Explore the menu</button>
                        </>
                      ) : (
                        <Button onClick={close} className="mt-4">Explore the menu</Button>
                      )}
                    </div>
                  ) : (
                    lines.map(({ item, quantity, lineTotal }) => {
                      const soldOut = item.isAvailable === false;
                      return (
                        <article key={item.id} className={`flex items-center gap-3 rounded-2xl border bg-oat-100 p-2.5 ${soldOut ? "border-ember-400" : "border-oat-300"}`}>
                          <div className="surface-oat-tile h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl">
                            <FoodImage src={item.image} alt={item.name} icon={iconByCategory[item.category]} sizes="64px" className="h-full w-full" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold">{item.name}</p>
                            <p className="text-xs font-semibold text-leaf-700">{soldOut ? "Sold out today" : formatPrice(lineTotal)}</p>
                            <div className="mt-1 flex items-center gap-3">
                              <QuantityStepper quantity={quantity} label={item.name} size={14} disableIncrement={soldOut} onDecrement={() => onDecrement(item.id)} onIncrement={() => onIncrement(item.id)} />
                              <button type="button" onClick={() => onRemove(item.id)} className="inline-flex min-h-11 items-center px-1 text-xs font-semibold text-red-600 hover:text-red-700">Remove</button>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>

                {lines.length > 0 && (
                  <div className="border-t border-oat-300 bg-oat-50 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                    <div className="mb-3 rounded-2xl border border-oat-300 bg-oat-100 px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold text-leaf-900">
                        <span>Level {loyalty.tier.level} · {loyalty.tier.name}</span>
                        <span className="tabular-nums text-ink-500">{loyalty.next ? `${formatPrice(loyalty.remaining)} to Level ${loyalty.next.level}` : "Top level"}</span>
                      </div>
                      <div
                        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-leaf-950/10"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={loyalty.percent}
                        aria-label={`Progress to level ${loyalty.next?.level ?? loyalty.tier.level}`}
                      >
                        <div className="h-full rounded-full bg-ember-500 transition-[width] duration-500" style={{ width: `${loyalty.percent}%` }} />
                      </div>
                      <p className="mt-1 text-xs leading-snug text-ink-500">
                        {loyalty.next
                          ? projected.level > loyalty.tier.level
                            ? `This order adds ${formatPrice(subtotal)} and unlocks Level ${projected.level} · ${projected.name} once paid.`
                            : `This order adds ${formatPrice(subtotal)} toward Level ${loyalty.next.level} once paid.`
                          : "Top level reached — thank you for being a regular."}
                      </p>
                    </div>
                    <div className="mb-3 flex justify-between text-base font-extrabold"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div>
                    {(warning || checkout.error) && (
                      <p role="alert" className="mb-3 flex items-start gap-1.5 rounded-lg bg-ember-100 px-3 py-2 text-xs font-semibold text-ember-900"><AlertCircle size={14} className="mt-px flex-shrink-0" />{warning || checkout.error}</p>
                    )}
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => checkout.shareOnWhatsApp({ fulfilment: "pickup" })}
                        disabled={blocked || checkout.busy !== null}
                        aria-label="Order on WhatsApp"
                        title="Order on WhatsApp"
                        className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white shadow-md transition hover:brightness-95 active:scale-95 disabled:opacity-50"
                      >
                        {checkout.busy === "whatsapp" ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <WhatsAppIcon size={26} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => openStep("opay")}
                        disabled={blocked || checkout.busy !== null}
                        aria-label="Pay with OPay"
                        title="Pay with OPay"
                        className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-opay-teal text-opay-navy shadow-md transition hover:brightness-105 active:scale-95 disabled:opacity-50"
                      >
                        <OpayIcon width={34} />
                      </button>
                      <Button size="lg" className="flex-1 uppercase tracking-widest" onClick={() => openStep("card")} disabled={blocked}>
                        Checkout
                      </Button>
                    </div>
                    <p className="mt-2 text-center text-xs text-ink-500">
                      Checkout pays with Paystack · OPay pays via Paystack's OPay flow · WhatsApp sends the order
                    </p>
                  </div>
                )}
              </>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}
