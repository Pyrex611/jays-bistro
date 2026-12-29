import { lazy, Suspense, useRef, useState } from "react";
import { Share2, X } from "lucide-react";
import Button from "../ui/Button.jsx";
import FoodImage from "../ui/FoodImage.jsx";
import IconButton from "../ui/IconButton.jsx";
import QuantityStepper from "../ui/QuantityStepper.jsx";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock.js";
import { useEscapeKey } from "../../hooks/useEscapeKey.js";
import { useFocusTrap } from "../../hooks/useFocusTrap.js";
import { formatPrice, getDishUrl } from "../../lib/format.js";
import { isSwallow } from "../../lib/swallow.js";
import { SITE } from "../../config/site.js";

const ShareSheet = lazy(() => import("./ShareSheet.jsx"));

/** Product detail sheet. Rendered only while an item is selected. */
export default function ProductModal({ item, icon, quantity, onClose, onAdd, onDecrement }) {
  const panelRef = useRef(null);
  const [shareForId, setShareForId] = useState(null);

  const shareOpen = Boolean(item) && shareForId === item.id;
  useBodyScrollLock(Boolean(item));
  useEscapeKey(Boolean(item) && !shareOpen, onClose);
  useFocusTrap(Boolean(item) && !shareOpen, panelRef);

  if (!item) return null;
  const soldOut = item.isAvailable === false;
  const swallow = isSwallow(item.id);
  const dishUrl = getDishUrl(item.id);
  const shareText = `Check out ${item.name} (${formatPrice(item.price)}) at ${SITE.name}!`;

  return (
    <>
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-leaf-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div ref={panelRef} className="w-full max-w-md animate-slide-up overflow-hidden rounded-t-3xl bg-cream-50 shadow-2xl sm:rounded-3xl">
        <div className="surface-sage-tile relative aspect-[4/3] w-full">
          <FoodImage src={item.image} alt={item.name} icon={icon} sizes="(max-width: 448px) 100vw, 448px" className={`h-full w-full ${soldOut ? "opacity-50 grayscale" : ""}`} />
          
          <div className="absolute right-3 top-3 flex items-center gap-2">
            <IconButton
              variant="overlay"
              size="lg"
              onClick={() => setShareForId(item.id)}
              aria-label={`Share link for ${item.name}`}
              title="Share link"
            >
              <Share2 size={18} />
            </IconButton>
            <IconButton variant="overlayMuted" size="lg" onClick={onClose} aria-label="Close">
              <X size={20} />
            </IconButton>
          </div>
        </div>

        <div className="p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-sun-700">{item.category}</p>
            <button
              type="button"
              onClick={() => setShareForId(item.id)}
              className="inline-flex min-h-8 items-center gap-1 px-1 text-xs font-bold text-leaf-700 hover:text-leaf-800"
            >
              <Share2 size={13} /> Share link
            </button>
          </div>

          <h3 id="product-modal-title" className="mt-1 font-display text-2xl font-extrabold text-leaf-800">{item.name}</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-600">{item.description || "Freshly prepared at Jay's Bistro."}</p>
          <p className="mt-4 text-xl font-extrabold text-leaf-700">{formatPrice(item.price)}</p>

          <div className="mt-5">
            {soldOut ? (
              <p className="rounded-full bg-cream-300 py-3 text-center text-sm font-bold text-ink-700">Sold out today</p>
            ) : swallow ? (
              <Button size="lg" block onClick={() => onAdd(item)} className="uppercase tracking-widest">
                Choose soup &amp; protein · {formatPrice(item.price)}
              </Button>
            ) : quantity > 0 ? (
              <QuantityStepper quantity={quantity} label={item.name} onDecrement={() => onDecrement(item.id)} onIncrement={() => onAdd(item)} />
            ) : (
              <Button size="lg" block onClick={() => onAdd(item)} className="uppercase tracking-widest">
                Add to tray · {formatPrice(item.price)}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>

    {shareOpen && (
      <Suspense fallback={null}>
        <ShareSheet
          open
          onClose={() => setShareForId(null)}
          title={`${item.name} · ${SITE.name}`}
          text={shareText}
          url={dishUrl}
        />
      </Suspense>
    )}
    </>
  );
}