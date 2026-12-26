import { Pause, Play } from "lucide-react";
import AddControl from "../ui/AddControl.jsx";
import FoodImage from "../ui/FoodImage.jsx";
import { SITE } from "../../config/site.js";
import { useHeroRotation } from "../../hooks/useHeroRotation.js";
import { formatPrice } from "../../lib/format.js";

const CONTENT_PHASE = {
  shown: "opacity-100 blur-0 scale-100",
  in: "opacity-100 blur-0 scale-100",
  out: "opacity-0 blur-[8px] scale-[1.02]",
  loading: "opacity-0 blur-[8px] scale-[1.02]",
};

/**
 * Single rotating hero card: soft sage surface, dark-green text, orange price chip and add control.
 * Content blurs out, swaps, and unblurs on the next dish; dots float over the bottom edge.
 */
export default function HeroCarousel({ items, iconByCategory, onOpenProduct, quantities = {}, onAdd, onDecrement }) {
  const { index, phase, paused, select, togglePause, onTouchStart, onTouchEnd, markInteraction } = useHeroRotation(items);
  if (items.length === 0) return null;
  const item = items[Math.min(index, items.length - 1)];
  const soldOut = item.isAvailable === false;
  const settled = phase === "shown" || phase === "in";

  return (
    <section className="relative pt-2.5" aria-roledescription="carousel" aria-label="Featured dishes">
      <div className="px-4">
        <h1 className="text-[10px] font-bold uppercase tracking-[0.3em] text-sun-700">{SITE.greeting}</h1>
      </div>

      <div className="px-4 py-1.5" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onPointerDown={markInteraction}>
        <article
          key="hero-card"
          className="surface-sage relative h-[15.6svh] max-h-[180px] min-h-[134px] w-full overflow-hidden rounded-2xl shadow-card"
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
            <div className="h-full w-[38%] flex-shrink-0 overflow-hidden rounded-xl">
              <FoodImage
                src={item.image}
                alt={item.name}
                variant={item.imageStyle}
                icon={iconByCategory[item.category]}
                loading="eager"
                fetchPriority="high"
                width={600}
                height={450}
                className="h-full w-full"
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col justify-between pb-2 pt-0.5">
              <div className="min-w-0">
                <h2 className="break-words font-display text-sm font-extrabold leading-tight tracking-tight text-leaf-900">{item.name}</h2>
                <p className="mt-0.5 line-clamp-2 break-words text-[11px] leading-snug">{item.description}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="w-fit rounded-full bg-sun-500 px-2.5 py-0.5 text-xs font-extrabold text-leaf-950">{formatPrice(item.price)}</span>
                {soldOut ? (
                  <span className="rounded-full bg-cream-50/85 px-2.5 py-0.5 text-[11px] font-bold text-ink-700">Sold out today</span>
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

      {items.length > 1 && (
        <div className="pointer-events-none absolute bottom-1 left-5">
          <div className="pointer-events-auto flex items-center gap-0.5 rounded-full bg-cream-50/75 px-1 backdrop-blur">
            {items.map((entry, i) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => select(i)}
                aria-label={`Show featured dish ${i + 1}: ${entry.name}`}
                aria-current={i === index}
                className="flex h-6 min-w-6 items-center justify-center"
              >
                <span className={`block h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-leaf-700" : "w-1.5 bg-leaf-700/35"}`} />
              </button>
            ))}
            <button
              type="button"
              onClick={togglePause}
              aria-label={paused ? "Resume featured dishes" : "Pause featured dishes"}
              aria-pressed={paused}
              className="ml-0.5 flex h-6 w-6 items-center justify-center rounded-full text-leaf-700 transition hover:bg-cream-200"
            >
              {paused ? <Play size={11} fill="currentColor" /> : <Pause size={11} fill="currentColor" />}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
