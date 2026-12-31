import { Plus } from "lucide-react";
import FoodImage from "../ui/FoodImage.jsx";
import { formatPrice } from "../../lib/format.js";

const OVERLAY = "absolute inset-0 z-10 rounded-2xl focus-visible:outline-offset-[-3px]";

function SubHeroAdd({ item, quantity = 0, onAdd }) {
  if (!onAdd) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onAdd(item);
      }}
      aria-label={quantity > 0 ? `Add another ${item.name} to tray` : `Add ${item.name} to tray`}
      className="pointer-events-auto relative flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-ember-500 text-leaf-950 shadow-card transition-transform duration-fast active:scale-95"
    >
      <Plus size={20} strokeWidth={2.5} aria-hidden="true" />
      {quantity > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-leaf-950 px-1 text-xs font-black tabular-nums text-oat-50 ring-2 ring-ember-200">
          {quantity}
        </span>
      )}
    </button>
  );
}

/** Both sub-hero cards share the soft ember surface with dark espresso text. */
function HorizontalCard({ item, icon, onOpenProduct, quantity, onAdd }) {
  return (
    <article className="surface-ember relative h-full w-full overflow-hidden rounded-2xl shadow-card transition-shadow hover:shadow-card-hover">
      <button type="button" onClick={() => onOpenProduct(item.id)} aria-label={`View ${item.name}, ${formatPrice(item.price)}`} className={OVERLAY} />
      <div className="pointer-events-none relative z-20 flex h-full items-stretch gap-2 p-1.5">
        <div className="h-full w-[38%] flex-shrink-0 overflow-hidden rounded-lg bg-white/30">
          <FoodImage src={item.image} alt={item.name} icon={icon} sizes="(max-width: 448px) 19vw, 95px" className="h-full w-full" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5 text-ember-900">
          <div className="min-w-0">
            <h3 className="break-words font-display text-[12px] font-bold leading-tight tracking-tight">{item.name}</h3>
            <p className="mt-0.5 hidden break-words text-xs leading-tight min-[380px]:line-clamp-2">{item.description}</p>
          </div>
          <div className="flex flex-col items-end gap-1 min-[380px]:flex-row min-[380px]:items-center min-[380px]:justify-between min-[380px]:gap-1.5">
            <p className="text-xs font-extrabold">{formatPrice(item.price)}</p>
            <SubHeroAdd item={item} quantity={quantity} onAdd={onAdd} />
          </div>
        </div>
      </div>
    </article>
  );
}

function VerticalCard({ item, icon, onOpenProduct, quantity, onAdd }) {
  return (
    <article className="surface-ember relative h-full w-full overflow-hidden rounded-2xl shadow-card transition-shadow hover:shadow-card-hover">
      <button type="button" onClick={() => onOpenProduct(item.id)} aria-label={`View ${item.name}, ${formatPrice(item.price)}`} className={OVERLAY} />
      <div className="pointer-events-none relative z-20 flex h-full flex-col gap-1 p-1.5">
        <div className="min-h-0 w-full flex-1 overflow-hidden rounded-lg">
          <FoodImage src={item.image} alt={item.name} icon={icon} sizes="(max-width: 448px) 44vw, 220px" className="h-full w-full" />
        </div>
        <div className="flex flex-shrink-0 items-end justify-between gap-1.5 px-0.5 pb-0.5 text-ember-900">
          <div className="min-w-0">
            <h3 className="break-words font-display text-[12px] font-bold leading-tight tracking-tight text-ember-900">{item.name}</h3>
            <p className="text-xs font-extrabold">{formatPrice(item.price)}</p>
          </div>
          <SubHeroAdd item={item} quantity={quantity} onAdd={onAdd} />
        </div>
      </div>
    </article>
  );
}

/** The two cards under the hero: left = horizontal, right = vertical. */
export default function SubHero({ items, iconByCategory, onOpenProduct, quantities = {}, onAdd }) {
  if (items.length === 0) return null;
  const [left, right] = items;

  return (
    <section className="mt-2 px-4" aria-label="More from the kitchen">
      <div className={`grid h-[13svh] max-h-[150px] min-h-[112px] gap-3 ${right ? "grid-cols-2" : "grid-cols-1"}`}>
        <HorizontalCard item={left} icon={iconByCategory[left.category]} onOpenProduct={onOpenProduct} quantity={quantities[left.id] || 0} onAdd={onAdd} />
        {right && <VerticalCard item={right} icon={iconByCategory[right.category]} onOpenProduct={onOpenProduct} quantity={quantities[right.id] || 0} onAdd={onAdd} />}
      </div>
    </section>
  );
}