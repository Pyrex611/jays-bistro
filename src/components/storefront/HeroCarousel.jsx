import AddControl from "../ui/AddControl.jsx";
import FoodImage from "../ui/FoodImage.jsx";
import { HERO_IMAGE_SIZES, useHeroRotation } from "../../hooks/useHeroRotation.js";
import { formatPrice } from "../../lib/format.js";

const CONTENT_PHASE = {
  shown: "opacity-100 blur-0 scale-100",
  in: "opacity-100 blur-0 scale-100",
  out: "opacity-0 blur-[8px] scale-[1.02]",
  loading: "opacity-0 blur-[8px] scale-[1.02]",
};

/**
 * Single rotating hero card: soft sage surface, dark-green text, orange price chip and add control.
 * Content blurs out, swaps, and unblurs on the next dish. Swipe left/right to change dish.
 */
export default function HeroCarousel({ items, iconByCategory, onOpenProduct, quantities = {}, onAdd, onDecrement }) {
  const { index, phase, onTouchStart, onTouchEnd, markInteraction } = useHeroRotation(items);
  if (items.length === 0) return null;
  const item = items[Math.min(index, items.length - 1)];
  const soldOut = item.isAvailable === false;
  const settled = phase === "shown" || phase === "in";

  return (
    <section className="relative pt-2.5" aria-roledescription="carousel" aria-label="Featured dishes">
      <div className="px-4 pb-1">
        <h1 className="font-display text-xl font-bold leading-tight tracking-tight text-leaf-950 sm:text-2xl dark:text-oat-50">Hot food, ready when you are.</h1>
        <p className="mt-1 text-[13px] leading-snug text-ink-600 dark:text-espresso-200">Order from the full menu for pickup or delivery. Cooked fresh, usually ready in 20–30 minutes.</p>
      </div>

      <div className="px-4 py-1.5" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onPointerDown={markInteraction}>
        <article
          key="hero-card"
          className="surface-oat relative h-[15.6svh] max-h-[180px] min-h-[134px] w-full overflow-hidden rounded-2xl shadow-card"
        >
          <button
            type="button"
            onClick={() => onOpenProduct(item.id)}
            aria-label={`View ${item.name}, ${formatPrice(item.price)}`}
            className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-offset-[-3px]"
          />

          <div
            data-hero-content
            data-phase={phase}
            className={`pointer-events-none relative z-20 flex h-full items-stretch gap-3 p-2 text-leaf-950 transition-[filter,opacity,transform] duration-200 ease-out ${CONTENT_PHASE[phase] ?? CONTENT_PHASE.shown}`}
          >
            <div className="surface-oat-tile h-full w-[38%] flex-shrink-0 overflow-hidden rounded-xl">
              <FoodImage
                src={item.image}
                alt={item.name}
                icon={iconByCategory[item.category]}
                sizes={HERO_IMAGE_SIZES}
                loading="eager"
                fetchPriority="high"
                width={600}
                height={450}
                className="h-full w-full"
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col justify-between pb-2 pt-0.5">
              <div className="min-w-0">
                <h2 className="break-words font-display text-sm font-bold leading-tight tracking-tight text-leaf-900">{item.name}</h2>
                <p className="mt-0.5 line-clamp-2 break-words text-xs leading-snug">{item.description}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="w-fit rounded-full bg-ember-500 px-2.5 py-0.5 text-xs font-extrabold text-leaf-950">{formatPrice(item.price)}</span>
                {soldOut ? (
                  <span className="rounded-full bg-oat-50/85 px-2.5 py-0.5 text-xs font-bold text-ink-700">Sold out today</span>
                ) : (
                  onAdd && (
                    <span className="pointer-events-auto">
                      <AddControl item={item} quantity={quantities[item.id] || 0} onAdd={onAdd} onDecrement={onDecrement} />
                    </span>
                  )
                )}
              </div>
            </div>
          </div>

          {!settled && (
            <span role="status" className="sr-only">
              Loading next featured dish
            </span>
          )}
        </article>
      </div>
    </section>
  );
}
